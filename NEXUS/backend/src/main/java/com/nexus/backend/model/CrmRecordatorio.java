package com.nexus.backend.model;

import com.fasterxml.jackson.annotation.JsonFormat;
import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.UUID;

/**
 * Recordatorio del módulo CRM (Radar de clientes / Calendario).
 * Se visualiza en NEXUS y se sincroniza con Google Calendar si la ejecutiva tiene su cuenta conectada.
 */
@Entity
@Table(name = "crm_recordatorios", indexes = {
    @Index(name = "idx_crm_rec_ejecutiva", columnList = "ejecutiva_id"),
    @Index(name = "idx_crm_rec_cliente", columnList = "cliente_id"),
    @Index(name = "idx_crm_rec_fecha", columnList = "fecha")
})
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CrmRecordatorio {

    public static final LocalTime HORA_DEFAULT = LocalTime.of(9, 0);
    public static final int MAX_MINUTOS_AVISO = 40320;

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id", updatable = false, nullable = false)
    private UUID id;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "ejecutiva_id", nullable = false)
    private Users ejecutiva;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "cliente_id")
    private Client cliente;

    @Column(name = "titulo", nullable = false, length = 120)
    private String titulo;

    @Column(name = "descripcion", columnDefinition = "TEXT")
    private String descripcion;

    @Column(name = "fecha", nullable = false)
    private LocalDate fecha;

    @Builder.Default
    @JsonFormat(pattern = "HH:mm")
    @Column(name = "hora", nullable = false)
    private LocalTime hora = HORA_DEFAULT;

    @Builder.Default
    @Column(name = "minutos_antes_aviso", nullable = false)
    private Integer minutosAntesAviso = 60;

    @Builder.Default
    @Column(name = "completado", nullable = false)
    private Boolean completado = false;

    @Column(name = "completado_en")
    private LocalDateTime completadoEn;

    @JsonIgnore
    @Column(name = "google_event_id", length = 255)
    private String googleEventId;

    @Column(name = "created_at", updatable = false, nullable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @PrePersist
    public void prePersist() {
        LocalDateTime ahora = LocalDateTime.now();
        this.createdAt = ahora;
        this.updatedAt = ahora;
        normalizar();
    }

    @PreUpdate
    public void preUpdate() {
        this.updatedAt = LocalDateTime.now();
        normalizar();
    }

    private void normalizar() {
        if (this.hora == null) {
            this.hora = HORA_DEFAULT;
        }
        if (this.minutosAntesAviso == null || this.minutosAntesAviso < 0) {
            this.minutosAntesAviso = 0;
        } else if (this.minutosAntesAviso > MAX_MINUTOS_AVISO) {
            this.minutosAntesAviso = MAX_MINUTOS_AVISO;
        }
        if (this.completado == null) {
            this.completado = false;
        }
    }
}
