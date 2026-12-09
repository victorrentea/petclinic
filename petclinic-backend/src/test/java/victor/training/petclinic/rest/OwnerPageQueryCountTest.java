package victor.training.petclinic.rest;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDate;

import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.web.servlet.MockMvc;

import io.zonky.test.db.AutoConfigureEmbeddedDatabase;
import jakarta.persistence.EntityManager;
import jakarta.persistence.EntityManagerFactory;
import jakarta.transaction.Transactional;
import victor.training.petclinic.domain.Owner;
import victor.training.petclinic.domain.Pet;
import victor.training.petclinic.domain.PetType;
import victor.training.petclinic.domain.Visit;

/** A page of owners, with their pets and the pets' visits, costs the same SQL whatever its size. */
@SpringBootTest(properties = "spring.jpa.properties.hibernate.generate_statistics=true")
@AutoConfigureEmbeddedDatabase(provider = AutoConfigureEmbeddedDatabase.DatabaseProvider.ZONKY)
@AutoConfigureMockMvc
@WithMockUser(roles = "OWNER_ADMIN")
@Transactional
class OwnerPageQueryCountTest {
    /** owners page, COUNT(*), pets of the page's owners (joining their type), visits of those pets */
    private static final long STATEMENTS_PER_PAGE = 4;

    @Autowired
    MockMvc mockMvc;
    @Autowired
    EntityManager entityManager;
    @Autowired
    EntityManagerFactory entityManagerFactory;

    @BeforeEach
    void twentyOwnersWithTwoPetsAndOneVisitEach() {
        PetType dog = TestData.aPetType("dog");
        entityManager.persist(dog);
        for (int o = 0; o < 20; o++) {
            Owner owner = TestData.anOwner();
            owner.setLastName("Owner" + o);
            entityManager.persist(owner);
            for (int p = 0; p < 2; p++) {
                Pet pet = TestData.aPet();
                pet.setType(dog);
                pet.setOwner(owner);
                entityManager.persist(pet);
                Visit visit = new Visit();
                visit.setDate(LocalDate.now());
                visit.setDescription("check-up");
                visit.setPet(pet);
                entityManager.persist(visit);
            }
        }
        entityManager.flush();
        entityManager.clear();
    }

    @Test
    void statementCountDoesNotDependOnPageSize() throws Exception {
        assertThat(statementsToList(5)).isEqualTo(STATEMENTS_PER_PAGE);
        assertThat(statementsToList(20)).isEqualTo(STATEMENTS_PER_PAGE);
    }

    private long statementsToList(int size) throws Exception {
        entityManager.clear();
        Statistics statistics = entityManagerFactory.unwrap(SessionFactory.class).getStatistics();
        statistics.clear();
        mockMvc.perform(get("/api/owners?size=" + size))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(size))
                .andExpect(jsonPath("$.content[0].pets[0].visits.length()").value(1));
        return statistics.getPrepareStatementCount();
    }
}
