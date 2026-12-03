package victor.training.petclinic.rest;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.zonky.test.db.AutoConfigureEmbeddedDatabase;
import jakarta.persistence.EntityManager;
import jakarta.persistence.EntityManagerFactory;
import jakarta.transaction.Transactional;
import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.web.servlet.MockMvc;
import victor.training.petclinic.domain.Owner;
import victor.training.petclinic.domain.Pet;
import victor.training.petclinic.domain.PetType;
import victor.training.petclinic.repository.OwnerRepository;
import victor.training.petclinic.repository.PetTypeRepository;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.stream.IntStream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Issue #25: GET /api/owners returns one page, sorted by name or city. */
@SpringBootTest(properties = "spring.jpa.properties.hibernate.generate_statistics=true")
@AutoConfigureEmbeddedDatabase(provider = AutoConfigureEmbeddedDatabase.DatabaseProvider.ZONKY)
@AutoConfigureMockMvc
@WithMockUser(roles = "OWNER_ADMIN")
@Transactional
class OwnerDirectoryTest {

    @Autowired
    MockMvc mockMvc;
    @Autowired
    OwnerRepository ownerRepository;
    @Autowired
    PetTypeRepository petTypeRepository;
    @Autowired
    EntityManager entityManager;
    @Autowired
    EntityManagerFactory entityManagerFactory;

    private final ObjectMapper mapper = new ObjectMapper();

    // --- Owners are listed one page at a time

    @Test
    void firstPageByDefault() throws Exception {
        create25Owners();

        JsonNode page = page("/api/owners");

        assertThat(page.get("content")).hasSize(10);
        assertThat(page.get("number").asInt()).isZero();
        assertThat(page.get("size").asInt()).isEqualTo(10);
        assertThat(page.get("totalElements").asLong()).isEqualTo(25);
        assertThat(page.get("totalPages").asInt()).isEqualTo(3);
    }

    @Test
    void lastPartialPage() throws Exception {
        create25Owners();

        assertThat(page("/api/owners?page=2&size=10").get("content")).hasSize(5);
    }

    @Test
    void pagePastTheEnd() throws Exception {
        create25Owners();

        JsonNode page = page("/api/owners?page=9&size=10");

        assertThat(page.get("content")).isEmpty();
        assertThat(page.get("totalElements").asLong()).isEqualTo(25);
    }

    @Test
    void negativePage_isRefused() throws Exception {
        mockMvc.perform(get("/api/owners?page=-1")).andExpect(status().isBadRequest());
    }

    @Test
    void eachOwnerComesWithTheirPets() throws Exception {
        Owner owner = owner("Harry", "Potter", "London");
        PetType owl = petTypeRepository.save(TestData.aPetType("owl"));
        owner.addPet(pet("Hedwig", owl));
        owner.addPet(pet("Errol", owl));
        ownerRepository.save(owner);

        JsonNode pets = page("/api/owners").get("content").get(0).get("pets");

        assertThat(pets).extracting(p -> p.get("name").asText()).containsExactlyInAnyOrder("Hedwig", "Errol");
    }

    @Test
    void onePageRunsOneQueryEachForOwnersCountPetsAndVisits() throws Exception {
        PetType dog = petTypeRepository.save(TestData.aPetType("dog"));
        for (int i = 0; i < 25; i++) {
            Owner owner = owner("Owner%02d".formatted(i), "Last", "City");
            owner.addPet(pet("Pet" + i, dog));
            ownerRepository.save(owner);
        }
        entityManager.flush();
        entityManager.clear();
        Statistics statistics = entityManagerFactory.unwrap(SessionFactory.class).getStatistics();
        statistics.clear();

        page("/api/owners?size=10");

        assertThat(statistics.getPrepareStatementCount()).isEqualTo(4);
    }

    // --- Page size is capped

    @Test
    void largestAllowedPage() throws Exception {
        create25Owners();

        assertThat(page("/api/owners?size=20").get("content")).hasSize(20);
    }

    @ParameterizedTest
    @ValueSource(ints = {0, 21})
    void pageSizeOutOfRange_isRefused(int size) throws Exception {
        mockMvc.perform(get("/api/owners?size=" + size)).andExpect(status().isBadRequest());
    }

    // --- Owners can be sorted by name or by city

    @Test
    void sortByName_ordersByFirstNameFirst() throws Exception {
        owner("Beatrix", "Potter", "London");
        owner("Harry", "Potter", "London");
        owner("Albus", "Dumbledore", "London");

        assertThat(fullNames("/api/owners?sort=name,asc"))
                .containsExactly("Albus Dumbledore", "Beatrix Potter", "Harry Potter");
    }

    @Test
    void sameFirstName_orderedByLastName() throws Exception {
        owner("Harry", "Potter", "London");
        owner("Harry", "Dresden", "Chicago");

        assertThat(fullNames("/api/owners?sort=name,asc")).containsExactly("Harry Dresden", "Harry Potter");
    }

    @Test
    void sortByName_isTheDefault() throws Exception {
        owner("Harry", "Potter", "London");
        owner("Albus", "Dumbledore", "London");

        assertThat(fullNames("/api/owners")).containsExactly("Albus Dumbledore", "Harry Potter");
    }

    @Test
    void descendingByCity() throws Exception {
        owner("A", "A", "Amsterdam");
        owner("B", "B", "Cluj");
        owner("C", "C", "Bucharest");

        assertThat(cities("/api/owners?sort=city,desc")).containsExactly("Cluj", "Bucharest", "Amsterdam");
    }

    @ParameterizedTest
    @ValueSource(strings = {"address", "telephone", "pets", "id", "city,up", "name,asc,extra"})
    void unsortableColumnOrUnknownDirection_isRefused(String sort) throws Exception {
        mockMvc.perform(get("/api/owners").param("sort", sort)).andExpect(status().isBadRequest());
    }

    // --- Names and cities sort in reading order

    @Test
    void accentedFirstNames() throws Exception {
        for (String firstName : List.of("Wendy", "Łukasz", "Lady", "Ștefan", "Tom")) {
            owner(firstName, "Smith", "London");
        }

        assertThat(page("/api/owners?sort=name").get("content"))
                .extracting(o -> o.get("firstName").asText())
                .containsExactly("Lady", "Łukasz", "Ștefan", "Tom", "Wendy");
    }

    @Test
    void accentedCity() throws Exception {
        owner("A", "A", "Inverness");
        owner("B", "B", "Île-de-France");
        owner("C", "C", "Kraków");

        assertThat(cities("/api/owners?sort=city")).containsExactly("Île-de-France", "Inverness", "Kraków");
    }

    // --- Paging is stable when sort values tie

    @Test
    void manyOwnersInOneCity_walkingThePagesListsEachOnce() throws Exception {
        IntStream.range(0, 25).forEach(i -> owner("Same", "Name", "London"));

        List<Integer> ids = new ArrayList<>();
        for (int p = 0; p < 3; p++) {
            page("/api/owners?sort=city&size=10&page=" + p).get("content").forEach(o -> ids.add(o.get("id").asInt()));
        }

        Set<Integer> distinct = new HashSet<>(ids);
        assertThat(ids).hasSize(25);
        assertThat(distinct).hasSize(25);
    }

    // --- Filtering by last name prefix still applies

    @Test
    void filterThenPage() throws Exception {
        IntStream.range(0, 12).forEach(i -> owner("Harry" + i, "Potter", "London"));
        IntStream.range(0, 13).forEach(i -> owner("Albus" + i, "Dumbledore", "London"));

        JsonNode page = page("/api/owners?lastName=Pot&size=5");

        assertThat(page.get("content")).hasSize(5)
                .allSatisfy(o -> assertThat(o.get("lastName").asText()).isEqualTo("Potter"));
        assertThat(page.get("totalElements").asLong()).isEqualTo(12);
    }

    @Test
    void prefixStaysCaseSensitive() throws Exception {
        owner("Harry", "Potter", "London");

        assertThat(page("/api/owners?lastName=pot").get("content")).isEmpty();
    }

    private void create25Owners() {
        IntStream.range(0, 25).forEach(i -> owner("Owner%02d".formatted(i), "Last", "City"));
    }

    private Owner owner(String firstName, String lastName, String city) {
        Owner owner = TestData.anOwner();
        owner.setFirstName(firstName);
        owner.setLastName(lastName);
        owner.setCity(city);
        return ownerRepository.save(owner);
    }

    private static Pet pet(String name, PetType type) {
        Pet pet = TestData.aPet();
        pet.setName(name);
        pet.setType(type);
        return pet;
    }

    private JsonNode page(String url) throws Exception {
        String json = mockMvc.perform(get(url))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        return mapper.readTree(json);
    }

    private List<String> fullNames(String url) throws Exception {
        List<String> names = new ArrayList<>();
        page(url).get("content")
                .forEach(o -> names.add(o.get("firstName").asText() + " " + o.get("lastName").asText()));
        return names;
    }

    private List<String> cities(String url) throws Exception {
        List<String> cities = new ArrayList<>();
        page(url).get("content").forEach(o -> cities.add(o.get("city").asText()));
        return cities;
    }
}
