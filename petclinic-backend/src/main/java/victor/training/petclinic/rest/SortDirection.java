package victor.training.petclinic.rest;

import org.springframework.data.domain.Sort;

@SuppressWarnings("java:S115")
public enum SortDirection {
    asc(Sort.Direction.ASC), desc(Sort.Direction.DESC);

    private final Sort.Direction springDirection;

    SortDirection(Sort.Direction springDirection) {
        this.springDirection = springDirection;
    }

    Sort.Direction springDirection() {
        return springDirection;
    }
}
