package com.nexus.backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;

/**
 * Payload de {@code PUT /api/crm/google-sheets/formatos/{codigo}/vincular}.
 */
@Data
public class VincularFormatoSheetRequest {

    @NotBlank(message = "Indica el alcance de la hoja (COLABORATIVO o INDIVIDUAL).")
    @Pattern(regexp = "(?i)\\s*(COLABORATIVO|INDIVIDUAL)\\s*", message = "El alcance debe ser COLABORATIVO o INDIVIDUAL.")
    private String alcance;

    /** URL de Google Sheets ({@code .../spreadsheets/d/{id}/...}) o el ID directo de la hoja. */
    @NotBlank(message = "Captura la URL o el ID de la hoja de Google Sheets.")
    private String spreadsheetUrlOId;

    /** Opcional. Si no se envía se usa el nombre de la primera pestaña real del archivo. */
    @Size(max = 100, message = "El nombre de la hoja no puede pasar de 100 caracteres.")
    private String hojaNombre;
}
