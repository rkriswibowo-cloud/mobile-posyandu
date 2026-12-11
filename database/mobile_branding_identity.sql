ALTER TABLE mobile_branding
    MODIFY logo MEDIUMBLOB NULL,
    MODIFY mime_type VARCHAR(16) NULL,
    MODIFY revision CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NULL,
    ADD COLUMN app_name VARCHAR(60) NOT NULL DEFAULT 'Smart Posyandu',
    ADD COLUMN developed_by VARCHAR(80) NULL,
    ADD COLUMN used_by VARCHAR(80) NULL;
