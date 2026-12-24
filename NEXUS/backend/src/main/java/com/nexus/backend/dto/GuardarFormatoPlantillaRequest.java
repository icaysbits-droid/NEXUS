package com.nexus.backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Data;

/**
 * Payload de {@code POST /api/crm/formatos-diseno} (crear, Rev. 1) y {@code PUT /api/crm/formatos-diseno/{id}}
 * (nueva Rev.). {@code codigo} y {@code nombre} son obligatorios al crear; al guardar una nueva revisión el
 * código no se puede cambiar y un nombre vacío conserva el actual.
 */
@Data
public class GuardarFormatoPlantillaRequest {

    @Size(max = 40, message = "El código no puede pasar de 40 caracteres.")
    private String codigo;

    @Size(max = 150, message = "El nombre no puede pasar de 150 caracteres.")
    private String nombre;

    private String descripcion;

    @NotBlank(message = "Indica el motivo del cambio de la revisión.")
    private String motivoCambio;

    /** JSON (objeto) con la configuración de página y la lista ordenada de bloques visuales. */
    @NotBlank(message = "Captura el esquema JSON de la plantilla.")
    private String esquemaJson;
}
