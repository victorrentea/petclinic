package victor.training.petclinic.rest;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import io.zonky.test.db.AutoConfigureEmbeddedDatabase;
import jakarta.transaction.Transactional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import victor.training.petclinic.domain.Owner;
import victor.training.petclinic.domain.Pet;
import victor.training.petclinic.domain.Visit;
import victor.training.petclinic.repository.OwnerRepository;
import victor.training.petclinic.repository.PetRepository;
import victor.training.petclinic.repository.PetTypeRepository;
import victor.training.petclinic.repository.VisitRepository;
import victor.training.petclinic.rest.dto.VisitDto;
import victor.training.petclinic.rest.dto.VisitFieldsDto;

import java.time.LocalDate;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Issue #40: a visit is dated between the pet's birth and one year from today, on every write. */
@SpringBootTest
@AutoConfigureEmbeddedDatabase(provider = AutoConfigureEmbeddedDatabase.DatabaseProvider.ZONKY)
@AutoConfigureMockMvc
@WithMockUser(roles = "OWNER_ADMIN")
@Transactional
class VisitDateRangeTest {

    private static final LocalDate BIRTH_DATE = PetTest.BIRTH_DATE;
    private static final LocalDate ONE_YEAR_AHEAD = LocalDate.now().plusYears(1);

    @Autowired
    MockMvc mockMvc;
    @Autowired
    OwnerRepository ownerRepository;
    @Autowired
    PetRepository petRepository;
    @Autowired
    PetTypeRepository petTypeRepository;
    @Autowired
    VisitRepository visitRepository;

    private final ObjectMapper mapper = new ObjectMapper()
            .registerModule(new JavaTimeModule())
            .disable(SerializationFeature.WRITE_DATES_AS_TIMESTAMPS);

    int ownerId;
    int petId;
    int visitId;

    @BeforeEach
    void aPetWithOneVisit() {
        Owner owner = ownerRepository.save(TestData.anOwner());
        Pet pet = TestData.aPet();
        pet.setOwner(owner);
        pet.setType(petTypeRepository.save(TestData.aPetType("dog")));
        petRepository.save(pet);
        Visit visit = new Visit();
        visit.setDate(LocalDate.now());
        visit.setDescription("rabies shot");
        pet.addVisit(visit);
        visitRepository.save(visit);
        ownerId = owner.getId();
        petId = pet.getId();
        visitId = visit.getId();
    }

    @Test
    void acceptsAVisitOnTheBirthDate() throws Exception {
        bookFromOwnerPage(BIRTH_DATE).andExpect(status().isCreated());
    }

    @Test
    void acceptsAVisitExactlyOneYearAhead() throws Exception {
        bookFromOwnerPage(ONE_YEAR_AHEAD).andExpect(status().isCreated());
    }

    @Test
    void refusesAVisitBeforeThePetWasBorn() throws Exception {
        bookFromOwnerPage(BIRTH_DATE.minusDays(1)).andExpect(status().isBadRequest());
    }

    @Test
    void refusesAVisitInYear9() throws Exception {
        bookFromOwnerPage(LocalDate.of(9, 7, 20)).andExpect(status().isBadRequest());
    }

    @Test
    void refusesAVisitMoreThanOneYearAhead() throws Exception {
        bookFromOwnerPage(ONE_YEAR_AHEAD.plusDays(1)).andExpect(status().isBadRequest());
    }

    @Test
    void refusesAnOutOfRangeVisitOnPostVisits() throws Exception {
        VisitDto visit = new VisitDto().setPetId(petId).setDate(BIRTH_DATE.minusDays(1)).setDescription("checkup");
        mockMvc.perform(post("/api/visits")
                .contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsString(visit)))
                .andExpect(status().isBadRequest());
    }

    @Test
    void refusesMovingAVisitOutOfRange() throws Exception {
        VisitFieldsDto update = new VisitFieldsDto().setDate(ONE_YEAR_AHEAD.plusDays(1)).setDescription("moved");
        mockMvc.perform(put("/api/visits/{id}", visitId)
                .contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsString(update)))
                .andExpect(status().isBadRequest());
    }

    private ResultActions bookFromOwnerPage(LocalDate date) throws Exception {
        VisitFieldsDto visit = new VisitFieldsDto().setDate(date).setDescription("checkup");
        return mockMvc.perform(post("/api/owners/{ownerId}/pets/{petId}/visits", ownerId, petId)
                .contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsString(visit)));
    }
}
