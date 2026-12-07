package victor.training.petclinic.rest;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.annotation.JsonInclude;
import jakarta.transaction.Transactional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import io.zonky.test.db.AutoConfigureEmbeddedDatabase;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.TestPropertySource;
import org.springframework.http.MediaType;
import victor.training.petclinic.domain.Specialty;
import victor.training.petclinic.domain.Vet;
import victor.training.petclinic.repository.VetRepository;
import victor.training.petclinic.rest.dto.SpecialtyDto;
import victor.training.petclinic.rest.dto.VetDto;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@TestPropertySource(properties = "petclinic.training.shard=vets")
@AutoConfigureEmbeddedDatabase(provider = AutoConfigureEmbeddedDatabase.DatabaseProvider.ZONKY)
@AutoConfigureMockMvc
@WithMockUser(roles = "VET_ADMIN")
@Transactional
public class VetTest {

    @Autowired
    MockMvc mockMvc;

    ObjectMapper mapper = new ObjectMapper()
            .setSerializationInclusion(JsonInclude.Include.ALWAYS);

    @Autowired
    VetRepository vetRepository;

    int vetId;

    @BeforeEach
    final void before() {
        Vet vet = new Vet();
        vet.setFirstName("James");
        vet.setLastName("Carter");
        vetRepository.save(vet);
        vetId = vet.getId();
    }

    private VetDto callGet(int vetId) throws Exception {
        String responseJson = mockMvc.perform(get("/api/vets/" + vetId))
                .andExpect(status().isOk())
                .andExpect(content().contentType("application/json"))
                .andReturn()
                .getResponse()
                .getContentAsString();
        return mapper.readValue(responseJson, VetDto.class);
    }

    @Test
    void getByIdOk() throws Exception {
        VetDto responseDto = callGet(vetId);

        assertThat(responseDto.getId()).isEqualTo(vetId);
        assertThat(responseDto.getFirstName()).isEqualTo("James");
        assertThat(responseDto.getLastName()).isEqualTo("Carter");
    }

    @Test
    void getById_notFound() throws Exception {
        mockMvc.perform(get("/api/vets/99999"))
                .andExpect(status().isNotFound());
    }

    @Test
    void create_ok() throws Exception {
        VetDto newVet = new VetDto()
                .setFirstName("Helen")
                .setLastName("Leary");

        mockMvc.perform(post("/api/vets")
                .content(mapper.writeValueAsString(newVet))
                .contentType(MediaType.APPLICATION_JSON_VALUE))
                .andExpect(status().isCreated());
    }

    @Test
    void create_withSpecialties_resolvesThemByName() throws Exception {
        SpecialtyDto radiology = new SpecialtyDto();
        radiology.setName("radiology");
        VetDto newVet = new VetDto()
                .setFirstName("Linda")
                .setLastName("Douglas")
                .setSpecialties(List.of(radiology));

        mockMvc.perform(post("/api/vets")
                .content(mapper.writeValueAsString(newVet))
                .contentType(MediaType.APPLICATION_JSON_VALUE))
                .andExpect(status().isCreated());

        Vet created = vetRepository.findAll().stream()
                .filter(v -> "Douglas".equals(v.getLastName()))
                .findFirst()
                .orElseThrow();
        assertThat(created.getSpecialties()).extracting(Specialty::getName).containsExactly("radiology");
        assertThat(created.getSpecialties()).allSatisfy(s -> assertThat(s.getId()).isNotNull());
    }

    @Test
    void create_invalid() throws Exception {
        VetDto newVet = new VetDto()
                .setFirstName(null) // invalid - null firstName
                .setLastName("Leary");

        mockMvc.perform(post("/api/vets")
                .content(mapper.writeValueAsString(newVet))
                .contentType(MediaType.APPLICATION_JSON_VALUE))
                .andExpect(status().is4xxClientError());
    }

    @Test
    void update_ok() throws Exception {
        VetDto existing = callGet(vetId);
        existing.setFirstName("JamesUpdated");

        mockMvc.perform(put("/api/vets/" + vetId)
                .content(mapper.writeValueAsString(existing))
                .contentType(MediaType.APPLICATION_JSON_VALUE))
                .andExpect(status().is2xxSuccessful());

        // assert the update took place
        VetDto updated = callGet(vetId);
        assertThat(updated.getFirstName()).isEqualTo("JamesUpdated");
    }

    @Test
    void update_invalid() throws Exception {
        VetDto existing = callGet(vetId);
        existing.setFirstName("");

        mockMvc.perform(put("/api/vets/" + vetId)
                .content(mapper.writeValueAsString(existing))
                .contentType(MediaType.APPLICATION_JSON_VALUE))
                .andExpect(status().isBadRequest());
    }

    @Test
    void delete_ok() throws Exception {
        mockMvc.perform(delete("/api/vets/" + vetId))
                .andExpect(status().is2xxSuccessful());

        mockMvc.perform(get("/api/vets/" + vetId))
                .andExpect(status().isNotFound());
    }

    @Test
    void delete_notFound() throws Exception {
        mockMvc.perform(delete("/api/vets/9999"))
                .andExpect(status().isNotFound());
    }
}
