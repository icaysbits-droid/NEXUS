package com.nexus.backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import lombok.Data;

/**
 * Payload de {@code PATCH /api/crm/formatos-diseno/{id}/revisiones/{revisionId}/dictaminar}.
 */
@Data
public class DictamenFormatoRevisionRequest {

    @NotBlank(message = "Indica el dictamen de la revisión (APROBADO o RECHAZADO).")
    @Pattern(regexp = "(?i)\\s*(APROBADO|RECHAZADO)\\s*", message = "El dictamen debe ser APROBADO o RECHAZADO.")
    private String estatusRevision;

    private String comentarioRevision;
}
