package victor.training.petclinic.rest;

import jakarta.validation.ValidationException;
import org.springframework.data.domain.Sort;

import java.util.Arrays;

/** The only columns the owners grid sorts by. The trailing id keeps paging stable across ties. */
enum OwnerSort {
    NAME("lastName", "firstName"), CITY("city");

    private final String[] properties;

    OwnerSort(String... properties) {
        this.properties = properties;
    }

    static OwnerSort parse(String value) {
        return Arrays.stream(values())
                .filter(sort -> sort.apiName().equals(value))
                .findFirst()
                .orElseThrow(() -> new ValidationException("sort must be one of: name, city"));
    }

    Sort toSort(Sort.Direction direction) {
        return Sort.by(direction, properties).and(Sort.by(direction, "id"));
    }

    private String apiName() {
        return name().toLowerCase();
    }
}
