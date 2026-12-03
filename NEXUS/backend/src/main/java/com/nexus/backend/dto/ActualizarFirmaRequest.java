package com.nexus.backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * DTO para guardar o reemplazar la firma autógrafa de un usuario.
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ActualizarFirmaRequest {

    @NotBlank(message = "La firma autógrafa es obligatoria.")
    @Size(max = 200000, message = "La firma autógrafa excede el tamaño máximo permitido (200000 caracteres).")
    private String firmaAutografaUrl;
}
