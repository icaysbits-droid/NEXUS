package com.nexus.backend.repository;

import com.nexus.backend.model.SolicitudServicio;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface SolicitudServicioRepository extends JpaRepository<SolicitudServicio, UUID> {

    boolean existsByFolioSsIgnoreCase(String folioSs);

    Optional<SolicitudServicio> findByFolioSsIgnoreCase(String folioSs);

    @Query("SELECT MAX(s.numeroConsecutivo) FROM SolicitudServicio s WHERE s.numeroConsecutivo IS NOT NULL")
    Long findMaxNumeroConsecutivo();

    @Query("""
            SELECT s FROM SolicitudServicio s
            WHERE (:ejecutivaId IS NULL OR s.ejecutiva.id = :ejecutivaId)
              AND (
                    CAST(:criterio AS string) IS NULL
                    OR LOWER(s.folioSs) LIKE LOWER(CONCAT('%', CAST(:criterio AS string), '%'))
                    OR LOWER(s.cotizacion.folio) LIKE LOWER(CONCAT('%', CAST(:criterio AS string), '%'))
                    OR LOWER(s.cliente.razonSocial) LIKE LOWER(CONCAT('%', CAST(:criterio AS string), '%'))
                    OR LOWER(COALESCE(s.cliente.claveCliente, '')) LIKE LOWER(CONCAT('%', CAST(:criterio AS string), '%'))
                  )
            ORDER BY s.createdAt DESC
            """)
    List<SolicitudServicio> buscarPorCartera(
            @Param("ejecutivaId") Long ejecutivaId,
            @Param("criterio") String criterio
    );
}
