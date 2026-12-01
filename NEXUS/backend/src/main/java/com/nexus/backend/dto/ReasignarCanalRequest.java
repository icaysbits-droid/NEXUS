package com.nexus.backend.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class ReasignarCanalRequest {
    private Long nuevoUsuarioId; // ID numérico de Users (null si se desasigna)
}
