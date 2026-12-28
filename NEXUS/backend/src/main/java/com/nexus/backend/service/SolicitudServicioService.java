package com.nexus.backend.service;

import com.nexus.backend.dto.SolicitudServicioRequest;
import com.nexus.backend.model.Cotizacion;
import com.nexus.backend.model.SolicitudServicio;
import com.nexus.backend.model.SolicitudServicioPartida;
import com.nexus.backend.model.Users;
import com.nexus.backend.repository.SolicitudServicioRepository;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Servicio de negocio para Solicitudes de Servicio (Formato Oficial VEF-01).
 *
 * Permite ingresar un folio inicial editable (ej. "20090") y calcula automáticamente
 * el consecutivo +1 a partir del último número registrado en PostgreSQL.
 */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class SolicitudServicioService {

    private static final BigDecimal TASA_IVA = new BigDecimal("0.16");
    private static final Pattern PATRON_ULTIMOS_DIGITOS = Pattern.compile("(\\d+)$");

    private final SolicitudServicioRepository solicitudRepository;
    private final CotizacionService cotizacionService;
    private final CrmService crmService;
    private final AuditService auditService;

    public List<SolicitudServicio> listar(String criterio, Users currentUser) {
        Long ejecutivaFiltro = crmService.tieneAccesoGlobal(currentUser) ? null : currentUser.getId();
        String q = (criterio != null && !criterio.isBlank()) ? criterio.trim() : null;
        return solicitudRepository.buscarPorCartera(ejecutivaFiltro, q);
    }

    public Map<String, Object> sugerirSiguienteFolio() {
        Long maxActual = solicitudRepository.findMaxNumeroConsecutivo();
        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("ultimoNumero", maxActual);
        resp.put("siguienteFolio", maxActual != null ? String.valueOf(maxActual + 1L) : "");
        return resp;
    }

    @Transactional
    public SolicitudServicio crear(
            SolicitudServicioRequest req,
            Users currentUser,
            HttpServletRequest httpReq
    ) {
        String folioNorm = req.getFolioSs().trim();
        if (solicitudRepository.existsByFolioSsIgnoreCase(folioNorm)) {
            throw new IllegalArgumentException("Ya existe una Solicitud de Servicio con el folio '" + folioNorm + "'.");
        }

        Cotizacion cotizacion = cotizacionService.buscarPorId(req.getCotizacionId(), currentUser)
                .orElseThrow(() -> new IllegalArgumentException("La cotización seleccionada no existe o no pertenece a tu cartera."));

        if (cotizacion.getCliente() == null) {
            throw new IllegalArgumentException("La cotización debe tener un cliente formal asociado para generar la Solicitud de Servicio.");
        }

        SolicitudServicio ss = SolicitudServicio.builder()
                .folioSs(folioNorm)
                .numeroConsecutivo(extraerConsecutivo(folioNorm))
                .cotizacion(cotizacion)
                .cliente(cotizacion.getCliente())
                .ejecutiva(currentUser)
                .estatus("EMITIDA")
                .build();

        aplicarCamposYPartidas(ss, req);

        SolicitudServicio guardada = solicitudRepository.save(ss);

        auditService.registrarEvento(
                currentUser,
                "CREAR_SOLICITUD_SERVICIO",
                "SS",
                String.format("Solicitud de Servicio VEF-01 No. %s emitida desde cotización %s para %s (Total: $%s).",
                        guardada.getFolioSs(),
                        cotizacion.getFolio(),
                        cotizacion.getCliente().getRazonSocial(),
                        guardada.getTotal()),
                "SUCCESS",
                httpReq
        );

        return guardada;
    }

    @Transactional
    public SolicitudServicio actualizar(
            UUID id,
            SolicitudServicioRequest req,
            Users currentUser,
            HttpServletRequest httpReq
    ) {
        SolicitudServicio existente = solicitudRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("La Solicitud de Servicio solicitada no existe."));

        if (!crmService.tieneAccesoGlobal(currentUser)) {
            if (existente.getEjecutiva() == null || !existente.getEjecutiva().getId().equals(currentUser.getId())) {
                throw new AccessDeniedException("No tienes permiso para modificar una Solicitud de Servicio de otra ejecutiva.");
            }
        }

        String folioNorm = req.getFolioSs().trim();
        solicitudRepository.findByFolioSsIgnoreCase(folioNorm).ifPresent(otra -> {
            if (!otra.getId().equals(existente.getId())) {
                throw new IllegalArgumentException("Ya existe otra Solicitud de Servicio con el folio '" + folioNorm + "'.");
            }
        });

        existente.setFolioSs(folioNorm);
        existente.setNumeroConsecutivo(extraerConsecutivo(folioNorm));

        aplicarCamposYPartidas(existente, req);

        SolicitudServicio actualizada = solicitudRepository.save(existente);

        auditService.registrarEvento(
                currentUser,
                "ACTUALIZAR_SOLICITUD_SERVICIO",
                "SS",
                String.format("Solicitud de Servicio VEF-01 No. %s actualizada (Total: $%s).",
                        actualizada.getFolioSs(), actualizada.getTotal()),
                "INFO",
                httpReq
        );

        return actualizada;
    }

    private void aplicarCamposYPartidas(SolicitudServicio ss, SolicitudServicioRequest req) {
        ss.setFechaEmision(req.getFechaEmision() != null ? req.getFechaEmision() : LocalDate.now());
        ss.setAtencion(limpiar(req.getAtencion()));
        ss.setGiro(limpiar(req.getGiro()));
        ss.setFacturar(req.getFacturar() != null ? req.getFacturar() : true);
        ss.setFormaPago(limpiar(req.getFormaPago()));
        ss.setTiempoEntregaDias(req.getTiempoEntregaDias() != null && req.getTiempoEntregaDias() > 0
                ? req.getTiempoEntregaDias()
                : 10);
        ss.setObservacionesCaptura(limpiar(req.getObservacionesCaptura()));
        ss.setObservacionesFacturacion(limpiar(req.getObservacionesFacturacion()));

        if (req.getClaveSgc() != null && !req.getClaveSgc().isBlank()) ss.setClaveSgc(req.getClaveSgc().trim());
        if (req.getRevisionSgc() != null && !req.getRevisionSgc().isBlank()) ss.setRevisionSgc(req.getRevisionSgc().trim());
        if (req.getFechaSgc() != null && !req.getFechaSgc().isBlank()) ss.setFechaSgc(req.getFechaSgc().trim());
        if (req.getActualizacionSgc() != null && !req.getActualizacionSgc().isBlank()) ss.setActualizacionSgc(req.getActualizacionSgc().trim());

        ss.getPartidas().clear();
        List<SolicitudServicioPartida> nuevas = new ArrayList<>();
        BigDecimal subtotal = BigDecimal.ZERO;

        int idx = 0;
        for (SolicitudServicioRequest.PartidaRequest p : req.getPartidas()) {
            BigDecimal cant = p.getCantidad() != null ? p.getCantidad() : BigDecimal.ZERO;
            BigDecimal pu = p.getPrecioUnitario() != null ? p.getPrecioUnitario() : BigDecimal.ZERO;
            BigDecimal importe = cant.multiply(pu).setScale(2, RoundingMode.HALF_UP);
            subtotal = subtotal.add(importe);

            nuevas.add(SolicitudServicioPartida.builder()
                    .solicitud(ss)
                    .orden(idx++)
                    .cantidad(cant.setScale(2, RoundingMode.HALF_UP))
                    .clave(limpiar(p.getClave()))
                    .descripcion(p.getDescripcion().trim())
                    .norma(limpiar(p.getNorma()))
                    .precioUnitario(pu.setScale(3, RoundingMode.HALF_UP))
                    .importe(importe)
                    .build());
        }
        ss.getPartidas().addAll(nuevas);

        BigDecimal descuento = req.getDescuento() != null
                ? req.getDescuento().setScale(2, RoundingMode.HALF_UP)
                : BigDecimal.ZERO;
        if (descuento.compareTo(subtotal) > 0) {
            descuento = subtotal;
        }
        BigDecimal baseGravable = subtotal.subtract(descuento).max(BigDecimal.ZERO);
        BigDecimal impuesto = baseGravable.multiply(TASA_IVA).setScale(2, RoundingMode.HALF_UP);
        BigDecimal total = baseGravable.add(impuesto).setScale(2, RoundingMode.HALF_UP);

        ss.setSubtotal(subtotal.setScale(2, RoundingMode.HALF_UP));
        ss.setDescuento(descuento);
        ss.setImpuesto(impuesto);
        ss.setTotal(total);
    }

    private static Long extraerConsecutivo(String folio) {
        if (folio == null) return null;
        Matcher m = PATRON_ULTIMOS_DIGITOS.matcher(folio.trim());
        if (m.find()) {
            try {
                return Long.parseLong(m.group(1));
            } catch (NumberFormatException ignored) {
                return null;
            }
        }
        return null;
    }

    private static String limpiar(String val) {
        return (val != null && !val.isBlank()) ? val.trim() : null;
    }
}
