package com.nexus.backend.service;

import com.nexus.backend.dto.CotizacionRequest;
import com.nexus.backend.model.Client;
import com.nexus.backend.model.Cotizacion;
import com.nexus.backend.model.ModeloCotizacion;
import com.nexus.backend.model.NotaCotizacion;
import com.nexus.backend.model.Users;
import com.nexus.backend.repository.ClientRepository;
import com.nexus.backend.repository.CotizacionRepository;
import com.nexus.backend.repository.ModeloCotizacionRepository;
import com.nexus.backend.repository.SupervisionAsignacionRepository;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

/**
 * Servicio de Negocio para Cotizaciones Comerciales (NEXUS).
 * 
 * Gestiona:
 * - Emisión y cálculo financiero en servidor (subtotal, descuento, IVA 16%, total MXN).
 * - Soporte de Modelos del Catálogo 2025 y Modelos Exclusivos (para clientes UNICO).
 * - Aislamiento por rol: Ejecutiva (su cartera) vs Jefa de Ventas / Admin (global + autorización).
 * - Trazabilidad completa en AuditService.
 */
@Service
@RequiredArgsConstructor
@Slf4j
@Transactional(readOnly = true)
public class CotizacionService {

    private static final BigDecimal IVA_RATE = new BigDecimal("0.16");
    private static final BigDecimal CIEN = new BigDecimal("100");
    private static final BigDecimal MAX_DESCUENTO_EJECUTIVA = new BigDecimal("20.00");
    private static final Set<String> ESTADOS_INICIALES_PERMITIDOS = Set.of("BORRADOR", "PENDIENTE");
    private static final Set<String> ESTADOS_ASIGNABLES_PUT = Set.of("BORRADOR", "PENDIENTE", "VENCIDA");

    private final CotizacionRepository cotizacionRepository;
    private final ClientRepository clientRepository;
    private final ClientService clientService;
    private final ModeloCotizacionRepository modeloRepository;
    private final SupervisionAsignacionRepository supervisionAsignacionRepository;
    private final AuditService auditService;

    /**
     * Determina si el usuario tiene privilegios globales (Jefa de Ventas, Admin o Super Admin).
     */
    public boolean tieneAccesoGlobal(Users usuario) {
        if (usuario == null) return false;
        if (Boolean.TRUE.equals(usuario.getSuperUsuario())) return true;
        if (usuario.getRol() == null || usuario.getRol().getNombre() == null) return false;

        String rol = usuario.getRol().getNombre().trim().toUpperCase();
        return rol.equals("SUPER_ADMIN") || rol.equals("ADMIN") || rol.equals("JEFA_VENTAS");
    }

    /**
     * Lista cotizaciones según el perfil del usuario autenticado.
     */
    public List<Cotizacion> listar(Users usuarioActual) {
        if (tieneAccesoGlobal(usuarioActual)) {
            return cotizacionRepository.findAllByOrderByCreatedAtDesc();
        }
        return cotizacionRepository.findByEjecutivaIdOrderByCreatedAtDesc(usuarioActual.getId());
    }

    /**
     * Búsqueda multicriterio con filtro opcional de estatus y aislamiento por ejecutiva.
     */
    public List<Cotizacion> buscar(String criterio, String estatus, Users usuarioActual) {
        String filtro = (criterio != null && !criterio.trim().isEmpty()) ? criterio.trim() : null;
        String est = (estatus != null && !estatus.trim().isEmpty() && !"TODOS".equalsIgnoreCase(estatus.trim()))
                ? estatus.trim().toUpperCase()
                : null;

        if (tieneAccesoGlobal(usuarioActual)) {
            return cotizacionRepository.buscarGlobal(filtro, est);
        }
        return cotizacionRepository.buscarPorEjecutiva(usuarioActual.getId(), filtro, est);
    }

    /**
     * Obtiene una cotización por ID validando pertenencia de cartera.
     */
    public Optional<Cotizacion> buscarPorId(UUID id, Users usuarioActual) {
        Optional<Cotizacion> opt = cotizacionRepository.findById(id);
        if (opt.isEmpty()) {
            return Optional.empty();
        }

        Cotizacion cot = opt.get();
        if (!tieneAccesoGlobal(usuarioActual)) {
            boolean esAutora = cot.getEjecutiva() != null && cot.getEjecutiva().getId().equals(usuarioActual.getId());
            boolean esRevisoraPuntual = cot.getRevisorAsignado() != null
                    && cot.getRevisorAsignado().getId().equals(usuarioActual.getId());
            boolean esRevisoraMatriz = cot.getRevisorAsignado() == null
                    && cot.getEjecutiva() != null
                    && supervisionAsignacionRepository.existsByRevisoraIdAndEjecutivaRevisadaIdAndActivaTrue(
                            usuarioActual.getId(),
                            cot.getEjecutiva().getId()
                    );

            if (!esAutora && !esRevisoraPuntual && !esRevisoraMatriz) {
                throw new AccessDeniedException("No tienes autorización para consultar esta cotización.");
            }
        }
        return Optional.of(cot);
    }

    /**
     * Obtiene una cotización para enviarla al cliente (WhatsApp).
     * Más estricto que {@link #buscarPorId}: las revisoras pueden consultar la cotización,
     * pero solo la ejecutiva titular de la cartera o Jefa/Admin/SuperAdmin pueden enviarla.
     */
    public Optional<Cotizacion> buscarParaEnvioAlCliente(UUID id, Users usuarioActual) {
        Optional<Cotizacion> opt = cotizacionRepository.findById(id);
        if (opt.isEmpty()) {
            return Optional.empty();
        }

        Cotizacion cot = opt.get();
        if (!tieneAccesoGlobal(usuarioActual)) {
            boolean esAutora = cot.getEjecutiva() != null && cot.getEjecutiva().getId().equals(usuarioActual.getId());
            if (!esAutora) {
                throw new AccessDeniedException(
                        "Solo la ejecutiva titular de la cartera o la Jefa de Ventas pueden enviar esta cotización al cliente.");
            }
        }
        return Optional.of(cot);
    }

    /**
     * Genera el siguiente folio correlativo con formato COT-0001.
     */
    public String generarSiguienteFolio() {
        Optional<Cotizacion> ultimo = cotizacionRepository.findTopByFolioStartingWithOrderByFolioDesc("COT-");
        if (ultimo.isEmpty()) {
            return "COT-0001";
        }
        String ultimoFolio = ultimo.get().getFolio();
        try {
            String numeroStr = ultimoFolio.replaceAll("[^0-9]", "");
            int siguiente = Integer.parseInt(numeroStr) + 1;
            return String.format("COT-%04d", siguiente);
        } catch (NumberFormatException e) {
            return "COT-" + (cotizacionRepository.count() + 1);
        }
    }

    /**
     * Crea y emite una nueva cotización realizando el cálculo financiero en servidor.
     */
    @Transactional
    public Cotizacion crear(CotizacionRequest req, Users usuarioActual, HttpServletRequest httpReq) {
        if (req.getClienteId() == null) {
            throw new IllegalArgumentException("El cliente es obligatorio para generar la cotización.");
        }

        // Validar propiedad del cliente para evitar IDOR transversal entre carteras
        Client cliente = clientService.buscarPorId(req.getClienteId(), usuarioActual)
                .orElseThrow(() -> new IllegalArgumentException("El cliente especificado no existe o no pertenece a tu cartera."));

        ModeloCotizacion modelo = resolverModelo(req);

        String folio = (req.getFolio() != null && !req.getFolio().isBlank())
                ? req.getFolio().trim().toUpperCase()
                : generarSiguienteFolio();

        if (cotizacionRepository.existsByFolioIgnoreCase(folio)) {
            throw new IllegalArgumentException("Ya existe una cotización registrada con el folio " + folio);
        }

        int puntos = (req.getPuntosMuestreo() != null && req.getPuntosMuestreo() > 0) ? req.getPuntosMuestreo() : 1;
        BigDecimal descuentoPct = normalizarDescuento(req.getDescuentoPorcentaje(), usuarioActual);

        // Cálculos financieros exactos
        BigDecimal precioBase = modelo.getPrecioBase() != null ? modelo.getPrecioBase() : BigDecimal.ZERO;
        BigDecimal subtotalBruto = precioBase.multiply(BigDecimal.valueOf(puntos)).setScale(2, RoundingMode.HALF_UP);
        BigDecimal montoDescuento = subtotalBruto.multiply(descuentoPct).divide(CIEN, 2, RoundingMode.HALF_UP);
        BigDecimal subtotalNeto = subtotalBruto.subtract(montoDescuento).setScale(2, RoundingMode.HALF_UP);
        BigDecimal iva = subtotalNeto.multiply(IVA_RATE).setScale(2, RoundingMode.HALF_UP);
        BigDecimal montoTotal = subtotalNeto.add(iva).setScale(2, RoundingMode.HALF_UP);

        LocalDate fechaEmision = LocalDate.now();
        int vigenciaDias = (req.getVigenciaDias() != null && req.getVigenciaDias() > 0) ? req.getVigenciaDias() : 1;
        LocalDate fechaVigencia = req.getFechaVigencia() != null ? req.getFechaVigencia() : fechaEmision.plusDays(vigenciaDias);

        // Prevenir bypass de Firma 2: solo BORRADOR o PENDIENTE al crear
        String estatusInicial = (req.getEstatus() != null && !req.getEstatus().isBlank())
                ? req.getEstatus().trim().toUpperCase()
                : "PENDIENTE";
        if (!ESTADOS_INICIALES_PERMITIDOS.contains(estatusInicial)) {
            throw new AccessDeniedException("Solo se puede crear una cotización en estado BORRADOR o PENDIENTE.");
        }

        String pdfUrlValidada = validarPdfUrl(req.getPdfUrl());

        Cotizacion cotizacion = Cotizacion.builder()
                .folio(folio)
                .cliente(cliente)
                .ejecutiva(usuarioActual)
                .modelo(modelo)
                .puntosMuestreo(puntos)
                .subtotal(subtotalBruto)
                .descuentoPorcentaje(descuentoPct)
                .iva(iva)
                .montoTotal(montoTotal)
                .estatus(estatusInicial)
                .pdfUrl(pdfUrlValidada)
                .fechaEmision(fechaEmision)
                .fechaVigencia(fechaVigencia)
                .notas(new ArrayList<>())
                .build();

        // Adjuntar notas condicionantes si se enviaron
        if (req.getNotas() != null && !req.getNotas().isEmpty()) {
            int seq = 1;
            for (CotizacionRequest.NotaItemRequest n : req.getNotas()) {
                if (n.getDescripcion() != null && !n.getDescripcion().isBlank()) {
                    NotaCotizacion nota = NotaCotizacion.builder()
                            .cotizacion(cotizacion)
                            .descripcion(n.getDescripcion().trim())
                            .creadoPor(usuarioActual)
                            .esPredefinida(Boolean.TRUE.equals(n.getEsPredefinida()))
                            .fechaCreacion(LocalDate.now())
                            .horaCreacion(LocalTime.now())
                            .orden(n.getOrden() != null ? n.getOrden() : seq)
                            .build();
                    cotizacion.getNotas().add(nota);
                    seq++;
                }
            }
        }

        Cotizacion guardada = cotizacionRepository.save(cotizacion);

        auditService.registrarEvento(
                usuarioActual,
                "CREAR_COTIZACION",
                "COTIZACIONES",
                "Emisión de cotización " + guardada.getFolio() + " para cliente " + cliente.getRazonSocial()
                        + " por $" + guardada.getMontoTotal() + " MXN",
                "SUCCESS",
                httpReq
        );

        return guardada;
    }

    /**
     * Actualiza una cotización existente recalculando importes y validando permisos.
     */
    @Transactional
    public Cotizacion actualizar(UUID id, CotizacionRequest req, Users usuarioActual, HttpServletRequest httpReq) {
        Cotizacion existente = cotizacionRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("La cotización solicitada no existe."));

        if (!tieneAccesoGlobal(usuarioActual)) {
            if (existente.getEjecutiva() == null || !existente.getEjecutiva().getId().equals(usuarioActual.getId())) {
                throw new AccessDeniedException("No puedes modificar una cotización que no pertenece a tu cartera.");
            }
        }

        // Capturar snapshot previo de contenido (ADR-002 / D5)
        UUID clientePrevioId = existente.getCliente() != null ? existente.getCliente().getId() : null;
        UUID modeloPrevioId = existente.getModelo() != null ? existente.getModelo().getId() : null;
        String matrizPrevia = (existente.getModelo() != null && existente.getModelo().getMatriz() != null)
                ? existente.getModelo().getMatriz().trim().toUpperCase()
                : null;
        Integer puntosPrevios = existente.getPuntosMuestreo();
        BigDecimal descuentoPrevio = existente.getDescuentoPorcentaje();
        BigDecimal subtotalPrevio = existente.getSubtotal();
        BigDecimal ivaPrevio = existente.getIva();
        BigDecimal totalPrevio = existente.getMontoTotal();
        LocalDate fechaEmisionPrevia = existente.getFechaEmision();
        LocalDate fechaVigenciaPrevia = existente.getFechaVigencia();
        String pdfUrlPrevio = existente.getPdfUrl();
        List<NotaSnapshot> notasPrevias = snapshotNotas(existente.getNotas());
        String estatusPrevio = existente.getEstatus() != null
                ? existente.getEstatus().trim().toUpperCase()
                : "PENDIENTE";

        if (req.getClienteId() != null) {
            Client cliente = clientService.buscarPorId(req.getClienteId(), usuarioActual)
                    .orElseThrow(() -> new IllegalArgumentException("El cliente especificado no existe o no pertenece a tu cartera."));
            existente.setCliente(cliente);
        }

        boolean cambiaModeloOPrecioBase = req.getModeloId() != null || req.getModeloExclusivo() != null;
        if (cambiaModeloOPrecioBase) {
            existente.setModelo(resolverModelo(req));
        }

        if (req.getMatriz() != null && !req.getMatriz().isBlank() && existente.getModelo() != null) {
            existente.getModelo().setMatriz(req.getMatriz().trim().toUpperCase());
            modeloRepository.save(existente.getModelo());
        }

        boolean cambiaReglaCalculo = cambiaModeloOPrecioBase
                || req.getPuntosMuestreo() != null
                || req.getDescuentoPorcentaje() != null;

        if (req.getSubtotal() != null && !cambiaReglaCalculo) {
            BigDecimal subtotalNeto = req.getSubtotal().setScale(2, RoundingMode.HALF_UP);
            BigDecimal iva = subtotalNeto.multiply(IVA_RATE).setScale(2, RoundingMode.HALF_UP);
            BigDecimal montoTotal = subtotalNeto.add(iva).setScale(2, RoundingMode.HALF_UP);

            existente.setSubtotal(subtotalNeto);
            existente.setIva(iva);
            existente.setMontoTotal(montoTotal);
        } else if (cambiaReglaCalculo) {
            int puntos = (req.getPuntosMuestreo() != null && req.getPuntosMuestreo() > 0)
                    ? req.getPuntosMuestreo()
                    : existente.getPuntosMuestreo();
            BigDecimal descuentoPct = (req.getDescuentoPorcentaje() != null)
                    ? normalizarDescuento(req.getDescuentoPorcentaje(), usuarioActual)
                    : existente.getDescuentoPorcentaje();

            BigDecimal precioBase = (existente.getModelo() != null && existente.getModelo().getPrecioBase() != null)
                    ? existente.getModelo().getPrecioBase()
                    : BigDecimal.ZERO;

            BigDecimal subtotalBruto = precioBase.multiply(BigDecimal.valueOf(puntos)).setScale(2, RoundingMode.HALF_UP);
            BigDecimal montoDescuento = subtotalBruto.multiply(descuentoPct).divide(CIEN, 2, RoundingMode.HALF_UP);
            BigDecimal subtotalNeto = subtotalBruto.subtract(montoDescuento).setScale(2, RoundingMode.HALF_UP);
            BigDecimal iva = subtotalNeto.multiply(IVA_RATE).setScale(2, RoundingMode.HALF_UP);
            BigDecimal montoTotal = subtotalNeto.add(iva).setScale(2, RoundingMode.HALF_UP);

            existente.setPuntosMuestreo(puntos);
            existente.setSubtotal(subtotalNeto);
            existente.setDescuentoPorcentaje(descuentoPct);
            existente.setIva(iva);
            existente.setMontoTotal(montoTotal);
        }

        if (req.getFechaEmision() != null) {
            existente.setFechaEmision(req.getFechaEmision());
        }

        if (req.getFechaVigencia() != null) {
            existente.setFechaVigencia(req.getFechaVigencia());
        } else if (req.getVigenciaDias() != null && req.getVigenciaDias() > 0) {
            existente.setFechaVigencia(existente.getFechaEmision().plusDays(req.getVigenciaDias()));
        }

        boolean regresoExplicitoAPendienteOBorrador = false;
        if (req.getEstatus() != null && !req.getEstatus().isBlank()) {
            String nuevoEstatus = req.getEstatus().trim().toUpperCase();
            if (!nuevoEstatus.equals(estatusPrevio)) {
                if ("APROBADA".equals(nuevoEstatus) || "RECHAZADA".equals(nuevoEstatus)) {
                    throw new IllegalArgumentException(
                            "La aprobación o el rechazo solo se registran con la autorización de la Jefa de Ventas (Firma 2)."
                    );
                }
                if (!ESTADOS_ASIGNABLES_PUT.contains(nuevoEstatus)) {
                    throw new IllegalArgumentException("Estatus no permitido: " + nuevoEstatus);
                }
                existente.setEstatus(nuevoEstatus);
                if (("PENDIENTE".equals(nuevoEstatus) || "BORRADOR".equals(nuevoEstatus))
                        && ("APROBADA".equals(estatusPrevio) || "RECHAZADA".equals(estatusPrevio))) {
                    regresoExplicitoAPendienteOBorrador = true;
                }
            }
        }
        if (req.getPdfUrl() != null) {
            existente.setPdfUrl(validarPdfUrl(req.getPdfUrl()));
        }

        // Reemplazar notas si vienen en la petición
        if (req.getNotas() != null) {
            existente.getNotas().clear();
            int seq = 1;
            for (CotizacionRequest.NotaItemRequest n : req.getNotas()) {
                if (n.getDescripcion() != null && !n.getDescripcion().isBlank()) {
                    NotaCotizacion nota = NotaCotizacion.builder()
                            .cotizacion(existente)
                            .descripcion(n.getDescripcion().trim())
                            .creadoPor(usuarioActual)
                            .esPredefinida(Boolean.TRUE.equals(n.getEsPredefinida()))
                            .fechaCreacion(LocalDate.now())
                            .horaCreacion(LocalTime.now())
                            .orden(n.getOrden() != null ? n.getOrden() : seq)
                            .build();
                    existente.getNotas().add(nota);
                    seq++;
                }
            }
        }

        // Detectar cambios reales de contenido (ADR-002 / D5)
        List<String> camposCambiados = new ArrayList<>();
        UUID clienteNuevoId = existente.getCliente() != null ? existente.getCliente().getId() : null;
        if (!Objects.equals(clientePrevioId, clienteNuevoId)) {
            camposCambiados.add("cliente");
        }
        UUID modeloNuevoId = existente.getModelo() != null ? existente.getModelo().getId() : null;
        if (!Objects.equals(modeloPrevioId, modeloNuevoId)) {
            camposCambiados.add("modelo");
        }
        String matrizNueva = (existente.getModelo() != null && existente.getModelo().getMatriz() != null)
                ? existente.getModelo().getMatriz().trim().toUpperCase()
                : null;
        if (!Objects.equals(matrizPrevia, matrizNueva)) {
            camposCambiados.add("matriz");
        }
        if (!Objects.equals(puntosPrevios, existente.getPuntosMuestreo())) {
            camposCambiados.add("puntosMuestreo");
        }
        if (compararBigDecimal(descuentoPrevio, existente.getDescuentoPorcentaje()) != 0) {
            camposCambiados.add("descuentoPorcentaje");
        }
        if (compararBigDecimal(subtotalPrevio, existente.getSubtotal()) != 0) {
            camposCambiados.add("subtotal");
        }
        if (compararBigDecimal(ivaPrevio, existente.getIva()) != 0) {
            camposCambiados.add("iva");
        }
        if (compararBigDecimal(totalPrevio, existente.getMontoTotal()) != 0) {
            camposCambiados.add("montoTotal");
        }
        if (!Objects.equals(fechaEmisionPrevia, existente.getFechaEmision())) {
            camposCambiados.add("fechaEmision");
        }
        if (!Objects.equals(fechaVigenciaPrevia, existente.getFechaVigencia())) {
            camposCambiados.add("fechaVigencia");
        }
        if (!Objects.equals(pdfUrlPrevio, existente.getPdfUrl())) {
            camposCambiados.add("pdfUrl");
        }
        if (req.getNotas() != null && !notasPrevias.equals(snapshotNotas(existente.getNotas()))) {
            camposCambiados.add("notas");
        }

        if (!camposCambiados.isEmpty()) {
            invalidarAutorizacionYDictamenSiAplica(existente, camposCambiados, usuarioActual, httpReq);
        } else if (regresoExplicitoAPendienteOBorrador && existente.getAutorizadaPor() != null) {
            invalidarSoloFirma2PorRegresoEstatus(existente, usuarioActual, httpReq);
        }

        Cotizacion actualizada = cotizacionRepository.save(existente);

        auditService.registrarEvento(
                usuarioActual,
                "UPDATE_COTIZACION",
                "COTIZACIONES",
                "Actualización de cotización " + actualizada.getFolio() + " (Nuevo total: $" + actualizada.getMontoTotal() + " MXN)",
                "INFO",
                httpReq
        );

        return actualizada;
    }

    /**
     * Invalida Firma 2 y dictamen de supervisión cruzada cuando cambia contenido real de la cotización (ADR-002 / D1, D4).
     * Reutilizado por PUT /api/cotizaciones/{id} y por cambios en /api/notas-cotizacion.
     */
    @Transactional
    public boolean invalidarAutorizacionYDictamenSiAplica(
            Cotizacion cotizacion,
            List<String> camposCambiados,
            Users usuarioActual,
            HttpServletRequest httpReq
    ) {
        if (cotizacion == null || camposCambiados == null || camposCambiados.isEmpty()) {
            return false;
        }

        boolean invalidoFirma2 = false;
        String autorizoPrevioEmail = null;
        String fechaAutorizacionPrevia = null;

        if (cotizacion.getAutorizadaPor() != null) {
            invalidoFirma2 = true;
            autorizoPrevioEmail = cotizacion.getAutorizadaPor().getEmail();
            fechaAutorizacionPrevia = cotizacion.getFechaAutorizacion() != null
                    ? cotizacion.getFechaAutorizacion().toString()
                    : "sin fecha registrada";

            cotizacion.setAutorizadaPor(null);
            cotizacion.setFechaAutorizacion(null);
            if (!"BORRADOR".equalsIgnoreCase(cotizacion.getEstatus())) {
                cotizacion.setEstatus("PENDIENTE");
            }
        }

        boolean invalidoDictamen = false;
        String supervisoPrevioEmail = null;

        if (cotizacion.getSupervisadaPor() != null) {
            invalidoDictamen = true;
            supervisoPrevioEmail = cotizacion.getSupervisadaPor().getEmail();

            cotizacion.setEstatusSupervision("PENDIENTE_REVISION");
            cotizacion.setSupervisadaPor(null);
            cotizacion.setFechaSupervision(null);
            // Se conservan observacionesSupervision y revisorAsignado (D4)
        }

        if (invalidoFirma2 || invalidoDictamen) {
            StringBuilder detalle = new StringBuilder();
            detalle.append("Cotización ").append(cotizacion.getFolio())
                   .append(" editada por ").append(usuarioActual != null ? usuarioActual.getEmail() : "N/D")
                   .append(". ");
            if (invalidoFirma2) {
                detalle.append("Firma 2 invalidada (autorizó: ").append(autorizoPrevioEmail)
                       .append(", fecha: ").append(fechaAutorizacionPrevia).append("). ");
            }
            if (invalidoDictamen) {
                detalle.append("Dictamen de supervisión reiniciado (supervisó: ")
                       .append(supervisoPrevioEmail).append("). ");
            }
            detalle.append("Campos cambiados: ").append(String.join(", ", camposCambiados)).append(".");

            auditService.registrarEvento(
                    usuarioActual,
                    "AUTORIZACION_INVALIDADA_POR_EDICION",
                    "COTIZACIONES",
                    detalle.toString(),
                    "WARN",
                    httpReq
            );
            return true;
        }
        return false;
    }

    private void invalidarSoloFirma2PorRegresoEstatus(
            Cotizacion cotizacion,
            Users usuarioActual,
            HttpServletRequest httpReq
    ) {
        String autorizoPrevioEmail = cotizacion.getAutorizadaPor().getEmail();
        String fechaAutorizacionPrevia = cotizacion.getFechaAutorizacion() != null
                ? cotizacion.getFechaAutorizacion().toString()
                : "sin fecha registrada";

        cotizacion.setAutorizadaPor(null);
        cotizacion.setFechaAutorizacion(null);

        auditService.registrarEvento(
                usuarioActual,
                "AUTORIZACION_INVALIDADA_POR_EDICION",
                "COTIZACIONES",
                String.format(
                        "Cotización %s regresó a %s por %s. Firma 2 invalidada (autorizó: %s, fecha: %s). Campos cambiados: estatus.",
                        cotizacion.getFolio(),
                        cotizacion.getEstatus(),
                        usuarioActual != null ? usuarioActual.getEmail() : "N/D",
                        autorizoPrevioEmail,
                        fechaAutorizacionPrevia
                ),
                "WARN",
                httpReq
        );
    }

    private int compararBigDecimal(BigDecimal a, BigDecimal b) {
        BigDecimal va = a != null ? a : BigDecimal.ZERO;
        BigDecimal vb = b != null ? b : BigDecimal.ZERO;
        return va.compareTo(vb);
    }

    private record NotaSnapshot(String descripcion, boolean esPredefinida, int orden) {
    }

    private List<NotaSnapshot> snapshotNotas(List<NotaCotizacion> notas) {
        if (notas == null || notas.isEmpty()) {
            return List.of();
        }
        List<NotaSnapshot> list = new ArrayList<>(notas.size());
        for (NotaCotizacion n : notas) {
            list.add(new NotaSnapshot(
                    n.getDescripcion() != null ? n.getDescripcion().trim() : "",
                    Boolean.TRUE.equals(n.getEsPredefinida()),
                    n.getOrden() != null ? n.getOrden() : 1
            ));
        }
        return list;
    }

    /**
     * Aprobación o rechazo oficial de la cotización (Firma 2: solo Jefa de Ventas, Admin o Super Admin).
     */
    @Transactional
    public Cotizacion autorizarORechazar(UUID id, boolean aprobar, Users usuarioActual, HttpServletRequest httpReq) {
        if (!tieneAccesoGlobal(usuarioActual)) {
            throw new AccessDeniedException("Solo la Jefa de Ventas o Administración pueden autorizar o rechazar cotizaciones.");
        }

        Cotizacion cotizacion = cotizacionRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("La cotización no existe."));

        cotizacion.setAutorizadaPor(usuarioActual);
        cotizacion.setEstatus(aprobar ? "APROBADA" : "RECHAZADA");
        cotizacion.setFechaAutorizacion(LocalDateTime.now());

        Cotizacion guardada = cotizacionRepository.save(cotizacion);

        auditService.registrarEvento(
                usuarioActual,
                aprobar ? "APROBAR_COTIZACION" : "RECHAZAR_COTIZACION",
                "COTIZACIONES",
                (aprobar ? "Autorización" : "Rechazo") + " de cotización " + guardada.getFolio()
                        + " (" + guardada.getCliente().getRazonSocial() + ")",
                aprobar ? "SUCCESS" : "WARN",
                httpReq
        );

        return guardada;
    }

    /**
     * Elimina una cotización verificando permisos.
     */
    @Transactional
    public void eliminar(UUID id, Users usuarioActual, HttpServletRequest httpReq) {
        Cotizacion cotizacion = cotizacionRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("La cotización no existe."));

        if (!tieneAccesoGlobal(usuarioActual)) {
            if (cotizacion.getEjecutiva() == null || !cotizacion.getEjecutiva().getId().equals(usuarioActual.getId())) {
                throw new AccessDeniedException("No tienes permiso para eliminar esta cotización.");
            }
            if ("APROBADA".equalsIgnoreCase(cotizacion.getEstatus())) {
                throw new AccessDeniedException("No se puede eliminar una cotización que ya fue APROBADA.");
            }
        }

        String folio = cotizacion.getFolio();
        cotizacionRepository.deleteById(id);

        auditService.registrarEvento(
                usuarioActual,
                "ELIMINAR_COTIZACION",
                "COTIZACIONES",
                "Eliminación de cotización " + folio,
                "WARN",
                httpReq
        );
    }

    /**
     * Obtiene las firmas autógrafas para la generación del PDF oficial VEF-04 (ADR-001 / T4).
     *
     * Reglas:
     * - Permisos: ejecutiva autora o Jefa de Ventas / Admin / Super Admin. Cualquier otro → 403.
     * - Devuelve exactamente 2 bloques: elaboro y revisoAutorizo (null si no está APROBADA).
     * - La supervisión cruzada NO lleva imagen en el PDF.
     */
    public Map<String, Object> obtenerFirmasParaPdf(UUID id, Users usuarioActual, HttpServletRequest httpReq) {
        Cotizacion cotizacion = cotizacionRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("La cotización solicitada no existe."));

        boolean esAutora = cotizacion.getEjecutiva() != null
                && cotizacion.getEjecutiva().getId() != null
                && cotizacion.getEjecutiva().getId().equals(usuarioActual.getId());

        if (!tieneAccesoGlobal(usuarioActual) && !esAutora) {
            throw new AccessDeniedException("No tienes autorización para consultar las firmas de esta cotización.");
        }

        Map<String, Object> elaboro = null;
        if (cotizacion.getEjecutiva() != null) {
            Users ej = cotizacion.getEjecutiva();
            elaboro = new LinkedHashMap<>();
            elaboro.put("usuarioId", ej.getId());
            elaboro.put("nombreCompleto", construirNombreCompleto(ej));
            elaboro.put("tituloCargo", ej.getTituloCargo());
            elaboro.put("firma", obtenerFirmaSiExiste(ej));
        }

        Map<String, Object> revisoAutorizo = null;
        if ("APROBADA".equalsIgnoreCase(cotizacion.getEstatus()) && cotizacion.getAutorizadaPor() != null) {
            Users aut = cotizacion.getAutorizadaPor();
            revisoAutorizo = new LinkedHashMap<>();
            revisoAutorizo.put("usuarioId", aut.getId());
            revisoAutorizo.put("nombreCompleto", construirNombreCompleto(aut));
            revisoAutorizo.put("tituloCargo", aut.getTituloCargo());
            revisoAutorizo.put("fecha", cotizacion.getFechaAutorizacion());
            revisoAutorizo.put("firma", obtenerFirmaSiExiste(aut));
        }

        auditService.registrarEvento(
                usuarioActual,
                "CONSULTA_FIRMAS_PDF",
                "COTIZACIONES",
                "Consulta de firmas para PDF de cotización " + cotizacion.getFolio() + " por " + usuarioActual.getEmail(),
                "INFO",
                httpReq
        );

        Map<String, Object> respuesta = new LinkedHashMap<>();
        respuesta.put("elaboro", elaboro);
        respuesta.put("revisoAutorizo", revisoAutorizo);
        return respuesta;
    }

    /**
     * Genera el reporte oficial de trazabilidad / KPIs con las 3 firmas deduplicadas (ADR-001 / T6).
     * Restringido exclusivamente a Jefa de Ventas / Admin / Super Admin.
     */
    public Map<String, Object> generarReporteTrazabilidad(
            LocalDate desde,
            LocalDate hasta,
            Long ejecutivaId,
            String estatus,
            Users usuarioActual,
            HttpServletRequest httpReq
    ) {
        if (!tieneAccesoGlobal(usuarioActual)) {
            throw new AccessDeniedException("Solo la Jefa de Ventas o Administración pueden exportar el reporte de trazabilidad.");
        }

        if (desde != null && hasta != null && desde.isAfter(hasta)) {
            throw new IllegalArgumentException("La fecha 'desde' no puede ser posterior a la fecha 'hasta'.");
        }

        LocalDate desdeEfectivo = (desde != null) ? desde : LocalDate.of(1900, 1, 1);
        LocalDate hastaEfectivo = (hasta != null) ? hasta : LocalDate.of(2999, 12, 31);
        String estatusFiltro = (estatus != null && !estatus.trim().isEmpty()
                && !"TODOS".equalsIgnoreCase(estatus.trim())
                && !"TODAS".equalsIgnoreCase(estatus.trim()))
                ? estatus.trim().toUpperCase()
                : null;

        List<Cotizacion> cotizaciones = cotizacionRepository.buscarParaReporteTrazabilidad(
                desdeEfectivo,
                hastaEfectivo,
                ejecutivaId,
                estatusFiltro
        );

        List<Map<String, Object>> filas = new ArrayList<>();
        Map<String, String> firmas = new LinkedHashMap<>();

        for (Cotizacion cot : cotizaciones) {
            Map<String, Object> fila = new LinkedHashMap<>();
            fila.put("cotizacionId", cot.getId());
            fila.put("folio", cot.getFolio());
            fila.put("cliente", cot.getCliente() != null ? cot.getCliente().getRazonSocial() : null);
            fila.put("montoTotal", cot.getMontoTotal());
            fila.put("estatus", cot.getEstatus());
            fila.put("estatusSupervision", cot.getEstatusSupervision());

            if (cot.getEjecutiva() != null) {
                Users ej = cot.getEjecutiva();
                Map<String, Object> elaboro = new LinkedHashMap<>();
                elaboro.put("usuarioId", ej.getId());
                elaboro.put("nombreCompleto", construirNombreCompleto(ej));
                elaboro.put("fecha", cot.getFechaEmision());
                fila.put("elaboro", elaboro);
                registrarFirmaDeduplicada(firmas, ej);
            } else {
                fila.put("elaboro", null);
            }

            if (cot.getSupervisadaPor() != null) {
                Users sup = cot.getSupervisadaPor();
                Map<String, Object> superviso = new LinkedHashMap<>();
                superviso.put("usuarioId", sup.getId());
                superviso.put("nombreCompleto", construirNombreCompleto(sup));
                superviso.put("fecha", cot.getFechaSupervision());
                superviso.put("dictamen", cot.getEstatusSupervision());
                fila.put("superviso", superviso);
                registrarFirmaDeduplicada(firmas, sup);
            } else {
                fila.put("superviso", null);
            }

            if (cot.getAutorizadaPor() != null) {
                Users aut = cot.getAutorizadaPor();
                Map<String, Object> autorizo = new LinkedHashMap<>();
                autorizo.put("usuarioId", aut.getId());
                autorizo.put("nombreCompleto", construirNombreCompleto(aut));
                autorizo.put("fecha", cot.getFechaAutorizacion());
                autorizo.put("resultado", cot.getEstatus());
                fila.put("autorizo", autorizo);
                registrarFirmaDeduplicada(firmas, aut);
            } else {
                fila.put("autorizo", null);
            }

            filas.add(fila);
        }

        auditService.registrarEvento(
                usuarioActual,
                "EXPORTAR_REPORTE_TRAZABILIDAD",
                "COTIZACIONES",
                String.format(
                        "Exportación de reporte de trazabilidad [desde=%s, hasta=%s, ejecutivaId=%s, estatus=%s, filas=%d]",
                        desde != null ? desde : "INICIO",
                        hasta != null ? hasta : "HOY",
                        ejecutivaId != null ? ejecutivaId : "TODAS",
                        estatusFiltro != null ? estatusFiltro : "TODOS",
                        filas.size()
                ),
                "INFO",
                httpReq
        );

        Map<String, Object> reporte = new LinkedHashMap<>();
        reporte.put("generadoEn", LocalDateTime.now());
        reporte.put("generadoPor", construirNombreCompleto(usuarioActual));
        reporte.put("filas", filas);
        reporte.put("firmas", firmas);
        return reporte;
    }

    private void registrarFirmaDeduplicada(Map<String, String> firmas, Users user) {
        if (user == null || user.getId() == null) {
            return;
        }
        String key = String.valueOf(user.getId());
        if (!firmas.containsKey(key)) {
            String firma = obtenerFirmaSiExiste(user);
            if (firma != null) {
                firmas.put(key, firma);
            }
        }
    }

    private String obtenerFirmaSiExiste(Users user) {
        if (user == null || user.getFirmaAutografaUrl() == null || user.getFirmaAutografaUrl().isBlank()) {
            return null;
        }
        return user.getFirmaAutografaUrl();
    }

    private String construirNombreCompleto(Users user) {
        if (user == null) {
            return "";
        }
        String nombre = user.getNombre() != null ? user.getNombre().trim() : "";
        String apellido = user.getApellido() != null ? user.getApellido().trim() : "";
        String full = (nombre + " " + apellido).trim();
        return !full.isEmpty() ? full : (user.getEmail() != null ? user.getEmail() : "");
    }

    private ModeloCotizacion resolverModelo(CotizacionRequest req) {
        if (req.getModeloId() != null) {
            return modeloRepository.findById(req.getModeloId())
                    .orElseThrow(() -> new IllegalArgumentException("El modelo analítico seleccionado no existe."));
        }
        if (req.getModeloExclusivo() != null) {
            ModeloCotizacion exclusivo = req.getModeloExclusivo();
            String folioMod = (exclusivo.getFolioModelo() != null && !exclusivo.getFolioModelo().isBlank())
                    ? exclusivo.getFolioModelo().trim().toUpperCase()
                    : "MOD-UNI-" + System.currentTimeMillis() % 100000;

            // Evitar colisión si se reenvía el mismo folio de modelo exclusivo
            if (modeloRepository.existsByFolioModeloIgnoreCase(folioMod)) {
                folioMod = folioMod + "-" + (System.currentTimeMillis() % 1000);
            }

            BigDecimal precioExclusivo = exclusivo.getPrecioBase() != null ? exclusivo.getPrecioBase() : BigDecimal.ZERO;
            if (precioExclusivo.compareTo(BigDecimal.ZERO) < 0) {
                throw new IllegalArgumentException("El precio base de un modelo exclusivo no puede ser negativo.");
            }

            ModeloCotizacion nuevoModelo = ModeloCotizacion.builder()
                    .folioModelo(folioMod)
                    .matriz(exclusivo.getMatriz() != null && !exclusivo.getMatriz().isBlank() ? exclusivo.getMatriz() : "AGUAS")
                    .norma(exclusivo.getNorma() != null && !exclusivo.getNorma().isBlank() ? exclusivo.getNorma() : "A LA MEDIDA")
                    .modalidad(exclusivo.getModalidad() != null ? exclusivo.getModalidad() : "Servicio Exclusivo")
                    .descripcion(exclusivo.getDescripcion())
                    .precioBase(precioExclusivo)
                    .anioVigencia(LocalDate.now().getYear())
                    .activo(false) // No ensucia el catálogo general 2025
                    .build();
            return modeloRepository.save(nuevoModelo);
        }
        throw new IllegalArgumentException("Debe seleccionar un modelo del catálogo o especificar un modelo exclusivo.");
    }

    private BigDecimal normalizarDescuento(BigDecimal descuento, Users usuarioActual) {
        if (descuento == null || descuento.compareTo(BigDecimal.ZERO) < 0) {
            return BigDecimal.ZERO;
        }
        BigDecimal limite = tieneAccesoGlobal(usuarioActual) ? CIEN : MAX_DESCUENTO_EJECUTIVA;
        if (descuento.compareTo(limite) > 0) {
            if (!tieneAccesoGlobal(usuarioActual)) {
                throw new AccessDeniedException("El descuento máximo permitido para Ejecutiva de Ventas es del 20%. Solicite autorización superior.");
            }
            return CIEN;
        }
        return descuento.setScale(2, RoundingMode.HALF_UP);
    }

    private String validarPdfUrl(String pdfUrl) {
        if (pdfUrl == null || pdfUrl.isBlank()) {
            return null;
        }
        String trimmed = pdfUrl.trim();
        if (!trimmed.startsWith("https://") && !trimmed.startsWith("/")) {
            throw new IllegalArgumentException("La URL del PDF debe utilizar esquema seguro https:// o una ruta relativa válida.");
        }
        return trimmed;
    }
    /**
     * Listado paginado de cotizaciones con filtros directo en PostgreSQL.
     */
    public Page<Cotizacion> listarPaginadoConFiltros(
            String criterio,
            String estatus,
            Users usuarioActual,
            Pageable pageable
    ) {
        Long ejecutivaId = tieneAccesoGlobal(usuarioActual) ? null : usuarioActual.getId();
        String filtro = (criterio != null && !criterio.trim().isEmpty()) ? criterio.trim() : null;
        String est = (estatus != null && !estatus.trim().isEmpty() && !"TODOS".equalsIgnoreCase(estatus.trim()))
                ? estatus.trim().toUpperCase()
                : null;
        return cotizacionRepository.buscarPaginadoConFiltros(ejecutivaId, filtro, est, pageable);
    }

    /**
     * KPIs de cotizaciones calculados directo en PostgreSQL (COUNT + SUM + GROUP BY).
     */
    public Map<String, Object> obtenerKpis(Users usuarioActual) {
        Long ejecutivaId = tieneAccesoGlobal(usuarioActual) ? null : usuarioActual.getId();
        List<Object[]> filas = cotizacionRepository.contarYSumarPorEstatus(ejecutivaId);

        long total = 0;
        long pendientes = 0;
        long aprobadas = 0;
        long rechazadas = 0;
        long borradores = 0;
        long vencidas = 0;
        BigDecimal montoTotal = BigDecimal.ZERO;
        BigDecimal montoAprobado = BigDecimal.ZERO;

        for (Object[] fila : filas) {
            String est = fila[0] != null ? fila[0].toString().trim().toUpperCase() : "PENDIENTE";
            long cnt = fila[1] instanceof Number n ? n.longValue() : 0L;
            BigDecimal sum = fila[2] instanceof BigDecimal b ? b : BigDecimal.ZERO;
            total += cnt;
            montoTotal = montoTotal.add(sum);
            switch (est) {
                case "PENDIENTE" -> pendientes += cnt;
                case "APROBADA" -> {
                    aprobadas += cnt;
                    montoAprobado = montoAprobado.add(sum);
                }
                case "RECHAZADA" -> rechazadas += cnt;
                case "BORRADOR" -> borradores += cnt;
                case "VENCIDA" -> vencidas += cnt;
                default -> { }
            }
        }

        Map<String, Object> kpis = new LinkedHashMap<>();
        kpis.put("total", total);
        kpis.put("pendientes", pendientes);
        kpis.put("aprobadas", aprobadas);
        kpis.put("rechazadas", rechazadas);
        kpis.put("borradores", borradores);
        kpis.put("vencidas", vencidas);
        kpis.put("montoTotal", montoTotal);
        kpis.put("montoAprobado", montoAprobado);
        return kpis;
    }
}