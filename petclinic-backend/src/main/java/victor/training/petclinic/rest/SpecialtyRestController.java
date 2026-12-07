package victor.training.petclinic.rest;

import java.util.List;

import io.swagger.v3.oas.annotations.media.ArraySchema;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.ExampleObject;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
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
import victor.training.petclinic.domain.Specialty;
import victor.training.petclinic.repository.SpecialtyRepository;
import victor.training.petclinic.rest.dto.SpecialtyDto;

@RestController
@RequestMapping("/api")
@PreAuthorize("hasRole(@roles.VET_ADMIN)")
public class SpecialtyRestController {
    private final SpecialtyRepository specialtyRepository;
    private final SpecialtyMapper specialtyMapper;
    private final SpecialtyFeed specialtyFeed; // invalidated on every mutation so the polling feed stays fresh

    public SpecialtyRestController(
            SpecialtyRepository specialtyRepository,
            SpecialtyMapper specialtyMapper,
            SpecialtyFeed specialtyFeed) {
        this.specialtyRepository = specialtyRepository;
        this.specialtyMapper = specialtyMapper;
        this.specialtyFeed = specialtyFeed;
    }

    @GetMapping("/specialties")
    @ApiResponse(responseCode = "200", description = "OK",
            content = @Content(mediaType = "application/json",
                    array = @ArraySchema(schema = @Schema(implementation = SpecialtyDto.class)),
                    examples = @ExampleObject(name = "sample", value = ApiExamples.SPECIALTIES)))
    public List<SpecialtyDto> listSpecialties() {
        return specialtyMapper.toSpecialtyDtos(specialtyRepository.findAll());
    }

    @GetMapping("/specialties/{specialtyId}")
    public SpecialtyDto getSpecialty(@PathVariable int specialtyId) {
        Specialty specialty = specialtyRepository.findById(specialtyId).orElseThrow();
        return specialtyMapper.toSpecialtyDto(specialty);
    }

    @PostMapping("/specialties")
    public ResponseEntity<Void> addSpecialty(@RequestBody @Validated SpecialtyDto specialtyDto) {
        Specialty specialty = specialtyMapper.toSpecialty(specialtyDto);
        specialtyRepository.save(specialty);
        specialtyFeed.invalidate();
        return ResponseEntity.created(UriComponentsBuilder.fromPath("/api/specialties/{id}")
                .buildAndExpand(specialty.getId()).toUri())
                .build();
    }

    @PutMapping("/specialties/{specialtyId}")
    public void updateSpecialty(@PathVariable int specialtyId, @RequestBody @Validated SpecialtyDto specialtyDto) {
        Specialty currentSpecialty = specialtyRepository.findById(specialtyId).orElseThrow();
        currentSpecialty.setName(specialtyDto.getName());
        currentSpecialty.setDescription(specialtyDto.getDescription());
        specialtyRepository.save(currentSpecialty);
        specialtyFeed.invalidate();
    }

    @Transactional
    @DeleteMapping("/specialties/{specialtyId}")
    public void deleteSpecialty(@PathVariable int specialtyId) {
        Specialty specialty = specialtyRepository.findById(specialtyId).orElseThrow();
        specialtyRepository.delete(specialty);
        specialtyFeed.invalidate();
    }
}
