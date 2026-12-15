package com.nexus.backend.repository;

import com.nexus.backend.model.CrmInteraccion;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface CrmInteraccionRepository extends JpaRepository<CrmInteraccion, UUID> {

    List<CrmInteraccion> findBySeguimientoIdOrderByCreatedAtDesc(UUID seguimientoId);
}
