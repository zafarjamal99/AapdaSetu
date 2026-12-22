ALTER TABLE incidents ADD COLUMN category TEXT NOT NULL DEFAULT 'other'
    CHECK (category IN ('medical','flood','fire','landslide','storm','accident','other'));
