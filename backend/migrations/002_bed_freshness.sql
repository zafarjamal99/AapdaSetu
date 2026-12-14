-- Version 1 only advanced updated_at on an explicit availability submission.
-- Preserve that time for dispatch while using updated_at for edit conflicts.
ALTER TABLE hospitals ADD COLUMN beds_updated_at TEXT NOT NULL DEFAULT '';
UPDATE hospitals SET beds_updated_at = updated_at;
