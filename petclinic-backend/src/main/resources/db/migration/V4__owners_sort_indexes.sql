-- Owners sort by name or city, case- and accent-aware ("Édam" next to "Edam"), and page
-- through an index: the ORDER BY must use the column's own collation to be served by it.
ALTER TABLE owners ALTER COLUMN first_name TYPE text COLLATE "und-x-icu";
ALTER TABLE owners ALTER COLUMN last_name  TYPE text COLLATE "und-x-icu";
ALTER TABLE owners ALTER COLUMN city       TYPE text COLLATE "und-x-icu";

-- The trailing id makes the order total, so no owner repeats or vanishes between pages.
CREATE INDEX IF NOT EXISTS owners_last_first_id_idx ON owners (last_name, first_name, id);
CREATE INDEX IF NOT EXISTS owners_city_id_idx ON owners (city, id);
