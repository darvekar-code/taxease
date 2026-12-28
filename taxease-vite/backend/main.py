import hashlib
import logging
import os
import re
from io import BytesIO
from pathlib import Path
from uuid import uuid4

import uvicorn
from dotenv import load_dotenv
from fastapi import FastAPI, File, HTTPException, UploadFile
from pypdf import PdfReader
from pypdf.errors import FileNotDecryptedError, PdfReadError
from sqlalchemy import create_engine, text
from sqlalchemy.exc import SQLAlchemyError
from fastapi.middleware.cors import CORSMiddleware

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

load_dotenv()

database_url = os.getenv("DATABASE_URL")
if not database_url:
    raise RuntimeError(
        "DATABASE_URL is not set. Add it to the project .env file or environment."
    )

engine = create_engine(database_url, pool_pre_ping=True)
app = FastAPI(title="TaxEase API")
BACKEND_DIR = Path(__file__).resolve().parent
UPLOAD_DIR = BACKEND_DIR / "uploads"
MAX_UPLOAD_BYTES = 20 * 1024 * 1024
MAX_PDF_PAGES = 100

FORM16_FIELD_PATTERNS = (
    (
        "EMPLOYEE_PAN",
        re.compile(
            r"\bPAN\s+of\s+(?:the\s+)?employee\s*[:\-]?\s*([A-Z]{5}\d{4}[A-Z])\b",
            re.IGNORECASE,
        ),
        False,
    ),
    (
        "ASSESSMENT_YEAR",
        re.compile(
            r"\bAssessment\s+year\s*[:\-]?\s*((?:19|20)\d{2}\s*[-–/]\s*(?:\d{2}|\d{4}))",
            re.IGNORECASE,
        ),
        False,
    ),
    (
        "GROSS_SALARY",
        re.compile(
            r"(?:\bgross\s+salary\b|\btotal\s+salary\b|"
            r"\bsalary\s+as\s+per\s+provisions?"
            r"(?:\s+(?:contained\s+in|of))?"
            r"(?:\s+(?:the\s+)?section)?\s+17\(1\))[\t ]{0,300}[:\-]?"
            r"(?:₹|INR|Rs\.?)?\s*([\d,]+(?:\.\d{1,2})?)",
            re.IGNORECASE,
        ),
        True,
    ),
    (
        "DEDUCTIONS_SECTION_16",
        re.compile(
            r"\btotal\s+amount\s+of\s+deductions?\s+under\s+section\s+16\b"
            r"[^\r\n]*?([\d,]+(?:\.\d{1,2})?)\s*$",
            re.IGNORECASE | re.MULTILINE,
        ),
        True,
    ),
    (
        "DEDUCTIONS_CHAPTER_VI_A",
        re.compile(
            r"\b(?:total\s+deductions?\s+under\s+Chapter\s+VI-A|"
            r"aggregate\s+of\s+deductible\s+amounts?)\b"
            r"[^\r\n]*?([\d,]+(?:\.\d{1,2})?)\s*$",
            re.IGNORECASE | re.MULTILINE,
        ),
        True,
    ),
    (
        "TAX_DEDUCTED",
        re.compile(
            r"\b(?:total\s+(?:amount\s+of\s+)?tax\s+deducted|"
            r"tax\s+deducted\s+at\s+source)\b[\s:-]{0,20}"
            r"(?:₹|INR|Rs\.?)?\s*([\d,]+(?:\.\d{1,2})?)",
            re.IGNORECASE,
        ),
        True,
    ),
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)


def extract_form16_fields(page_text):
    extracted_fields = []
    for field_name, pattern, is_amount in FORM16_FIELD_PATTERNS:
        match = pattern.search(page_text)
        if match:
            value = match.group(1).strip()
            if is_amount:
                normalized_value = value.replace(",", "").replace(" ", "")
            elif field_name == "EMPLOYEE_PAN":
                normalized_value = value.upper()
            elif field_name == "ASSESSMENT_YEAR":
                
                normalized_value = value.upper()
            else:
                normalized_value = value
            extracted_fields.append((field_name, value, normalized_value))
    return extracted_fields


def extract_summary_tax_deducted(page_text):
    header = re.search(
        r"amount\s+of\s+tax\s+deducted\s*\(Rs\.?\)",
        page_text,
        re.IGNORECASE,
    )
    if not header:
        return None

    total_row = re.search(
        r"total\s*\(Rs\.?\)([^\r\n]*)",
        page_text[header.end():],
        re.IGNORECASE,
    )
    if not total_row:
        return None

    amounts = re.findall(r"[\d,]+(?:\.\d{1,2})?", total_row.group(1))
    return amounts[-2] if len(amounts) >= 3 else None


@app.get("/taxpayers")
def get_taxpayers(email: str):
    try:
        with engine.connect() as connection:
            result = connection.execute(
                text("SELECT * FROM taxpayer WHERE email = :email"),
                {"email": email},
            )
            return [dict(row._mapping) for row in result]
    except SQLAlchemyError as error:
        logger.exception("Could not retrieve taxpayer records")
        raise HTTPException(
            status_code=503,
            detail="Could not retrieve taxpayer records from the database.",
        ) from error


@app.get("/document")
def get_document(email: str):
    try:
        with engine.connect() as connection:
            result = connection.execute(
                text("""
                    SELECT document_id, document_type, file_name, processing_status
                    FROM document
                    JOIN tax_return ON document.return_id = tax_return.return_id
                    JOIN taxpayer ON tax_return.taxpayer_id = taxpayer.taxpayer_id
                    WHERE taxpayer.email = :email
                    ORDER BY uploaded_at DESC
                """),
                {"email": email},
            )
            return [dict(row._mapping) for row in result]
    except SQLAlchemyError as error:
        logger.exception("Could not retrieve documents")
        raise HTTPException(
            status_code=503,
            detail="Could not retrieve documents from the database.",
        ) from error


@app.post("/documents/form16")
async def upload_form16(email: str, file: UploadFile = File(...)):
    normalized_email = email.strip().lower()
    filename = Path((file.filename or "").replace("\\", "/")).name
    if not filename or Path(filename).suffix.lower() != ".pdf":
        raise HTTPException(status_code=415, detail="Upload a Form 16 PDF file.")

    contents = await file.read(MAX_UPLOAD_BYTES + 1)
    if len(contents) > MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=413,
            detail="The PDF must be 20 MB or smaller.",
        )
    if not contents.startswith(b"%PDF-"):
        raise HTTPException(status_code=415, detail="The uploaded file is not a PDF.")

    try:
        reader = PdfReader(BytesIO(contents))
        if reader.is_encrypted:
            raise HTTPException(
                status_code=422,
                detail="Password-protected PDFs are not supported.",
            )
        if len(reader.pages) > MAX_PDF_PAGES:
            raise HTTPException(
                status_code=413,
                detail=f"The PDF must have {MAX_PDF_PAGES} pages or fewer.",
            )
        page_texts = [page.extract_text() or "" for page in reader.pages]
    except (FileNotDecryptedError, PdfReadError, ValueError) as error:
        raise HTTPException(
            status_code=422,
            detail="The PDF could not be read. Check that it is a valid, unencrypted PDF.",
        ) from error

    if not page_texts or not any(page_text.strip() for page_text in page_texts):
        raise HTTPException(
            status_code=422,
            detail="No selectable text was found. Scanned PDFs require OCR and are not supported yet.",
        )

    fields_by_page = []
    for page_text in page_texts:
        page_fields = extract_form16_fields(page_text)
        summary_tax_deducted = extract_summary_tax_deducted(page_text)
        if summary_tax_deducted and not any(
            field_name == "TAX_DEDUCTED"
            for field_name, _, _ in page_fields
        ):
            normalized_amount = summary_tax_deducted.replace(",", "")
            page_fields.append(
                ("TAX_DEDUCTED", summary_tax_deducted, normalized_amount)
            )
        fields_by_page.append(page_fields)

    processing_status = (
        "PROCESSED"
        if any(fields_by_page)
        else "REVIEW_REQUIRED"
    )
    file_hash = hashlib.sha256(contents).hexdigest()
    stored_path = UPLOAD_DIR / f"{uuid4().hex}.pdf"
    relative_file_path = stored_path.relative_to(BACKEND_DIR).as_posix()

    try:
        with engine.begin() as connection:
            taxpayer_id = connection.execute(
                text("SELECT taxpayer_id FROM taxpayer WHERE email = :email"),
                {"email": normalized_email},
            ).scalar_one_or_none()
            if taxpayer_id is None:
                raise HTTPException(status_code=404, detail="Taxpayer account not found.")

            return_id = connection.execute(
                text("""
                    SELECT return_id
                    FROM tax_return
                    WHERE taxpayer_id = :taxpayer_id
                    ORDER BY created_at DESC, return_id DESC
                    LIMIT 1
                """),
                {"taxpayer_id": taxpayer_id},
            ).scalar_one_or_none()
            if return_id is None:
                raise HTTPException(
                    status_code=409,
                    detail="Create a tax return for this taxpayer before uploading Form 16.",
                )

            try:
                UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
                stored_path.write_bytes(contents)
            except OSError as error:
                stored_path.unlink(missing_ok=True)
                logger.exception("Could not save uploaded Form 16")
                raise HTTPException(
                    status_code=500,
                    detail="Could not save the uploaded PDF on the server.",
                ) from error

            document_id = connection.execute(
                text("""
                    INSERT INTO document (
                        return_id, document_type, file_name, file_path,
                        file_hash, processing_status
                    )
                    VALUES (
                        :return_id, 'FORM_16', :file_name, :file_path,
                        :file_hash, :processing_status
                    )
                    RETURNING document_id
                """),
                {
                    "return_id": return_id,
                    "file_name": filename,
                    "file_path": relative_file_path,
                    "file_hash": file_hash,
                    "processing_status": processing_status,
                },
            ).scalar_one()

            extracted_field_rows = []
            for page_number, (page_text, page_fields) in enumerate(
                zip(page_texts, fields_by_page, strict=True),
                start=1,
            ):
                page_id = connection.execute(
                    text("""
                        INSERT INTO document_page (
                            document_id, page_number, extracted_text, page_status
                        )
                        VALUES (:document_id, :page_number, :extracted_text, :page_status)
                        RETURNING page_id
                    """),
                    {
                        "document_id": document_id,
                        "page_number": page_number,
                        "extracted_text": page_text,
                        "page_status": processing_status,
                    },
                ).scalar_one()

                for field_name, field_value, normalized_value in page_fields:
                    connection.execute(
                        text("""
                            INSERT INTO extracted_field (
                                page_id, field_name, field_value,
                                normalized_value, extraction_method
                            )
                            VALUES (
                                :page_id, :field_name, :field_value,
                                :normalized_value, 'RULE_BASED'
                            )
                        """),
                        {
                            "page_id": page_id,
                            "field_name": field_name,
                            "field_value": field_value,
                            "normalized_value": normalized_value,
                        },
                    )
                    extracted_field_rows.append(
                        {"field_name": field_name, "value": field_value}
                    )
    except SQLAlchemyError as error:
        stored_path.unlink(missing_ok=True)
        logger.exception("Could not save Form 16 records")
        raise HTTPException(
            status_code=503,
            detail="Could not save the Form 16 data to the database.",
        ) from error

    return {
        "document_id": document_id,
        "file_name": filename,
        "document_type": "FORM_16",
        "processing_status": processing_status,
        "extracted_fields": extracted_field_rows,
    }


if __name__ == "__main__":
    uvicorn.run(app, host="127.0.0.1", port=8000)
