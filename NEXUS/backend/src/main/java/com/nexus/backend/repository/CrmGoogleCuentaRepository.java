package com.nexus.backend.repository;

import com.nexus.backend.model.CrmGoogleCuenta;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import java.util.UUID;

@Repository
public interface CrmGoogleCuentaRepository extends JpaRepository<CrmGoogleCuenta, UUID> {

    Optional<CrmGoogleCuenta> findByUsuarioId(Long usuarioId);
}
