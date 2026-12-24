package com.nexus.backend.repository;

import com.nexus.backend.model.FormatoPlantillaRevision;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface FormatoPlantillaRevisionRepository extends JpaRepository<FormatoPlantillaRevision, UUID> {

    /** Historial de Rev. de la plantilla, de la más reciente a la más antigua, con quién elaboró y revisó. */
    @EntityGraph(attributePaths = {"elaboradoPor", "revisadoPor"})
    List<FormatoPlantillaRevision> findByPlantilla_IdOrderByNumeroRevisionDesc(UUID plantillaId);

    /** La revisión solo se resuelve dentro de su plantilla (anti-IDOR entre plantillas). */
    Optional<FormatoPlantillaRevision> findByIdAndPlantilla_Id(UUID id, UUID plantillaId);

    /** Número más alto del historial (incluye revisiones rechazadas); 0 si no hay. */
    @Query("SELECT COALESCE(MAX(r.numeroRevision), 0) FROM FormatoPlantillaRevision r WHERE r.plantilla.id = :plantillaId")
    int maxNumeroRevision(@Param("plantillaId") UUID plantillaId);

    /** Última Rev. aprobada anterior a la indicada (para regresar a ella al rechazar). */
    @EntityGraph(attributePaths = {"revisadoPor"})
    Optional<FormatoPlantillaRevision> findFirstByPlantilla_IdAndEstatusRevisionAndNumeroRevisionLessThanOrderByNumeroRevisionDesc(
            UUID plantillaId,
            FormatoPlantillaRevision.EstatusRevision estatusRevision,
            Integer numeroRevision
    );
}
