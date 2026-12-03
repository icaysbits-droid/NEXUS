package com.nexus.backend.dto;

import com.fasterxml.jackson.annotation.JsonAlias;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * DTO para reasignar (override puntual) o limpiar la supervisora de una cotización específica.
 * Si revisorId es null, se elimina el override puntual y aplica la matriz general.
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AsignarSupervisorRequest {

    @JsonAlias({"revisorAsignadoId", "supervisorId"})
    private Long revisorId;
}
