BEGIN;

TRUNCATE TABLE
    audit_log,
    output_artifact,
    tax_computation,
    review_action,
    reconciliation_item,
    reconciliation_check,
    validation_issue,
    extracted_field,
    document_page,
    document,
    tax_return,
    taxpayer
RESTART IDENTITY CASCADE;

COMMIT;
