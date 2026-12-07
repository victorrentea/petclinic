package victor.training.petclinic.rest;

import java.net.URI;
import java.util.List;

import io.swagger.v3.oas.annotations.media.ArraySchema;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.ExampleObject;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.util.UriComponentsBuilder;
import victor.training.petclinic.mapper.PetTypeMapper;
import victor.training.petclinic.domain.PetType;
import victor.training.petclinic.repository.PetTypeRepository;
import victor.training.petclinic.rest.dto.PetTypeDto;
import victor.training.petclinic.rest.dto.PetTypeFieldsDto;

@RestController
@RequestMapping("/api/pettypes")
@PreAuthorize("hasAnyRole(@roles.OWNER_ADMIN, @roles.VET_ADMIN)")
public class PetTypeRestController {

    private final PetTypeMapper petTypeMapper;
    private final PetTypeRepository petTypeRepository;

    public PetTypeRestController(PetTypeMapper petTypeMapper, PetTypeRepository petTypeRepository) {
        this.petTypeMapper = petTypeMapper;
        this.petTypeRepository = petTypeRepository;
    }

    @GetMapping(produces = "application/json")
    @ApiResponse(responseCode = "200", description = "OK",
            content = @Content(mediaType = "application/json",
                    array = @ArraySchema(schema = @Schema(implementation = PetTypeDto.class)),
                    examples = @ExampleObject(name = "sample", value = ApiExamples.PET_TYPES)))
    public List<PetTypeDto> listPetTypes() {
        return petTypeMapper.toPetTypeDtos(petTypeRepository.findAll());
    }

    @GetMapping("/{petTypeId}")
    public PetTypeDto getPetType(@PathVariable int petTypeId) {
        return petTypeMapper.toPetTypeDto(petTypeRepository.findById(petTypeId).orElseThrow());
    }

    @PreAuthorize("hasRole(@roles.VET_ADMIN)")
    @PostMapping(consumes = "application/json")
    public ResponseEntity<Void> addPetType(@RequestBody @Validated PetTypeFieldsDto petTypeFieldsDto) {
        PetType petType = petTypeMapper.toPetType(petTypeFieldsDto);
        petTypeRepository.save(petType);
        URI createdUri = UriComponentsBuilder.fromPath("/api/pettypes/{id}")
                .buildAndExpand(petType.getId()).toUri();
        return ResponseEntity.created(createdUri).build();
    }

    @PreAuthorize("hasRole(@roles.VET_ADMIN)")
    @PutMapping("/{petTypeId}")
    public void updatePetType(@PathVariable int petTypeId,
            @RequestBody @Validated PetTypeDto petTypeDto) {
        PetType currentPetType = petTypeRepository.findById(petTypeId).orElseThrow();
        currentPetType.setName(petTypeDto.getName());
        petTypeRepository.save(currentPetType);
    }

    @PreAuthorize("hasRole(@roles.VET_ADMIN)")
    @DeleteMapping("/{petTypeId}")
    public ResponseEntity<Void> deletePetType(@PathVariable int petTypeId) {
        try {
            PetType petType = petTypeRepository.findById(petTypeId).orElseThrow();
            petTypeRepository.delete(petType);
            return ResponseEntity.noContent().build();
        } catch (DataIntegrityViolationException ex) {
            throw new RuntimeException("PetType is in use by existing pets and cannot be deleted", ex);
        }
    }

}
