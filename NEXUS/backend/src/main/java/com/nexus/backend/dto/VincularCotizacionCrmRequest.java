package com.nexus.backend.dto;

import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.UUID;

/**
 * DTO para vincular una nueva cotización a un seguimiento CRM (marca RECOTIZADO).
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class VincularCotizacionCrmRequest {

    @NotNull(message = "El ID de la cotización es obligatorio.")
    private UUID cotizacionId;
}
