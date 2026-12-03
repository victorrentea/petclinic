package victor.training.petclinic.rest;

import jakarta.validation.ValidationException;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.data.domain.Sort;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.data.domain.Sort.Order.asc;
import static org.springframework.data.domain.Sort.Order.desc;

class OwnerSortTest {

    @Test
    void name_ordersByFirstNameThenLastNameThenId() {
        assertThat(OwnerSort.parse("name")).isEqualTo(Sort.by(asc("firstName"), asc("lastName"), asc("id")));
    }

    @Test
    void nameAsc() {
        assertThat(OwnerSort.parse("name,asc")).isEqualTo(OwnerSort.parse("name"));
    }

    // id follows the direction, so the (city, id) index scanned backwards serves a descending page
    @Test
    void nameDesc() {
        assertThat(OwnerSort.parse("name,desc")).isEqualTo(Sort.by(desc("firstName"), desc("lastName"), desc("id")));
    }

    @Test
    void city() {
        assertThat(OwnerSort.parse("city")).isEqualTo(Sort.by(asc("city"), asc("id")));
        assertThat(OwnerSort.parse("city,asc")).isEqualTo(Sort.by(asc("city"), asc("id")));
        assertThat(OwnerSort.parse("city,desc")).isEqualTo(Sort.by(desc("city"), desc("id")));
    }

    @ParameterizedTest
    @ValueSource(strings = {"address", "telephone", "pets", "id", "firstName", "city,up", "name,asc,x", "", ","})
    void refused(String sort) {
        assertThatThrownBy(() -> OwnerSort.parse(sort)).isInstanceOf(ValidationException.class);
    }
}
