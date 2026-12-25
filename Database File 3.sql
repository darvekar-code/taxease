
BEGIN;

DO $$
DECLARE
    v_taxpayer_id BIGINT;
    v_return_id BIGINT;

    v_form16_id BIGINT;
    v_ais_id BIGINT;
    v_26as_id BIGINT;

    v_page1 BIGINT;
    v_page2 BIGINT;
    v_page3 BIGINT;
    v_page4 BIGINT;

    v_pan_field BIGINT;
    v_salary_field BIGINT;
    v_tds_field BIGINT;
    v_employer_field BIGINT;
    v_interest_field BIGINT;
    v_ais_tds_field BIGINT;
    v_ais_interest_field BIGINT;
    v_26as_tds_field BIGINT;
    v_cg_field BIGINT;
    v_deduction_field BIGINT;

    v_recon1 BIGINT;
    v_recon2 BIGINT;
BEGIN

-- =====================================================
-- 1. TAXPAYER
-- =====================================================

INSERT INTO taxpayer
(full_name, pan_encrypted, email, mobile, password_hash)
VALUES
(
    'Rahul Sharma',
    'SYNTHETIC_ENCRYPTED_PAN_DEMO',
    'rahul.demo@example.com',
    '9000000001',
    'DEMO_HASH_NOT_VALID_FOR_LOGIN'
)
RETURNING taxpayer_id INTO v_taxpayer_id;


-- =====================================================
-- 2. TAX_RETURN
-- =====================================================

INSERT INTO tax_return
(
    taxpayer_id,
    assessment_year,
    financial_year,
    return_type,
    return_status
)
VALUES
(
    v_taxpayer_id,
    '2026-27',
    '2025-26',
    'ITR-2',
    'REVIEW_REQUIRED'
)
RETURNING return_id INTO v_return_id;


-- =====================================================
-- 3. DOCUMENTS
-- =====================================================

INSERT INTO document
(return_id, document_type, file_name, file_path,
 file_hash, processing_status)
VALUES
(
    v_return_id,
    'FORM_16',
    'Rahul_Form16.pdf',
    'uploads/demo/Rahul_Form16.pdf',
    NULL,
    'PROCESSED'
)
RETURNING document_id INTO v_form16_id;


INSERT INTO document
(return_id, document_type, file_name, file_path,
 file_hash, processing_status)
VALUES
(
    v_return_id,
    'AIS',
    'Rahul_AIS.pdf',
    'uploads/demo/Rahul_AIS.pdf',
    NULL,
    'PROCESSED'
)
RETURNING document_id INTO v_ais_id;


INSERT INTO document
(return_id, document_type, file_name, file_path,
 file_hash, processing_status)
VALUES
(
    v_return_id,
    'FORM_26AS',
    'Rahul_Form26AS.pdf',
    'uploads/demo/Rahul_Form26AS.pdf',
    NULL,
    'PROCESSED'
)
RETURNING document_id INTO v_26as_id;


-- =====================================================
-- 4. DOCUMENT PAGES
-- =====================================================

INSERT INTO document_page
(document_id, page_number, extracted_text, page_status)
VALUES
(
    v_form16_id,
    1,
    'Employee details, PAN, employer and salary details.',
    'PROCESSED'
)
RETURNING page_id INTO v_page1;


INSERT INTO document_page
(document_id, page_number, extracted_text, page_status)
VALUES
(
    v_form16_id,
    2,
    'Deductions and TDS details.',
    'PROCESSED'
)
RETURNING page_id INTO v_page2;


INSERT INTO document_page
(document_id, page_number, extracted_text, page_status)
VALUES
(
    v_ais_id,
    1,
    'Annual Information Statement with interest and TDS information.',
    'PROCESSED'
)
RETURNING page_id INTO v_page3;


INSERT INTO document_page
(document_id, page_number, extracted_text, page_status)
VALUES
(
    v_26as_id,
    1,
    'Tax credit statement containing TDS information.',
    'PROCESSED'
)
RETURNING page_id INTO v_page4;


-- =====================================================
-- 5. EXTRACTED FIELDS
-- =====================================================

INSERT INTO extracted_field
(page_id, field_name, field_value, normalized_value,
 confidence_score, bounding_box, extraction_method)
VALUES
(
    v_page1,
    'PAN',
    'ABCDE1234F',
    'ABCDE1234F',
    0.9900,
    '{"x":100,"y":120,"width":150,"height":25}',
    'LAYOUTLM'
)
RETURNING field_id INTO v_pan_field;


INSERT INTO extracted_field
(page_id, field_name, field_value, normalized_value,
 confidence_score, bounding_box, extraction_method)
VALUES
(
    v_page1,
    'GROSS_SALARY',
    '800000',
    '800000',
    0.9800,
    '{"x":120,"y":250,"width":180,"height":25}',
    'RULE_BASED'
)
RETURNING field_id INTO v_salary_field;


INSERT INTO extracted_field
(page_id, field_name, field_value, normalized_value,
 confidence_score, bounding_box, extraction_method)
VALUES
(
    v_page2,
    'TDS',
    '40000',
    '40000',
    0.9600,
    '{"x":140,"y":300,"width":130,"height":25}',
    'OCR'
)
RETURNING field_id INTO v_tds_field;


INSERT INTO extracted_field
(page_id, field_name, field_value, normalized_value,
 confidence_score, bounding_box, extraction_method)
VALUES
(
    v_page1,
    'EMPLOYER_NAME',
    'ABC Technologies Pvt Ltd',
    'ABC Technologies Pvt Ltd',
    0.9900,
    '{"x":100,"y":180,"width":250,"height":25}',
    'LLM'
)
RETURNING field_id INTO v_employer_field;


INSERT INTO extracted_field
(page_id, field_name, field_value, normalized_value,
 confidence_score, extraction_method)
VALUES
(
    v_page3,
    'INTEREST_INCOME',
    '12000',
    '12000',
    0.9500,
    'OCR'
)
RETURNING field_id INTO v_interest_field;


INSERT INTO extracted_field
(page_id, field_name, field_value, normalized_value,
 confidence_score, extraction_method)
VALUES
(
    v_page3,
    'TDS',
    '38000',
    '38000',
    0.9800,
    'RULE_BASED'
)
RETURNING field_id INTO v_ais_tds_field;


INSERT INTO extracted_field
(page_id, field_name, field_value, normalized_value,
 confidence_score, extraction_method)
VALUES
(
    v_page3,
    'INTEREST_INCOME',
    '12000',
    '12000',
    0.9700,
    'LLM'
)
RETURNING field_id INTO v_ais_interest_field;


INSERT INTO extracted_field
(page_id, field_name, field_value, normalized_value,
 confidence_score, extraction_method)
VALUES
(
    v_page4,
    'TDS',
    '40000',
    '40000',
    0.9900,
    'OCR'
)
RETURNING field_id INTO v_26as_tds_field;


INSERT INTO extracted_field
(page_id, field_name, field_value, normalized_value,
 confidence_score, extraction_method)
VALUES
(
    v_page3,
    'CAPITAL_GAINS',
    '0',
    '0',
    0.9000,
    'RULE_BASED'
)
RETURNING field_id INTO v_cg_field;


INSERT INTO extracted_field
(page_id, field_name, field_value, normalized_value,
 confidence_score, extraction_method)
VALUES
(
    v_page2,
    'DEDUCTIONS',
    '150000',
    '150000',
    0.9500,
    'RULE_BASED'
)
RETURNING field_id INTO v_deduction_field;


-- =====================================================
-- 6. VALIDATION ISSUES
-- =====================================================

INSERT INTO validation_issue
(return_id, field_id, issue_type, description,
 severity, issue_status)
VALUES
(
    v_return_id,
    v_tds_field,
    'TDS_MISMATCH',
    'Form 16 TDS differs from AIS TDS by Rs. 2,000.',
    'WARNING',
    'OPEN'
);


INSERT INTO validation_issue
(return_id, field_id, issue_type, description,
 severity, issue_status)
VALUES
(
    v_return_id,
    v_pan_field,
    'PAN_FORMAT',
    'PAN format check completed successfully.',
    'LOW',
    'RESOLVED'
);


-- =====================================================
-- 7. RECONCILIATION CHECKS
-- =====================================================

INSERT INTO reconciliation_check
(return_id, check_type, result_status, description)
VALUES
(
    v_return_id,
    'INTEREST_COMPARISON',
    'MATCH',
    'Interest income of Rs. 12,000 matches between AIS records.'
)
RETURNING reconciliation_id INTO v_recon1;


INSERT INTO reconciliation_check
(return_id, check_type, result_status, description)
VALUES
(
    v_return_id,
    'TDS_COMPARISON',
    'MISMATCH',
    'Form 16 reports Rs. 40,000 while AIS reports Rs. 38,000.'
)
RETURNING reconciliation_id INTO v_recon2;


-- =====================================================
-- 8. RECONCILIATION ITEMS
-- =====================================================

INSERT INTO reconciliation_item
(reconciliation_id, field_id, compared_value)
VALUES
(v_recon1, v_interest_field, '12000'),
(v_recon1, v_ais_interest_field, '12000'),
(v_recon2, v_tds_field, '40000'),
(v_recon2, v_ais_tds_field, '38000');


-- =====================================================
-- 9. HUMAN REVIEW ACTION
-- =====================================================

INSERT INTO review_action
(return_id, field_id, original_value,
 corrected_value, reviewed_by)
VALUES
(
    v_return_id,
    v_tds_field,
    '40000',
    '40000',
    'Demo Reviewer'
);


-- =====================================================
-- 10. TAX COMPUTATIONS
-- Illustrative demo values, not official tax results
-- =====================================================

INSERT INTO tax_computation
(
    return_id,
    tax_regime,
    taxable_income,
    calculated_tax,
    tds_amount,
    final_tax_payable
)
VALUES
(
    v_return_id,
    'OLD',
    650000,
    25000,
    40000,
    0
),
(
    v_return_id,
    'NEW',
    800000,
    30000,
    40000,
    0
);


-- =====================================================
-- 11. OUTPUT ARTIFACTS
-- =====================================================

INSERT INTO output_artifact
(return_id, output_type, file_path, generation_status)
VALUES
(
    v_return_id,
    'JSON',
    'outputs/demo/rahul_itr2.json',
    'GENERATED'
),
(
    v_return_id,
    'PDF',
    'outputs/demo/rahul_tax_summary.pdf',
    'GENERATED'
);


-- =====================================================
-- 12. AUDIT LOG
-- =====================================================

INSERT INTO audit_log
(return_id, action, entity_name, entity_id, performed_by)
VALUES
(
    v_return_id,
    'DOCUMENT_UPLOADED',
    'document',
    v_form16_id,
    'Rahul Sharma'
),
(
    v_return_id,
    'DOCUMENT_PROCESSED',
    'document',
    v_form16_id,
    'Document Agent'
),
(
    v_return_id,
    'VALIDATION_COMPLETED',
    'tax_return',
    v_return_id,
    'Validation Agent'
),
(
    v_return_id,
    'RECONCILIATION_COMPLETED',
    'tax_return',
    v_return_id,
    'Reconciliation Agent'
);

END $$;

COMMIT;
