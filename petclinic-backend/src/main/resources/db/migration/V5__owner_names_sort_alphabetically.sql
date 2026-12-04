-- The database collation is C (byte order), which puts 'Śliwiński' after 'Wilson'.
-- An ICU root collation sorts letters with diacritics next to their base letter.
-- The indexes on these columns are rebuilt with the new collation, so the sorts stay index-backed;
-- owners_last_name_prefix_idx (text_pattern_ops) still serves LIKE 'prefix%'.
ALTER TABLE owners ALTER COLUMN last_name TYPE text COLLATE "und-x-icu";
ALTER TABLE owners ALTER COLUMN first_name TYPE text COLLATE "und-x-icu";
ALTER TABLE owners ALTER COLUMN city TYPE text COLLATE "und-x-icu";
