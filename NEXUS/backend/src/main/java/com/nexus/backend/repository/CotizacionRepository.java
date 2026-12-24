package com.nexus.backend.repository;

import com.nexus.backend.model.Cotizacion;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface CotizacionRepository extends JpaRepository<Cotizacion, UUID> {

    Optional<Cotizacion> findByFolioIgnoreCase(String folio);

    boolean existsByFolioIgnoreCase(String folio);

    // Listado global ordenado del más reciente al más antiguo
    List<Cotizacion> findAllByOrderByCreatedAtDesc();

    // Listado por ejecutiva asignada
    List<Cotizacion> findByEjecutivaIdOrderByCreatedAtDesc(Long ejecutivaId);

    // Listado por cliente
    List<Cotizacion> findByClienteIdOrderByCreatedAtDesc(UUID clienteId);

    // Último folio con prefijo (ej: COT-) para calcular el siguiente correlativo
    Optional<Cotizacion> findTopByFolioStartingWithOrderByFolioDesc(String prefix);

    // Búsqueda global multicriterio (folio, razón social cliente, clave cliente, RFC o folio del modelo)
    @Query("SELECT c FROM Cotizacion c " +
           "LEFT JOIN c.cliente cl " +
           "LEFT JOIN c.modelo m WHERE " +
           "(CAST(:estatus AS string) IS NULL OR UPPER(c.estatus) = UPPER(CAST(:estatus AS string))) AND (" +
           "CAST(:filtro AS string) IS NULL OR " +
           "LOWER(c.folio) LIKE LOWER(CONCAT('%', CAST(:filtro AS string), '%')) OR " +
           "LOWER(cl.razonSocial) LIKE LOWER(CONCAT('%', CAST(:filtro AS string), '%')) OR " +
           "(cl.claveCliente IS NOT NULL AND LOWER(cl.claveCliente) LIKE LOWER(CONCAT('%', CAST(:filtro AS string), '%'))) OR " +
           "(cl.rfc IS NOT NULL AND LOWER(cl.rfc) LIKE LOWER(CONCAT('%', CAST(:filtro AS string), '%'))) OR " +
           "(m.folioModelo IS NOT NULL AND LOWER(m.folioModelo) LIKE LOWER(CONCAT('%', CAST(:filtro AS string), '%')))) " +
           "ORDER BY c.createdAt DESC")
    List<Cotizacion> buscarGlobal(@Param("filtro") String filtro, @Param("estatus") String estatus);

    // Búsqueda multicriterio restringida a la cartera de una ejecutiva
    @Query("SELECT c FROM Cotizacion c " +
           "LEFT JOIN c.cliente cl " +
           "LEFT JOIN c.modelo m WHERE " +
           "c.ejecutiva.id = :ejecutivaId AND " +
           "(CAST(:estatus AS string) IS NULL OR UPPER(c.estatus) = UPPER(CAST(:estatus AS string))) AND (" +
           "CAST(:filtro AS string) IS NULL OR " +
           "LOWER(c.folio) LIKE LOWER(CONCAT('%', CAST(:filtro AS string), '%')) OR " +
           "LOWER(cl.razonSocial) LIKE LOWER(CONCAT('%', CAST(:filtro AS string), '%')) OR " +
           "(cl.claveCliente IS NOT NULL AND LOWER(cl.claveCliente) LIKE LOWER(CONCAT('%', CAST(:filtro AS string), '%'))) OR " +
           "(cl.rfc IS NOT NULL AND LOWER(cl.rfc) LIKE LOWER(CONCAT('%', CAST(:filtro AS string), '%'))) OR " +
           "(m.folioModelo IS NOT NULL AND LOWER(m.folioModelo) LIKE LOWER(CONCAT('%', CAST(:filtro AS string), '%')))) " +
           "ORDER BY c.createdAt DESC")
    List<Cotizacion> buscarPorEjecutiva(
            @Param("ejecutivaId") Long ejecutivaId,
            @Param("filtro") String filtro,
            @Param("estatus") String estatus
    );

    // Supervisión global (Jefa de Ventas, Admin, Super Admin): solo cotizaciones elaboradas por Ejecutivas de Ventas.
    // CAST(:filtro AS string) evita que PostgreSQL reciba el null como bytea ("function lower(bytea) does not exist").
    @Query("SELECT c FROM Cotizacion c " +
           "LEFT JOIN c.cliente cl " +
           "LEFT JOIN c.modelo m " +
           "JOIN c.ejecutiva ej " +
           "JOIN ej.rol ejRol " +
           "LEFT JOIN c.revisorAsignado rev " +
           "LEFT JOIN c.supervisadaPor sup WHERE " +
           "UPPER(TRIM(ejRol.nombre)) IN ('EJECUTIVA', 'EJECUTIVA_VENTAS') AND " +
           "(:excluirBorradores = false OR UPPER(c.estatus) <> 'BORRADOR') AND " +
           "(:estatusSupervision IS NULL OR COALESCE(UPPER(c.estatusSupervision), 'PENDIENTE_REVISION') = UPPER(CAST(:estatusSupervision AS string))) AND (" +
           "CAST(:filtro AS string) IS NULL OR " +
           "LOWER(c.folio) LIKE LOWER(CONCAT('%', CAST(:filtro AS string), '%')) OR " +
           "LOWER(cl.razonSocial) LIKE LOWER(CONCAT('%', CAST(:filtro AS string), '%')) OR " +
           "(cl.claveCliente IS NOT NULL AND LOWER(cl.claveCliente) LIKE LOWER(CONCAT('%', CAST(:filtro AS string), '%'))) OR " +
           "(cl.rfc IS NOT NULL AND LOWER(cl.rfc) LIKE LOWER(CONCAT('%', CAST(:filtro AS string), '%'))) OR " +
           "(m.folioModelo IS NOT NULL AND LOWER(m.folioModelo) LIKE LOWER(CONCAT('%', CAST(:filtro AS string), '%'))) OR " +
           "(m.norma IS NOT NULL AND LOWER(m.norma) LIKE LOWER(CONCAT('%', CAST(:filtro AS string), '%'))) OR " +
           "(m.descripcion IS NOT NULL AND LOWER(m.descripcion) LIKE LOWER(CONCAT('%', CAST(:filtro AS string), '%'))) OR " +
           "(ej.nombre IS NOT NULL AND LOWER(CONCAT(ej.nombre, ' ', ej.apellido)) LIKE LOWER(CONCAT('%', CAST(:filtro AS string), '%'))) OR " +
           "(rev IS NOT NULL AND LOWER(CONCAT(rev.nombre, ' ', rev.apellido)) LIKE LOWER(CONCAT('%', CAST(:filtro AS string), '%'))) OR " +
           "(sup IS NOT NULL AND LOWER(CONCAT(sup.nombre, ' ', sup.apellido)) LIKE LOWER(CONCAT('%', CAST(:filtro AS string), '%')))) " +
           "ORDER BY c.createdAt DESC")
    List<Cotizacion> buscarSupervisionGlobal(
            @Param("filtro") String filtro,
            @Param("estatusSupervision") String estatusSupervision,
            @Param("excluirBorradores") boolean excluirBorradores
    );

    // Supervisión filtrada para ejecutiva revisora (override puntual OR matriz activa, nunca propias)
    @Query("SELECT c FROM Cotizacion c " +
           "LEFT JOIN c.cliente cl " +
           "LEFT JOIN c.modelo m " +
           "LEFT JOIN c.ejecutiva ej " +
           "LEFT JOIN c.revisorAsignado rev " +
           "LEFT JOIN c.supervisadaPor sup WHERE " +
           "c.ejecutiva.id <> :revisoraId AND " +
           "(:excluirBorradores = false OR UPPER(c.estatus) <> 'BORRADOR') AND " +
           "((rev IS NOT NULL AND rev.id = :revisoraId) OR " +
           " (rev IS NULL AND EXISTS (" +
           "    SELECT 1 FROM SupervisionAsignacion sa " +
           "    WHERE sa.revisora.id = :revisoraId " +
           "      AND sa.ejecutivaRevisada.id = c.ejecutiva.id " +
           "      AND sa.activa = true" +
           " ))) AND " +
           "(:estatusSupervision IS NULL OR COALESCE(UPPER(c.estatusSupervision), 'PENDIENTE_REVISION') = UPPER(CAST(:estatusSupervision AS string))) AND (" +
           "CAST(:filtro AS string) IS NULL OR " +
           "LOWER(c.folio) LIKE LOWER(CONCAT('%', CAST(:filtro AS string), '%')) OR " +
           "LOWER(cl.razonSocial) LIKE LOWER(CONCAT('%', CAST(:filtro AS string), '%')) OR " +
           "(cl.claveCliente IS NOT NULL AND LOWER(cl.claveCliente) LIKE LOWER(CONCAT('%', CAST(:filtro AS string), '%'))) OR " +
           "(cl.rfc IS NOT NULL AND LOWER(cl.rfc) LIKE LOWER(CONCAT('%', CAST(:filtro AS string), '%'))) OR " +
           "(m.folioModelo IS NOT NULL AND LOWER(m.folioModelo) LIKE LOWER(CONCAT('%', CAST(:filtro AS string), '%'))) OR " +
           "(m.norma IS NOT NULL AND LOWER(m.norma) LIKE LOWER(CONCAT('%', CAST(:filtro AS string), '%'))) OR " +
           "(m.descripcion IS NOT NULL AND LOWER(m.descripcion) LIKE LOWER(CONCAT('%', CAST(:filtro AS string), '%'))) OR " +
           "(ej.nombre IS NOT NULL AND LOWER(CONCAT(ej.nombre, ' ', ej.apellido)) LIKE LOWER(CONCAT('%', CAST(:filtro AS string), '%'))) OR " +
           "(sup IS NOT NULL AND LOWER(CONCAT(sup.nombre, ' ', sup.apellido)) LIKE LOWER(CONCAT('%', CAST(:filtro AS string), '%')))) " +
           "ORDER BY c.createdAt DESC")
    List<Cotizacion> buscarSupervisionPorRevisora(
            @Param("revisoraId") Long revisoraId,
            @Param("filtro") String filtro,
            @Param("estatusSupervision") String estatusSupervision,
            @Param("excluirBorradores") boolean excluirBorradores
    );

    // Reporte oficial de trazabilidad / KPIs (ADR-001 / T6) con CAST explícito para parámetros opcionales (Regla R5)
    @Query("SELECT c FROM Cotizacion c " +
           "LEFT JOIN c.cliente cl " +
           "LEFT JOIN c.ejecutiva ej " +
           "LEFT JOIN c.supervisadaPor sup " +
           "LEFT JOIN c.autorizadaPor aut WHERE " +
           "c.fechaEmision >= :desde AND " +
           "c.fechaEmision <= :hasta AND " +
           "(CAST(:ejecutivaId AS long) IS NULL OR ej.id = :ejecutivaId) AND " +
           "(CAST(:estatus AS string) IS NULL OR UPPER(c.estatus) = UPPER(CAST(:estatus AS string))) " +
           "ORDER BY c.fechaEmision DESC, c.createdAt DESC")
    List<Cotizacion> buscarParaReporteTrazabilidad(
            @Param("desde") LocalDate desde,
            @Param("hasta") LocalDate hasta,
            @Param("ejecutivaId") Long ejecutivaId,
            @Param("estatus") String estatus
    );
    // Búsqueda paginada unificada con filtros en PostgreSQL (global o por ejecutiva)
    @Query("SELECT c FROM Cotizacion c " +
           "LEFT JOIN c.cliente cl " +
           "LEFT JOIN c.modelo m WHERE " +
           "(CAST(:ejecutivaId AS long) IS NULL OR c.ejecutiva.id = :ejecutivaId) AND " +
           "(CAST(:estatus AS string) IS NULL OR UPPER(c.estatus) = UPPER(CAST(:estatus AS string))) AND (" +
           "CAST(:filtro AS string) IS NULL OR " +
           "LOWER(c.folio) LIKE LOWER(CONCAT('%', CAST(:filtro AS string), '%')) OR " +
           "LOWER(cl.razonSocial) LIKE LOWER(CONCAT('%', CAST(:filtro AS string), '%')) OR " +
           "(cl.claveCliente IS NOT NULL AND LOWER(cl.claveCliente) LIKE LOWER(CONCAT('%', CAST(:filtro AS string), '%'))) OR " +
           "(cl.rfc IS NOT NULL AND LOWER(cl.rfc) LIKE LOWER(CONCAT('%', CAST(:filtro AS string), '%'))) OR " +
           "(m.folioModelo IS NOT NULL AND LOWER(m.folioModelo) LIKE LOWER(CONCAT('%', CAST(:filtro AS string), '%'))))")
    Page<Cotizacion> buscarPaginadoConFiltros(
            @Param("ejecutivaId") Long ejecutivaId,
            @Param("filtro") String filtro,
            @Param("estatus") String estatus,
            Pageable pageable
    );

    // KPIs de cotizaciones calculados directo en PostgreSQL (COUNT + SUM + GROUP BY)
    @Query("SELECT c.estatus, COUNT(c), COALESCE(SUM(c.montoTotal), 0) FROM Cotizacion c WHERE " +
           "(CAST(:ejecutivaId AS long) IS NULL OR c.ejecutiva.id = :ejecutivaId) " +
           "GROUP BY c.estatus")
    List<Object[]> contarYSumarPorEstatus(@Param("ejecutivaId") Long ejecutivaId);
}