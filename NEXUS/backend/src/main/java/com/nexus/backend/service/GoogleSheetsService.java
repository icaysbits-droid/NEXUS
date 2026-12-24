package com.nexus.backend.service;

import com.nexus.backend.dto.CargarCotizacionSheetRequest;
import com.nexus.backend.dto.VincularFormatoSheetRequest;
import com.nexus.backend.model.Cotizacion;
import com.nexus.backend.model.CrmFormatoSheet;
import com.nexus.backend.model.ModeloCotizacion;
import com.nexus.backend.model.Users;
import com.nexus.backend.repository.CrmFormatoSheetRepository;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/**
 * Formatos con Google Sheets (`/api/crm/google-sheets`).
 *
 * Reutiliza la sesión OAuth2 de Google (@icays.mx) de {@link GoogleCalendarService}, que ya solicita
 * los scopes {@code spreadsheets} y {@code drive.file}. Los tokens nunca se registran en logs ni se devuelven.
 *
 * Por ahora solo está habilitado el formato {@code VEF-04}.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class GoogleSheetsService {

    private static final String SHEETS_ENDPOINT = "https://sheets.googleapis.com/v4/spreadsheets";
    private static final String DRIVE_FILES_ENDPOINT = "https://www.googleapis.com/drive/v3/files";
    private static final String URL_HOJA_BASE = "https://docs.google.com/spreadsheets/d/";

    private static final Pattern PATRON_URL_SHEETS = Pattern.compile("/spreadsheets/d/([a-zA-Z0-9_-]+)");
    private static final Pattern PATRON_ID_SHEETS = Pattern.compile("^[a-zA-Z0-9_-]+$");
    private static final int LARGO_MAXIMO_SPREADSHEET_ID = 255;
    private static final int LARGO_MAXIMO_HOJA_NOMBRE = 100;
    private static final String DOMINIO_DEFAULT = "icays.mx";
    private static final List<String> ROLES_HOJA_COLABORATIVA = List.of("JEFA_VENTAS", "ADMIN", "SUPER_ADMIN");

    private static final String CODIGO_VEF04 = "VEF-04";

    /**
     * Formatos habilitados. Solo VEF-04 por ahora. Al crear la hoja se aplica la plantilla visual oficial
     * (ver "PLANTILLA VISUAL VEF-04"), que sustituye a la fila de 14 encabezados de la primera versión.
     */
    private static final Set<String> FORMATOS_HABILITADOS = Set.of(CODIGO_VEF04);

    private static final ParameterizedTypeReference<Map<String, Object>> MAP_TYPE = new ParameterizedTypeReference<>() {};

    // -------------------------------------------------------------------------
    // Plantilla visual VEF-04 (primera pestaña, sheetId = 0). Filas 1-based como en Google Sheets;
    // columnas 0-based (A = 0 ... E = 4).
    // -------------------------------------------------------------------------
    private static final int SHEET_ID_PLANTILLA = 0;

    private static final int COL_A = 0;
    private static final int COL_B = 1;
    private static final int COL_C = 2;
    private static final int COL_D = 3;
    private static final int COL_E = 4;
    private static final int TOTAL_COLUMNAS = 5;
    /** Clave | Descripción del Análisis / Servicio | Puntos | Precio Unitario | Importe (px). */
    private static final int[] ANCHOS_COLUMNAS = {160, 360, 90, 140, 170};

    private static final int FILA_ENCABEZADO_FIN = 4;
    private static final int FILA_FOLIO = 2;
    private static final int FILA_FECHA_EMISION = 3;
    private static final int FILA_VIGENCIA = 4;

    private static final int FILA_SECCION_CLIENTE = 6;
    private static final int FILA_CLIENTE = 7;
    private static final int FILA_RFC = 8;
    private static final int FILA_TELEFONO = 9;
    private static final int FILA_CORREO = 10;
    private static final int FILA_DOMICILIO = 11;
    private static final int FILA_CONTACTO = 12;

    private static final int FILA_RESPONSABLE_MUESTREO = 7;
    private static final int FILA_EJECUTIVA = 8;
    private static final int FILA_FRECUENCIA_SERVICIO = 9;
    private static final int FILA_FRECUENCIA_MUESTREO = 10;
    private static final int FILA_FORMA_PAGO = 11;
    private static final int FILA_TIEMPO_ENTREGA = 12;

    private static final int FILA_CABECERA_PARTIDAS = 14;
    private static final int FILA_PRIMERA_PARTIDA = 15;
    private static final int PARTIDAS_POR_DEFECTO = 6;
    private static final int FILA_ULTIMA_PARTIDA = FILA_PRIMERA_PARTIDA + PARTIDAS_POR_DEFECTO - 1;

    private static final int FILA_SUBTOTAL = FILA_ULTIMA_PARTIDA + 2;
    private static final int FILA_DESCUENTO = FILA_SUBTOTAL + 1;
    private static final int FILA_MONTO_DESCUENTO = FILA_SUBTOTAL + 2;
    private static final int FILA_IVA = FILA_SUBTOTAL + 3;
    private static final int FILA_TOTAL = FILA_SUBTOTAL + 4;

    private static final int FILA_SECCION_NOTAS = FILA_TOTAL + 2;
    private static final int FILA_ELABORO = FILA_SECCION_NOTAS + 1;
    private static final int FILA_REVISO = FILA_SECCION_NOTAS + 2;
    private static final int FILA_AUTORIZO = FILA_SECCION_NOTAS + 3;
    private static final int FILA_NOTAS_INICIO = FILA_SECCION_NOTAS + 4;
    private static final int FILA_NOTAS_FIN = FILA_NOTAS_INICIO + 3;

    private static final int FILA_SECCION_BANCOS = FILA_NOTAS_FIN + 2;
    private static final int FILA_BANCO = FILA_SECCION_BANCOS + 1;
    private static final int FILA_CLABE = FILA_SECCION_BANCOS + 2;
    private static final int FILA_EMA = FILA_SECCION_BANCOS + 3;
    private static final int FILA_APROBACIONES = FILA_SECCION_BANCOS + 4;
    private static final int ULTIMA_FILA_PLANTILLA = FILA_APROBACIONES;

    private static final String COLOR_AZUL_MARINO = "#0f2a4a";
    private static final String COLOR_AZUL_TABLA = "#0284c7";
    private static final String COLOR_BLANCO = "#ffffff";
    private static final String COLOR_TEXTO = "#0f172a";
    private static final String COLOR_ETIQUETA = "#f1f5f9";
    private static final String COLOR_SECCION = "#e0f2fe";
    private static final String COLOR_BORDE = "#94a3b8";
    private static final String FORMATO_MONEDA = "$#,##0.00";
    private static final String FORMATO_PORCENTAJE = "0.00%";
    private static final DateTimeFormatter FORMATO_FECHA = DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private static final BigDecimal CIEN = new BigDecimal("100");

    private final CrmFormatoSheetRepository formatoSheetRepository;
    private final GoogleCalendarService googleCalendarService;
    private final CotizacionService cotizacionService;
    private final AuditService auditService;

    private final RestClient restClient = RestClient.create();

    @Value("${google.calendar.hosted-domain:icays.mx}")
    private String hostedDomain;

    // =========================================================================
    // CATÁLOGO
    // =========================================================================

    /**
     * Catálogo de formatos activos con su configuración COLABORATIVO y la INDIVIDUAL del usuario autenticado.
     */
    @Transactional(readOnly = true)
    public List<Map<String, Object>> listarFormatos(Users currentUser) {
        List<CrmFormatoSheet> base = formatoSheetRepository
                .findByAlcanceAndUsuarioIsNullAndActivoTrueOrderByCodigoAsc(CrmFormatoSheet.Alcance.COLABORATIVO)
                .stream()
                .filter(f -> FORMATOS_HABILITADOS.contains(f.getCodigo()))
                .toList();

        Map<String, CrmFormatoSheet> individuales = formatoSheetRepository
                .findByAlcanceAndUsuario_Id(CrmFormatoSheet.Alcance.INDIVIDUAL, currentUser.getId())
                .stream()
                .collect(Collectors.toMap(CrmFormatoSheet::getCodigo, Function.identity(), (a, b) -> a));

        List<Map<String, Object>> respuesta = new ArrayList<>();
        for (CrmFormatoSheet formato : base) {
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("codigo", formato.getCodigo());
            item.put("nombre", formato.getNombre());
            item.put("descripcion", formato.getDescripcion());
            item.put("colaborativo", describirConfiguracion(CrmFormatoSheet.Alcance.COLABORATIVO, formato));
            item.put("individual", describirConfiguracion(
                    CrmFormatoSheet.Alcance.INDIVIDUAL,
                    individuales.get(formato.getCodigo())
            ));
            respuesta.add(item);
        }
        return respuesta;
    }

    // =========================================================================
    // CREAR HOJA NUEVA
    // =========================================================================

    /**
     * Crea un Google Sheet para el formato y le aplica la plantilla visual oficial VEF-04 en la pestaña
     * "Datos" (sheetId 0). Si es COLABORATIVO (solo Jefa de Ventas / Admin / Super Admin), intenta darle
     * permiso de edición al dominio; si Workspace lo impide, la hoja se crea igual y la respuesta trae
     * {@code compartidoConDominio = false} y una {@code advertencia}. Si Google rechaza la plantilla, la
     * hoja también se conserva (para no dejar archivos huérfanos en Drive) y la {@code advertencia} lo indica.
     */
    public Map<String, Object> crearSheetParaFormato(
            String codigo,
            String alcance,
            Users currentUser,
            HttpServletRequest httpReq
    ) {
        String codigoNorm = normalizarCodigo(codigo);
        CrmFormatoSheet.Alcance alcanceNorm = parsearAlcance(alcance);
        CrmFormatoSheet base = obtenerFormatoBase(codigoNorm);
        validarPermisoAlcance(alcanceNorm, currentUser);

        CrmFormatoSheet registro = buscarRegistro(base, alcanceNorm, currentUser);
        if (registro != null && tieneHoja(registro)) {
            throw new IllegalArgumentException(
                    "El formato " + codigoNorm + " ya tiene una hoja de Google Sheets "
                            + etiquetaAlcance(alcanceNorm) + " vinculada."
            );
        }

        String accessToken = exigirTokenGoogle(currentUser.getId());

        String sufijo = alcanceNorm == CrmFormatoSheet.Alcance.COLABORATIVO
                ? "Colaborativo"
                : nombreUsuario(currentUser);
        String titulo = "ICAYS NEXUS - " + codigoNorm + " (" + sufijo + ")";

        String spreadsheetId = crearSpreadsheet(accessToken, titulo, CrmFormatoSheet.HOJA_NOMBRE_DEFAULT);

        boolean plantillaAplicada = aplicarPlantillaSinBloquear(accessToken, spreadsheetId);

        // null = no aplica (INDIVIDUAL); true/false = resultado de compartir la COLABORATIVA con el dominio
        Boolean compartidoConDominio = alcanceNorm == CrmFormatoSheet.Alcance.COLABORATIVO
                ? compartirConDominio(accessToken, spreadsheetId)
                : null;

        if (registro == null) {
            registro = nuevoRegistroIndividual(base, currentUser);
        }
        registro.setSpreadsheetId(spreadsheetId);
        registro.setSpreadsheetUrl(urlEdicion(spreadsheetId));
        registro.setHojaNombre(CrmFormatoSheet.HOJA_NOMBRE_DEFAULT);
        registro.setActualizadoPor(currentUser);
        CrmFormatoSheet guardado = formatoSheetRepository.save(registro);

        boolean sinCompartir = Boolean.FALSE.equals(compartidoConDominio);
        auditService.registrarEvento(
                currentUser,
                "CREAR_FORMATO_GOOGLE_SHEETS",
                "CRM",
                String.format("Hoja de Google Sheets creada para el formato %s (%s): %s.%s%s",
                        codigoNorm, etiquetaAlcance(alcanceNorm), spreadsheetId,
                        plantillaAplicada ? "" : " No se pudo aplicar la plantilla visual " + codigoNorm + ".",
                        sinCompartir ? " Google Workspace no permitió compartirla con el dominio." : ""),
                (sinCompartir || !plantillaAplicada) ? "WARN" : "SUCCESS",
                httpReq
        );

        List<String> advertencias = new ArrayList<>();
        if (!plantillaAplicada) {
            advertencias.add("La hoja se creó, pero Google no permitió aplicar la plantilla visual " + codigoNorm
                    + "; puedes volver a aplicarla más tarde.");
        }
        if (sinCompartir) {
            advertencias.add("La hoja se creó, pero Google Workspace no permitió compartirla automáticamente con @"
                    + dominioWorkspace()
                    + ". Compártela desde Google Sheets para que el equipo pueda editarla.");
        }

        Map<String, Object> resp = describirResultado(guardado, alcanceNorm);
        resp.put("compartidoConDominio", compartidoConDominio);
        resp.put("advertencia", advertencias.isEmpty() ? null : String.join(" ", advertencias));
        return resp;
    }

    // =========================================================================
    // VINCULAR HOJA EXISTENTE
    // =========================================================================

    /**
     * Vincula una hoja existente (URL o ID) al registro COLABORATIVO del formato (solo Jefa de Ventas /
     * Admin / Super Admin) o al INDIVIDUAL del usuario. El registro se resuelve siempre con el usuario
     * autenticado, nunca con IDs del request (anti-IDOR). Si no se manda {@code hojaNombre}, se usa el
     * nombre de la primera pestaña real del archivo (metadata de Google Sheets).
     */
    public Map<String, Object> vincularSheetExistente(
            String codigo,
            VincularFormatoSheetRequest req,
            Users currentUser,
            HttpServletRequest httpReq
    ) {
        String codigoNorm = normalizarCodigo(codigo);
        CrmFormatoSheet.Alcance alcanceNorm = parsearAlcance(req.getAlcance());
        String spreadsheetId = extraerSpreadsheetId(req.getSpreadsheetUrlOId());
        CrmFormatoSheet base = obtenerFormatoBase(codigoNorm);
        validarPermisoAlcance(alcanceNorm, currentUser);

        String accessToken = exigirTokenGoogle(currentUser.getId());
        MetadataSpreadsheet metadata = leerMetadataSpreadsheet(accessToken, spreadsheetId);
        String tituloHoja = metadata.titulo();
        String hojaNombre = resolverHojaNombre(req.getHojaNombre(), metadata.primeraHoja());

        CrmFormatoSheet registro = buscarRegistro(base, alcanceNorm, currentUser);
        if (registro == null) {
            registro = nuevoRegistroIndividual(base, currentUser);
        }
        String spreadsheetPrevio = registro.getSpreadsheetId();

        registro.setSpreadsheetId(spreadsheetId);
        registro.setSpreadsheetUrl(urlEdicion(spreadsheetId));
        registro.setHojaNombre(hojaNombre);
        registro.setActualizadoPor(currentUser);
        CrmFormatoSheet guardado = formatoSheetRepository.save(registro);

        String reemplazo = (spreadsheetPrevio != null && !spreadsheetPrevio.isBlank()
                && !spreadsheetPrevio.equals(spreadsheetId))
                ? " Reemplaza a: " + spreadsheetPrevio + "."
                : "";
        auditService.registrarEvento(
                currentUser,
                "VINCULAR_FORMATO_GOOGLE_SHEETS",
                "CRM",
                String.format("Hoja de Google Sheets '%s' vinculada al formato %s (%s): %s.%s",
                        tituloHoja != null ? tituloHoja : "sin título",
                        codigoNorm, etiquetaAlcance(alcanceNorm), spreadsheetId, reemplazo),
                "SUCCESS",
                httpReq
        );

        return describirResultado(guardado, alcanceNorm);
    }

    // =========================================================================
    // APLICAR PLANTILLA EN HOJA VINCULADA
    // =========================================================================

    /**
     * Aplica la plantilla visual del formato sobre la hoja ya vinculada (pestaña sheetId 0). Borra el
     * contenido y el formato previos de esa pestaña. COLABORATIVO: solo Jefa de Ventas / Admin / Super Admin;
     * INDIVIDUAL: el titular (el registro se resuelve con el usuario autenticado, anti-IDOR).
     */
    public Map<String, Object> aplicarPlantillaEnHojaVinculada(
            String codigo,
            String alcance,
            Users currentUser,
            HttpServletRequest httpReq
    ) {
        String codigoNorm = normalizarCodigo(codigo);
        CrmFormatoSheet.Alcance alcanceNorm = parsearAlcance(alcance);
        CrmFormatoSheet base = obtenerFormatoBase(codigoNorm);
        validarPermisoAlcance(alcanceNorm, currentUser,
                "Solo la Jefa de Ventas o Administración pueden aplicar la plantilla en la hoja colaborativa.");
        CrmFormatoSheet registro = exigirHojaVinculada(base, alcanceNorm, currentUser);

        String accessToken = exigirTokenGoogle(currentUser.getId());
        String spreadsheetId = registro.getSpreadsheetId();
        PestanaPlantilla pestana = resolverPestanaPlantilla(accessToken, spreadsheetId);
        aplicarPlantillaVef04(accessToken, spreadsheetId, pestana.sheetId(), pestana.titulo());

        auditService.registrarEvento(
                currentUser,
                "APLICAR_PLANTILLA_FORMATO_GOOGLE_SHEETS",
                "CRM",
                String.format("Plantilla visual %s aplicada en la hoja de Google Sheets (%s): %s, pestaña '%s'.",
                        codigoNorm, etiquetaAlcance(alcanceNorm), spreadsheetId, pestana.titulo()),
                "SUCCESS",
                httpReq
        );

        return describirResultado(registro, alcanceNorm);
    }

    // =========================================================================
    // CARGAR COTIZACIÓN EN LA PLANTILLA
    // =========================================================================

    /**
     * Vuelve a aplicar (limpia) la plantilla VEF-04 en la hoja vinculada y la rellena con los datos de una
     * cotización existente. El acceso a la cotización se valida con
     * {@link CotizacionService#buscarPorId(UUID, Users)} (anti-IDOR); las fórmulas de Importe, Subtotal,
     * Monto Descuento, IVA y Total se conservan porque los datos solo se escriben en celdas de captura.
     */
    public Map<String, Object> cargarCotizacionEnHoja(
            String codigo,
            CargarCotizacionSheetRequest req,
            Users currentUser,
            HttpServletRequest httpReq
    ) {
        String codigoNorm = normalizarCodigo(codigo);
        CrmFormatoSheet.Alcance alcanceNorm = parsearAlcance(req.getAlcance());
        UUID cotizacionId = parsearCotizacionId(req.getCotizacionId());
        CrmFormatoSheet base = obtenerFormatoBase(codigoNorm);
        validarPermisoAlcance(alcanceNorm, currentUser,
                "Solo la Jefa de Ventas o Administración pueden cargar cotizaciones en la hoja colaborativa.");

        Cotizacion cotizacion = cotizacionService.buscarPorId(cotizacionId, currentUser)
                .orElseThrow(() -> new IllegalArgumentException("La cotización solicitada no existe."));

        CrmFormatoSheet registro = exigirHojaVinculada(base, alcanceNorm, currentUser);

        String accessToken = exigirTokenGoogle(currentUser.getId());
        String spreadsheetId = registro.getSpreadsheetId();
        PestanaPlantilla pestana = resolverPestanaPlantilla(accessToken, spreadsheetId);
        aplicarPlantillaVef04(accessToken, spreadsheetId, pestana.sheetId(), pestana.titulo());
        escribirDatosCotizacion(accessToken, spreadsheetId, pestana.titulo(), cotizacion);

        auditService.registrarEvento(
                currentUser,
                "CARGAR_COTIZACION_SHEET",
                "CRM",
                String.format("Cotización %s cargada en la plantilla %s de Google Sheets (%s): %s, pestaña '%s'.",
                        cotizacion.getFolio(), codigoNorm, etiquetaAlcance(alcanceNorm), spreadsheetId, pestana.titulo()),
                "SUCCESS",
                httpReq
        );

        return describirResultado(registro, alcanceNorm);
    }

    // =========================================================================
    // AUXILIARES DE NEGOCIO
    // =========================================================================

    /** Crear o reemplazar la hoja COLABORATIVA es exclusivo de Jefa de Ventas, Admin y Super Admin. */
    private static void validarPermisoAlcance(CrmFormatoSheet.Alcance alcance, Users currentUser) {
        validarPermisoAlcance(alcance, currentUser,
                "Solo la Jefa de Ventas o Administración pueden crear o reemplazar la hoja colaborativa.");
    }

    private static void validarPermisoAlcance(CrmFormatoSheet.Alcance alcance, Users currentUser, String mensaje) {
        if (alcance == CrmFormatoSheet.Alcance.COLABORATIVO && !puedeGestionarHojaColaborativa(currentUser)) {
            throw new AccessDeniedException(mensaje);
        }
    }

    /** Registro del alcance con hoja vinculada; 400 si todavía no tiene. */
    private CrmFormatoSheet exigirHojaVinculada(CrmFormatoSheet base, CrmFormatoSheet.Alcance alcance, Users currentUser) {
        CrmFormatoSheet registro = buscarRegistro(base, alcance, currentUser);
        if (registro == null || !tieneHoja(registro)) {
            throw new IllegalArgumentException(
                    "El formato " + base.getCodigo() + " no tiene una hoja de Google Sheets "
                            + etiquetaAlcance(alcance) + " vinculada."
            );
        }
        return registro;
    }

    private static UUID parsearCotizacionId(String valor) {
        try {
            return UUID.fromString(valor.trim());
        } catch (IllegalArgumentException | NullPointerException e) {
            throw new IllegalArgumentException("El identificador de la cotización no es válido.");
        }
    }

    static boolean puedeGestionarHojaColaborativa(Users usuario) {
        if (usuario == null) {
            return false;
        }
        if (Boolean.TRUE.equals(usuario.getSuperUsuario())) {
            return true;
        }
        String rol = usuario.getRol() != null && usuario.getRol().getNombre() != null
                ? usuario.getRol().getNombre().trim().toUpperCase(Locale.ROOT)
                : "";
        return ROLES_HOJA_COLABORATIVA.contains(rol);
    }

    /** {@code hojaNombre} del request si viene; si no, la primera pestaña real del archivo. */
    private static String resolverHojaNombre(String solicitado, String primeraHoja) {
        String nombre = (solicitado != null && !solicitado.isBlank())
                ? solicitado.trim()
                : (primeraHoja != null && !primeraHoja.isBlank() ? primeraHoja.trim() : CrmFormatoSheet.HOJA_NOMBRE_DEFAULT);
        if (nombre.length() > LARGO_MAXIMO_HOJA_NOMBRE) {
            throw new IllegalArgumentException("El nombre de la pestaña no puede pasar de 100 caracteres.");
        }
        return nombre;
    }

    private CrmFormatoSheet obtenerFormatoBase(String codigo) {
        if (!FORMATOS_HABILITADOS.contains(codigo)) {
            throw new IllegalArgumentException("El formato solicitado no está habilitado.");
        }
        return formatoSheetRepository
                .findFirstByCodigoAndAlcanceAndUsuarioIsNull(codigo, CrmFormatoSheet.Alcance.COLABORATIVO)
                .filter(f -> Boolean.TRUE.equals(f.getActivo()))
                .orElseThrow(() -> new IllegalArgumentException("El formato solicitado no está habilitado."));
    }

    /** COLABORATIVO = registro base del código; INDIVIDUAL = registro del usuario autenticado (o null). */
    private CrmFormatoSheet buscarRegistro(CrmFormatoSheet base, CrmFormatoSheet.Alcance alcance, Users currentUser) {
        if (alcance == CrmFormatoSheet.Alcance.COLABORATIVO) {
            return base;
        }
        return formatoSheetRepository
                .findFirstByCodigoAndAlcanceAndUsuario_Id(base.getCodigo(), CrmFormatoSheet.Alcance.INDIVIDUAL, currentUser.getId())
                .orElse(null);
    }

    private CrmFormatoSheet nuevoRegistroIndividual(CrmFormatoSheet base, Users currentUser) {
        return CrmFormatoSheet.builder()
                .codigo(base.getCodigo())
                .nombre(base.getNombre())
                .descripcion(base.getDescripcion())
                .alcance(CrmFormatoSheet.Alcance.INDIVIDUAL)
                .usuario(currentUser)
                .hojaNombre(CrmFormatoSheet.HOJA_NOMBRE_DEFAULT)
                .creadoPor(currentUser)
                .activo(true)
                .build();
    }

    private Map<String, Object> describirConfiguracion(CrmFormatoSheet.Alcance alcance, CrmFormatoSheet registro) {
        boolean vinculado = registro != null && tieneHoja(registro);
        String spreadsheetId = vinculado ? registro.getSpreadsheetId() : null;

        Map<String, Object> config = new LinkedHashMap<>();
        config.put("alcance", alcance.name());
        config.put("vinculado", vinculado);
        config.put("spreadsheetId", spreadsheetId);
        config.put("spreadsheetUrl", vinculado ? registro.getSpreadsheetUrl() : null);
        config.put("embedEditUrl", vinculado ? urlEmbebida(spreadsheetId) : null);
        config.put("hojaNombre", registro != null && registro.getHojaNombre() != null
                ? registro.getHojaNombre()
                : CrmFormatoSheet.HOJA_NOMBRE_DEFAULT);
        return config;
    }

    private Map<String, Object> describirResultado(CrmFormatoSheet registro, CrmFormatoSheet.Alcance alcance) {
        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("codigo", registro.getCodigo());
        resp.putAll(describirConfiguracion(alcance, registro));
        return resp;
    }

    private static boolean tieneHoja(CrmFormatoSheet registro) {
        return registro.getSpreadsheetId() != null && !registro.getSpreadsheetId().isBlank();
    }

    private static String normalizarCodigo(String codigo) {
        if (codigo == null || codigo.isBlank()) {
            throw new IllegalArgumentException("Indica el código del formato.");
        }
        return codigo.trim().toUpperCase(Locale.ROOT);
    }

    private static CrmFormatoSheet.Alcance parsearAlcance(String alcance) {
        if (alcance == null || alcance.isBlank()) {
            throw new IllegalArgumentException("Indica el alcance de la hoja (COLABORATIVO o INDIVIDUAL).");
        }
        try {
            return CrmFormatoSheet.Alcance.valueOf(alcance.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            throw new IllegalArgumentException("El alcance debe ser COLABORATIVO o INDIVIDUAL.");
        }
    }

    /** Acepta una URL de Google Sheets ({@code /spreadsheets/d/{id}}) o el ID directo. */
    static String extraerSpreadsheetId(String valor) {
        String limpio = valor != null ? valor.trim() : "";
        if (limpio.isEmpty()) {
            throw new IllegalArgumentException("Captura la URL o el ID de la hoja de Google Sheets.");
        }
        String id = null;
        Matcher matcher = PATRON_URL_SHEETS.matcher(limpio);
        if (matcher.find()) {
            id = matcher.group(1);
        } else if (PATRON_ID_SHEETS.matcher(limpio).matches()) {
            id = limpio;
        }
        if (id == null || id.length() > LARGO_MAXIMO_SPREADSHEET_ID) {
            throw new IllegalArgumentException("La URL o el ID de Google Sheets no es válido.");
        }
        return id;
    }

    private static String urlEdicion(String spreadsheetId) {
        return URL_HOJA_BASE + spreadsheetId + "/edit";
    }

    private static String urlEmbebida(String spreadsheetId) {
        return URL_HOJA_BASE + spreadsheetId + "/edit?embedded=true";
    }

    private static String etiquetaAlcance(CrmFormatoSheet.Alcance alcance) {
        return alcance == CrmFormatoSheet.Alcance.COLABORATIVO ? "Colaborativo" : "Individual";
    }

    private static String nombreUsuario(Users u) {
        String nombre = u.getNombre() != null ? u.getNombre().trim() : "";
        String apellido = u.getApellido() != null ? u.getApellido().trim() : "";
        String completo = (nombre + " " + apellido).trim();
        if (!completo.isBlank()) {
            return completo;
        }
        return u.getEmail() != null ? u.getEmail() : "Usuario";
    }

    // =========================================================================
    // GOOGLE SHEETS / DRIVE API
    // =========================================================================

    private String exigirTokenGoogle(Long usuarioId) {
        String token = googleCalendarService.obtenerAccessTokenValido(usuarioId);
        if (token == null || token.isBlank()) {
            throw new IllegalStateException(
                    "Conecta tu cuenta @icays.mx en Radar de clientes (Google Calendar / Workspace) para crear o vincular hojas de Google Sheets."
            );
        }
        return token;
    }

    /**
     * Crea el spreadsheet con una sola pestaña ({@code sheetId = 0}, título {@code hojaNombre}) donde después
     * se aplica la plantilla visual. Devuelve el spreadsheetId.
     */
    private String crearSpreadsheet(String accessToken, String titulo, String hojaNombre) {
        Map<String, Object> propiedadesHoja = new LinkedHashMap<>();
        propiedadesHoja.put("sheetId", SHEET_ID_PLANTILLA);
        propiedadesHoja.put("title", hojaNombre);

        Map<String, Object> hoja = new LinkedHashMap<>();
        hoja.put("properties", propiedadesHoja);

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("properties", Map.of("title", titulo));
        body.put("sheets", List.of(hoja));

        Map<String, Object> resp;
        try {
            resp = restClient.post()
                    .uri(SHEETS_ENDPOINT + "?fields=spreadsheetId")
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(body)
                    .retrieve()
                    .body(MAP_TYPE);
        } catch (RestClientResponseException ex) {
            throw traducirErrorGoogle(ex, "crear la hoja de Google Sheets");
        } catch (RestClientException ex) {
            log.warn("Error de red al crear hoja de Google Sheets: {}", ex.getMessage());
            throw new IllegalStateException("No se pudo conectar con Google Sheets. Inténtalo de nuevo.");
        }

        String spreadsheetId = resp != null && resp.get("spreadsheetId") != null
                ? String.valueOf(resp.get("spreadsheetId"))
                : null;
        if (spreadsheetId == null || spreadsheetId.isBlank()) {
            throw new IllegalStateException("Google no devolvió el identificador de la hoja creada.");
        }
        return spreadsheetId;
    }

    private String dominioWorkspace() {
        return (hostedDomain != null && !hostedDomain.isBlank()) ? hostedDomain.trim() : DOMINIO_DEFAULT;
    }

    /**
     * Permiso de edición para todo el dominio. Devuelve {@code false} (y registra un warning) si Workspace
     * lo impide; nunca bloquea la creación de la hoja.
     */
    private boolean compartirConDominio(String accessToken, String spreadsheetId) {
        String dominio = dominioWorkspace();

        Map<String, Object> permiso = new LinkedHashMap<>();
        permiso.put("type", "domain");
        permiso.put("role", "writer");
        permiso.put("domain", dominio);

        try {
            restClient.post()
                    .uri(DRIVE_FILES_ENDPOINT + "/{fileId}/permissions", spreadsheetId)
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(permiso)
                    .retrieve()
                    .toBodilessEntity();
            return true;
        } catch (RestClientResponseException ex) {
            log.warn("No se pudo compartir la hoja {} con el dominio {} (HTTP {}). La hoja se creó sin ese permiso.",
                    spreadsheetId, dominio, ex.getStatusCode().value());
            return false;
        } catch (RestClientException ex) {
            log.warn("No se pudo compartir la hoja {} con el dominio {}: {}. La hoja se creó sin ese permiso.",
                    spreadsheetId, dominio, ex.getMessage());
            return false;
        }
    }

    /** Título del archivo y nombre de su primera pestaña (en orden de pestañas). */
    record MetadataSpreadsheet(String titulo, String primeraHoja) {}

    /**
     * Lee {@code properties.title} y los títulos de las pestañas para comprobar que la cuenta conectada
     * tiene acceso al archivo.
     */
    private MetadataSpreadsheet leerMetadataSpreadsheet(String accessToken, String spreadsheetId) {
        try {
            Map<String, Object> resp = restClient.get()
                    .uri(SHEETS_ENDPOINT + "/{spreadsheetId}?fields={fields}", spreadsheetId, "properties.title,sheets.properties.title")
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken)
                    .retrieve()
                    .body(MAP_TYPE);
            return extraerMetadata(resp);
        } catch (RestClientResponseException ex) {
            throw traducirErrorConsulta(ex);
        } catch (RestClientException ex) {
            log.warn("Error de red al consultar hoja de Google Sheets {}: {}", spreadsheetId, ex.getMessage());
            throw new IllegalStateException("No se pudo conectar con Google Sheets. Inténtalo de nuevo.");
        }
    }

    /** Errores al leer metadata de una hoja (vincular / aplicar plantilla / cargar cotización). */
    private RuntimeException traducirErrorConsulta(RestClientResponseException ex) {
        int status = ex.getStatusCode().value();
        if (status == 404 || status == 400) {
            return new IllegalArgumentException("No se encontró la hoja de Google Sheets indicada. Verifica la URL o el ID.");
        }
        if (status == 403 && !esScopeInsuficiente(ex)) {
            return new IllegalArgumentException("Tu cuenta de Google no tiene acceso a esa hoja de Google Sheets.");
        }
        return traducirErrorGoogle(ex, "consultar la hoja de Google Sheets");
    }

    /** Errores al escribir formato o valores en la hoja vinculada. */
    private RuntimeException traducirErrorEscritura(RestClientResponseException ex, String accion) {
        int status = ex.getStatusCode().value();
        if (status == 404) {
            return new IllegalArgumentException("No se encontró la hoja de Google Sheets vinculada. Vincula otra o crea una nueva.");
        }
        if (status == 403 && !esScopeInsuficiente(ex)) {
            return new IllegalArgumentException("Tu cuenta de Google no tiene permiso para editar la hoja de Google Sheets vinculada.");
        }
        return traducirErrorGoogle(ex, accion);
    }

    /**
     * Título de la pestaña {@code sheetId = 0}, donde vive la plantilla. Se usa para los rangos A1 de
     * {@code values:update} / {@code values:batchUpdate}. 400 si el archivo ya no tiene esa pestaña.
     */
    private record PestanaPlantilla(int sheetId, String titulo) {}

    private PestanaPlantilla resolverPestanaPlantilla(String accessToken, String spreadsheetId) {
        Map<String, Object> resp;
        try {
            resp = restClient.get()
                    .uri(SHEETS_ENDPOINT + "/{spreadsheetId}?fields={fields}", spreadsheetId, "sheets.properties(sheetId,title)")
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken)
                    .retrieve()
                    .body(MAP_TYPE);
        } catch (RestClientResponseException ex) {
            throw traducirErrorConsulta(ex);
        } catch (RestClientException ex) {
            log.warn("Error de red al consultar hoja de Google Sheets {}: {}", spreadsheetId, ex.getMessage());
            throw new IllegalStateException("No se pudo conectar con Google Sheets. Inténtalo de nuevo.");
        }

        if (resp != null && resp.get("sheets") instanceof List<?> hojas) {
            PestanaPlantilla primera = null;
            for (Object item : hojas) {
                if (item instanceof Map<?, ?> hoja && hoja.get("properties") instanceof Map<?, ?> props) {
                    int id = props.get("sheetId") instanceof Number n ? n.intValue() : 0;
                    String titulo = props.get("title") != null ? String.valueOf(props.get("title")) : null;
                    if (titulo == null || titulo.isBlank()) continue;
                    PestanaPlantilla candidata = new PestanaPlantilla(id, titulo);
                    if (id == SHEET_ID_PLANTILLA) {
                        return candidata;
                    }
                    if (primera == null) {
                        primera = candidata;
                    }
                }
            }
            if (primera != null) {
                return primera;
            }
        }
        throw new IllegalArgumentException(
                "No se encontró ninguna pestaña válida en la hoja de Google Sheets."
        );
    }

    /**
     * {@code {"sheets":[{"properties":{"sheetId":0,"title":"..."}}, ...]}}. Si Google omite {@code sheetId}
     * (valor por defecto 0 en JSON), se toma como 0.
     */
    static String extraerTituloPorSheetId(Map<String, Object> resp, int sheetId) {
        if (resp == null || !(resp.get("sheets") instanceof List<?> hojas)) {
            return null;
        }
        for (Object item : hojas) {
            if (item instanceof Map<?, ?> hoja && hoja.get("properties") instanceof Map<?, ?> props) {
                int id = props.get("sheetId") instanceof Number n ? n.intValue() : 0;
                if (id == sheetId && props.get("title") != null) {
                    return String.valueOf(props.get("title"));
                }
            }
        }
        return null;
    }

    // =========================================================================
    // PLANTILLA VISUAL VEF-04 (batchUpdate + values:update)
    // =========================================================================

    /** Al crear: si Google rechaza la plantilla, la hoja se conserva y se avisa en la respuesta. */
    private boolean aplicarPlantillaSinBloquear(String accessToken, String spreadsheetId) {
        try {
            aplicarPlantillaVef04(accessToken, spreadsheetId, SHEET_ID_PLANTILLA, CrmFormatoSheet.HOJA_NOMBRE_DEFAULT);
            return true;
        } catch (IllegalArgumentException | IllegalStateException ex) {
            log.warn("La hoja {} se creó, pero no se pudo aplicar la plantilla VEF-04: {}", spreadsheetId, ex.getMessage());
            return false;
        }
    }

    /**
     * Plantilla visual oficial VEF-04 (estructura de {@code CotizacionDocumentoVEF04.jsx}) en la pestaña indicada:
     * <ol>
     *   <li>{@code POST :batchUpdate}: limpia la pestaña (valores, formato y combinaciones), anchos de columna,
     *       combinaciones, colores, formatos de número y bordes.</li>
     *   <li>{@code PUT values/{rango}?valueInputOption=USER_ENTERED}: textos fijos y fórmulas.</li>
     * </ol>
     */
    private void aplicarPlantillaVef04(String accessToken, String spreadsheetId, int sheetId, String tituloPestana) {
        List<Map<String, Object>> solicitudes = construirSolicitudesPlantillaVef04();
        if (sheetId != SHEET_ID_PLANTILLA) {
            solicitudes = solicitudes.stream()
                    .map(s -> reemplazarSheetId(s, sheetId))
                    .toList();
        }
        Map<String, Object> formato = Map.of("requests", solicitudes);

        Map<String, Object> valores = new LinkedHashMap<>();
        valores.put("majorDimension", "ROWS");
        valores.put("values", construirValoresPlantillaVef04());

        try {
            restClient.post()
                    .uri(SHEETS_ENDPOINT + "/{spreadsheetId}:batchUpdate", spreadsheetId)
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(formato)
                    .retrieve()
                    .toBodilessEntity();

            restClient.put()
                    .uri(SHEETS_ENDPOINT + "/{spreadsheetId}/values/{rango}?valueInputOption=USER_ENTERED",
                            spreadsheetId, rangoA1(tituloPestana, "A1:E" + ULTIMA_FILA_PLANTILLA))
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(valores)
                    .retrieve()
                    .toBodilessEntity();
        } catch (RestClientResponseException ex) {
            throw traducirErrorEscritura(ex, "aplicar la plantilla " + CODIGO_VEF04);
        } catch (RestClientException ex) {
            log.warn("Error de red al aplicar la plantilla VEF-04 en {}: {}", spreadsheetId, ex.getMessage());
            throw new IllegalStateException("No se pudo conectar con Google Sheets. Inténtalo de nuevo.");
        }
    }

    /**
     * Escribe los datos de la cotización solo en las celdas de captura con {@code valueInputOption=RAW}:
     * los textos que vienen de la base de datos (razón social, descripción del modelo, etc.) se guardan tal
     * cual y nunca se interpretan como fórmula (sin inyección de fórmulas en Google Sheets).
     */
    private void escribirDatosCotizacion(String accessToken, String spreadsheetId, String tituloPestana, Cotizacion cot) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("valueInputOption", "RAW");
        body.put("data", construirDatosCotizacion(tituloPestana, cot));
        try {
            restClient.post()
                    .uri(SHEETS_ENDPOINT + "/{spreadsheetId}/values:batchUpdate", spreadsheetId)
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(body)
                    .retrieve()
                    .toBodilessEntity();
        } catch (RestClientResponseException ex) {
            throw traducirErrorEscritura(ex, "cargar la cotización en Google Sheets");
        } catch (RestClientException ex) {
            log.warn("Error de red al cargar la cotización en {}: {}", spreadsheetId, ex.getMessage());
            throw new IllegalStateException("No se pudo conectar con Google Sheets. Inténtalo de nuevo.");
        }
    }

    /** Solicitudes de {@code batchUpdate} de la plantilla (formato, combinaciones, anchos y bordes). */
    static List<Map<String, Object>> construirSolicitudesPlantillaVef04() {
        List<Map<String, Object>> req = new ArrayList<>();
        Map<String, Object> pestanaCompleta = Map.of("sheetId", SHEET_ID_PLANTILLA);

        // 1. Limpiar la pestaña: combinaciones, valores y formato previos
        req.add(Map.of("unmergeCells", Map.of("range", pestanaCompleta)));
        req.add(Map.of("updateCells", Map.of(
                "range", pestanaCompleta,
                "fields", "userEnteredValue,userEnteredFormat"
        )));

        // 2. Anchos de columna
        for (int col = 0; col < ANCHOS_COLUMNAS.length; col++) {
            req.add(Map.of("updateDimensionProperties", Map.of(
                    "range", Map.of(
                            "sheetId", SHEET_ID_PLANTILLA,
                            "dimension", "COLUMNS",
                            "startIndex", col,
                            "endIndex", col + 1
                    ),
                    "properties", Map.of("pixelSize", ANCHOS_COLUMNAS[col]),
                    "fields", "pixelSize"
            )));
        }

        // 3. Formato base de toda la plantilla
        req.add(formatear(rango(1, COL_A, ULTIMA_FILA_PLANTILLA, COL_E), Estilo.nuevo()
                .texto(COLOR_TEXTO, false, 10)
                .vertical("MIDDLE")
                .ajuste("WRAP")));

        // 4. Encabezado corporativo ICAYS (A1:E4): azul marino, texto blanco en negrita
        req.add(formatear(rango(1, COL_A, FILA_ENCABEZADO_FIN, COL_E), Estilo.nuevo()
                .fondo(COLOR_AZUL_MARINO)
                .texto(COLOR_BLANCO, true, 10)));
        for (int fila = 1; fila <= FILA_ENCABEZADO_FIN; fila++) {
            req.add(combinar(rango(fila, COL_A, fila, COL_C)));
        }
        req.add(formatear(rango(1, COL_A, 1, COL_A), Estilo.nuevo()
                .texto(COLOR_BLANCO, true, 13)
                .horizontal("LEFT")));
        req.add(formatear(rango(2, COL_A, FILA_ENCABEZADO_FIN, COL_A), Estilo.nuevo()
                .texto(COLOR_BLANCO, false, 9)
                .horizontal("LEFT")));

        // 5. Datos del Cliente (A:B) y Resumen Operativo (C:E)
        req.add(combinar(rango(FILA_SECCION_CLIENTE, COL_A, FILA_SECCION_CLIENTE, COL_B)));
        req.add(combinar(rango(FILA_SECCION_CLIENTE, COL_C, FILA_SECCION_CLIENTE, COL_E)));
        req.add(formatear(rango(FILA_SECCION_CLIENTE, COL_A, FILA_SECCION_CLIENTE, COL_E), Estilo.nuevo()
                .fondo(COLOR_SECCION)
                .texto(COLOR_AZUL_MARINO, true, 10)));
        req.add(formatear(rango(FILA_CLIENTE, COL_A, FILA_CONTACTO, COL_A), estiloEtiqueta()));
        for (int fila = FILA_RESPONSABLE_MUESTREO; fila <= FILA_TIEMPO_ENTREGA; fila++) {
            req.add(combinar(rango(fila, COL_C, fila, COL_D)));
        }
        req.add(formatear(rango(FILA_RESPONSABLE_MUESTREO, COL_C, FILA_TIEMPO_ENTREGA, COL_D), estiloEtiqueta()));

        // 6. Tabla de Partidas / Servicios
        req.add(formatear(rango(FILA_CABECERA_PARTIDAS, COL_A, FILA_CABECERA_PARTIDAS, COL_E), Estilo.nuevo()
                .fondo(COLOR_AZUL_TABLA)
                .texto(COLOR_BLANCO, true, 10)
                .horizontal("CENTER")));
        req.add(formatear(rango(FILA_PRIMERA_PARTIDA, COL_C, FILA_ULTIMA_PARTIDA, COL_C), Estilo.nuevo()
                .horizontal("CENTER")));
        req.add(formatear(rango(FILA_PRIMERA_PARTIDA, COL_D, FILA_ULTIMA_PARTIDA, COL_E), estiloMoneda()));

        // 7. Totales
        for (int fila = FILA_SUBTOTAL; fila <= FILA_TOTAL; fila++) {
            req.add(combinar(rango(fila, COL_C, fila, COL_D)));
        }
        req.add(formatear(rango(FILA_SUBTOTAL, COL_C, FILA_TOTAL, COL_D), estiloEtiqueta().horizontal("RIGHT")));
        req.add(formatear(rango(FILA_SUBTOTAL, COL_E, FILA_TOTAL, COL_E), estiloMoneda()));
        req.add(formatear(rango(FILA_DESCUENTO, COL_E, FILA_DESCUENTO, COL_E), Estilo.nuevo()
                .numero("PERCENT", FORMATO_PORCENTAJE)
                .horizontal("RIGHT")));
        req.add(formatear(rango(FILA_TOTAL, COL_C, FILA_TOTAL, COL_E), Estilo.nuevo()
                .fondo(COLOR_AZUL_MARINO)
                .texto(COLOR_BLANCO, true, 11)));

        // 8. Notas / Condiciones y Firmas
        req.add(combinar(rango(FILA_SECCION_NOTAS, COL_A, FILA_SECCION_NOTAS, COL_E)));
        req.add(formatear(rango(FILA_SECCION_NOTAS, COL_A, FILA_SECCION_NOTAS, COL_E), Estilo.nuevo()
                .fondo(COLOR_SECCION)
                .texto(COLOR_AZUL_MARINO, true, 10)));
        for (int fila = FILA_ELABORO; fila <= FILA_AUTORIZO; fila++) {
            req.add(combinar(rango(fila, COL_B, fila, COL_E)));
        }
        req.add(combinar(rango(FILA_NOTAS_INICIO, COL_A, FILA_NOTAS_FIN, COL_A)));
        req.add(combinar(rango(FILA_NOTAS_INICIO, COL_B, FILA_NOTAS_FIN, COL_E)));
        req.add(formatear(rango(FILA_ELABORO, COL_A, FILA_NOTAS_FIN, COL_A), estiloEtiqueta()));
        req.add(formatear(rango(FILA_NOTAS_INICIO, COL_A, FILA_NOTAS_FIN, COL_E), Estilo.nuevo().vertical("TOP")));

        // 9. Datos Bancarios ICAYS y Acreditaciones
        req.add(combinar(rango(FILA_SECCION_BANCOS, COL_A, FILA_SECCION_BANCOS, COL_E)));
        req.add(formatear(rango(FILA_SECCION_BANCOS, COL_A, FILA_SECCION_BANCOS, COL_E), Estilo.nuevo()
                .fondo(COLOR_SECCION)
                .texto(COLOR_AZUL_MARINO, true, 10)));
        for (int fila = FILA_BANCO; fila <= FILA_APROBACIONES; fila++) {
            req.add(combinar(rango(fila, COL_B, fila, COL_E)));
        }
        req.add(formatear(rango(FILA_BANCO, COL_A, FILA_APROBACIONES, COL_A), estiloEtiqueta()));

        // 10. Bordes
        req.add(bordes(rango(1, COL_A, FILA_ENCABEZADO_FIN, COL_E), false));
        req.add(bordes(rango(FILA_CLIENTE, COL_A, FILA_CONTACTO, COL_B), true));
        req.add(bordes(rango(FILA_RESPONSABLE_MUESTREO, COL_C, FILA_TIEMPO_ENTREGA, COL_E), true));
        req.add(bordes(rango(FILA_CABECERA_PARTIDAS, COL_A, FILA_ULTIMA_PARTIDA, COL_E), true));
        req.add(bordes(rango(FILA_SUBTOTAL, COL_C, FILA_TOTAL, COL_E), true));
        req.add(bordes(rango(FILA_ELABORO, COL_A, FILA_NOTAS_FIN, COL_E), true));
        req.add(bordes(rango(FILA_BANCO, COL_A, FILA_APROBACIONES, COL_E), true));

        return req;
    }

    /** Textos fijos y fórmulas de la plantilla (A1:E33). Las celdas de captura quedan vacías. */
    static List<List<Object>> construirValoresPlantillaVef04() {
        List<List<Object>> filas = new ArrayList<>();
        for (int i = 0; i < ULTIMA_FILA_PLANTILLA; i++) {
            filas.add(new ArrayList<Object>(Collections.nCopies(TOTAL_COLUMNAS, "")));
        }

        // Encabezado corporativo ICAYS
        poner(filas, 1, COL_A, "ICAYS · LABORATORIO DE ENSAYOS");
        poner(filas, 2, COL_A, "Ingeniería en Control Ambiental y Saneamiento, S.A. de C.V.");
        poner(filas, 3, COL_A, "Av. 14 Oriente Nº 4017, Col. América Norte, C.P. 72340, Puebla, Pue.");
        poner(filas, 4, COL_A, "ventas@icays.mx · Tel. (222) 235-9424 / 236-1128 · www.icays.mx");
        poner(filas, 1, COL_D, "Clave SGC");
        poner(filas, 1, COL_E, CODIGO_VEF04);
        poner(filas, FILA_FOLIO, COL_D, "Folio");
        poner(filas, FILA_FECHA_EMISION, COL_D, "Fecha de emisión");
        poner(filas, FILA_VIGENCIA, COL_D, "Vigencia");

        // Datos del Cliente y Resumen Operativo
        poner(filas, FILA_SECCION_CLIENTE, COL_A, "Datos del Cliente");
        poner(filas, FILA_SECCION_CLIENTE, COL_C, "Condiciones Operativas");
        poner(filas, FILA_CLIENTE, COL_A, "Cliente / Razón social");
        poner(filas, FILA_RFC, COL_A, "RFC");
        poner(filas, FILA_TELEFONO, COL_A, "Teléfono");
        poner(filas, FILA_CORREO, COL_A, "Correo");
        poner(filas, FILA_DOMICILIO, COL_A, "Domicilio fiscal");
        poner(filas, FILA_CONTACTO, COL_A, "Atención / Contacto");

        poner(filas, FILA_RESPONSABLE_MUESTREO, COL_C, "Responsable de muestreo");
        poner(filas, FILA_RESPONSABLE_MUESTREO, COL_E, "Personal de ICAYS");
        poner(filas, FILA_EJECUTIVA, COL_C, "Ejecutiva comercial");
        poner(filas, FILA_FRECUENCIA_SERVICIO, COL_C, "Frecuencia de servicio");
        poner(filas, FILA_FRECUENCIA_SERVICIO, COL_E, "Única vez");
        poner(filas, FILA_FRECUENCIA_MUESTREO, COL_C, "Frecuencia de muestreo");
        poner(filas, FILA_FRECUENCIA_MUESTREO, COL_E, "Puntual (Simple)");
        poner(filas, FILA_FORMA_PAGO, COL_C, "Forma de pago");
        poner(filas, FILA_FORMA_PAGO, COL_E, "Contado (Transferencia / Pago previo)");
        poner(filas, FILA_TIEMPO_ENTREGA, COL_C, "Tiempo de entrega");
        poner(filas, FILA_TIEMPO_ENTREGA, COL_E, "Normal: 10 días hábiles");

        // Tabla de Partidas / Servicios
        poner(filas, FILA_CABECERA_PARTIDAS, COL_A, "Clave");
        poner(filas, FILA_CABECERA_PARTIDAS, COL_B, "Descripción del Análisis / Servicio");
        poner(filas, FILA_CABECERA_PARTIDAS, COL_C, "Puntos");
        poner(filas, FILA_CABECERA_PARTIDAS, COL_D, "Precio Unitario");
        poner(filas, FILA_CABECERA_PARTIDAS, COL_E, "Importe");
        for (int fila = FILA_PRIMERA_PARTIDA; fila <= FILA_ULTIMA_PARTIDA; fila++) {
            poner(filas, fila, COL_E, formulaImporte(fila));
        }

        // Totales
        poner(filas, FILA_SUBTOTAL, COL_C, "Subtotal");
        poner(filas, FILA_SUBTOTAL, COL_E, "=SUM(E" + FILA_PRIMERA_PARTIDA + ":E" + FILA_ULTIMA_PARTIDA + ")");
        poner(filas, FILA_DESCUENTO, COL_C, "Descuento (%)");
        poner(filas, FILA_DESCUENTO, COL_E, 0);
        poner(filas, FILA_MONTO_DESCUENTO, COL_C, "Monto Descuento");
        poner(filas, FILA_MONTO_DESCUENTO, COL_E, "=E" + FILA_SUBTOTAL + "*E" + FILA_DESCUENTO);
        poner(filas, FILA_IVA, COL_C, "IVA (16%)");
        poner(filas, FILA_IVA, COL_E, "=(E" + FILA_SUBTOTAL + "-E" + FILA_MONTO_DESCUENTO + ")*0.16");
        poner(filas, FILA_TOTAL, COL_C, "TOTAL MXN");
        poner(filas, FILA_TOTAL, COL_E,
                "=(E" + FILA_SUBTOTAL + "-E" + FILA_MONTO_DESCUENTO + ")+E" + FILA_IVA);

        // Notas / Condiciones y Firmas
        poner(filas, FILA_SECCION_NOTAS, COL_A, "Notas / Condiciones y Firmas");
        poner(filas, FILA_ELABORO, COL_A, "Elaboró");
        poner(filas, FILA_REVISO, COL_A, "Revisó");
        poner(filas, FILA_AUTORIZO, COL_A, "Autorizó");
        poner(filas, FILA_NOTAS_INICIO, COL_A, "Notas comerciales");
        poner(filas, FILA_NOTAS_INICIO, COL_B,
                "1) Para programar el servicio se requiere Formato de Aceptación VEF-20 firmado y Orden de Compra o comprobante de pago.\n"
                + "2) Precios en MXN más IVA (16%). Vigencia conforme a fecha indicada en el encabezado.\n"
                + "3) Sistema de Gestión de Calidad conforme a NMX-EC-17025-IMNC-2018.");

        // Datos Bancarios ICAYS y Acreditaciones
        poner(filas, FILA_SECCION_BANCOS, COL_A, "Datos Bancarios ICAYS y Acreditaciones Oficiales");
        poner(filas, FILA_BANCO, COL_A, "Banco / Cuenta");
        poner(filas, FILA_BANCO, COL_B, "BBVA México · Cuenta: 0195 8421 09 · Moneda: MXN (Pesos Mexicanos)");
        poner(filas, FILA_CLABE, COL_A, "CLABE / Pagos");
        poner(filas, FILA_CLABE, COL_B, "0126 5000 1958 4210 94 · ventas@icays.mx / cobranza@icays.mx");
        poner(filas, FILA_EMA, COL_A, "Acreditaciones EMA");
        poner(filas, FILA_EMA, COL_B, "AG-008-152/10 (Agua) · A-088-007/11 (Alimentos) · FF-0046-003/11 (Fuentes Fijas) · AL-0769-053/16 (Laboral)");
        poner(filas, FILA_APROBACIONES, COL_A, "Aprobaciones");
        poner(filas, FILA_APROBACIONES, COL_B, "CONAGUA (CNA) · PROFEPA · STPS");

        return filas;
    }

    static String formulaImporte(int fila) {
        return String.format("=IF(AND(ISNUMBER(C%1$d),ISNUMBER(D%1$d)),C%1$d*D%1$d,0)", fila);
    }

    /**
     * Rangos de {@code values:batchUpdate} con los datos de la cotización: Folio, Fecha de emisión, Vigencia,
     * Cliente (razón social, RFC, teléfono), Ejecutiva comercial, partida del Modelo, Descuento y
     * Elaboró / Revisó / Autorizó. Correo, Responsable de muestreo y Notas comerciales quedan vacíos.
     */
    static List<Map<String, Object>> construirDatosCotizacion(String tituloPestana, Cotizacion cot) {
        String nombreEjecutiva = nombreFirmante(cot.getEjecutiva());
        String reviso = "APROBADA".equalsIgnoreCase(cot.getEstatusSupervision())
                ? nombreFirmante(cot.getSupervisadaPor())
                : "";
        String autorizo = "APROBADA".equalsIgnoreCase(cot.getEstatus())
                ? nombreFirmante(cot.getAutorizadaPor())
                : "";
        ModeloCotizacion modelo = cot.getModelo();
        int puntos = cot.getPuntosMuestreo() != null && cot.getPuntosMuestreo() > 0 ? cot.getPuntosMuestreo() : 1;
        BigDecimal descuento = cot.getDescuentoPorcentaje() != null
                ? cot.getDescuentoPorcentaje().divide(CIEN, 4, RoundingMode.HALF_UP)
                : BigDecimal.ZERO;

        List<Map<String, Object>> data = new ArrayList<>();
        data.add(bloqueValores(tituloPestana, "E" + FILA_FOLIO + ":E" + FILA_VIGENCIA, List.of(
                List.of(texto(cot.getFolio())),
                List.of(fecha(cot.getFechaEmision())),
                List.of(fecha(cot.getFechaVigencia()))
        )));
        data.add(bloqueValores(tituloPestana, "B" + FILA_CLIENTE + ":B" + FILA_TELEFONO, List.of(
                List.of(texto(cot.getCliente() != null ? cot.getCliente().getRazonSocial() : null)),
                List.of(texto(cot.getCliente() != null ? cot.getCliente().getRfc() : null)),
                List.of(texto(cot.getCliente() != null ? cot.getCliente().getTelefono() : null))
        )));
        data.add(bloqueValores(tituloPestana, "B" + FILA_DOMICILIO, List.of(
                List.of(domicilioCliente(cot.getCliente()))
        )));
        data.add(bloqueValores(tituloPestana, "E" + FILA_EJECUTIVA, List.of(List.of(nombreEjecutiva))));
        data.add(bloqueValores(tituloPestana, "A" + FILA_PRIMERA_PARTIDA + ":D" + FILA_PRIMERA_PARTIDA, List.of(List.of(
                texto(modelo != null ? modelo.getFolioModelo() : null),
                descripcionPartida(modelo),
                puntos,
                precioUnitario(cot, puntos)
        ))));
        data.add(bloqueValores(tituloPestana, "E" + FILA_DESCUENTO, List.of(List.of(descuento))));
        data.add(bloqueValores(tituloPestana, "B" + FILA_ELABORO + ":B" + FILA_AUTORIZO, List.of(
                List.of(nombreEjecutiva),
                List.of(reviso),
                List.of(autorizo)
        )));
        return data;
    }

    /** {@code [matriz] norma — descripcion}, omitiendo las partes vacías. */
    static String descripcionPartida(ModeloCotizacion modelo) {
        if (modelo == null) {
            return "";
        }
        StringBuilder sb = new StringBuilder();
        if (modelo.getMatriz() != null && !modelo.getMatriz().isBlank()) {
            sb.append('[').append(modelo.getMatriz().trim()).append("] ");
        }
        if (modelo.getNorma() != null && !modelo.getNorma().isBlank()) {
            sb.append(modelo.getNorma().trim());
        }
        if (modelo.getDescripcion() != null && !modelo.getDescripcion().isBlank()) {
            if (!sb.toString().isBlank()) {
                sb.append(" — ");
            }
            sb.append(modelo.getDescripcion().trim());
        }
        return sb.toString().trim();
    }

    /**
     * Precio unitario cotizado: subtotal guardado / puntos (el subtotal se calculó como precio × puntos al
     * emitir, así que reproduce el precio de ese momento aunque el catálogo cambie después). Si la
     * cotización no tiene subtotal, se usa el precio base actual del modelo.
     */
    static BigDecimal precioUnitario(Cotizacion cot, int puntos) {
        if (cot.getSubtotal() != null && cot.getSubtotal().signum() > 0) {
            return cot.getSubtotal().divide(BigDecimal.valueOf(puntos), 2, RoundingMode.HALF_UP);
        }
        return cot.getModelo() != null && cot.getModelo().getPrecioBase() != null
                ? cot.getModelo().getPrecioBase()
                : BigDecimal.ZERO;
    }

    private static String domicilioCliente(com.nexus.backend.model.Client c) {
        if (c == null) return "";
        List<String> partes = new ArrayList<>();
        if (c.getCalle() != null && !c.getCalle().isBlank()) {
            String dir = c.getCalle().trim();
            if (c.getNumExterior() != null && !c.getNumExterior().isBlank()) {
                dir += " " + c.getNumExterior().trim();
            }
            partes.add(dir);
        }
        if (c.getColonia() != null && !c.getColonia().isBlank()) partes.add("Col. " + c.getColonia().trim());
        if (c.getCodigoPostal() != null && !c.getCodigoPostal().isBlank()) partes.add("C.P. " + c.getCodigoPostal().trim());
        if (c.getMunicipio() != null && !c.getMunicipio().isBlank()) partes.add(c.getMunicipio().trim());
        if (c.getEstado() != null && !c.getEstado().isBlank()) partes.add(c.getEstado().trim());
        return String.join(", ", partes);
    }

    private static String nombreFirmante(Users usuario) {
        return usuario != null ? nombreUsuario(usuario) : "";
    }

    private static String texto(String valor) {
        return valor != null ? valor.trim() : "";
    }

    private static String fecha(LocalDate valor) {
        return valor != null ? valor.format(FORMATO_FECHA) : "";
    }

    private static void poner(List<List<Object>> filas, int fila, int columna, Object valor) {
        filas.get(fila - 1).set(columna, valor);
    }

    /** Rango A1 con el nombre de la pestaña entre comillas simples (las comillas internas se duplican). */
    static String rangoA1(String tituloPestana, String celdas) {
        return "'" + tituloPestana.replace("'", "''") + "'!" + celdas;
    }

    private static Map<String, Object> bloqueValores(String tituloPestana, String celdas, List<List<Object>> valores) {
        Map<String, Object> bloque = new LinkedHashMap<>();
        bloque.put("range", rangoA1(tituloPestana, celdas));
        bloque.put("majorDimension", "ROWS");
        bloque.put("values", valores);
        return bloque;
    }

    private static Map<String, Object> reemplazarSheetId(Map<String, Object> origen, int sheetId) {
        Map<String, Object> copia = new LinkedHashMap<>();
        for (Map.Entry<String, Object> entry : origen.entrySet()) {
            Object val = entry.getValue();
            if ("sheetId".equals(entry.getKey())) {
                copia.put(entry.getKey(), sheetId);
            } else if (val instanceof Map<?, ?> subMap) {
                @SuppressWarnings("unchecked")
                Map<String, Object> casted = (Map<String, Object>) subMap;
                copia.put(entry.getKey(), reemplazarSheetId(casted, sheetId));
            } else {
                copia.put(entry.getKey(), val);
            }
        }
        return copia;
    }

    /** GridRange de la pestaña de la plantilla: filas 1-based inclusivas, columnas 0-based inclusivas. */
    private static Map<String, Object> rango(int filaInicio, int colInicio, int filaFin, int colFin) {
        Map<String, Object> r = new LinkedHashMap<>();
        r.put("sheetId", SHEET_ID_PLANTILLA);
        r.put("startRowIndex", filaInicio - 1);
        r.put("endRowIndex", filaFin);
        r.put("startColumnIndex", colInicio);
        r.put("endColumnIndex", colFin + 1);
        return r;
    }

    private static Map<String, Object> combinar(Map<String, Object> rango) {
        return Map.of("mergeCells", Map.of("range", rango, "mergeType", "MERGE_ALL"));
    }

    /** {@code repeatCell} que solo toca los campos de formato definidos en el estilo. */
    private static Map<String, Object> formatear(Map<String, Object> rango, Estilo estilo) {
        Map<String, Object> formato = estilo.mapa();
        return Map.of("repeatCell", Map.of(
                "range", rango,
                "cell", Map.of("userEnteredFormat", formato),
                "fields", "userEnteredFormat(" + String.join(",", formato.keySet()) + ")"
        ));
    }

    private static Map<String, Object> bordes(Map<String, Object> rango, boolean internos) {
        Map<String, Object> linea = Map.of("style", "SOLID", "colorStyle", Map.of("rgbColor", color(COLOR_BORDE)));
        Map<String, Object> b = new LinkedHashMap<>();
        b.put("range", rango);
        b.put("top", linea);
        b.put("bottom", linea);
        b.put("left", linea);
        b.put("right", linea);
        if (internos) {
            b.put("innerHorizontal", linea);
            b.put("innerVertical", linea);
        }
        return Map.of("updateBorders", b);
    }

    private static Estilo estiloEtiqueta() {
        return Estilo.nuevo().fondo(COLOR_ETIQUETA).texto(COLOR_AZUL_MARINO, true, 10);
    }

    private static Estilo estiloMoneda() {
        return Estilo.nuevo().numero("CURRENCY", FORMATO_MONEDA).horizontal("RIGHT");
    }

    /** {@code #rrggbb} → {@code {red, green, blue}} en 0..1 (formato de la API de Google Sheets). */
    static Map<String, Object> color(String hex) {
        int rgb = Integer.parseInt(hex.substring(1), 16);
        return Map.of(
                "red", ((rgb >> 16) & 0xFF) / 255.0,
                "green", ((rgb >> 8) & 0xFF) / 255.0,
                "blue", (rgb & 0xFF) / 255.0
        );
    }

    /** Formato de celda ({@code userEnteredFormat}) con solo los campos que se fijan. */
    private static final class Estilo {
        private final Map<String, Object> formato = new LinkedHashMap<>();

        static Estilo nuevo() {
            return new Estilo();
        }

        Estilo fondo(String hex) {
            formato.put("backgroundColorStyle", Map.of("rgbColor", color(hex)));
            return this;
        }

        Estilo texto(String hex, boolean negrita, int tamano) {
            formato.put("textFormat", Map.of(
                    "foregroundColorStyle", Map.of("rgbColor", color(hex)),
                    "bold", negrita,
                    "fontSize", tamano
            ));
            return this;
        }

        Estilo horizontal(String alineacion) {
            formato.put("horizontalAlignment", alineacion);
            return this;
        }

        Estilo vertical(String alineacion) {
            formato.put("verticalAlignment", alineacion);
            return this;
        }

        Estilo ajuste(String estrategia) {
            formato.put("wrapStrategy", estrategia);
            return this;
        }

        Estilo numero(String tipo, String patron) {
            formato.put("numberFormat", Map.of("type", tipo, "pattern", patron));
            return this;
        }

        Map<String, Object> mapa() {
            return formato;
        }
    }

    /** {@code {"properties":{"title":"..."},"sheets":[{"properties":{"title":"..."}}, ...]}}. */
    static MetadataSpreadsheet extraerMetadata(Map<String, Object> resp) {
        if (resp == null) {
            return new MetadataSpreadsheet(null, null);
        }
        String titulo = resp.get("properties") instanceof Map<?, ?> props && props.get("title") != null
                ? String.valueOf(props.get("title"))
                : null;
        String primeraHoja = null;
        if (resp.get("sheets") instanceof List<?> hojas
                && !hojas.isEmpty()
                && hojas.get(0) instanceof Map<?, ?> hoja
                && hoja.get("properties") instanceof Map<?, ?> propsHoja
                && propsHoja.get("title") != null) {
            primeraHoja = String.valueOf(propsHoja.get("title"));
        }
        return new MetadataSpreadsheet(titulo, primeraHoja);
    }

    private RuntimeException traducirErrorGoogle(RestClientResponseException ex, String accion) {
        int status = ex.getStatusCode().value();
        if (status == 401 || (status == 403 && esScopeInsuficiente(ex))) {
            return new IllegalStateException(
                    "Tu conexión con Google no tiene permiso para Google Sheets. Desconecta y vuelve a conectar tu cuenta @icays.mx."
            );
        }
        log.warn("Google rechazó la solicitud al {} (HTTP {}).", accion, status);
        return new IllegalStateException("Google no permitió " + accion + " (HTTP " + status + ").");
    }

    private static boolean esScopeInsuficiente(RestClientResponseException ex) {
        String cuerpo = ex.getResponseBodyAsString();
        if (cuerpo.contains("ACCESS_TOKEN_SCOPE_INSUFFICIENT")
                || cuerpo.contains("insufficientPermissions")
                || cuerpo.contains("insufficient authentication scopes")) {
            return true;
        }
        HttpHeaders headers = ex.getResponseHeaders();
        String autenticacion = headers != null ? headers.getFirst(HttpHeaders.WWW_AUTHENTICATE) : null;
        return autenticacion != null && autenticacion.contains("insufficient_scope");
    }
}
