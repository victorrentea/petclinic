package victor.training.petclinic.rest;

import jakarta.validation.ValidationException;
import org.springframework.data.domain.Sort;
import org.springframework.data.domain.Sort.Direction;

import java.util.Locale;

/** The only sort orders the owner list allows; each ends with an id tiebreak so pages never overlap. */
enum OwnerSort {
    NAME("lastName", "firstName", "id"), CITY("city", "id");

    private final String[] properties;

    OwnerSort(String... properties) {
        this.properties = properties;
    }

    /** Parses {@code name|city[,asc|desc]}. */
    static Sort parse(String sortParam) {
        String[] parts = sortParam.split(",", -1);
        if (parts.length > 2) {
            throw invalid(sortParam);
        }
        OwnerSort column = parseColumn(parts[0], sortParam);
        Direction direction = parts.length == 2 ? parseDirection(parts[1], sortParam) : Direction.ASC;
        return Sort.by(direction, column.properties);
    }

    private static OwnerSort parseColumn(String column, String sortParam) {
        try {
            return valueOf(column.toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            throw invalid(sortParam);
        }
    }

    private static Direction parseDirection(String direction, String sortParam) {
        return switch (direction) {
            case "asc" -> Direction.ASC;
            case "desc" -> Direction.DESC;
            default -> throw invalid(sortParam);
        };
    }

    private static ValidationException invalid(String sortParam) {
        return new ValidationException(
                "Invalid sort '" + sortParam + "': expected name or city, optionally followed by ,asc or ,desc");
    }
}
