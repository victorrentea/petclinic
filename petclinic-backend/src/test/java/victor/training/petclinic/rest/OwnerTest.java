package victor.training.petclinic.rest;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.text.SimpleDateFormat;
import java.time.LocalDate;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.IntStream;

import org.assertj.core.api.Assertions;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import io.zonky.test.db.AutoConfigureEmbeddedDatabase;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import victor.training.petclinic.domain.Owner;
import victor.training.petclinic.domain.Pet;
import victor.training.petclinic.domain.PetType;
import victor.training.petclinic.repository.OwnerRepository;
import victor.training.petclinic.repository.PetRepository;
import victor.training.petclinic.repository.PetTypeRepository;
import victor.training.petclinic.rest.dto.OwnerDto;
import victor.training.petclinic.rest.dto.PetDto;
import victor.training.petclinic.rest.dto.PetTypeDto;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.web.servlet.MockMvc;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;

import jakarta.persistence.EntityManager;
import jakarta.transaction.Transactional;

@SpringBootTest
@AutoConfigureEmbeddedDatabase(provider = AutoConfigureEmbeddedDatabase.DatabaseProvider.ZONKY)
@AutoConfigureMockMvc
@WithMockUser(roles = "OWNER_ADMIN")
@Transactional
public class OwnerTest {

    @Autowired
    MockMvc mockMvc;

    ObjectMapper mapper = new ObjectMapper()
            .registerModule(new JavaTimeModule())
            .setDateFormat(new SimpleDateFormat("yyyy-MM-dd"))
            .disable(SerializationFeature.WRITE_DATES_AS_TIMESTAMPS);

    @Autowired
    OwnerRepository ownerRepository;

    @Autowired
    PetRepository petRepository;

    @Autowired
    PetTypeRepository petTypeRepository;

    @Autowired
    EntityManager entityManager;

    int ownerId;
    int petId;
    PetType petType;

    @BeforeEach
    final void before() {
        Owner owner = TestData.anOwner();
        owner.setFirstName("George");
        owner.setLastName("Franklin");
        owner = ownerRepository.save(owner);
        ownerId = owner.getId();

        petType = new PetType();
        petType.setName("dog");
        petType = petTypeRepository.save(petType);

        Pet pet = new Pet();
        pet.setName("Rosy");
        pet.setBirthDate(LocalDate.now());
        pet.setOwner(owner);
        pet.setType(petType);
        pet = petRepository.save(pet);
        petId = pet.getId();

        // Add pet to owner's collection for bidirectional relationship
        owner.addPet(pet);
    }

    private OwnerDto callGet(int ownerId) throws Exception {
        String responseJson = mockMvc.perform(get("/api/owners/" + ownerId))
                .andExpect(status().isOk())
                .andExpect(content().contentType("application/json"))
                .andReturn()
                .getResponse()
                .getContentAsString();
        return mapper.readValue(responseJson, OwnerDto.class);
    }

    @Test
    void getByIdOk() throws Exception {
        OwnerDto responseDto = callGet(ownerId);

        assertThat(responseDto.getId()).isEqualTo(ownerId);
        assertThat(responseDto.getFirstName()).isEqualTo("George");
        assertThat(responseDto.getLastName()).isEqualTo("Franklin");
    }

    @Test
    void getById_notFound() throws Exception {
        mockMvc.perform(get("/api/owners/99999"))
                .andExpect(status().isNotFound());
    }

    @Test
    void count_returnsOwnerCount() throws Exception {
        long before = ownerRepository.count();

        mockMvc.perform(get("/api/owners/count"))
                .andExpect(status().isOk())
                .andExpect(content().string(String.valueOf(before)));
    }

    @Test
    void getAll() throws Exception {
        List<OwnerDto> owners = search("/api/owners");

        assertThat(owners)
                .extracting(OwnerDto::getId, OwnerDto::getFirstName, OwnerDto::getLastName)
                .contains(Assertions.tuple(ownerId, "George", "Franklin"));
    }

    @Test
    void getAllWithAddressFilter() throws Exception {
        Owner owner2 = TestData.anOwner();
        owner2.setLastName("JavaBeans");
        int owner2Id = ownerRepository.save(owner2).getId();

        List<OwnerDto> owners = search("/api/owners?lastName=Java");

        assertThat(owners)
                .extracting(OwnerDto::getId, OwnerDto::getLastName)
                .contains(Assertions.tuple(owner2Id, "JavaBeans"));
    }

    private List<OwnerDto> search(String uriTemplate) {
        return mapper.convertValue(page(uriTemplate).path("content"), new TypeReference<List<OwnerDto>>() {
        });
    }

    /** Unchecked, so a stream can walk the pages. */
    private JsonNode page(String uri) {
        try {
            String responseJson = mockMvc.perform(get(uri))
                    .andExpect(status().isOk())
                    .andExpect(content().contentType("application/json"))
                    .andReturn()
                    .getResponse()
                    .getContentAsString();
            return mapper.readTree(responseJson);
        } catch (Exception e) {
            throw new IllegalStateException("GET " + uri + " failed", e);
        }
    }

    private List<String> names(String uri) throws Exception {
        return search(uri).stream().map(o -> o.getFirstName() + " " + o.getLastName()).toList();
    }

    private Owner anOwner(String firstName, String lastName, String city) {
        Owner owner = TestData.anOwner();
        owner.setFirstName(firstName);
        owner.setLastName(lastName);
        owner.setCity(city);
        return ownerRepository.save(owner);
    }

    /** George Franklin from {@link #before()} plus {@code count - 1} more. */
    private void ownersInTotal(int count) {
        IntStream.range(1, count).forEach(i -> anOwner("First" + i, "Last" + i, "City"));
    }

    @Test
    void getAllWithNameFilter_notFound() throws Exception {
        List<OwnerDto> results = search("/api/owners?lastName=NonExistent");

        assertThat(results).isEmpty();
    }

    @Test
    void list_firstPage() throws Exception {
        ownersInTotal(52);

        JsonNode page = page("/api/owners?page=0&size=10");

        assertThat(page.path("content")).hasSize(10);
        assertThat(page.path("totalElements").asLong()).isEqualTo(52);
        assertThat(page.path("totalPages").asInt()).isEqualTo(6);
        assertThat(page.path("number").asInt()).isEqualTo(0);
        assertThat(page.path("size").asInt()).isEqualTo(10);
    }

    @Test
    void list_defaultsToFirstPageOfTen() throws Exception {
        JsonNode page = page("/api/owners");

        assertThat(page.path("number").asInt()).isEqualTo(0);
        assertThat(page.path("size").asInt()).isEqualTo(10);
    }

    @Test
    void list_lastPartialPage() throws Exception {
        ownersInTotal(52);

        assertThat(search("/api/owners?page=5&size=10")).hasSize(2);
    }

    @Test
    void list_pagePastTheEnd_isEmptyWithTotals() throws Exception {
        ownersInTotal(50);

        JsonNode page = page("/api/owners?page=5&size=10");

        assertThat(page.path("content")).isEmpty();
        assertThat(page.path("totalElements").asLong()).isEqualTo(50);
        assertThat(page.path("totalPages").asInt()).isEqualTo(5);
    }

    @Test
    void list_ownersCarryTheirPets() throws Exception {
        Pet secondPet = new Pet();
        secondPet.setName("Bella");
        secondPet.setBirthDate(LocalDate.now());
        secondPet.setOwner(ownerRepository.findById(ownerId).orElseThrow());
        secondPet.setType(petType);
        petRepository.save(secondPet);
        flushAndClear();

        assertThat(search("/api/owners").get(0).getPets())
                .extracting(PetDto::getName)
                .containsExactlyInAnyOrder("Rosy", "Bella");
    }

    @Test
    void list_defaultOrderIsNameAscending() throws Exception {
        anOwner("Harry", "Potter", "Little Whinging");
        anOwner("Beatrix", "Potter", "Near Sawrey");
        anOwner("Alice", "Liddell", "Oxford");

        assertThat(names("/api/owners"))
                .containsExactly("George Franklin", "Alice Liddell", "Beatrix Potter", "Harry Potter");
    }

    @Test
    void list_byNameDescending() throws Exception {
        anOwner("Harry", "Potter", "Little Whinging");
        anOwner("Beatrix", "Potter", "Near Sawrey");
        anOwner("Alice", "Liddell", "Oxford");

        assertThat(names("/api/owners?sort=name&dir=desc"))
                .containsExactly("Harry Potter", "Beatrix Potter", "Alice Liddell", "George Franklin");
    }

    @Test
    void list_byCity_tieBrokenByName() throws Exception {
        anOwner("Betty", "Davis", "Winnetka");
        anOwner("Jeff", "Black", "Winnetka");
        anOwner("Alice", "Liddell", "Oxford");
        ownerRepository.findById(ownerId).orElseThrow().setCity("London");

        assertThat(names("/api/owners?sort=city&dir=asc"))
                .containsExactly("George Franklin", "Alice Liddell", "Jeff Black", "Betty Davis");
        assertThat(names("/api/owners?sort=city&dir=desc"))
                .containsExactly("Betty Davis", "Jeff Black", "Alice Liddell", "George Franklin");
    }

    @Test
    void list_identicalOwners_eachOnExactlyOnePage() throws Exception {
        Set<Integer> kevins = IntStream.range(0, 25)
                .mapToObj(i -> anOwner("Kevin", "McCallister", "Winnetka").getId())
                .collect(Collectors.toSet());

        List<Integer> listed = IntStream.range(0, 3)
                .mapToObj(page -> search("/api/owners?sort=name&size=10&page=" + page))
                .flatMap(List::stream)
                .map(OwnerDto::getId)
                .toList();

        assertThat(listed).doesNotHaveDuplicates().containsAll(kevins).hasSize(26);
    }

    @Test
    void list_namesCompareLinguistically() throws Exception {
        ownerRepository.delete(ownerRepository.findById(ownerId).orElseThrow());
        anOwner("Wallace", "Wensleydale", "Wigan");
        anOwner("Lady", "Tremaine", "Ile-de-France");
        anOwner("Łukasz", "Śliwiński", "Kraków");

        assertThat(names("/api/owners?sort=name"))
                .containsExactly("Łukasz Śliwiński", "Lady Tremaine", "Wallace Wensleydale");
    }

    @ParameterizedTest
    @ValueSource(
            strings = {"size=100", "page=-1", "page=107374183&size=20", "sort=telephone", "sort=pets.name", "dir=up"})
    void list_rejectsUnsupportedParameters(String query) throws Exception {
        mockMvc.perform(get("/api/owners?" + query))
                .andExpect(status().isBadRequest());
    }

    @Test
    void list_lastNameFilter_countsOnlyMatches() throws Exception {
        anOwner("Betty", "Davis", "Sun Prairie");
        anOwner("Ann", "Davies", "Cardiff");
        anOwner("Miles", "Davidson", "Alton");
        anOwner("Jeff", "Black", "Winnetka");

        JsonNode page = page("/api/owners?lastName=Dav&size=5");

        assertThat(page.path("content")).extracting(o -> o.path("lastName").asText())
                .containsExactlyInAnyOrder("Davis", "Davies", "Davidson");
        assertThat(page.path("totalElements").asLong()).isEqualTo(3);
    }

    @Test
    void list_lastNameFilter_isCaseSensitive() throws Exception {
        anOwner("Betty", "Davis", "Sun Prairie");

        assertThat(search("/api/owners?lastName=dav")).isEmpty();
    }

    @Test
    void list_loadsThePetsOfAPageInOneQuery() throws Exception {
        IntStream.range(0, 20).forEach(i -> {
            Pet pet = new Pet();
            pet.setName("Pet" + i);
            pet.setBirthDate(LocalDate.now());
            pet.setOwner(anOwner("Owner" + i, "Pets" + i, "City"));
            pet.setType(petType);
            petRepository.save(pet);
        });
        flushAndClear();
        Statistics statistics = entityManager.getEntityManagerFactory().unwrap(SessionFactory.class).getStatistics();
        statistics.clear();
        statistics.setStatisticsEnabled(true);
        try {
            assertThat(search("/api/owners?lastName=Pets&size=20")).hasSize(20);

            assertThat(statistics.getCollectionStatistics(Owner.class.getName() + ".pets").getFetchCount())
                    .isEqualTo(1);
        } finally {
            statistics.setStatisticsEnabled(false);
        }
    }

    private void flushAndClear() {
        entityManager.flush();
        entityManager.clear();
    }

    @Test
    void update_ok() throws Exception {
        OwnerDto existing = callGet(ownerId);
        existing.setFirstName("GeorgeI");

        mockMvc.perform(put("/api/owners/" + ownerId)
                .content(mapper.writeValueAsString(existing))
                .contentType(MediaType.APPLICATION_JSON_VALUE))
                .andExpect(status().is2xxSuccessful());

        // assert the update took place
        OwnerDto updated = callGet(ownerId);
        assertThat(updated.getFirstName()).isEqualTo("GeorgeI");
    }

    @Test
    void update_okNoBodyId() throws Exception {
        OwnerDto existing = callGet(ownerId);
        existing.setId(null); // Test without body ID
        existing.setFirstName("GeorgeII");

        mockMvc.perform(put("/api/owners/" + ownerId)
                .content(mapper.writeValueAsString(existing))
                .contentType(MediaType.APPLICATION_JSON_VALUE))
                .andExpect(status().is2xxSuccessful());

        // assert the update took place
        OwnerDto updated = callGet(ownerId);
        assertThat(updated.getFirstName()).isEqualTo("GeorgeII");
    }

    @Test
    void update_invalid() throws Exception {
        OwnerDto existing = callGet(ownerId);
        existing.setFirstName(""); // invalid firstName

        mockMvc.perform(put("/api/owners/" + ownerId)
                .content(mapper.writeValueAsString(existing))
                .contentType(MediaType.APPLICATION_JSON_VALUE))
                .andExpect(status().is4xxClientError());
    }

    @Test
    void delete_ok() throws Exception {
        mockMvc.perform(delete("/api/owners/" + ownerId))
                .andExpect(status().is2xxSuccessful());

        mockMvc.perform(get("/api/owners/" + ownerId))
                .andExpect(status().isNotFound());
    }

    @Test
    void delete_notFound() throws Exception {
        mockMvc.perform(delete("/api/owners/9999"))
                .andExpect(status().is4xxClientError());
    }

    @Test
    void createPet_invalid() throws Exception {
        PetTypeDto typeDto = new PetTypeDto()
                .setId(petType.getId())
                .setName(petType.getName());
        // missing name - validation error
        PetDto newPet = new PetDto()
                .setBirthDate(LocalDate.now())
                .setType(typeDto);

        mockMvc.perform(post("/api/owners/" + ownerId + "/pets")
                .content(mapper.writeValueAsString(newPet))
                .contentType(MediaType.APPLICATION_JSON_VALUE))
                .andExpect(status().isBadRequest());
    }

    @Test
    void getOwnerPet_ok() throws Exception {
        mockMvc.perform(get("/api/owners/" + ownerId + "/pets/" + petId))
                .andExpect(status().isOk())
                .andExpect(content().contentType("application/json"))
                .andExpect(jsonPath("$.id").value(petId))
                .andExpect(jsonPath("$.name").value("Rosy"));
    }

    @Test
    void getOwnerPet_ownerNotFound() throws Exception {
        mockMvc.perform(get("/api/owners/99999/pets/" + petId))
                .andExpect(status().isNotFound());
    }

    @Test
    void getOwnerPet_petNotFound() throws Exception {
        mockMvc.perform(get("/api/owners/" + ownerId + "/pets/99999"))
                .andExpect(status().isNotFound());
    }

    @Test
    void updateOwnerPet_ok() throws Exception {
        PetTypeDto typeDto = new PetTypeDto()
                .setId(petType.getId())
                .setName(petType.getName());
        PetDto petDto = new PetDto()
                .setId(petId)
                .setName("Rosy Updated")
                .setBirthDate(LocalDate.of(2020, 1, 15))
                .setType(typeDto);

        mockMvc.perform(put("/api/owners/" + ownerId + "/pets/" + petId)
                .content(mapper.writeValueAsString(petDto))
                .contentType(MediaType.APPLICATION_JSON_VALUE))
                .andExpect(status().is2xxSuccessful());
    }

    @Test
    void updateOwnerPet_ownerNotFound() throws Exception {
        PetTypeDto typeDto = new PetTypeDto()
                .setId(petType.getId())
                .setName(petType.getName());
        PetDto petDto = new PetDto()
                .setName("Thor")
                .setBirthDate(LocalDate.now())
                .setType(typeDto);

        mockMvc.perform(put("/api/owners/99999/pets/" + petId)
                .content(mapper.writeValueAsString(petDto))
                .contentType(MediaType.APPLICATION_JSON_VALUE))
                .andExpect(status().is2xxSuccessful());
    }

    @Test
    void updateOwnerPet_petNotFound() throws Exception {
        PetTypeDto typeDto = new PetTypeDto()
                .setId(petType.getId())
                .setName(petType.getName());
        PetDto petDto = new PetDto()
                .setName("Ghost")
                .setBirthDate(LocalDate.of(2020, 1, 1))
                .setType(typeDto);

        mockMvc.perform(put("/api/owners/" + ownerId + "/pets/99999")
                .content(mapper.writeValueAsString(petDto))
                .contentType(MediaType.APPLICATION_JSON_VALUE))
                .andExpect(status().isNotFound());
    }

}
