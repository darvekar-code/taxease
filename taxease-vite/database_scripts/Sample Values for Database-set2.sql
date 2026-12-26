
DO $$
DECLARE
    sample RECORD;

    v_taxpayer_id BIGINT;
    v_return_id BIGINT;
    v_document_id BIGINT;
    v_page_id BIGINT;
    v_field_tds_id BIGINT;
    v_field_interest_id BIGINT;
    v_field_salary_id BIGINT;
    v_reconciliation_id BIGINT;
    v_computation_id BIGINT;

    v_form16_tds NUMERIC;
    v_26as_tds NUMERIC;
BEGIN

    FOR sample IN
        SELECT *
        FROM (VALUES
            (
                'Jay Darvekar',
                'jay.darvekar.demo@example.com',
                '9000000011',
                950000::NUMERIC,
                48000::NUMERIC,
                46000::NUMERIC,
                15000::NUMERIC,
                'ABC Technologies Pvt Ltd'
            ),
            (
                'Varad Bodhankar',
                'varad.bodhankar.demo@example.com',
                '9000000012',
                1100000::NUMERIC,
                55000::NUMERIC,
                55000::NUMERIC,
                18000::NUMERIC,
                'Tech Solutions Pvt Ltd'
            ),
            (
                'Saloni Akade Patil',
                'saloni.patil.demo@example.com',
                '9000000013',
                1250000::NUMERIC,
                62000::NUMERIC,
                60000::NUMERIC,
                22000::NUMERIC,
                'Global Infotech Ltd'
            )
        ) AS data(
            full_name, email, mobile,
            salary, form16_tds, ais_tds,
            interest_income, employer
        )
    LOOP

        -- Avoid duplicate users if the script is executed again
        IF EXISTS (
            SELECT 1 FROM taxpayer
            WHERE email = sample.email
        ) THEN
            RAISE NOTICE 'Skipping existing user: %', sample.email;
            CONTINUE;
        END IF;

        v_form16_tds := sample.form16_tds;
        v_26as_tds := sample.ais_tds;

        -- 1. TAXPAYER
        INSERT INTO taxpayer (
            full_name,
            pan_encrypted,
            pan_fingerprint,
            email,
            mobile,
            password_hash
        )
        VALUES (
            sample.full_name,
            'SYNTHETIC_ENCRYPTED_PAN_DEMO',
            REPEAT(MD5(sample.email), 2),
            sample.email,
            sample.mobile,
            'DEMO_HASH_NOT_VALID_FOR_LOGIN'
        )
        RETURNING taxpayer_id INTO v_taxpayer_id;


        -- 2. TAX_RETURN
        INSERT INTO tax_return (
            taxpayer_id,
            assessment_year,
            financial_year,
            return_type,
            return_status
        )
        VALUES (
            v_taxpayer_id,
            '2026-27',
            '2025-26',
            'ITR-2',
            'REVIEW_REQUIRED'
        )
        RETURNING return_id INTO v_return_id;


        -- 3. DOCUMENTS AND DOCUMENT PAGES
        -- Form 16
        INSERT INTO document (
            return_id, document_type, file_name,
            file_path, file_hash, processing_status
        )
        VALUES (
            v_return_id, 'FORM_16',
            'Form16_' || v_taxpayer_id || '.pdf',
            '/demo/' || v_taxpayer_id || '/form16.pdf',
            MD5(sample.email || 'form16'),
            'PROCESSED'
        )
        RETURNING document_id INTO v_document_id;

        INSERT INTO document_page (
            document_id, page_number, extracted_text, page_status
        )
        VALUES (
            v_document_id, 1,
            'Synthetic Form 16 salary and TDS information.',
            'PROCESSED'
        )
        RETURNING page_id INTO v_page_id;

        -- Salary field
        INSERT INTO extracted_field (
            page_id, field_name, field_value,
            normalized_value, confidence_score,
            bounding_box, extraction_method
        )
        VALUES (
            v_page_id, 'GROSS_SALARY',
            sample.salary::TEXT,
            sample.salary::TEXT,
            0.98, '{"x":100,"y":120,"width":200,"height":30}'::JSONB,
            'OCR'
        )
        RETURNING field_id INTO v_field_salary_id;

        -- Employer field
        INSERT INTO extracted_field (
            page_id, field_name, field_value,
            normalized_value, confidence_score,
            bounding_box, extraction_method
        )
        VALUES (
            v_page_id, 'EMPLOYER_NAME',
            sample.employer,
            sample.employer,
            0.97, '{"x":100,"y":160,"width":250,"height":30}'::JSONB,
            'OCR'
        );

        -- Form 16 TDS field
        INSERT INTO extracted_field (
            page_id, field_name, field_value,
            normalized_value, confidence_score,
            bounding_box, extraction_method
        )
        VALUES (
            v_page_id, 'TDS_AMOUNT',
            v_form16_tds::TEXT,
            v_form16_tds::TEXT,
            0.96, '{"x":100,"y":200,"width":200,"height":30}'::JSONB,
            'OCR'
        )
        RETURNING field_id INTO v_field_tds_id;


        -- AIS
        INSERT INTO document (
            return_id, document_type, file_name,
            file_path, file_hash, processing_status
        )
        VALUES (
            v_return_id, 'AIS',
            'AIS_' || v_taxpayer_id || '.pdf',
            '/demo/' || v_taxpayer_id || '/ais.pdf',
            MD5(sample.email || 'ais'),
            'PROCESSED'
        )
        RETURNING document_id INTO v_document_id;

        INSERT INTO document_page (
            document_id, page_number, extracted_text, page_status
        )
        VALUES (
            v_document_id, 1,
            'Synthetic AIS interest and TDS information.',
            'PROCESSED'
        )
        RETURNING page_id INTO v_page_id;

        INSERT INTO extracted_field (
            page_id, field_name, field_value,
            normalized_value, confidence_score,
            bounding_box, extraction_method
        )
        VALUES (
            v_page_id, 'INTEREST_INCOME',
            sample.interest_income::TEXT,
            sample.interest_income::TEXT,
            0.95, '{"x":100,"y":120,"width":200,"height":30}'::JSONB,
            'OCR'
        )
        RETURNING field_id INTO v_field_interest_id;

        INSERT INTO extracted_field (
            page_id, field_name, field_value,
            normalized_value, confidence_score,
            bounding_box, extraction_method
        )
        VALUES (
            v_page_id, 'AIS_TDS_AMOUNT',
            v_26as_tds::TEXT,
            v_26as_tds::TEXT,
            0.95, '{"x":100,"y":160,"width":200,"height":30}'::JSONB,
            'OCR'
        );


        -- Form 26AS
        INSERT INTO document (
            return_id, document_type, file_name,
            file_path, file_hash, processing_status
        )
        VALUES (
            v_return_id, 'FORM_26AS',
            'Form26AS_' || v_taxpayer_id || '.pdf',
            '/demo/' || v_taxpayer_id || '/form26as.pdf',
            MD5(sample.email || '26as'),
            'PROCESSED'
        )
        RETURNING document_id INTO v_document_id;

        INSERT INTO document_page (
            document_id, page_number, extracted_text, page_status
        )
        VALUES (
            v_document_id, 1,
            'Synthetic Form 26AS tax credit information.',
            'PROCESSED'
        );


        -- 4. VALIDATION ISSUE
        INSERT INTO validation_issue (
            return_id, field_id, issue_type,
            description, severity, issue_status
        )
        VALUES (
            v_return_id,
            v_field_tds_id,
            'TDS_MISMATCH',
            'Form 16 TDS and AIS TDS values require reconciliation.',
            'WARNING',
            'OPEN'
        );


        -- 5. RECONCILIATION CHECK
        INSERT INTO reconciliation_check (
            return_id, check_type, result_status,
            description, checked_at
        )
        VALUES (
            v_return_id,
            'TDS_RECONCILIATION',
            CASE
                WHEN v_form16_tds = v_26as_tds THEN 'MATCH'
                ELSE 'MISMATCH'
            END,
            'Comparison of Form 16 and AIS TDS values.',
            CURRENT_TIMESTAMP
        )
        RETURNING reconciliation_id INTO v_reconciliation_id;


        -- 6. RECONCILIATION ITEMS
        INSERT INTO reconciliation_item (
            reconciliation_id, field_id, compared_value
        )
        VALUES
        (
            v_reconciliation_id,
            v_field_tds_id,
            v_form16_tds::TEXT
        ),
        (
            v_reconciliation_id,
            v_field_interest_id,
            sample.interest_income::TEXT
        );


        -- 7. REVIEW ACTION
        INSERT INTO review_action (
            return_id, field_id, original_value,
            corrected_value, reviewed_by, reviewed_at
        )
        VALUES (
            v_return_id,
            v_field_tds_id,
            v_form16_tds::TEXT,
            v_form16_tds::TEXT,
            'DEMO_REVIEWER',
            CURRENT_TIMESTAMP
        );


        -- 8. TAX COMPUTATION (ILLUSTRATIVE ONLY)
        INSERT INTO tax_computation (
            return_id, tax_regime, taxable_income,
            calculated_tax, tds_amount, final_tax_payable
        )
        VALUES
        (
            v_return_id, 'OLD',
            sample.salary + sample.interest_income,
            50000, v_form16_tds, 2000
        ),
        (
            v_return_id, 'NEW',
            sample.salary + sample.interest_income,
            42000, v_form16_tds, 0
        );


        -- 9. OUTPUT ARTIFACTS
        INSERT INTO output_artifact (
            return_id, output_type, file_path, generation_status
        )
        VALUES
        (
            v_return_id, 'JSON',
            '/demo/' || v_taxpayer_id || '/itr_output.json',
            'GENERATED'
        ),
        (
            v_return_id, 'PDF',
            '/demo/' || v_taxpayer_id || '/tax_summary.pdf',
            'GENERATED'
        );


        -- 10. AUDIT LOG
        INSERT INTO audit_log (
            return_id, action, entity_name,
            entity_id, performed_by
        )
        VALUES
        (
            v_return_id, 'USER_CREATED',
            'TAXPAYER', v_taxpayer_id, 'SYSTEM'
        ),
        (
            v_return_id, 'RETURN_CREATED',
            'TAX_RETURN', v_return_id, 'SYSTEM'
        ),
        (
            v_return_id, 'DOCUMENTS_PROCESSED',
            'DOCUMENT', v_return_id, 'SYSTEM'
        );

        RAISE NOTICE 'Successfully inserted: %', sample.full_name;

    END LOOP;

END $$;
