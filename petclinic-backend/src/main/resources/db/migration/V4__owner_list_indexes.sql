-- Serve every sort the owner list allows (name/city, asc/desc, id tiebreak) from an index.
CREATE INDEX owners_name_idx ON owners (last_name, first_name, id);
CREATE INDEX owners_city_idx ON owners (city, id);

-- A btree under a non-C collation cannot serve LIKE 'prefix%'; text_pattern_ops can.
CREATE INDEX owners_last_name_prefix_idx ON owners (last_name text_pattern_ops);
