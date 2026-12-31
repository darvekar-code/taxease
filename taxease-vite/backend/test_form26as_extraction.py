import asyncio
import os
import unittest
from contextlib import contextmanager
from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory

os.environ["DATABASE_URL"] = "sqlite://"

from fastapi import UploadFile

import document_service
import form26as
from main import app

FORM26AS_PAGES = [
    """
    Form 26AS
    Permanent Account Number (PAN) AMKPP1500C
    Current Status of PAN Active
    Financial Year 2017-18
    Assessment Year 2018-19
    PART A - Details of Tax Deducted at Source
    1 STATE BANK OF INDIA MUMS86158C 23277.00 2330.00 2330.00
    1 194A 31-Mar-2018 F 30-May-2018 - 6779.00 678.00 678.00
    2 194A 31-Mar-2018 F 30-May-2018 - 3406.00 341.00 341.00
    3 194A 31-Mar-2018 F 30-May-2018 - 4951.00 496.00 496.00
    4 194A 07-Nov-2017 F 06-Feb-2018 - 5609.00 561.00 561.00
    5 194A 26-Jun-2017 F 17-Aug-2017 - 2532.00 254.00 254.00
    2 ZILLA PARISHAD HIGH SCHOOL RANASTHALAM VPNZ01362E 413226.00 126183.00 126183.00
    1 192 31-Mar-2018 F 13-Jun-2018 - 105856.00 66183.00 66183.00
    2 192 28-Feb-2018 F 13-Jun-2018 - 105856.00 20000.00 20000.00
    3 192 31-Jan-2018 F 13-Jun-2018 - 105856.00 20000.00 20000.00
    4 192 30-Sep-2017 F 28-Jan-2018 - 95658.00 20000.00 20000.00
    PART A1 - Details of Tax Deducted at Source for 15G / 15H
    1 SHRIRAM TRANSPORT FINANCE COM LTD CHES00900E 6143.40 0.00 0.00
    1 194A 31-Mar-2018 29-May-2018 - 3149.37 0.00 0.00
    2 194A 24-May-2017 01-Aug-2017 - 2994.03 0.00 0.00
    PART A2 - Details of Tax Deducted at Source on Sale of Property
    No Transactions Present
    PART B - Details of Tax Collected at Source
    1 SHOULD NOT BE INCLUDED TANX00000X 100.00 10.00 10.00
    """,
    """
    Assessee PAN: AMKPP1500C Assessment Year: 2018-19
    """,
]


class FakeResult:
    def __init__(self, value):
        self.value = value

    def scalar_one_or_none(self):
        return self.value

    def scalar_one(self):
        return self.value


class FakeConnection:
    def __init__(self):
        self.calls = []
        self.page_id = 100
        self.field_id = 200

    def execute(self, statement, params):
        sql = str(statement)
        self.calls.append((sql, params))
        if "SELECT taxpayer_id" in sql:
            return FakeResult(7)
        if "SELECT return_id" in sql:
            return FakeResult(8)
        if "INSERT INTO document (" in sql:
            return FakeResult(41)
        if "INSERT INTO document_page" in sql:
            self.page_id += 1
            return FakeResult(self.page_id)
        if "INSERT INTO extracted_field" in sql:
            self.field_id += 1
            return FakeResult(self.field_id)
        raise AssertionError(f"Unexpected SQL statement: {sql}")


class FakeEngine:
    def __init__(self):
        self.connection = FakeConnection()

    @contextmanager
    def begin(self):
        yield self.connection


class Form26ASExtractionTests(unittest.TestCase):
    def test_extracts_form_header_and_each_deductor_summary_row(self):
        data = form26as.extract_form26as_data(FORM26AS_PAGES)

        self.assertEqual(
            {
                "form_name": "Form 26AS",
                "pan": "AMKPP1500C",
                "pan_status": "Active",
                "financial_year": "2017-18",
                "assessment_year": "2018-19",
            },
            {key: data[key] for key in (
                "form_name",
                "pan",
                "pan_status",
                "financial_year",
                "assessment_year",
            )},
        )
        self.assertEqual(
            [
                "STATE BANK OF INDIA",
                "ZILLA PARISHAD HIGH SCHOOL RANASTHALAM",
                "SHRIRAM TRANSPORT FINANCE COM LTD",
            ],
            [deductor["name"] for deductor in data["deductors"]],
        )
        self.assertEqual(
            ["MUMS86158C", "VPNZ01362E", "CHES00900E"],
            [deductor["tan"] for deductor in data["deductors"]],
        )
        self.assertEqual(
            ["23277.00", "413226.00", "6143.40"],
            [deductor["total_amount_credited"] for deductor in data["deductors"]],
        )
        self.assertEqual(
            ["2330.00", "126183.00", "0.00"],
            [deductor["total_tax_deducted"] for deductor in data["deductors"]],
        )
        self.assertEqual(
            ["2330.00", "126183.00", "0.00"],
            [deductor["total_tds_deposited"] for deductor in data["deductors"]],
        )
        self.assertTrue(
            all("transactions" not in deductor for deductor in data["deductors"])
        )

    def test_flattens_only_deductor_summary_rows_for_database_storage(self):
        fields = form26as.flatten_form26as_fields(
            form26as.extract_form26as_data(FORM26AS_PAGES)
        )

        field_names = {field_name for field_name, _, _ in fields}
        self.assertIn("PAN", field_names)
        self.assertIn(
            "PART_A_DEDUCTOR_02_TOTAL_TDS_DEPOSITED",
            field_names,
        )
        self.assertFalse(any("TRANSACTION" in name for name in field_names))
        self.assertIn("FORM_NAME", field_names)

    def test_normalizes_reviewed_form26as_pan_and_amount_values(self):
        self.assertEqual(
            "AMKPP1500C",
            document_service.normalize_extracted_value("PAN", " amkpp1500c "),
        )
        self.assertEqual(
            "1250.00",
            document_service.normalize_extracted_value(
                "PART_A_DEDUCTOR_01_TOTAL_AMOUNT_CREDITED",
                "1,250.00",
            ),
        )

    def test_upload_endpoint_persists_form26as_header_and_deductor_summaries(self):
        original_engine = document_service.engine
        original_backend_dir = document_service.BACKEND_DIR
        original_upload_dir = document_service.UPLOAD_DIR
        original_page_extractor = form26as.extract_pdf_page_texts
        fake_engine = FakeEngine()

        with TemporaryDirectory() as temp_dir:
            document_service.engine = fake_engine
            document_service.BACKEND_DIR = Path(temp_dir)
            document_service.UPLOAD_DIR = document_service.BACKEND_DIR / "uploads"
            form26as.extract_pdf_page_texts = (
                lambda contents, document_name: FORM26AS_PAGES
            )
            try:
                result = asyncio.run(
                    form26as.upload_form26as(
                        email="demo@example.com",
                        file=UploadFile(
                            filename="statement.pdf",
                            file=BytesIO(b"%PDF-test"),
                        ),
                    )
                )
            finally:
                document_service.engine = original_engine
                document_service.BACKEND_DIR = original_backend_dir
                document_service.UPLOAD_DIR = original_upload_dir
                form26as.extract_pdf_page_texts = original_page_extractor

            self.assertEqual("FORM_26AS", result["document_type"])
            self.assertEqual("AMKPP1500C", result["data"]["pan"])
            self.assertEqual(3, len(result["data"]["deductors"]))
            self.assertTrue(
                all(
                    "transactions" not in deductor
                    for deductor in result["data"]["deductors"]
                )
            )
            document_insert = next(
                params
                for sql, params in fake_engine.connection.calls
                if "INSERT INTO document (" in sql
            )
            self.assertEqual("FORM_26AS", document_insert["document_type"])
            self.assertEqual(
                len(result["extracted_fields"]),
                sum(
                    1
                    for sql, _ in fake_engine.connection.calls
                    if "INSERT INTO extracted_field" in sql
                ),
            )
            self.assertEqual(1, len(list(Path(temp_dir, "uploads").glob("*.pdf"))))

    def test_application_registers_each_router(self):
        routes = set(app.openapi()["paths"])

        self.assertIn("/documents/form16", routes)
        self.assertIn("/documents/form26as", routes)
        self.assertIn("/documents/{document_id}/extracted-fields", routes)


if __name__ == "__main__":
    unittest.main()
