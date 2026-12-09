-- The vet who attended the visit. Optional: a visit is often booked before anyone knows who
-- takes it, and visits created before this column existed stay NULL for good.
-- Deleting a vet leaves their visits with no vet rather than failing the delete.
ALTER TABLE visits ADD COLUMN vet_id INTEGER REFERENCES vets (id) ON DELETE SET NULL;
CREATE INDEX ON visits (vet_id);
