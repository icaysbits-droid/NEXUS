package com.nexus.backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import lombok.Data;

/**
 * Payload de {@code POST /api/crm/google-sheets/formatos/{codigo}/cargar-cotizacion}.
 */
@Data
public class CargarCotizacionSheetRequest {

    @NotBlank(message = "Indica el alcance de la hoja (COLABORATIVO o INDIVIDUAL).")
    @Pattern(regexp = "(?i)\\s*(COLABORATIVO|INDIVIDUAL)\\s*", message = "El alcance debe ser COLABORATIVO o INDIVIDUAL.")
    private String alcance;

    /**
     * UUID de la cotización. Se recibe como texto y se valida en el servicio para responder 400
     * (y no 500) si no es un UUID válido.
     */
    @NotBlank(message = "Indica la cotización que quieres cargar.")
    private String cotizacionId;
}
