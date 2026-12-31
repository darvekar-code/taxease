import os
import unittest
from contextlib import contextmanager

os.environ["DATABASE_URL"] = "sqlite://"

from fastapi import HTTPException

import document_routes
from schemas import ExtractionReview, ReviewedField


class FakeResult:
    def __init__(self, row=None):
        self.row = row

    def mappings(self):
        return self

    def one_or_none(self):
        return self.row


class FakeConnection:
    def __init__(self, row):
        self.row = row
        self.calls = []

    def execute(self, statement, params):
        sql = str(statement)
        self.calls.append((sql, params))
        if sql.lstrip().startswith("SELECT"):
            return FakeResult(self.row)
        return FakeResult()


class FakeEngine:
    def __init__(self, connection):
        self.connection = connection

    @contextmanager
    def begin(self):
        yield self.connection


class SaveExtractionReviewTests(unittest.TestCase):
    def setUp(self):
        self.original_engine = document_routes.engine
        self.connection = FakeConnection(
            {
                "field_name": "GROSS_SALARY",
                "field_value": "1,200,000",
                "return_id": 9,
            }
        )
        document_routes.engine = FakeEngine(self.connection)

    def tearDown(self):
        document_routes.engine = self.original_engine

    def test_saves_corrected_value_and_audit_record(self):
        result = document_routes.save_extraction_review(
            23,
            ExtractionReview(
                fields=[
                    ReviewedField(field_id=7, value="1,250,000"),
                ]
            ),
        )

        self.assertEqual(result, {"updated_fields": 1})
        update = next(
            params
            for sql, params in self.connection.calls
            if "UPDATE extracted_field" in sql
        )
        self.assertEqual(update["field_value"], "1,250,000")
        self.assertEqual(update["normalized_value"], "1250000")
        audit = next(
            params
            for sql, params in self.connection.calls
            if "INSERT INTO review_action" in sql
        )
        self.assertEqual(audit["original_value"], "1,200,000")
        self.assertEqual(audit["corrected_value"], "1,250,000")

    def test_rejects_field_not_belonging_to_document(self):
        self.connection.row = None

        with self.assertRaises(HTTPException) as error:
            document_routes.save_extraction_review(
                23,
                ExtractionReview(
                    fields=[ReviewedField(field_id=7, value="1,250,000")]
                ),
            )

        self.assertEqual(error.exception.status_code, 404)
        self.assertFalse(
            any("UPDATE extracted_field" in sql for sql, _ in self.connection.calls)
        )


if __name__ == "__main__":
    unittest.main()
