package com.nexus.backend.repository;

import com.nexus.backend.model.FormatoPlantilla;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface FormatoPlantillaRepository extends JpaRepository<FormatoPlantilla, UUID> {

    List<FormatoPlantilla> findByActivoTrueOrderByCodigoAscNombreAsc();

    Optional<FormatoPlantilla> findByIdAndActivoTrue(UUID id);

    boolean existsByCodigo(String codigo);

    /**
     * Plantilla activa con bloqueo de fila: dos guardados simultáneos no pueden calcular el mismo
     * número de revisión ni dictaminar a la vez.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT p FROM FormatoPlantilla p WHERE p.id = :id AND p.activo = true")
    Optional<FormatoPlantilla> findActivaParaActualizar(@Param("id") UUID id);
}
