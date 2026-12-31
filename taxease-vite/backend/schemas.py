from pydantic import BaseModel


class ReviewedField(BaseModel):
    field_id: int
    value: str


class ExtractionReview(BaseModel):
    fields: list[ReviewedField]
