package victor.training.petclinic.rest;

import java.net.URI;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

import io.swagger.v3.oas.annotations.media.ArraySchema;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.ExampleObject;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import jakarta.transaction.Transactional;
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
import victor.training.petclinic.mapper.SpecialtyMapper;
import victor.training.petclinic.mapper.VetMapper;
import victor.training.petclinic.domain.Specialty;
import victor.training.petclinic.domain.Vet;
import victor.training.petclinic.repository.SpecialtyRepository;
import victor.training.petclinic.repository.VetRepository;
import victor.training.petclinic.rest.dto.VetDto;

@RestController
@RequestMapping("/api/vets")
@PreAuthorize("hasRole(@roles.VET_ADMIN)")
public class VetRestController {

    private final VetMapper vetMapper;
    private final SpecialtyMapper specialtyMapper;
    private final VetRepository vetRepository;
    private final SpecialtyRepository specialtyRepository;

    public VetRestController(
            VetMapper vetMapper,
            SpecialtyMapper specialtyMapper,
            VetRepository vetRepository,
            SpecialtyRepository specialtyRepository) {
        this.vetMapper = vetMapper;
        this.specialtyMapper = specialtyMapper;
        this.vetRepository = vetRepository;
        this.specialtyRepository = specialtyRepository;
    }

    @GetMapping
    @ApiResponse(responseCode = "200", description = "OK",
            content = @Content(mediaType = "application/json",
                    array = @ArraySchema(schema = @Schema(implementation = VetDto.class)),
                    examples = @ExampleObject(name = "sample", value = ApiExamples.VETS)))
    public List<VetDto> listVets() {
        return vetMapper.toVetDtos(vetRepository.findAll());
    }

    @GetMapping("{vetId}")
    public VetDto getVet(@PathVariable int vetId) {
        return vetMapper.toVetDto(vetRepository.findById(vetId).orElseThrow());
    }

    @PostMapping
    public ResponseEntity<Void> addVet(@RequestBody @Validated VetDto vetDto) {
        Vet vet = vetMapper.toVet(vetDto);
        updateSpecialties(vet);
        URI createdVetUri = UriComponentsBuilder.fromPath("/api/vets/{id}")
                .buildAndExpand(vet.getId()).toUri();
        return ResponseEntity.created(createdVetUri).build();
    }

    @PutMapping("{vetId}")
    public void updateVet(@PathVariable int vetId, @RequestBody @Validated VetDto vetDto) {
        Vet currentVet = vetRepository.findById(vetId).orElseThrow();
        currentVet.setFirstName(vetDto.getFirstName());
        currentVet.setLastName(vetDto.getLastName());
        currentVet.clearSpecialties();
        for (Specialty spec : specialtyMapper.toSpecialty(vetDto.getSpecialties())) {
            currentVet.addSpecialty(spec);
        }
        updateSpecialties(currentVet);
    }

    private void updateSpecialties(Vet currentVet) {
        if (currentVet.getNrOfSpecialties() > 0) {
            Set<String> names = currentVet.getSpecialties().stream().map(Specialty::getName)
                    .collect(Collectors.toSet());
            List<Specialty> specialties = specialtyRepository.findSpecialtiesByNameIn(names);
            currentVet.setSpecialties(specialties);
        }
        vetRepository.save(currentVet);
    }

    @Transactional
    @DeleteMapping("{vetId}")
    public void deleteVet(@PathVariable int vetId) {
        Vet vet = vetRepository.findById(vetId).orElseThrow();
        vetRepository.delete(vet);
    }
}
