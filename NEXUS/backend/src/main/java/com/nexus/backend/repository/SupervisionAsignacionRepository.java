package com.nexus.backend.repository;

import com.nexus.backend.model.SupervisionAsignacion;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface SupervisionAsignacionRepository extends JpaRepository<SupervisionAsignacion, UUID> {

    List<SupervisionAsignacion> findAllByActivaTrueOrderByCreatedAtDesc();

    List<SupervisionAsignacion> findByRevisoraIdAndActivaTrueOrderByCreatedAtDesc(Long revisoraId);

    List<SupervisionAsignacion> findByEjecutivaRevisadaIdAndActivaTrueOrderByCreatedAtDesc(Long ejecutivaRevisadaId);

    Optional<SupervisionAsignacion> findByRevisoraIdAndEjecutivaRevisadaId(Long revisoraId, Long ejecutivaRevisadaId);

    boolean existsByRevisoraIdAndEjecutivaRevisadaIdAndActivaTrue(Long revisoraId, Long ejecutivaRevisadaId);

    @Query("SELECT sa.ejecutivaRevisada.id FROM SupervisionAsignacion sa WHERE sa.revisora.id = :revisoraId AND sa.activa = true")
    List<Long> findEjecutivasRevisadasIdsByRevisoraId(@Param("revisoraId") Long revisoraId);
}
