package com.nexus.backend.service;

import com.nexus.backend.model.Client;
import com.nexus.backend.model.Cotizacion;
import com.nexus.backend.model.SeguimientoRemuestreo;
import com.nexus.backend.model.Users;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Herramientas de SOLO LECTURA (Function Calling de Gemini) para el asistente Toñito.
 *
 * Regla de seguridad estricta:
 * - Ningún método de esta clase crea, modifica ni elimina registros en PostgreSQL.
 * - Todas las consultas aplican aislamiento contextual por rol (anti-IDOR) a través de
 *   ClientService, CotizacionService y CrmService usando siempre `currentUser`.
 */
@Service
@RequiredArgsConstructor
@Slf4j
@Transactional(readOnly = true)
public class AiHerramientasLecturaService {

    public static final String TOOL_OBTENER_KPIS = "obtener_kpis_comerciales";
    public static final String TOOL_BUSCAR_CLIENTES = "buscar_clientes";
    public static final String TOOL_BUSCAR_COTIZACIONES = "buscar_cotizaciones";
    public static final String TOOL_CONSULTAR_VENCIMIENTOS = "consultar_vencimientos_radar";

    private final ClientService clientService;
    private final CotizacionService cotizacionService;
    private final CrmService crmService;

    /** Declaraciones de herramientas en formato oficial de Gemini (`tools: [{ functionDeclarations: [...] }]`). */
    public List<Map<String, Object>> declaracionesGemini() {
        Map<String, Object> declKpis = Map.of(
                "name", TOOL_OBTENER_KPIS,
                "description", "Obtiene los KPIs comerciales reales en tiempo real (clientes por estatus, cotizaciones por estatus y seguimientos del Radar de clientes). Para Jefa de Ventas/Admin devuelve datos globales; para Ejecutivas devuelve únicamente su cartera.",
                "parameters", Map.of(
                        "type", "OBJECT",
                        "properties", Map.of()
                )
        );

        Map<String, Object> declBuscarClientes = Map.of(
                "name", TOOL_BUSCAR_CLIENTES,
                "description", "Busca clientes registrados en PostgreSQL por razón social, clave de cliente o RFC (solo lectura, respetando la cartera del usuario).",
                "parameters", Map.of(
                        "type", "OBJECT",
                        "properties", Map.of(
                                "criterio", Map.of(
                                        "type", "STRING",
                                        "description", "Texto a buscar: nombre/razón social, clave (ej. CLI-0001) o RFC del cliente."
                                )
                        ),
                        "required", List.of("criterio")
                )
        );

        Map<String, Object> declVencimientos = Map.of(
                "name", TOOL_CONSULTAR_VENCIMIENTOS,
                "description", "Consulta los seguimientos de vencimiento en Radar de clientes (solo lectura, respetando la cartera del usuario). Útil para saber qué clientes están vencidos, urgentes o próximos a vencer.",
                "parameters", Map.of(
                        "type", "OBJECT",
                        "properties", Map.of(
                                "estatus", Map.of(
                                        "type", "STRING",
                                        "description", "Filtro opcional de estatus: VENCIDO, URGENTE, PROXIMO_VENCER, VIGENTE, CONTACTADO, RECOTIZADO o TODOS."
                                ),
                                "criterio", Map.of(
                                        "type", "STRING",
                                        "description", "Filtro opcional por nombre de cliente, servicio o norma."
                                )
                        )
                )
        );

        Map<String, Object> declBuscarCotizaciones = Map.of(
                "name", TOOL_BUSCAR_COTIZACIONES,
                "description", "Busca cotizaciones reales en PostgreSQL por folio (ej. COT-0011), nombre/clave del cliente o estatus, devolviendo el estatus exacto, estatus de revisión cruzada, modelo, norma, puntos, subtotal, descuento, IVA, total MXN, vigencia y ejecutiva. Úsala siempre que pregunten por el estatus o detalle de una cotización en lugar de mandar al usuario a buscarla manualmente.",
                "parameters", Map.of(
                        "type", "OBJECT",
                        "properties", Map.of(
                                "criterio", Map.of(
                                        "type", "STRING",
                                        "description", "Texto a buscar: folio de cotización, nombre del cliente, clave de cliente (ej. CLI-0013) o modelo."
                                ),
                                "estatus", Map.of(
                                        "type", "STRING",
                                        "description", "Filtro opcional de estatus: PENDIENTE, APROBADA, RECHAZADA o TODOS."
                                )
                        )
                )
        );

        return List.of(Map.of(
                "functionDeclarations", List.of(declKpis, declBuscarClientes, declBuscarCotizaciones, declVencimientos)
        ));
    }

    /** Ejecuta la herramienta de solo lectura solicitada por Gemini. */
    public Map<String, Object> ejecutar(String nombreFuncion, Map<String, Object> args, Users currentUser) {
        if (currentUser == null) {
            return Map.of("error", "Usuario no autenticado.");
        }
        Map<String, Object> safeArgs = args != null ? args : Map.of();
        try {
            return switch (nombreFuncion) {
                case TOOL_OBTENER_KPIS -> obtenerKpisComerciales(currentUser);
                case TOOL_BUSCAR_CLIENTES -> buscarClientes(asString(safeArgs.get("criterio")), currentUser);
                case TOOL_BUSCAR_COTIZACIONES -> buscarCotizaciones(
                        asString(safeArgs.get("criterio")),
                        asString(safeArgs.get("estatus")),
                        currentUser
                );
                case TOOL_CONSULTAR_VENCIMIENTOS -> consultarVencimientosRadar(
                        asString(safeArgs.get("estatus")),
                        asString(safeArgs.get("criterio")),
                        currentUser
                );
                default -> Map.of("error", "Herramienta no reconocida o no permitida (solo lectura).");
            };
        } catch (Exception e) {
            log.warn("Error ejecutando herramienta de lectura '{}': {}", nombreFuncion, e.getMessage());
            return Map.of("error", "No se pudo consultar la información solicitada.");
        }
    }

    private Map<String, Object> obtenerKpisComerciales(Users currentUser) {
        boolean alcanceGlobal = crmService.tieneAccesoGlobal(currentUser);
        Map<String, Object> kpisClientes = clientService.obtenerKpisPorEstatus(currentUser);
        Map<String, Object> kpisCotizaciones = cotizacionService.obtenerKpis(currentUser);
        Map<String, Object> radar = crmService.listarSeguimientos(null, null, null, currentUser);

        Map<String, Object> resultado = new LinkedHashMap<>();
        resultado.put("alcance", alcanceGlobal ? "GLOBAL (toda la empresa)" : "CARTERA_PROPIA (solo tus registros)");
        resultado.put("clientes", kpisClientes);
        resultado.put("cotizaciones", kpisCotizaciones);
        resultado.put("radarSeguimientos", radar.get("kpis"));
        return resultado;
    }

    private Map<String, Object> buscarClientes(String criterio, Users currentUser) {
        String q = criterio != null ? criterio.trim() : "";
        Page<Client> pagina = clientService.buscarPaginado(q, currentUser, PageRequest.of(0, 10));

        List<Map<String, Object>> items = new ArrayList<>();
        for (Client c : pagina.getContent()) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("claveCliente", texto(c.getClaveCliente()));
            m.put("razonSocial", texto(c.getRazonSocial()));
            m.put("rfc", texto(c.getRfc()));
            m.put("estatus", texto(c.getEstatus()));
            m.put("telefono", texto(c.getTelefono()));
            if (c.getEjecutivaAsignada() != null) {
                m.put("ejecutiva", (texto(c.getEjecutivaAsignada().getNombre()) + " " + texto(c.getEjecutivaAsignada().getApellido())).trim());
            }
            items.add(m);
        }

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("totalCoincidencias", pagina.getTotalElements());
        resp.put("mostrados", items.size());
        resp.put("clientes", items);
        return resp;
    }

    private Map<String, Object> buscarCotizaciones(String criterio, String estatus, Users currentUser) {
        String q = criterio != null ? criterio.trim() : null;
        String estNorm = (estatus != null && !estatus.isBlank() && !"TODOS".equalsIgnoreCase(estatus.trim()))
                ? estatus.trim().toUpperCase()
                : null;

        List<Cotizacion> lista = cotizacionService.buscar(q, estNorm, currentUser);
        int limite = Math.min(lista.size(), 15);
        List<Map<String, Object>> items = new ArrayList<>();
        for (int i = 0; i < limite; i++) {
            Cotizacion c = lista.get(i);
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("folio", texto(c.getFolio()));
            m.put("estatus", texto(c.getEstatus()));
            m.put("estatusRevision", "APROBADA".equalsIgnoreCase(c.getEstatusSupervision())
                    ? "REVISADA"
                    : texto(c.getEstatusSupervision()));
            if (c.getCliente() != null) {
                m.put("cliente", texto(c.getCliente().getRazonSocial()));
                m.put("claveCliente", texto(c.getCliente().getClaveCliente()));
            }
            if (c.getModelo() != null) {
                m.put("modeloFolio", texto(c.getModelo().getFolioModelo()));
                m.put("matriz", texto(c.getModelo().getMatriz()));
                m.put("norma", texto(c.getModelo().getNorma()));
                m.put("descripcionModelo", texto(c.getModelo().getDescripcion()));
            }
            m.put("puntosMuestreo", c.getPuntosMuestreo());
            m.put("subtotal", c.getSubtotal());
            m.put("descuentoPorcentaje", c.getDescuentoPorcentaje());
            m.put("iva", c.getIva());
            m.put("montoTotal", c.getMontoTotal());
            m.put("fechaEmision", c.getFechaEmision() != null ? c.getFechaEmision().toString() : "");
            m.put("fechaVigencia", c.getFechaVigencia() != null ? c.getFechaVigencia().toString() : "");
            if (c.getEjecutiva() != null) {
                m.put("elaboro", (texto(c.getEjecutiva().getNombre()) + " " + texto(c.getEjecutiva().getApellido())).trim());
            }
            if (c.getSupervisadaPor() != null) {
                m.put("reviso", (texto(c.getSupervisadaPor().getNombre()) + " " + texto(c.getSupervisadaPor().getApellido())).trim());
            }
            if (c.getAutorizadaPor() != null) {
                m.put("autorizo", (texto(c.getAutorizadaPor().getNombre()) + " " + texto(c.getAutorizadaPor().getApellido())).trim());
            }
            items.add(m);
        }

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("totalEncontradas", lista.size());
        resp.put("mostradas", items.size());
        resp.put("cotizaciones", items);
        return resp;
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> consultarVencimientosRadar(String estatus, String criterio, Users currentUser) {
        String estNorm = (estatus != null && !estatus.isBlank() && !"TODOS".equalsIgnoreCase(estatus.trim()))
                ? estatus.trim().toUpperCase()
                : null;
        Map<String, Object> radar = crmService.listarSeguimientos(criterio, estNorm, null, currentUser);
        List<SeguimientoRemuestreo> lista = radar.get("seguimientos") instanceof List<?> raw
                ? (List<SeguimientoRemuestreo>) raw
                : List.of();

        int limite = Math.min(lista.size(), 15);
        List<Map<String, Object>> items = new ArrayList<>();
        for (int i = 0; i < limite; i++) {
            SeguimientoRemuestreo s = lista.get(i);
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("cliente", s.getCliente() != null ? texto(s.getCliente().getRazonSocial()) : "N/D");
            m.put("claveCliente", s.getCliente() != null ? texto(s.getCliente().getClaveCliente()) : "");
            m.put("servicio", texto(s.getNombreServicio()));
            m.put("matriz", texto(s.getMatriz()));
            m.put("norma", texto(s.getNorma()));
            m.put("fechaVencimiento", s.getFechaVencimiento() != null ? s.getFechaVencimiento().toString() : "");
            m.put("horaVencimiento", s.getHoraVencimiento() != null ? s.getHoraVencimiento().toString() : "09:00");
            m.put("estatus", texto(s.getEstatusCrm()));
            items.add(m);
        }

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("totalEncontrados", lista.size());
        resp.put("mostrados", items.size());
        resp.put("kpis", radar.get("kpis"));
        resp.put("seguimientos", items);
        return resp;
    }

    private static String asString(Object val) {
        return val != null ? String.valueOf(val) : null;
    }

    private static String texto(String val) {
        return val != null ? val.trim() : "";
    }
}
