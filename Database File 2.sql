
-- =========================================================
-- TAXEASE AI
-- Database Schema
-- PostgreSQL
-- =========================================================

BEGIN;

-- =========================================================
-- 1. TAXPAYER
-- Stores taxpayer registration and personal information
-- =========================================================

CREATE TABLE IF NOT EXISTS taxpayer (
    taxpayer_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    full_name VARCHAR(150) NOT NULL,
    pan_encrypted TEXT,
    pan_fingerprint CHAR(64) UNIQUE,
    email VARCHAR(255) NOT NULL UNIQUE,
    mobile VARCHAR(20),
    password_hash TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);


-- =========================================================
-- 2. TAX_RETURN
-- Stores taxpayer return information
-- =========================================================

CREATE TABLE IF NOT EXISTS tax_return (
    return_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    taxpayer_id BIGINT NOT NULL,
    assessment_year VARCHAR(9) NOT NULL,
    financial_year VARCHAR(9) NOT NULL,
    return_type VARCHAR(20) NOT NULL DEFAULT 'ITR-2',
    return_status VARCHAR(30) NOT NULL DEFAULT 'DRAFT',
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_return_taxpayer
        FOREIGN KEY (taxpayer_id)
        REFERENCES taxpayer(taxpayer_id)
        ON DELETE CASCADE,

    CONSTRAINT chk_return_type
        CHECK (return_type IN ('ITR-2')),

    CONSTRAINT chk_return_status
        CHECK (return_status IN (
            'DRAFT',
            'PROCESSING',
            'REVIEW_REQUIRED',
            'VALIDATED',
            'COMPLETED',
            'FAILED'
        ))
);


-- =========================================================
-- 3. DOCUMENT
-- Stores uploaded Form 16, AIS, Form 26AS and other documents
-- =========================================================

CREATE TABLE IF NOT EXISTS document (
    document_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    return_id BIGINT NOT NULL,
    document_type VARCHAR(40) NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    file_path TEXT NOT NULL,
    file_hash CHAR(64),
    processing_status VARCHAR(30) NOT NULL DEFAULT 'UPLOADED',
    uploaded_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_document_return
        FOREIGN KEY (return_id)
        REFERENCES tax_return(return_id)
        ON DELETE CASCADE,

    CONSTRAINT chk_document_type
        CHECK (document_type IN (
            'FORM_16',
            'AIS',
            'FORM_26AS',
            'CAPITAL_GAINS',
            'OTHER'
        )),

    CONSTRAINT chk_document_status
        CHECK (processing_status IN (
            'UPLOADED',
            'PROCESSING',
            'PROCESSED',
            'FAILED',
            'REVIEW_REQUIRED'
        ))
);


-- =========================================================
-- 4. DOCUMENT_PAGE
-- Stores individual pages of uploaded documents
-- =========================================================

CREATE TABLE IF NOT EXISTS document_page (
    page_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    document_id BIGINT NOT NULL,
    page_number INTEGER NOT NULL,
    extracted_text TEXT,
    page_status VARCHAR(30) DEFAULT 'PENDING',

    CONSTRAINT fk_page_document
        FOREIGN KEY (document_id)
        REFERENCES document(document_id)
        ON DELETE CASCADE,

    CONSTRAINT uq_document_page
        UNIQUE (document_id, page_number),

    CONSTRAINT chk_page_number
        CHECK (page_number > 0)
);


-- =========================================================
-- 5. EXTRACTED_FIELD
-- Stores fields extracted from document pages
-- =========================================================

CREATE TABLE IF NOT EXISTS extracted_field (
    field_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    page_id BIGINT NOT NULL,
    field_name VARCHAR(100) NOT NULL,
    field_value TEXT,
    normalized_value TEXT,
    confidence_score NUMERIC(5,4),
    bounding_box JSONB,
    extraction_method VARCHAR(40),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_field_page
        FOREIGN KEY (page_id)
        REFERENCES document_page(page_id)
        ON DELETE CASCADE,

    CONSTRAINT chk_confidence_score
        CHECK (
            confidence_score IS NULL
            OR confidence_score BETWEEN 0 AND 1
        ),

    CONSTRAINT chk_extraction_method
        CHECK (
            extraction_method IS NULL
            OR extraction_method IN (
                'RULE_BASED',
                'OCR',
                'LAYOUTLM',
                'LLM',
                'MANUAL'
            )
        )
);


-- =========================================================
-- 6. VALIDATION_ISSUE
-- Stores validation errors and warnings
-- =========================================================

CREATE TABLE IF NOT EXISTS validation_issue (
    issue_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    return_id BIGINT NOT NULL,
    field_id BIGINT,
    issue_type VARCHAR(50) NOT NULL,
    description TEXT NOT NULL,
    severity VARCHAR(20) NOT NULL DEFAULT 'WARNING',
    issue_status VARCHAR(20) NOT NULL DEFAULT 'OPEN',
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_issue_return
        FOREIGN KEY (return_id)
        REFERENCES tax_return(return_id)
        ON DELETE CASCADE,

    CONSTRAINT fk_issue_field
        FOREIGN KEY (field_id)
        REFERENCES extracted_field(field_id)
        ON DELETE SET NULL,

    CONSTRAINT chk_issue_severity
        CHECK (severity IN ('LOW', 'WARNING', 'HIGH', 'CRITICAL')),

    CONSTRAINT chk_issue_status
        CHECK (issue_status IN (
            'OPEN',
            'RESOLVED',
            'IGNORED'
        ))
);


-- =========================================================
-- 7. RECONCILIATION_CHECK
-- Stores comparisons between different documents
-- =========================================================

CREATE TABLE IF NOT EXISTS reconciliation_check (
    reconciliation_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    return_id BIGINT NOT NULL,
    check_type VARCHAR(100) NOT NULL,
    result_status VARCHAR(30) NOT NULL,
    description TEXT,
    checked_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_reconciliation_return
        FOREIGN KEY (return_id)
        REFERENCES tax_return(return_id)
        ON DELETE CASCADE,

    CONSTRAINT chk_reconciliation_status
        CHECK (result_status IN (
            'MATCH',
            'MISMATCH',
            'PARTIAL_MATCH',
            'REVIEW_REQUIRED',
            'NOT_COMPARABLE'
        ))
);


-- =========================================================
-- 8. RECONCILIATION_ITEM
-- Stores individual fields participating in a comparison
-- Multiple rows can belong to one reconciliation check
-- =========================================================

CREATE TABLE IF NOT EXISTS reconciliation_item (
    item_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    reconciliation_id BIGINT NOT NULL,
    field_id BIGINT NOT NULL,
    compared_value TEXT,

    CONSTRAINT fk_item_reconciliation
        FOREIGN KEY (reconciliation_id)
        REFERENCES reconciliation_check(reconciliation_id)
        ON DELETE CASCADE,

    CONSTRAINT fk_item_field
        FOREIGN KEY (field_id)
        REFERENCES extracted_field(field_id)
        ON DELETE CASCADE,

    CONSTRAINT uq_reconciliation_field
        UNIQUE (reconciliation_id, field_id)
);


-- =========================================================
-- 9. REVIEW_ACTION
-- Stores corrections made during human review
-- =========================================================

CREATE TABLE IF NOT EXISTS review_action (
    review_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    return_id BIGINT NOT NULL,
    field_id BIGINT NOT NULL,
    original_value TEXT,
    corrected_value TEXT,
    reviewed_by VARCHAR(150),
    reviewed_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_review_return
        FOREIGN KEY (return_id)
        REFERENCES tax_return(return_id)
        ON DELETE CASCADE,

    CONSTRAINT fk_review_field
        FOREIGN KEY (field_id)
        REFERENCES extracted_field(field_id)
        ON DELETE CASCADE
);


-- =========================================================
-- 10. TAX_COMPUTATION
-- Stores tax calculations under old and new regimes
-- =========================================================

CREATE TABLE IF NOT EXISTS tax_computation (
    computation_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    return_id BIGINT NOT NULL,
    tax_regime VARCHAR(10) NOT NULL,
    taxable_income NUMERIC(15,2) NOT NULL DEFAULT 0,
    calculated_tax NUMERIC(15,2) NOT NULL DEFAULT 0,
    tds_amount NUMERIC(15,2) NOT NULL DEFAULT 0,
    final_tax_payable NUMERIC(15,2) NOT NULL DEFAULT 0,
    computed_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_computation_return
        FOREIGN KEY (return_id)
        REFERENCES tax_return(return_id)
        ON DELETE CASCADE,

    CONSTRAINT chk_tax_regime
        CHECK (tax_regime IN ('OLD', 'NEW')),

    CONSTRAINT chk_tax_amounts
        CHECK (
            taxable_income >= 0
            AND calculated_tax >= 0
            AND tds_amount >= 0
        )
);


-- =========================================================
-- 11. OUTPUT_ARTIFACT
-- Stores generated JSON and PDF output details
-- =========================================================

CREATE TABLE IF NOT EXISTS output_artifact (
    output_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    return_id BIGINT NOT NULL,
    output_type VARCHAR(20) NOT NULL,
    file_path TEXT NOT NULL,
    generation_status VARCHAR(20) NOT NULL DEFAULT 'GENERATED',
    generated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_output_return
        FOREIGN KEY (return_id)
        REFERENCES tax_return(return_id)
        ON DELETE CASCADE,

    CONSTRAINT chk_output_type
        CHECK (output_type IN ('JSON', 'PDF')),

    CONSTRAINT chk_generation_status
        CHECK (generation_status IN (
            'GENERATED',
            'FAILED',
            'PENDING'
        ))
);


-- =========================================================
-- 12. AUDIT_LOG
-- Stores important system activities
-- =========================================================

CREATE TABLE IF NOT EXISTS audit_log (
    log_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    return_id BIGINT NOT NULL,
    action VARCHAR(100) NOT NULL,
    entity_name VARCHAR(100),
    entity_id BIGINT,
    performed_by VARCHAR(150),
    action_timestamp TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_audit_return
        FOREIGN KEY (return_id)
        REFERENCES tax_return(return_id)
        ON DELETE CASCADE
);


-- =========================================================
-- 13. INDEXES
-- Improve searching and database performance
-- =========================================================

CREATE INDEX IF NOT EXISTS idx_tax_return_taxpayer
    ON tax_return(taxpayer_id);

CREATE INDEX IF NOT EXISTS idx_document_return
    ON document(return_id);

CREATE INDEX IF NOT EXISTS idx_document_page_document
    ON document_page(document_id);

CREATE INDEX IF NOT EXISTS idx_extracted_field_page
    ON extracted_field(page_id);

CREATE INDEX IF NOT EXISTS idx_extracted_field_name
    ON extracted_field(field_name);

CREATE INDEX IF NOT EXISTS idx_validation_return
    ON validation_issue(return_id);

CREATE INDEX IF NOT EXISTS idx_reconciliation_return
    ON reconciliation_check(return_id);

CREATE INDEX IF NOT EXISTS idx_review_return
    ON review_action(return_id);

CREATE INDEX IF NOT EXISTS idx_tax_computation_return
    ON tax_computation(return_id);

CREATE INDEX IF NOT EXISTS idx_output_return
    ON output_artifact(return_id);

CREATE INDEX IF NOT EXISTS idx_audit_return
    ON audit_log(return_id);


COMMIT;

-- =========================================================
-- END OF TAXEASE AI DATABASE SCHEMA
-- =========================================================
