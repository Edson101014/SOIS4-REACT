ALTER TABLE users
    CHANGE COLUMN email legacy_email VARCHAR(254) COLLATE utf8mb4_bin NULL,
    ADD COLUMN employee_code VARCHAR(32) CHARACTER SET ascii COLLATE ascii_bin NULL;

UPDATE users
SET employee_code = CONCAT('EMP-', LPAD(id, GREATEST(6, CHAR_LENGTH(id)), '0'))
WHERE employee_code IS NULL;

ALTER TABLE users
    MODIFY COLUMN employee_code VARCHAR(32) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    ADD UNIQUE KEY users_employee_code_unique (employee_code);

ALTER TABLE auth_sessions
    ADD COLUMN brand ENUM('SONY/GMA', 'JBL', 'YAMAHA', 'BEKO') NULL;
