package com.nexus.backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class WhatsAppCanalRequest {

    @NotBlank(message = "El alias de la línea es obligatorio.")
    @Size(max = 100, message = "El alias no puede superar 100 caracteres.")
    private String aliasLinea;

    @NotBlank(message = "El número telefónico es obligatorio.")
    @Size(max = 25, message = "El número telefónico no puede superar 25 caracteres.")
    private String numeroTelefono;

    @Size(max = 50, message = "El Phone Number ID no puede superar 50 caracteres.")
    private String phoneNumberId;

    @Size(max = 50, message = "El WABA ID no puede superar 50 caracteres.")
    private String wabaId;

    private Long usuarioAsignadoId; // ID numérico de Users

    private Integer areaId; // ID del Área

    private Boolean esLineaDefault;
}
