package victor.training.petclinic.rest;

import jakarta.validation.ValidationException;
import org.springframework.data.domain.Sort;
import org.springframework.data.domain.Sort.Direction;

import java.util.Arrays;
import java.util.stream.Stream;

/** The only orders the owners grid offers, each backed by an index (V4__owner_directory.sql). */
public enum OwnerSort {
    NAME("firstName", "lastName"), CITY("city");

    private final String[] properties;

    OwnerSort(String... properties) {
        this.properties = properties;
    }

    /** {@code "name"}, {@code "city,desc"}…; ties are broken by id, in the same direction. */
    public static Sort parse(String param) {
        String[] parts = param.split(",", -1);
        if (parts.length > 2) {
            throw refused(param);
        }
        OwnerSort field = Arrays.stream(values())
                .filter(s -> s.name().toLowerCase().equals(parts[0]))
                .findFirst()
                .orElseThrow(() -> refused(param));
        Direction direction = parts.length == 1 ? Direction.ASC : switch (parts[1]) {
            case "asc" -> Direction.ASC;
            case "desc" -> Direction.DESC;
            default -> throw refused(param);
        };
        return Sort.by(direction,
                Stream.concat(Arrays.stream(field.properties), Stream.of("id")).toArray(String[]::new));
    }

    private static ValidationException refused(String param) {
        return new ValidationException(
                "Cannot sort owners by '" + param + "': use name or city, optionally followed by ,asc or ,desc");
    }
}
