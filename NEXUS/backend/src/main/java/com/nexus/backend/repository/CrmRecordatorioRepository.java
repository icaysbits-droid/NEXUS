package com.nexus.backend.repository;

import com.nexus.backend.model.CrmRecordatorio;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@Repository
public interface CrmRecordatorioRepository extends JpaRepository<CrmRecordatorio, UUID> {

    @Query("""
            SELECT r FROM CrmRecordatorio r
            WHERE (:ejecutivaId IS NULL OR r.ejecutiva.id = :ejecutivaId)
              AND r.fecha >= :desde
              AND r.fecha <= :hasta
            ORDER BY r.fecha ASC, r.hora ASC, r.createdAt ASC
            """)
    List<CrmRecordatorio> buscarPorRango(
            @Param("ejecutivaId") Long ejecutivaId,
            @Param("desde") LocalDate desde,
            @Param("hasta") LocalDate hasta
    );
}
