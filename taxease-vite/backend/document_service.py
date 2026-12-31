import hashlib
import logging
from io import BytesIO
from uuid import uuid4

from fastapi import HTTPException
from pypdf import PdfReader
from pypdf.errors import FileNotDecryptedError, PdfReadError
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from db import BACKEND_DIR, MAX_PDF_PAGES, UPLOAD_DIR, engine

logger = logging.getLogger(__name__)

FORM16_AMOUNT_FIELDS = frozenset(
    {
        "GROSS_SALARY",
        "DEDUCTIONS_SECTION_16",
        "DEDUCTIONS_CHAPTER_VI_A",
        "TAX_DEDUCTED",
    }
)


def normalize_extracted_value(field_name, value):
    normalized_value = value.strip()
    is_amount = field_name in FORM16_AMOUNT_FIELDS or (
        field_name.startswith("PART_")
        and any(token in field_name for token in ("AMOUNT", "TAX", "TDS"))
    )
    if is_amount:
        return normalized_value.replace(",", "").replace(" ", "")
    if field_name in {"EMPLOYEE_PAN", "PAN", "ASSESSMENT_YEAR"}:
        return normalized_value.upper()
    return normalized_value


def extract_pdf_page_texts(contents, document_name):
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
    return page_texts


def persist_uploaded_document(
    email,
    filename,
    contents,
    document_type,
    document_name,
    page_texts,
    fields_by_page,
):
    file_hash = hashlib.sha256(contents).hexdigest()
    stored_path = UPLOAD_DIR / f"{uuid4().hex}.pdf"
    relative_file_path = stored_path.relative_to(BACKEND_DIR).as_posix()
    processing_status = (
        "PROCESSED"
        if any(fields_by_page)
        else "REVIEW_REQUIRED"
    )

    try:
        with engine.begin() as connection:
            taxpayer_id = connection.execute(
                text("SELECT taxpayer_id FROM taxpayer WHERE email = :email"),
                {"email": email},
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
                    detail=(
                        f"Create a tax return for this taxpayer before uploading "
                        f"{document_name}."
                    ),
                )

            try:
                UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
                stored_path.write_bytes(contents)
            except OSError as error:
                stored_path.unlink(missing_ok=True)
                logger.exception("Could not save uploaded %s", document_name)
                raise HTTPException(
                    status_code=500,
                    detail=f"Could not save the uploaded {document_name} PDF on the server.",
                ) from error

            document_id = connection.execute(
                text("""
                    INSERT INTO document (
                        return_id, document_type, file_name, file_path,
                        file_hash, processing_status
                    )
                    VALUES (
                        :return_id, :document_type, :file_name, :file_path,
                        :file_hash, :processing_status
                    )
                    RETURNING document_id
                """),
                {
                    "return_id": return_id,
                    "document_type": document_type,
                    "file_name": filename,
                    "file_path": relative_file_path,
                    "file_hash": file_hash,
                    "processing_status": processing_status,
                },
            ).scalar_one()

            extracted_field_rows = []
            seen_fields = set()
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
                    field_key = (field_name, normalized_value.casefold())
                    if field_key in seen_fields:
                        continue
                    seen_fields.add(field_key)

                    field_id = connection.execute(
                        text("""
                            INSERT INTO extracted_field (
                                page_id, field_name, field_value,
                                normalized_value, extraction_method
                            )
                            VALUES (
                                :page_id, :field_name, :field_value,
                                :normalized_value, 'RULE_BASED'
                            )
                            RETURNING field_id
                        """),
                        {
                            "page_id": page_id,
                            "field_name": field_name,
                            "field_value": field_value,
                            "normalized_value": normalized_value,
                        },
                    ).scalar_one()
                    extracted_field_rows.append(
                        {
                            "field_id": field_id,
                            "field_name": field_name,
                            "value": field_value,
                        }
                    )
    except SQLAlchemyError as error:
        stored_path.unlink(missing_ok=True)
        logger.exception("Could not save %s records", document_name)
        raise HTTPException(
            status_code=503,
            detail=f"Could not save the {document_name} data to the database.",
        ) from error

    return {
        "document_id": document_id,
        "file_name": filename,
        "document_type": document_type,
        "processing_status": processing_status,
        "extracted_fields": extracted_field_rows,
    }
