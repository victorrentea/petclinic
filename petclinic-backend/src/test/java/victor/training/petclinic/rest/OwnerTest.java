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

import org.assertj.core.api.Assertions;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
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

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;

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
        assertThat(search("/api/owners").content())
                .extracting(OwnerDto::getId, OwnerDto::getFirstName, OwnerDto::getLastName)
                .contains(Assertions.tuple(ownerId, "George", "Franklin"));
    }

    @Test
    void getAllWithAddressFilter() throws Exception {
        Owner owner2 = TestData.anOwner();
        owner2.setLastName("JavaBeans");
        int owner2Id = ownerRepository.save(owner2).getId();

        assertThat(search("/api/owners?lastName=Java").content())
                .extracting(OwnerDto::getId, OwnerDto::getLastName)
                .contains(Assertions.tuple(owner2Id, "JavaBeans"));
    }

    record Page(List<OwnerDto> content, long totalElements) {
        List<Integer> ids() {
            return content.stream().map(OwnerDto::getId).toList();
        }
    }

    private Page search(String uriTemplate) throws Exception {
        String responseJson = mockMvc.perform(get(uriTemplate))
                .andExpect(status().isOk())
                .andExpect(content().contentType("application/json"))
                .andReturn()
                .getResponse()
                .getContentAsString();
        return mapper.readValue(responseJson, Page.class);
    }

    private int saveOwner(String firstName, String lastName, String city) {
        Owner owner = TestData.anOwner();
        owner.setFirstName(firstName);
        owner.setLastName(lastName);
        owner.setCity(city);
        return ownerRepository.save(owner).getId();
    }

    /** George Franklin from before() plus 25 more: 26 owners, as in the seed. */
    private void save25MoreOwners() {
        for (int i = 0; i < 25; i++) {
            saveOwner("First" + i, "Last" + (char) ('A' + i), "City" + i);
        }
    }

    @Test
    void getAllWithNameFilter_notFound() throws Exception {
        Page page = search("/api/owners?lastName=Zzzz");

        assertThat(page.content()).isEmpty();
        assertThat(page.totalElements()).isZero();
    }

    @Test
    void page_default_is10OwnersOfAll() throws Exception {
        save25MoreOwners();

        Page page = search("/api/owners");

        assertThat(page.content()).hasSize(10);
        assertThat(page.totalElements()).isEqualTo(26);
    }

    @Test
    void page_secondPageOfSize5_holdsOwners6To10() throws Exception {
        save25MoreOwners();
        List<Integer> first10 = search("/api/owners").ids();

        Page page = search("/api/owners?page=1&size=5");

        assertThat(page.ids()).isEqualTo(first10.subList(5, 10));
        assertThat(page.totalElements()).isEqualTo(26);
    }

    @Test
    void sort_defaultIsLastNameThenFirstName() throws Exception {
        ownerRepository.delete(ownerRepository.findById(ownerId).orElseThrow());
        int annaZed = saveOwner("Anna", "Zed", "X");
        int bobAdams = saveOwner("Bob", "Adams", "X");
        int alAdams = saveOwner("Al", "Adams", "X");

        assertThat(search("/api/owners").ids()).containsExactly(alAdams, bobAdams, annaZed);
    }

    @Test
    void sort_identicalNames_splitAcrossPagesById() throws Exception {
        List<Integer> kevins = new java.util.ArrayList<>();
        for (int i = 0; i < 7; i++) {
            kevins.add(saveOwner("Kevin", "McCallister", "Chicago"));
        }

        Page page0 = search("/api/owners?lastName=McCallister&sort=name&size=5&page=0");
        Page page1 = search("/api/owners?lastName=McCallister&sort=name&size=5&page=1");

        List<Integer> walked = new java.util.ArrayList<>(page0.ids());
        walked.addAll(page1.ids());
        assertThat(walked).isEqualTo(kevins.stream().sorted().toList());
    }

    @Test
    void sort_byCity_bothDirections() throws Exception {
        ownerRepository.delete(ownerRepository.findById(ownerId).orElseThrow());
        int boston = saveOwner("A", "A", "Boston");
        int austin = saveOwner("B", "B", "Austin");
        int chicago = saveOwner("C", "C", "Chicago");

        assertThat(search("/api/owners?sort=city").ids()).containsExactly(austin, boston, chicago);
        assertThat(search("/api/owners?sort=city&direction=desc").ids()).containsExactly(chicago, boston, austin);
    }

    @Test
    void sort_caseAndAccentsSitTogether() throws Exception {
        ownerRepository.delete(ownerRepository.findById(ownerId).orElseThrow());
        int fargo = saveOwner("A", "A", "Fargo");
        int edamAccent = saveOwner("B", "B", "Édam");
        int edamLower = saveOwner("C", "C", "edam");

        assertThat(search("/api/owners?sort=city").ids())
                .containsExactlyInAnyOrder(fargo, edamAccent, edamLower)
                .endsWith(fargo);
    }

    @Test
    void filter_totalCountsOnlyMatches() throws Exception {
        save25MoreOwners();
        for (int i = 0; i < 12; i++) {
            saveOwner("Harry" + i, "Potter" + i, "Hogwarts");
        }

        Page page = search("/api/owners?lastName=Pot&size=5");

        assertThat(page.content()).hasSize(5)
                .allSatisfy(owner -> assertThat(owner.getLastName()).startsWith("Pot"));
        assertThat(page.totalElements()).isEqualTo(12);
    }

    @Test
    void pagePastTheEnd_isEmptyWithRealTotal() throws Exception {
        for (int i = 0; i < 12; i++) {
            saveOwner("Harry" + i, "Potter" + i, "Hogwarts");
        }

        Page page = search("/api/owners?lastName=Pot&page=5&size=5");

        assertThat(page.content()).isEmpty();
        assertThat(page.totalElements()).isEqualTo(12);
    }

    @ParameterizedTest
    @ValueSource(strings = {"sort=address", "sort=telephone", "sort=pets", "sort=lastName"})
    void badSort_is400ListingNameAndCity(String query) throws Exception {
        mockMvc.perform(get("/api/owners?" + query))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0]").value(org.hamcrest.Matchers.allOf(
                        org.hamcrest.Matchers.containsString("name"),
                        org.hamcrest.Matchers.containsString("city"))));
    }

    @Test
    void badSize_is400NamingAllowedSizes() throws Exception {
        mockMvc.perform(get("/api/owners?size=7"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0]").value(org.hamcrest.Matchers.containsString("5, 10, 20")));
    }

    @ParameterizedTest
    @ValueSource(strings = {"direction=up", "size=100000", "page=-1"})
    void badPagingParameter_is400(String query) throws Exception {
        mockMvc.perform(get("/api/owners?" + query))
                .andExpect(status().isBadRequest());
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
    void addVisit_invalid() throws Exception {
        mockMvc.perform(post("/api/owners/" + ownerId + "/pets/" + petId + "/visits")
                .content("{\"description\":\"\"}")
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
