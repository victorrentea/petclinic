package victor.training.petclinic.rest;

import org.springframework.data.domain.Sort;

/** The only orders GET /api/owners offers, each served by an index (V4); lower case as they appear in the URL. */
@SuppressWarnings("java:S115")
public enum OwnerSortKey {
    name("lastName", "firstName", "id"), city("city", "lastName", "firstName", "id");

    private final String[] properties;

    OwnerSortKey(String... properties) {
        this.properties = properties;
    }

    /** One direction for every column, so that {@code desc} is a backward scan of the same index. */
    public Sort sort(SortDirection direction) {
        return Sort.by(direction.springDirection(), properties);
    }
}
