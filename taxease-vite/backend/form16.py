import re
from pathlib import Path

from fastapi import APIRouter, File, HTTPException, UploadFile

from db import MAX_UPLOAD_BYTES
from document_service import (
    extract_pdf_page_texts,
    normalize_extracted_value,
    persist_uploaded_document,
)

router = APIRouter()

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


def extract_form16_fields(page_text):
    extracted_fields = []
    for field_name, pattern, _ in FORM16_FIELD_PATTERNS:
        match = pattern.search(page_text)
        if match:
            value = match.group(1).strip()
            normalized_value = normalize_extracted_value(field_name, value)
            extracted_fields.append((field_name, value, normalized_value))

    return list(dict.fromkeys(extracted_fields))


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


@router.post("/documents/form16")
async def upload_form16(email: str, file: UploadFile = File(...)):
    document_name = "Form 16"
    normalized_email = email.strip().lower()
    filename = Path((file.filename or "").replace("\\", "/")).name
    if not filename or Path(filename).suffix.lower() != ".pdf":
        raise HTTPException(status_code=415, detail=f"Upload a {document_name} PDF file.")

    contents = await file.read(MAX_UPLOAD_BYTES + 1)
    if len(contents) > MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=413,
            detail="The PDF must be 20 MB or smaller.",
        )
    if not contents.startswith(b"%PDF-"):
        raise HTTPException(status_code=415, detail="The uploaded file is not a PDF.")

    page_texts = extract_pdf_page_texts(contents, document_name)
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

    return persist_uploaded_document(
        normalized_email,
        filename,
        contents,
        "FORM_16",
        document_name,
        page_texts,
        fields_by_page,
    )
