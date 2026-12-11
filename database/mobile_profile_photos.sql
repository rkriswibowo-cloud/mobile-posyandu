CREATE TABLE IF NOT EXISTS mobile_profile_photos (
    user_id INT PRIMARY KEY,
    photo MEDIUMBLOB NOT NULL,
    mime_type VARCHAR(16) NOT NULL,
    revision CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;
