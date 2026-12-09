package victor.training.petclinic.rest.dto;

import io.swagger.v3.oas.annotations.media.Schema;

import java.util.List;

@Schema(description = "One page of owners, and how many owners match the filter in total.")
public record OwnerPageDto(
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED,
                description = "The owners on the requested page.") List<OwnerDto> content,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED, example = "26",
                description = "Owners matching the filter, on all pages.") long totalElements) {
}
