-- Linguistic order for the sortable columns: Śliwiński next to S, not after Wensleydale.
ALTER TABLE owners
    ALTER COLUMN last_name  TYPE TEXT COLLATE "und-x-icu",
    ALTER COLUMN first_name TYPE TEXT COLLATE "und-x-icu",
    ALTER COLUMN city       TYPE TEXT COLLATE "und-x-icu";

-- One index per sort key, ending in id like the ORDER BY; desc is a backward scan.
CREATE INDEX owners_name_idx ON owners (last_name, first_name, id);
CREATE INDEX owners_city_name_idx ON owners (city, last_name, first_name, id);

-- LIKE 'x%' cannot use an ICU-collated b-tree: the prefix search gets a byte-wise one.
CREATE INDEX owners_last_name_prefix_idx ON owners (last_name text_pattern_ops);
