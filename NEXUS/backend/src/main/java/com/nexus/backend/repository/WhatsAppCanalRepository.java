package com.nexus.backend.repository;

import com.nexus.backend.model.Users;
import com.nexus.backend.model.WhatsAppCanal;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface WhatsAppCanalRepository extends JpaRepository<WhatsAppCanal, UUID> {

    Optional<WhatsAppCanal> findByUsuarioAsignadoAndActivaTrue(Users usuario);

    Optional<WhatsAppCanal> findByEsLineaDefaultTrueAndActivaTrue();

    List<WhatsAppCanal> findAllByActivaTrueOrderByCreatedAtDesc();

    List<WhatsAppCanal> findAllByOrderByCreatedAtDesc();

    boolean existsByNumeroTelefono(String numeroTelefono);

    boolean existsByPhoneNumberId(String phoneNumberId);

    // Edición técnica (TI): unicidad excluyendo el propio canal
    boolean existsByNumeroTelefonoAndIdNot(String numeroTelefono, UUID id);

    boolean existsByPhoneNumberIdAndIdNot(String phoneNumberId, UUID id);

    List<WhatsAppCanal> findAllByEsLineaDefaultTrue();
}
