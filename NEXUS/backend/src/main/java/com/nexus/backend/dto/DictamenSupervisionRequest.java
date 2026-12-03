package com.nexus.backend.dto;

import com.fasterxml.jackson.annotation.JsonAlias;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * DTO para emitir el dictamen de supervisión sobre una cotización.
 * Valores permitidos en estatusSupervision: EN_REVISION, APROBADA, CON_OBSERVACIONES.
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DictamenSupervisionRequest {

    @NotBlank(message = "El estatus de supervisión es obligatorio.")
    @Size(max = 30, message = "El estatus de supervisión no puede exceder 30 caracteres.")
    private String estatusSupervision;

    @JsonAlias({"observacionesSupervision"})
    @Size(max = 4000, message = "Las observaciones no pueden exceder 4000 caracteres.")
    private String observaciones;
}
