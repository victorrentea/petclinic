package victor.training.petclinic.rest.dto;

import io.swagger.v3.oas.annotations.media.Schema;

import java.util.List;

import static io.swagger.v3.oas.annotations.media.Schema.RequiredMode.REQUIRED;

@Schema(description = "One page of owners.")
public record OwnerPageDto(
        @Schema(requiredMode = REQUIRED, description = "The owners on this page.") List<OwnerDto> content,
        @Schema(requiredMode = REQUIRED, example = "27",
                description = "How many owners match, across all pages.") long totalElements,
        @Schema(requiredMode = REQUIRED, example = "0", description = "Zero-based page index.") int page,
        @Schema(requiredMode = REQUIRED, example = "10", description = "The requested page size.") int size) {
}
