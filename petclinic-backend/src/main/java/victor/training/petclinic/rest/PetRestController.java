package victor.training.petclinic.rest;

import java.util.List;

import io.swagger.v3.oas.annotations.media.ArraySchema;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.ExampleObject;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import jakarta.transaction.Transactional;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;
import victor.training.petclinic.mapper.PetMapper;
import victor.training.petclinic.domain.Pet;
import victor.training.petclinic.repository.PetRepository;
import victor.training.petclinic.rest.dto.PetDto;

@RestController
@RequestMapping("/api/pets")
@PreAuthorize("hasRole(@roles.OWNER_ADMIN)")
public class PetRestController {

    private final PetRepository petRepository;
    private final PetMapper petMapper;

    public PetRestController(PetRepository petRepository, PetMapper petMapper) {
        this.petRepository = petRepository;
        this.petMapper = petMapper;
    }

    @GetMapping("/{petId}")
    public PetDto getPet(@PathVariable int petId) {
        return petMapper.toPetDto(petRepository.findById(petId).orElseThrow());
    }

    @GetMapping(produces = "application/json")
    @ApiResponse(responseCode = "200", description = "OK",
            content = @Content(mediaType = "application/json",
                    array = @ArraySchema(schema = @Schema(implementation = PetDto.class)),
                    examples = @ExampleObject(name = "sample", value = ApiExamples.PETS)))
    public List<PetDto> listPets() {
        return petMapper.toPetsDto(petRepository.findAll());
    }

    @PutMapping("/{petId}")
    @Transactional
    public void updatePet(@PathVariable int petId, @Validated @RequestBody PetDto petDto) {
        Pet currentPet = petRepository.findById(petId).orElseThrow();
        currentPet.setBirthDate(petDto.getBirthDate());
        currentPet.setName(petDto.getName());
        currentPet.setType(petMapper.toPetType(petDto.getType()));
    }

    @DeleteMapping("/{petId}")
    public void deletePet(@PathVariable int petId) {
        Pet pet = petRepository.findById(petId).orElseThrow();
        petRepository.delete(pet);
    }

}
