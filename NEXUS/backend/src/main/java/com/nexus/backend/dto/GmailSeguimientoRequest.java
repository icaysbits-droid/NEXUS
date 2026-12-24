package com.nexus.backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.util.UUID;

@Data
public class GmailSeguimientoRequest {

    @NotNull(message = "El identificador del seguimiento es obligatorio.")
    private UUID seguimientoId;

    private String destinatario;

    @NotBlank(message = "El asunto del correo es obligatorio.")
    private String asunto;

    @NotBlank(message = "El mensaje del correo es obligatorio.")
    private String mensaje;
}
