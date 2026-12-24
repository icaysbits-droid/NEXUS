package com.nexus.backend.service;

import com.nexus.backend.dto.CrmRecordatorioRequest;
import com.nexus.backend.model.Client;
import com.nexus.backend.model.CrmRecordatorio;
import com.nexus.backend.model.Users;
import com.nexus.backend.repository.CrmRecordatorioRepository;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;
import java.util.Objects;
import java.util.UUID;

/**
 * Servicio de negocio para Recordatorios del CRM (`/api/crm/recordatorios`).
 * Aplica aislamiento por ejecutiva (anti-IDOR), auditoría y sincronización con Google Calendar.
 */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class CrmRecordatorioService {

    private final CrmRecordatorioRepository recordatorioRepository;
    private final ClientService clientService;
    private final CrmService crmService;
    private final GoogleCalendarService googleCalendarService;
    private final AuditService auditService;

    public List<CrmRecordatorio> listarPorRango(LocalDate desde, LocalDate hasta, Users currentUser) {
        LocalDate inicio = desde != null ? desde : LocalDate.now().minusDays(30);
        LocalDate fin = hasta != null ? hasta : inicio.plusDays(60);
        if (fin.isBefore(inicio)) {
            throw new IllegalArgumentException("La fecha 'hasta' no puede ser anterior a 'desde'.");
        }
        Long ejecutivaFiltro = crmService.tieneAccesoGlobal(currentUser) ? null : currentUser.getId();
        return recordatorioRepository.buscarPorRango(ejecutivaFiltro, inicio, fin);
    }

    @Transactional
    public CrmRecordatorio crear(CrmRecordatorioRequest req, Users currentUser, HttpServletRequest httpReq) {
        Client cliente = resolverClienteOpcional(req.getClienteId(), currentUser);
        LocalTime hora = CrmService.parsearHoraVencimiento(req.getHora());
        if (hora == null) {
            hora = CrmRecordatorio.HORA_DEFAULT;
        }

        CrmRecordatorio rec = CrmRecordatorio.builder()
                .ejecutiva(currentUser)
                .cliente(cliente)
                .titulo(req.getTitulo().trim())
                .descripcion(req.getDescripcion() != null && !req.getDescripcion().isBlank()
                        ? req.getDescripcion().trim()
                        : null)
                .fecha(req.getFecha())
                .hora(hora)
                .minutosAntesAviso(req.getMinutosAntesAviso())
                .completado(false)
                .build();

        CrmRecordatorio guardado = recordatorioRepository.save(rec);
        String googleEventId = googleCalendarService.sincronizarRecordatorio(guardado);
        if (!Objects.equals(guardado.getGoogleEventId(), googleEventId)) {
            guardado.setGoogleEventId(googleEventId);
            guardado = recordatorioRepository.save(guardado);
        }

        auditService.registrarEvento(
                currentUser,
                "CREAR_RECORDATORIO_CRM",
                "CRM",
                String.format("Recordatorio '%s' programado para %s %s.",
                        guardado.getTitulo(), guardado.getFecha(), guardado.getHora()),
                "SUCCESS",
                httpReq
        );

        return guardado;
    }

    @Transactional
    public CrmRecordatorio actualizar(UUID id, CrmRecordatorioRequest req, Users currentUser, HttpServletRequest httpReq) {
        CrmRecordatorio existente = obtenerYValidarAcceso(id, currentUser);
        Client cliente = resolverClienteOpcional(req.getClienteId(), currentUser);
        LocalTime hora = CrmService.parsearHoraVencimiento(req.getHora());
        if (hora == null) {
            hora = existente.getHora() != null ? existente.getHora() : CrmRecordatorio.HORA_DEFAULT;
        }

        existente.setTitulo(req.getTitulo().trim());
        existente.setDescripcion(req.getDescripcion() != null && !req.getDescripcion().isBlank()
                ? req.getDescripcion().trim()
                : null);
        existente.setCliente(cliente);
        existente.setFecha(req.getFecha());
        existente.setHora(hora);
        existente.setMinutosAntesAviso(req.getMinutosAntesAviso());

        CrmRecordatorio actualizado = recordatorioRepository.save(existente);
        String googleEventId = googleCalendarService.sincronizarRecordatorio(actualizado);
        if (!Objects.equals(actualizado.getGoogleEventId(), googleEventId)) {
            actualizado.setGoogleEventId(googleEventId);
            actualizado = recordatorioRepository.save(actualizado);
        }

        auditService.registrarEvento(
                currentUser,
                "ACTUALIZAR_RECORDATORIO_CRM",
                "CRM",
                String.format("Recordatorio '%s' actualizado (%s %s).",
                        actualizado.getTitulo(), actualizado.getFecha(), actualizado.getHora()),
                "INFO",
                httpReq
        );

        return actualizado;
    }

    @Transactional
    public CrmRecordatorio completar(UUID id, Users currentUser, HttpServletRequest httpReq) {
        CrmRecordatorio existente = obtenerYValidarAcceso(id, currentUser);
        if (!Boolean.TRUE.equals(existente.getCompletado())) {
            existente.setCompletado(true);
            existente.setCompletadoEn(LocalDateTime.now());
            existente = recordatorioRepository.save(existente);

            String googleEventId = googleCalendarService.sincronizarRecordatorio(existente);
            if (!Objects.equals(existente.getGoogleEventId(), googleEventId)) {
                existente.setGoogleEventId(googleEventId);
                existente = recordatorioRepository.save(existente);
            }

            auditService.registrarEvento(
                    currentUser,
                    "COMPLETAR_RECORDATORIO_CRM",
                    "CRM",
                    String.format("Recordatorio '%s' marcado como completado.", existente.getTitulo()),
                    "SUCCESS",
                    httpReq
            );
        }
        return existente;
    }

    @Transactional
    public void eliminar(UUID id, Users currentUser, HttpServletRequest httpReq) {
        CrmRecordatorio existente = obtenerYValidarAcceso(id, currentUser);
        String titulo = existente.getTitulo();
        Long ejecutivaId = existente.getEjecutiva() != null ? existente.getEjecutiva().getId() : null;
        String googleEventId = existente.getGoogleEventId();

        recordatorioRepository.delete(existente);
        googleCalendarService.eliminarEventoSiExiste(ejecutivaId, googleEventId);

        auditService.registrarEvento(
                currentUser,
                "ELIMINAR_RECORDATORIO_CRM",
                "CRM",
                String.format("Recordatorio '%s' eliminado.", titulo),
                "INFO",
                httpReq
        );
    }

    private CrmRecordatorio obtenerYValidarAcceso(UUID id, Users currentUser) {
        CrmRecordatorio rec = recordatorioRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("El recordatorio solicitado no existe."));
        if (!crmService.tieneAccesoGlobal(currentUser)) {
            if (rec.getEjecutiva() == null || !rec.getEjecutiva().getId().equals(currentUser.getId())) {
                throw new AccessDeniedException("No tienes permiso para acceder a un recordatorio de otra ejecutiva.");
            }
        }
        return rec;
    }

    private Client resolverClienteOpcional(UUID clienteId, Users currentUser) {
        if (clienteId == null) {
            return null;
        }
        return clientService.buscarPorId(clienteId, currentUser)
                .orElseThrow(() -> new IllegalArgumentException("El cliente especificado no existe o no pertenece a tu cartera."));
    }
}
