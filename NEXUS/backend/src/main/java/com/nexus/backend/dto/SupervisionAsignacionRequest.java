package com.nexus.backend.dto;

import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

/**
 * DTO para configurar la matriz de supervisión (1 revisora -> 1 o N ejecutivas revisadas).
 * Nota: Users.id en PostgreSQL es de tipo Long.
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SupervisionAsignacionRequest {

    @NotNull(message = "El ID de la ejecutiva revisora es obligatorio.")
    private Long revisoraId;

    // Lista de IDs de compañeras cuyas cotizaciones supervisará la revisora
    private List<Long> ejecutivasRevisadasIds;

    // Soporte opcional en caso de enviar una sola asignación individual
    private Long ejecutivaRevisadaId;

    // Si es true, reemplaza las asignaciones previas de la revisora por la nueva lista
    private Boolean reemplazar;
}
