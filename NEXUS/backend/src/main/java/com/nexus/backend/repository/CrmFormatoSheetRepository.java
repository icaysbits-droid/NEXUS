package com.nexus.backend.repository;

import com.nexus.backend.model.CrmFormatoSheet;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface CrmFormatoSheetRepository extends JpaRepository<CrmFormatoSheet, UUID> {

    /** Registros base del catálogo (uno COLABORATIVO por código, sin usuario). */
    List<CrmFormatoSheet> findByAlcanceAndUsuarioIsNullAndActivoTrueOrderByCodigoAsc(CrmFormatoSheet.Alcance alcance);

    /** Registro COLABORATIVO de un código (índice único parcial). */
    Optional<CrmFormatoSheet> findFirstByCodigoAndAlcanceAndUsuarioIsNull(String codigo, CrmFormatoSheet.Alcance alcance);

    /** Registro INDIVIDUAL de un código para un usuario (índice único parcial). */
    Optional<CrmFormatoSheet> findFirstByCodigoAndAlcanceAndUsuario_Id(String codigo, CrmFormatoSheet.Alcance alcance, Long usuarioId);

    /** Registros INDIVIDUAL de un usuario (para armar el catálogo de ese usuario). */
    List<CrmFormatoSheet> findByAlcanceAndUsuario_Id(CrmFormatoSheet.Alcance alcance, Long usuarioId);
}
