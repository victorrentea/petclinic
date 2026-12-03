-- Reading order for the sortable columns: Łukasz between Lady and Tom, not after Wendy
ALTER TABLE owners
    ALTER COLUMN first_name TYPE TEXT COLLATE "und-x-icu",
    ALTER COLUMN last_name  TYPE TEXT COLLATE "und-x-icu",
    ALTER COLUMN city       TYPE TEXT COLLATE "und-x-icu";

-- last_name LIKE 'Pot%': a plain index on an ICU-collated column can't serve LIKE
CREATE INDEX owners_last_name_prefix ON owners (last_name text_pattern_ops);
-- ORDER BY ... LIMIT for the two sorts, owner id as the tie-break
CREATE INDEX owners_by_name ON owners (first_name, last_name, id);
CREATE INDEX owners_by_city ON owners (city, id);
