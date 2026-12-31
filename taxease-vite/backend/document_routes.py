import logging

from fastapi import APIRouter, HTTPException
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from db import engine
from document_service import normalize_extracted_value
from schemas import ExtractionReview

logger = logging.getLogger(__name__)
router = APIRouter()


@router.get("/taxpayers")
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


@router.get("/document")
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


@router.get("/documents/{document_id}/extracted-fields")
def get_document_extracted_fields(document_id: int):
    try:
        with engine.connect() as connection:
            result = connection.execute(
                text("""
                    SELECT
                        extracted_field.field_id,
                        extracted_field.field_name,
                        extracted_field.field_value,
                        extracted_field.extraction_method,
                        document_page.document_id
                    FROM extracted_field
                    JOIN document_page
                        ON document_page.page_id = extracted_field.page_id
                    JOIN document
                        ON document.document_id = document_page.document_id
                    WHERE document.document_id = :document_id
                      AND document.document_type IN ('FORM_16', 'FORM_26AS')
                    ORDER BY extracted_field.field_id
                """),
                {"document_id": document_id},
            )
            return [dict(row._mapping) for row in result]
    except SQLAlchemyError as error:
        logger.exception("Could not retrieve extracted document fields")
        raise HTTPException(
            status_code=503,
            detail="Could not retrieve the extracted document fields.",
        ) from error


@router.put("/documents/{document_id}/extracted-fields/review")
def save_extraction_review(document_id: int, review: ExtractionReview):
    if not review.fields:
        raise HTTPException(status_code=422, detail="No extracted fields were provided.")
    field_ids = [field.field_id for field in review.fields]
    if len(field_ids) != len(set(field_ids)):
        raise HTTPException(
            status_code=422,
            detail="Each extracted field may only be submitted once.",
        )

    try:
        with engine.begin() as connection:
            for reviewed_field in review.fields:
                row = connection.execute(
                    text("""
                        SELECT
                            extracted_field.field_name,
                            extracted_field.field_value,
                            tax_return.return_id
                        FROM extracted_field
                        JOIN document_page
                            ON document_page.page_id = extracted_field.page_id
                        JOIN document
                            ON document.document_id = document_page.document_id
                        JOIN tax_return
                            ON tax_return.return_id = document.return_id
                        WHERE extracted_field.field_id = :field_id
                          AND document.document_id = :document_id
                          AND document.document_type IN ('FORM_16', 'FORM_26AS')
                        FOR UPDATE OF extracted_field
                    """),
                    {
                        "field_id": reviewed_field.field_id,
                        "document_id": document_id,
                    },
                ).mappings().one_or_none()
                if row is None:
                    raise HTTPException(
                        status_code=404,
                        detail="An extracted field was not found for this document.",
                    )

                corrected_value = reviewed_field.value.strip()
                normalized_value = normalize_extracted_value(
                    row["field_name"],
                    corrected_value,
                )
                connection.execute(
                    text("""
                        UPDATE extracted_field
                        SET field_value = :field_value,
                            normalized_value = :normalized_value,
                            extraction_method = 'MANUAL'
                        WHERE field_id = :field_id
                    """),
                    {
                        "field_id": reviewed_field.field_id,
                        "field_value": corrected_value,
                        "normalized_value": normalized_value,
                    },
                )

                if row["field_value"] != corrected_value:
                    connection.execute(
                        text("""
                            INSERT INTO review_action (
                                return_id, field_id, original_value, corrected_value
                            )
                            VALUES (
                                :return_id, :field_id, :original_value, :corrected_value
                            )
                        """),
                        {
                            "return_id": row["return_id"],
                            "field_id": reviewed_field.field_id,
                            "original_value": row["field_value"],
                            "corrected_value": corrected_value,
                        },
                    )
    except SQLAlchemyError as error:
        logger.exception("Could not save extracted-field review")
        raise HTTPException(
            status_code=503,
            detail="Could not save the review to the database.",
        ) from error

    return {"updated_fields": len(review.fields)}
