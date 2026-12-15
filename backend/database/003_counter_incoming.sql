ALTER TABLE users ADD COLUMN can_use_counter BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE counter_models (
    brand ENUM('SONY/GMA', 'JBL', 'YAMAHA', 'BEKO') NOT NULL,
    model_no VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    category VARCHAR(80) NOT NULL,
    PRIMARY KEY (brand, model_no)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE incoming_units (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    brand ENUM('SONY/GMA', 'JBL', 'YAMAHA', 'BEKO') NOT NULL,
    created_by INT UNSIGNED NOT NULL,
    submission_key CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    model_no VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    serial_no VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    status_code CHAR(3) CHARACTER SET ascii NOT NULL DEFAULT 'INC',
    open_serial VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin
        GENERATED ALWAYS AS (CASE WHEN status_code = 'INC' THEN serial_no END) STORED,
    warranty_code ENUM('CH', 'UW') NOT NULL,
    details JSON NOT NULL,
    received_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY incoming_submission_unique (created_by, brand, submission_key),
    UNIQUE KEY incoming_open_unit_unique (brand, model_no, open_serial),
    CONSTRAINT incoming_user_fk FOREIGN KEY (created_by) REFERENCES users (id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE incoming_unit_movements (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    incoming_unit_id INT UNSIGNED NOT NULL,
    employee_code VARCHAR(32) CHARACTER SET ascii NOT NULL,
    status_code CHAR(3) CHARACTER SET ascii NOT NULL,
    location_code CHAR(3) CHARACTER SET ascii NOT NULL,
    moved_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY incoming_unit_movements_unit (incoming_unit_id),
    CONSTRAINT movements_incoming_fk FOREIGN KEY (incoming_unit_id)
        REFERENCES incoming_units (id) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;
