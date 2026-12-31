import re
from pathlib import Path

from fastapi import APIRouter, File, HTTPException, UploadFile

from db import MAX_UPLOAD_BYTES
from document_service import extract_pdf_page_texts, persist_uploaded_document

router = APIRouter()

FORM26AS_AMOUNT_PATTERN = r"(?:-?\d[\d,]*(?:\.\d{1,2})?|\(\d[\d,]*(?:\.\d{1,2})?\))"
# FORM26AS_DATE_PATTERN = r"\d{2}-[A-Za-z]{3}-\d{4}"
FORM26AS_TAN_PATTERN = r"[A-Z]{4}\d{5}[A-Z]"


def extract_form26as_data(page_texts):
    full_text = re.sub(r"\s+", " ", " ".join(page_texts))
    data = {
        "form_name": "Form 26AS" if re.search(r"\bForm\s+26AS\b", full_text, re.I) else None,
        "pan": _search_form26as_value(
            r"Permanent\s+Account\s+Number\s*\(PAN\)\s*([A-Z]{5}\d{4}[A-Z])",
            full_text,
        ),
        "pan_status": _search_form26as_value(
            r"Current\s+Status\s+of\s+PAN\s+([A-Za-z]+)",
            full_text,
        ),
        "financial_year": _search_form26as_value(
            r"Financial\s+Year\s+((?:19|20)\d{2}-\d{2})",
            full_text,
        ),
        "assessment_year": _search_form26as_value(
            r"Assessment\s+Year\s+((?:19|20)\d{2}-\d{2})",
            full_text,
        ),
        "deductors": [],
    }

    current_part = None
    current_deductor = None
    for line in "\n".join(page_texts).splitlines():
        if re.match(r"^\s*PART\s+A1\b", line, re.I):
            current_part = "A1"
            current_deductor = None
            continue
        if re.match(r"^\s*PART\s+A\s*[-–]", line, re.I):
            current_part = "A"
            current_deductor = None
            continue
        if re.match(r"^\s*PART\s+A[2-9]\b|^\s*PART\s+[B-G]\b", line, re.I):
            current_part = None
            current_deductor = None
            continue
        if current_part is None:
            continue

        summary = _parse_form26as_deductor_summary(line)
        if summary:
            current_deductor = {
                "part": current_part,
                **summary,
                # "transactions": [],
            }
            data["deductors"].append(current_deductor)
            continue

        # Transaction-level rows are intentionally disabled; the summary row
        # above is the only deductor information extracted from Part A and A1.
        # if current_deductor is not None:
        #     transaction = _parse_form26as_transaction(line, current_part)
        #     if transaction:
        #         current_deductor["transactions"].append(transaction)

    return data


def _search_form26as_value(pattern, text):
    match = re.search(pattern, text, re.I)
    return match.group(1).strip() if match else None


def _parse_form26as_deductor_summary(line):
    match = re.match(
        rf"^\s*(?P<serial>\d+)\s+(?P<name>.*?)\s+"
        rf"(?P<tan>{FORM26AS_TAN_PATTERN})\s+"
        rf"(?P<credited>{FORM26AS_AMOUNT_PATTERN})\s+"
        rf"(?P<tax>{FORM26AS_AMOUNT_PATTERN})\s+"
        rf"(?P<tds>{FORM26AS_AMOUNT_PATTERN})\s*$",
        line,
        re.I,
    )
    if not match:
        return None

    return {
        "serial_number": int(match.group("serial")),
        "name": match.group("name").strip(),
        "tan": match.group("tan").upper(),
        "total_amount_credited": match.group("credited"),
        "total_tax_deducted": match.group("tax"),
        "total_tds_deposited": match.group("tds"),
    }


# def _parse_form26as_transaction(line, part):
#     date = FORM26AS_DATE_PATTERN
#     amount = FORM26AS_AMOUNT_PATTERN
#     section = r"\d{3,4}[A-Z]{0,2}"
#     if part == "A":
#         pattern = (
#             rf"^\s*(?P<serial>\d+)\s+(?P<section>{section})\s+"
#             rf"(?P<transaction_date>{date})\s+(?P<booking_status>[UPFO])\s+"
#             rf"(?P<booking_date>{date})\s+(?P<remarks>.*?)\s+"
#             rf"(?P<credited>{amount})\s+(?P<tax>{amount})\s+"
#             rf"(?P<tds>{amount})\s*$"
#         )
#     else:
#         pattern = (
#             rf"^\s*(?P<serial>\d+)\s+(?P<section>{section})\s+"
#             rf"(?P<transaction_date>{date})\s+(?P<booking_date>{date})\s+"
#             rf"(?P<remarks>.*?)\s+(?P<credited>{amount})\s+"
#             rf"(?P<tax>{amount})\s+(?P<tds>{amount})\s*$"
#         )
#
#     match = re.match(pattern, line, re.I)
#     if not match:
#         return None
#
#     result = {
#         "serial_number": int(match.group("serial")),
#         "section": match.group("section").upper(),
#         "transaction_date": match.group("transaction_date"),
#         "booking_date": match.group("booking_date"),
#         "remarks": match.group("remarks").strip() or None,
#         "amount_credited": match.group("credited"),
#         "tax_deducted": match.group("tax"),
#         "tds_deposited": match.group("tds"),
#     }
#     result["booking_status"] = match.groupdict().get("booking_status")
#     return result


def flatten_form26as_fields(data):
    fields = []

    def add_field(name, value):
        if value is not None:
            fields.append((name, str(value), str(value).replace(",", "").strip()))

    for key in ("form_name", "pan", "pan_status", "financial_year", "assessment_year"):
        add_field(key.upper(), data[key])

    deductor_numbers = {}
    for deductor in data["deductors"]:
        part = deductor["part"]
        deductor_numbers[part] = deductor_numbers.get(part, 0) + 1
        prefix = f"PART_{part}_DEDUCTOR_{deductor_numbers[part]:02d}"
        add_field(f"{prefix}_SERIAL_NUMBER", deductor["serial_number"])
        for key in (
            "name",
            "tan",
            "total_amount_credited",
            "total_tax_deducted",
            "total_tds_deposited",
        ):
            add_field(f"{prefix}_{key.upper()}", deductor[key])

        # for index, transaction in enumerate(deductor["transactions"], start=1):
        #     transaction_prefix = f"{prefix}_TRANSACTION_{index:02d}"
        #     for key, value in transaction.items():
        #         add_field(f"{transaction_prefix}_{key.upper()}", value)

    return fields


@router.post("/documents/form26as")
async def upload_form26as(email: str, file: UploadFile = File(...)):
    document_name = "Form 26AS"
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
    data = extract_form26as_data(page_texts)
    if data["form_name"] is None or data["pan"] is None:
        raise HTTPException(
            status_code=422,
            detail="The PDF does not contain recognizable Form 26AS header details.",
        )

    flattened_fields = flatten_form26as_fields(data)
    fields_by_page = [flattened_fields, *[[] for _ in page_texts[1:]]]
    result = persist_uploaded_document(
        normalized_email,
        filename,
        contents,
        "FORM_26AS",
        document_name,
        page_texts,
        fields_by_page,
    )
    result["data"] = data
    return result
