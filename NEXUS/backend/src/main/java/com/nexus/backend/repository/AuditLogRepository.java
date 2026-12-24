package com.nexus.backend.repository;

import com.nexus.backend.model.AuditLog;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.time.LocalDateTime;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface AuditLogRepository extends JpaRepository<AuditLog, UUID> {

    /**
     * Obtiene todos los eventos de la bitácora ordenados del más reciente al más antiguo.
     */
    List<AuditLog> findAllByOrderByTimestampDesc();

    /**
     * Filtra eventos por módulo ordenados descendentemente por fecha.
     */
    List<AuditLog> findByModuloIgnoreCaseOrderByTimestampDesc(String modulo);

    /**
     * Filtra eventos por nivel (INFO, SUCCESS, WARN, ERROR) ordenados descendentemente por fecha.
     */
    List<AuditLog> findByNivelIgnoreCaseOrderByTimestampDesc(String nivel);

    /**
     * Filtra eventos por usuario ordenados descendentemente por fecha.
     */
    List<AuditLog> findByUsuarioContainingIgnoreCaseOrderByTimestampDesc(String usuario);
    // Búsqueda paginada de bitácora con filtros multicriterio en PostgreSQL
    @Query("SELECT a FROM AuditLog a WHERE " +
           "(CAST(:modulo AS string) IS NULL OR UPPER(a.modulo) = UPPER(CAST(:modulo AS string))) AND " +
           "(CAST(:nivel AS string) IS NULL OR UPPER(a.nivel) = UPPER(CAST(:nivel AS string))) AND " +
           "(CAST(:desde AS timestamp) IS NULL OR a.timestamp >= :desde) AND " +
           "(CAST(:hasta AS timestamp) IS NULL OR a.timestamp <= :hasta) AND (" +
           "CAST(:filtro AS string) IS NULL OR " +
           "LOWER(a.usuario) LIKE LOWER(CONCAT('%', CAST(:filtro AS string), '%')) OR " +
           "LOWER(a.accion) LIKE LOWER(CONCAT('%', CAST(:filtro AS string), '%')) OR " +
           "LOWER(a.detalle) LIKE LOWER(CONCAT('%', CAST(:filtro AS string), '%')) OR " +
           "(a.ipOrigen IS NOT NULL AND LOWER(a.ipOrigen) LIKE LOWER(CONCAT('%', CAST(:filtro AS string), '%'))))")
    Page<AuditLog> buscarPaginadoConFiltros(
            @Param("filtro") String filtro,
            @Param("modulo") String modulo,
            @Param("nivel") String nivel,
            @Param("desde") LocalDateTime desde,
            @Param("hasta") LocalDateTime hasta,
            Pageable pageable
    );
}