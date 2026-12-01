package com.nexus.backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

/**
 * DTO para el envío de mensajes a través de la WhatsApp Cloud API (Meta).
 * Soporta envío de plantillas (template), texto libre (text) y documentos PDF (document).
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class WhatsAppSendRequest {

    @NotBlank(message = "El teléfono de destino es obligatorio.")
    @Size(max = 20, message = "El teléfono no puede superar 20 caracteres.")
    private String telefonoDestino; // Ej: 524421234567 o 4421234567

    @Builder.Default
    @Size(max = 20, message = "El tipo de mensaje no puede superar 20 caracteres.")
    private String tipo = "template"; // "template", "text" o "document"

    @Size(max = 4096, message = "El mensaje no puede superar los 4096 caracteres.")
    private String mensaje; // Cuerpo del texto (para tipo = "text" o caption de documento)

    @Size(max = 250, message = "El nombre de la plantilla no puede superar los 250 caracteres.")
    private String nombrePlantilla; // Ej: "hello_world" o plantilla aprobada en Meta

    @Builder.Default
    @Size(max = 15, message = "El código de idioma no puede superar los 15 caracteres.")
    private String idiomaPlantilla = "es_MX"; // Ej: "es_MX", "es", "en_US"

    private List<String> parametros; // Variables {{1}}, {{2}}, etc. para el cuerpo de la plantilla

    @Size(max = 500, message = "La URL del documento no puede superar los 500 caracteres.")
    private String documentoUrl; // URL pública del PDF (para tipo = "document")

    @Size(max = 150, message = "El nombre del documento no puede superar los 150 caracteres.")
    private String nombreDocumento; // Ej: "Cotizacion-COT-0001.pdf"
}
