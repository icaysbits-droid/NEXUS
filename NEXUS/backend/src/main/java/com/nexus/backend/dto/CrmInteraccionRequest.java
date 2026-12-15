package com.nexus.backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;

/**
 * DTO para registrar una interacción / contacto comercial en un seguimiento CRM.
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CrmInteraccionRequest {

    @NotBlank(message = "El tipo de contacto es obligatorio.")
    @Size(max = 30, message = "El tipo de contacto no puede superar 30 caracteres.")
    private String tipoContacto; // LLAMADA, WHATSAPP, CORREO, VISITA

    @NotBlank(message = "El resultado del contacto es obligatorio.")
    @Size(max = 60, message = "El resultado no puede superar 60 caracteres.")
    private String resultado; // CONTACTADO, SIN_RESPUESTA, SOLICITA_COTIZACION, REPROGRAMADO

    @NotBlank(message = "El comentario de la interacción es obligatorio.")
    @Size(max = 4000, message = "El comentario no puede superar 4000 caracteres.")
    private String comentario;

    private LocalDate proximaFechaContacto;
}
