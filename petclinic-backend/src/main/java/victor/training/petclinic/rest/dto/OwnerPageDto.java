package victor.training.petclinic.rest.dto;

import io.swagger.v3.oas.annotations.media.Schema;

import java.util.List;

import static io.swagger.v3.oas.annotations.media.Schema.RequiredMode.REQUIRED;

@Schema(description = "One page of owners, with the counts of the whole (filtered) result.")
public record OwnerPageDto(
        @Schema(requiredMode = REQUIRED,
                description = "The owners on this page, with their pets.") List<OwnerDto> content,
        @Schema(requiredMode = REQUIRED, description = "Owners matching the filter, on all pages.") long totalElements,
        @Schema(requiredMode = REQUIRED) int totalPages,
        @Schema(requiredMode = REQUIRED, description = "0-based index of this page.") int number,
        @Schema(requiredMode = REQUIRED) int size) {
}
