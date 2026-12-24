package com.nexus.backend.repository;

import com.nexus.backend.model.SeguimientoRemuestreo;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface SeguimientoRemuestreoRepository extends JpaRepository<SeguimientoRemuestreo, UUID> {

    List<SeguimientoRemuestreo> findByActivoTrueAndEstatusCrmNotIn(Collection<String> estatusExcluidos);

    // Pasada intradía: solo los seguimientos que vencen en la fecha indicada (hoy)
    List<SeguimientoRemuestreo> findByActivoTrueAndFechaVencimientoAndEstatusCrmNotIn(
            LocalDate fechaVencimiento, Collection<String> estatusExcluidos);

    List<SeguimientoRemuestreo> findByActivoTrueOrderByFechaVencimientoAsc();

    List<SeguimientoRemuestreo> findByEjecutivaIdAndActivoTrueOrderByFechaVencimientoAsc(Long ejecutivaId);

    // Búsqueda multicriterio con aislamiento opcional por ejecutiva y CAST explícito (Regla R5)
    @Query("SELECT s FROM SeguimientoRemuestreo s " +
           "LEFT JOIN s.cliente cl " +
           "LEFT JOIN s.ejecutiva ej " +
           "LEFT JOIN s.modelo m WHERE " +
           "s.activo = true AND " +
           "(CAST(:ejecutivaId AS long) IS NULL OR ej.id = :ejecutivaId) AND " +
           "(CAST(:estatus AS string) IS NULL OR UPPER(s.estatusCrm) = UPPER(CAST(:estatus AS string))) AND " +
           "(CAST(:matriz AS string) IS NULL OR (s.matriz IS NOT NULL AND UPPER(s.matriz) = UPPER(CAST(:matriz AS string)))) AND (" +
           "CAST(:filtro AS string) IS NULL OR " +
           "LOWER(s.nombreServicio) LIKE LOWER(CONCAT('%', CAST(:filtro AS string), '%')) OR " +
           "(s.norma IS NOT NULL AND LOWER(s.norma) LIKE LOWER(CONCAT('%', CAST(:filtro AS string), '%'))) OR " +
           "(cl.razonSocial IS NOT NULL AND LOWER(cl.razonSocial) LIKE LOWER(CONCAT('%', CAST(:filtro AS string), '%'))) OR " +
           "(cl.claveCliente IS NOT NULL AND LOWER(cl.claveCliente) LIKE LOWER(CONCAT('%', CAST(:filtro AS string), '%'))) OR " +
           "(cl.rfc IS NOT NULL AND LOWER(cl.rfc) LIKE LOWER(CONCAT('%', CAST(:filtro AS string), '%'))) OR " +
           "(m.folioModelo IS NOT NULL AND LOWER(m.folioModelo) LIKE LOWER(CONCAT('%', CAST(:filtro AS string), '%'))) OR " +
           "(ej.nombre IS NOT NULL AND LOWER(CONCAT(ej.nombre, ' ', ej.apellido)) LIKE LOWER(CONCAT('%', CAST(:filtro AS string), '%')))) " +
           "ORDER BY s.fechaVencimiento ASC, s.createdAt DESC")
    List<SeguimientoRemuestreo> buscarSeguimientos(
            @Param("ejecutivaId") Long ejecutivaId,
            @Param("filtro") String filtro,
            @Param("estatus") String estatus,
            @Param("matriz") String matriz
    );
    // Búsqueda paginada en PostgreSQL (para tabla CRM escalable)
    @Query("SELECT s FROM SeguimientoRemuestreo s " +
           "LEFT JOIN s.cliente cl " +
           "LEFT JOIN s.ejecutiva ej " +
           "LEFT JOIN s.modelo m WHERE " +
           "s.activo = true AND " +
           "(CAST(:ejecutivaId AS long) IS NULL OR ej.id = :ejecutivaId) AND " +
           "(CAST(:estatus AS string) IS NULL OR UPPER(s.estatusCrm) = UPPER(CAST(:estatus AS string))) AND " +
           "(CAST(:matriz AS string) IS NULL OR (s.matriz IS NOT NULL AND UPPER(s.matriz) = UPPER(CAST(:matriz AS string)))) AND (" +
           "CAST(:filtro AS string) IS NULL OR " +
           "LOWER(s.nombreServicio) LIKE LOWER(CONCAT('%', CAST(:filtro AS string), '%')) OR " +
           "(s.norma IS NOT NULL AND LOWER(s.norma) LIKE LOWER(CONCAT('%', CAST(:filtro AS string), '%'))) OR " +
           "(cl.razonSocial IS NOT NULL AND LOWER(cl.razonSocial) LIKE LOWER(CONCAT('%', CAST(:filtro AS string), '%'))) OR " +
           "(cl.claveCliente IS NOT NULL AND LOWER(cl.claveCliente) LIKE LOWER(CONCAT('%', CAST(:filtro AS string), '%'))) OR " +
           "(cl.rfc IS NOT NULL AND LOWER(cl.rfc) LIKE LOWER(CONCAT('%', CAST(:filtro AS string), '%'))) OR " +
           "(m.folioModelo IS NOT NULL AND LOWER(m.folioModelo) LIKE LOWER(CONCAT('%', CAST(:filtro AS string), '%'))) OR " +
           "(ej.nombre IS NOT NULL AND LOWER(CONCAT(ej.nombre, ' ', ej.apellido)) LIKE LOWER(CONCAT('%', CAST(:filtro AS string), '%'))))")
    Page<SeguimientoRemuestreo> buscarSeguimientosPaginado(
            @Param("ejecutivaId") Long ejecutivaId,
            @Param("filtro") String filtro,
            @Param("estatus") String estatus,
            @Param("matriz") String matriz,
            Pageable pageable
    );

    // Conteo KPI directo en PostgreSQL (GROUP BY estatusCrm)
    @Query("SELECT s.estatusCrm, COUNT(s) FROM SeguimientoRemuestreo s WHERE " +
           "s.activo = true AND " +
           "(CAST(:ejecutivaId AS long) IS NULL OR s.ejecutiva.id = :ejecutivaId) " +
           "GROUP BY s.estatusCrm")
    List<Object[]> contarPorEstatusCrm(@Param("ejecutivaId") Long ejecutivaId);
}