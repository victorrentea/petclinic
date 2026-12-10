package victor.training.petclinic.rest.dto;

import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;

@Schema(description = "One page of owners, with the totals of every owner matching the filter.")
public record OwnerPageDto(
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED) List<OwnerDto> content,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED, example = "52") long totalElements,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED, example = "6") int totalPages,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED, example = "0",
                description = "0-based page index") int number,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED, example = "10") int size) {
}
