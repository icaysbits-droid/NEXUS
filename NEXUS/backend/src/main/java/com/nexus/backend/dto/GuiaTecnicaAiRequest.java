package com.nexus.backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class GuiaTecnicaAiRequest {

    @NotBlank(message = "Escribe una pregunta para el asistente.")
    @Size(max = 1500, message = "La pregunta no puede exceder los 1500 caracteres.")
    private String pregunta;

    private String matriz;

    /**
     * Opcional: pantalla de NEXUS donde está la persona usuaria (ej. 'clientes', 'cotizaciones', 'crm', 'formatos',
     * 'guia-tecnica', 'supervision', 'generar-ss'). Solo una clave corta: va dentro del systemInstruction.
     */
    @Size(max = 40, message = "La pantalla actual no es válida.")
    @Pattern(regexp = "^[A-Za-z0-9_-]*$", message = "La pantalla actual no es válida.")
    private String pantallaActual;

    /** Opcional: módulo del historial ('TONITO_GLOBAL' o 'GUIA_TECNICA'); sin valor se usa 'GUIA_TECNICA'. */
    @Size(max = 40, message = "Módulo del asistente no válido.")
    @Pattern(regexp = "^[A-Za-z0-9_]*$", message = "Módulo del asistente no válido.")
    private String modulo;
}
