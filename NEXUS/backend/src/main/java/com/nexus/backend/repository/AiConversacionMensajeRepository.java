package com.nexus.backend.repository;

import com.nexus.backend.model.AiConversacionMensaje;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface AiConversacionMensajeRepository extends JpaRepository<AiConversacionMensaje, UUID> {

    /** Conversación activa del usuario en el módulo, del mensaje más antiguo al más reciente. */
    List<AiConversacionMensaje> findByUsuarioIdAndModuloAndActivoTrueOrderByCreatedAtAsc(Long usuarioId, String modulo);

    /** Últimos mensajes activos (del más reciente al más antiguo) para el contexto multi-turno de Gemini. */
    List<AiConversacionMensaje> findByUsuarioIdAndModuloAndActivoTrueOrderByCreatedAtDesc(
            Long usuarioId,
            String modulo,
            Limit limit
    );

    /** "Nueva conversación": archiva (activo = false) los mensajes activos del usuario en el módulo, sin borrarlos. */
    @Modifying
    @Query("""
            UPDATE AiConversacionMensaje m
               SET m.activo = false
             WHERE m.usuarioId = :usuarioId
               AND m.modulo = :modulo
               AND m.activo = true
            """)
    int archivarActivos(@Param("usuarioId") Long usuarioId, @Param("modulo") String modulo);
}
