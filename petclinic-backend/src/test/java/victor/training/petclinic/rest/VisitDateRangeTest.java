package victor.training.petclinic.rest;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import com.fasterxml.jackson.databind.ObjectMapper;

import io.zonky.test.db.AutoConfigureEmbeddedDatabase;
import jakarta.transaction.Transactional;
import victor.training.petclinic.domain.Owner;
import victor.training.petclinic.domain.Pet;
import victor.training.petclinic.domain.Visit;
import victor.training.petclinic.repository.OwnerRepository;
import victor.training.petclinic.repository.PetRepository;
import victor.training.petclinic.repository.PetTypeRepository;
import victor.training.petclinic.repository.VisitRepository;

/** Issue #40: a visit is dated between the pet's birth and one year from today, on every write path. */
@SpringBootTest
@AutoConfigureEmbeddedDatabase(provider = AutoConfigureEmbeddedDatabase.DatabaseProvider.ZONKY)
@AutoConfigureMockMvc
@WithMockUser(roles = "OWNER_ADMIN")
@Transactional
class VisitDateRangeTest {
    private static final LocalDate BIRTH = LocalDate.of(2024, 5, 10);
    private static final LocalDate TODAY = LocalDate.now();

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

    private final ObjectMapper mapper = new ObjectMapper();
    private int ownerId;
    private int petId;
    private int visitId;

    @BeforeEach
    void aDogBornOn2024_05_10WithOneVisitToday() {
        Owner owner = ownerRepository.save(TestData.anOwner());
        Pet pet = TestData.aPet();
        pet.setBirthDate(BIRTH);
        pet.setOwner(owner);
        pet.setType(petTypeRepository.save(TestData.aPetType("dog")));
        petRepository.save(pet);
        Visit visit = new Visit();
        visit.setDate(TODAY);
        visit.setDescription("check-up");
        pet.addVisit(visit);
        visitRepository.save(visit);
        ownerId = owner.getId();
        petId = pet.getId();
        visitId = visit.getId();
    }

    @ParameterizedTest
    @ValueSource(strings = {"0009-07-20", "2024-05-09"})
    void refusesAVisitBeforeThePetsBirth(String date) throws Exception {
        assertEveryWritePathRefuses(LocalDate.parse(date), "before the pet's birth date (2024-05-10)");
    }

    @ParameterizedTest
    @ValueSource(ints = {1, 3650})
    void refusesAVisitMoreThanAYearAhead(int daysPastTheLimit) throws Exception {
        assertEveryWritePathRefuses(TODAY.plusYears(1).plusDays(daysPastTheLimit), "more than a year ahead");
    }

    @ParameterizedTest
    @ValueSource(strings = {"birth", "a year from today"})
    void acceptsBothEndsOfTheRange(String end) throws Exception {
        LocalDate date = end.equals("birth") ? BIRTH : TODAY.plusYears(1);
        bookFromOwnerPage(date).andExpect(status().isCreated());
        bookViaVisitsApi(date).andExpect(status().isCreated());
        update(date).andExpect(status().isOk());
    }

    private void assertEveryWritePathRefuses(LocalDate date, String reason) throws Exception {
        int visitsBefore = visitRepository.findAll().size();
        for (ResultActions call : List.of(bookFromOwnerPage(date), bookViaVisitsApi(date), update(date))) {
            call.andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.errors[0]").value(containsString(reason)));
        }
        assertThat(visitRepository.findAll()).hasSize(visitsBefore);
        assertThat(visitRepository.findById(visitId).orElseThrow().getDate()).isEqualTo(TODAY);
    }

    private ResultActions bookFromOwnerPage(LocalDate date) throws Exception {
        return send(post("/api/owners/{o}/pets/{p}/visits", ownerId, petId),
                Map.of("date", date.toString(), "description", "ate the Christmas tinsel"));
    }

    private ResultActions bookViaVisitsApi(LocalDate date) throws Exception {
        return send(post("/api/visits"),
                Map.of("date", date.toString(), "description", "ate the Christmas tinsel", "petId", petId));
    }

    private ResultActions update(LocalDate date) throws Exception {
        return send(put("/api/visits/{id}", visitId), Map.of("date", date.toString(), "description", "check-up"));
    }

    private ResultActions send(MockHttpServletRequestBuilder request, Map<String, Object> body) throws Exception {
        return mockMvc
                .perform(request.contentType(MediaType.APPLICATION_JSON).content(mapper.writeValueAsString(body)));
    }
}
