package com.nexus.backend.service;

import com.nexus.backend.model.CrmNotificacion;
import com.nexus.backend.model.SeguimientoRemuestreo;
import com.nexus.backend.repository.CrmNotificacionRepository;
import com.nexus.backend.repository.SeguimientoRemuestreoRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;

/**
 * Motor Automático de Semáforo y Alertas de Vencimientos / Re-muestreo (CRM Fase 1).
 *
 * El vencimiento es un momento exacto: {@code fechaVencimiento + horaVencimiento} (hora de México,
 * 09:00 h si no se capturó). Hay dos pasadas:
 * <ul>
 *   <li>Diaria a las 08:00 h: recorre todos los seguimientos activos.</li>
 *   <li>Intradía cada 5 minutos: solo los que vencen hoy, para marcar VENCIDO a la hora exacta.</li>
 * </ul>
 * También puede dispararse manualmente mediante endpoint administrativo para pruebas inmediatas.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class CrmAlertaSchedulerService {

    public static final ZoneId ZONA_MEXICO = ZoneId.of("America/Mexico_City");

    /** Hitos de notificación. Se guardan en {@code ultimoHitoNotificado} para no repetir alertas en el mismo ciclo. */
    public static final int HITO_PROXIMO = 30;
    public static final int HITO_URGENTE_15 = 15;
    public static final int HITO_URGENTE_7 = 7;
    public static final int HITO_VENCE_HOY = 1;
    public static final int HITO_VENCIDO = 0;

    private static final List<String> ESTATUS_EXCLUIDOS_EVALUACION = List.of("PAUSADO", "RECOTIZADO");
    private static final DateTimeFormatter FORMATO_FECHA = DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private static final DateTimeFormatter FORMATO_HORA = DateTimeFormatter.ofPattern("HH:mm");

    private final SeguimientoRemuestreoRepository seguimientoRepository;
    private final CrmNotificacionRepository notificacionRepository;
    private final CrmSseService crmSseService;

    /**
     * Resultado de evaluar un vencimiento contra un instante dado.
     *
     * @param estatus       VIGENTE, PROXIMO_VENCER, URGENTE o VENCIDO
     * @param hito          hito de notificación alcanzado (null si no corresponde alertar)
     * @param nivelAlerta   PROXIMO, URGENTE o VENCIDO (null si no corresponde alertar)
     * @param diasRestantes días naturales entre hoy y la fecha de vencimiento (negativo si ya pasó)
     * @param momento       fecha + hora exacta del vencimiento
     */
    public record EvaluacionVencimiento(
            String estatus,
            Integer hito,
            String nivelAlerta,
            long diasRestantes,
            LocalDateTime momento
    ) {
    }

    /**
     * Job diario a las 08:00 AM (America/Mexico_City).
     */
    @Scheduled(cron = "0 0 8 * * *", zone = "America/Mexico_City")
    @Transactional
    public void ejecutarEvaluacionProgramada() {
        Map<String, Object> resumen = evaluarVencimientosYGenerarAlertas();
        log.info(">>> [CRM SCHEDULER] Evaluación diaria completada: {}", resumen);
    }

    /**
     * Pasada intradía cada 5 minutos (segundo 30, para no coincidir con la diaria de las 08:00:00).
     * Solo revisa los seguimientos cuya fecha de vencimiento es hoy, de modo que el paso a VENCIDO
     * y su alerta ocurran a la hora capturada y no hasta la evaluación del día siguiente.
     */
    @Scheduled(cron = "30 */5 * * * *", zone = "America/Mexico_City")
    @Transactional
    public void ejecutarEvaluacionIntradia() {
        LocalDateTime ahora = LocalDateTime.now(ZONA_MEXICO);
        List<SeguimientoRemuestreo> deHoy = seguimientoRepository
                .findByActivoTrueAndFechaVencimientoAndEstatusCrmNotIn(ahora.toLocalDate(), ESTATUS_EXCLUIDOS_EVALUACION);
        if (deHoy.isEmpty()) {
            return;
        }
        Map<String, Object> resumen = procesarSeguimientos(deHoy, ahora);
        if (((Integer) resumen.get("actualizados")) > 0) {
            log.info(">>> [CRM SCHEDULER] Evaluación intradía de vencimientos de hoy: {}", resumen);
        }
    }

    /**
     * Recorre los seguimientos activos (excepto PAUSADO/RECOTIZADO), actualiza el semáforo
     * y genera notificaciones In-App sin duplicados por hito (30, 15, 7, 1 = vence hoy, 0 = vencido).
     */
    @Transactional
    public Map<String, Object> evaluarVencimientosYGenerarAlertas() {
        List<SeguimientoRemuestreo> seguimientos = seguimientoRepository
                .findByActivoTrueAndEstatusCrmNotIn(ESTATUS_EXCLUIDOS_EVALUACION);
        return procesarSeguimientos(seguimientos, LocalDateTime.now(ZONA_MEXICO));
    }

    private Map<String, Object> procesarSeguimientos(List<SeguimientoRemuestreo> seguimientos, LocalDateTime ahora) {
        int evaluados = 0;
        int actualizados = 0;
        int notificacionesGeneradas = 0;

        for (SeguimientoRemuestreo seg : seguimientos) {
            if (seg.getFechaVencimiento() == null) {
                continue;
            }
            evaluados++;

            EvaluacionVencimiento eval = evaluar(
                    seg.getFechaVencimiento(), seg.getHoraVencimiento(), seg.getDiasAnticipacion(), ahora);
            String estatusCalculado = eval.estatus();
            Integer hitoAlcanzado = eval.hito();

            boolean modificado = false;
            String estatusActual = seg.getEstatusCrm() != null ? seg.getEstatusCrm().trim().toUpperCase() : "VIGENTE";

            // Si ya está CONTACTADO, no sobreescribir salvo que pase a VENCIDO
            if ("CONTACTADO".equals(estatusActual)) {
                if ("VENCIDO".equals(estatusCalculado)) {
                    seg.setEstatusCrm("VENCIDO");
                    modificado = true;
                }
            } else if (!estatusActual.equals(estatusCalculado)) {
                seg.setEstatusCrm(estatusCalculado);
                modificado = true;
            }

            // Generación de alerta In-App sin duplicados por hito
            if (hitoAlcanzado != null
                    && !Objects.equals(hitoAlcanzado, seg.getUltimoHitoNotificado())
                    && seg.getEjecutiva() != null) {

                CrmNotificacion notificacion = construirNotificacion(seg, eval, ahora);
                CrmNotificacion guardada = notificacionRepository.save(notificacion);

                seg.setUltimoHitoNotificado(hitoAlcanzado);
                modificado = true;
                notificacionesGeneradas++;

                // Empujar en tiempo real si la ejecutiva tiene una conexión SSE abierta
                crmSseService.enviarNotificacion(seg.getEjecutiva().getId(), guardada);
            }

            if (modificado) {
                seguimientoRepository.save(seg);
                actualizados++;
            }
        }

        Map<String, Object> resumen = new LinkedHashMap<>();
        resumen.put("evaluados", evaluados);
        resumen.put("actualizados", actualizados);
        resumen.put("notificacionesGeneradas", notificacionesGeneradas);
        resumen.put("ejecutadoEn", ahora);
        return resumen;
    }

    /**
     * Evalúa un vencimiento (fecha + hora) contra el instante {@code ahora}. Función pura, sin efectos.
     * <ul>
     *   <li>El momento exacto ya llegó o pasó: VENCIDO (hito 0).</li>
     *   <li>Vence hoy, pero aún no llega la hora: URGENTE (hito 1, "vence hoy").</li>
     *   <li>Faltan 1 a 15 días naturales: URGENTE (hito 7 o 15).</li>
     *   <li>Faltan hasta {@code diasAnticipacion} días (30 por defecto): PROXIMO_VENCER (hito 30).</li>
     *   <li>En otro caso: VIGENTE, sin alerta.</li>
     * </ul>
     */
    public static EvaluacionVencimiento evaluar(
            LocalDate fechaVencimiento,
            LocalTime horaVencimiento,
            Integer diasAnticipacion,
            LocalDateTime ahora
    ) {
        LocalTime hora = horaVencimiento != null ? horaVencimiento : SeguimientoRemuestreo.HORA_VENCIMIENTO_DEFAULT;
        LocalDateTime momento = fechaVencimiento.atTime(hora);
        int anticipacion = (diasAnticipacion != null && diasAnticipacion > 0) ? diasAnticipacion : 30;
        long diasRestantes = ChronoUnit.DAYS.between(ahora.toLocalDate(), fechaVencimiento);

        if (!momento.isAfter(ahora)) {
            return new EvaluacionVencimiento("VENCIDO", HITO_VENCIDO, "VENCIDO", diasRestantes, momento);
        }
        if (diasRestantes <= 0) {
            return new EvaluacionVencimiento("URGENTE", HITO_VENCE_HOY, "URGENTE", diasRestantes, momento);
        }
        if (diasRestantes <= 15) {
            int hito = diasRestantes <= 7 ? HITO_URGENTE_7 : HITO_URGENTE_15;
            return new EvaluacionVencimiento("URGENTE", hito, "URGENTE", diasRestantes, momento);
        }
        if (diasRestantes <= anticipacion) {
            return new EvaluacionVencimiento("PROXIMO_VENCER", HITO_PROXIMO, "PROXIMO", diasRestantes, momento);
        }
        return new EvaluacionVencimiento("VIGENTE", null, null, diasRestantes, momento);
    }

    /**
     * Calcula el estatus CRM inicial para un seguimiento recién creado o actualizado (hora 09:00 h).
     */
    public String calcularEstatusSemaforo(LocalDate fechaVencimiento, Integer diasAnticipacion) {
        return calcularEstatusSemaforo(fechaVencimiento, null, diasAnticipacion);
    }

    /**
     * Calcula el estatus CRM considerando la hora exacta de vencimiento (hora de México).
     */
    public String calcularEstatusSemaforo(LocalDate fechaVencimiento, LocalTime horaVencimiento, Integer diasAnticipacion) {
        if (fechaVencimiento == null) {
            return "VIGENTE";
        }
        return evaluar(fechaVencimiento, horaVencimiento, diasAnticipacion, LocalDateTime.now(ZONA_MEXICO)).estatus();
    }

    /** "dd/MM/yyyy a las HH:mm h", p. ej. "15/03/2027 a las 09:00 h". */
    static String describirMomento(LocalDateTime momento) {
        return momento.format(FORMATO_FECHA) + " a las " + momento.format(FORMATO_HORA) + " h";
    }

    /** Tiempo restante legible: "2 h 15 min", "45 min" o "menos de 1 min". */
    static String describirTiempoRestante(LocalDateTime ahora, LocalDateTime momento) {
        long minutos = Duration.between(ahora, momento).toMinutes();
        if (minutos < 1) {
            return "menos de 1 min";
        }
        long horas = minutos / 60;
        long resto = minutos % 60;
        if (horas == 0) {
            return resto + " min";
        }
        return resto == 0 ? horas + " h" : horas + " h " + resto + " min";
    }

    static CrmNotificacion construirNotificacion(
            SeguimientoRemuestreo seg,
            EvaluacionVencimiento eval,
            LocalDateTime ahora
    ) {
        String clienteNombre = (seg.getCliente() != null && seg.getCliente().getRazonSocial() != null)
                ? seg.getCliente().getRazonSocial()
                : "Cliente";
        String servicio = seg.getNombreServicio() != null ? seg.getNombreServicio() : "Servicio periódico";
        String cuando = describirMomento(eval.momento());
        long diasRestantes = eval.diasRestantes();
        int hito = eval.hito();

        String titulo;
        String mensaje;

        if (hito == HITO_VENCIDO) {
            long diasVencido = Math.abs(diasRestantes);
            titulo = limitarLongitud("VENCIDO: " + clienteNombre + " — " + servicio, 150);
            mensaje = diasVencido == 0
                    ? String.format("El servicio '%s' de %s venció hoy %s. Contacta al cliente para programar re-muestreo o recotización.",
                            servicio, clienteNombre, cuando)
                    : String.format("El servicio '%s' de %s venció hace %d día(s) (%s). Requiere seguimiento inmediato.",
                            servicio, clienteNombre, diasVencido, cuando);
        } else if (hito == HITO_VENCE_HOY) {
            titulo = limitarLongitud("VENCE HOY: " + clienteNombre + " — " + servicio, 150);
            mensaje = String.format("El servicio '%s' de %s vence HOY %s (faltan %s). Contacta al cliente para programar re-muestreo o recotización.",
                    servicio, clienteNombre, cuando, describirTiempoRestante(ahora, eval.momento()));
        } else if (hito == HITO_URGENTE_7) {
            titulo = limitarLongitud("URGENTE (≤7 días): " + clienteNombre + " — " + servicio, 150);
            mensaje = String.format("Faltan %d día(s) para el vencimiento de '%s' (%s) del cliente %s.",
                    diasRestantes, servicio, cuando, clienteNombre);
        } else if (hito == HITO_URGENTE_15) {
            titulo = limitarLongitud("URGENTE (≤15 días): " + clienteNombre + " — " + servicio, 150);
            mensaje = String.format("Faltan %d día(s) para el vencimiento de '%s' (%s) del cliente %s.",
                    diasRestantes, servicio, cuando, clienteNombre);
        } else {
            titulo = limitarLongitud("PRÓXIMO A VENCER: " + clienteNombre + " — " + servicio, 150);
            mensaje = String.format("El servicio '%s' de %s vencerá el %s (en %d días). Inicia seguimiento preventivo.",
                    servicio, clienteNombre, cuando, diasRestantes);
        }

        return CrmNotificacion.builder()
                .usuarioDestino(seg.getEjecutiva())
                .seguimiento(seg)
                .canalAlerta("IN_APP")
                .nivelAlerta(eval.nivelAlerta())
                .titulo(titulo)
                .mensaje(mensaje)
                .leida(false)
                .fechaEnvio(LocalDateTime.now())
                .build();
    }

    private static String limitarLongitud(String texto, int max) {
        if (texto == null) return "";
        return texto.length() <= max ? texto : texto.substring(0, max - 3) + "...";
    }
}
