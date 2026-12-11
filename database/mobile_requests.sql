ALTER TABLE pemeriksaan_balita
    ADD COLUMN mobile_request_key CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NULL,
    ADD UNIQUE KEY uq_mobile_request_key (mobile_request_key);
