-- Run this ONCE in phpMyAdmin (SQL tab) if you already imported the old database.sql
USE jobportal;
ALTER TABLE profiles     ADD COLUMN resume_text MEDIUMTEXT NULL AFTER resume_name;
ALTER TABLE applications ADD COLUMN match_score TINYINT UNSIGNED NULL AFTER cover_note;
