package com.nexus.backend.repository;

import com.nexus.backend.model.CrmNotificacion;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface CrmNotificacionRepository extends JpaRepository<CrmNotificacion, UUID> {

    List<CrmNotificacion> findByUsuarioDestinoIdOrderByFechaEnvioDesc(Long usuarioDestinoId);

    List<CrmNotificacion> findByUsuarioDestinoIdAndLeidaFalseOrderByFechaEnvioDesc(Long usuarioDestinoId);

    long countByUsuarioDestinoIdAndLeidaFalse(Long usuarioDestinoId);
}
