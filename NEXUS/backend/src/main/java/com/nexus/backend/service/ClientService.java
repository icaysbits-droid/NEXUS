package com.nexus.backend.service;

import com.nexus.backend.model.Client;
import com.nexus.backend.model.Users;
import com.nexus.backend.repository.ClientRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Locale;
import java.util.Optional;
import java.util.UUID;
import java.util.regex.Pattern;

/**
 * Servicio de Negocio para Clientes en NEXUS.
 * Implementa seguridad contextual por rol:
 * - EJECUTIVA: Solo tiene visibilidad y gestión sobre su cartera asignada.
 * - JEFA_VENTAS, ADMIN, SUPER_ADMIN: Visión global 360° de toda la cartera de clientes.
 */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class ClientService {

    private final ClientRepository clientRepository;

    /**
     * Determina si el usuario tiene privilegios para ver la cartera global.
     */
    public boolean tieneAccesoGlobal(Users usuario) {
        if (usuario == null) return false;
        if (Boolean.TRUE.equals(usuario.getSuperUsuario())) return true;
        if (usuario.getRol() == null || usuario.getRol().getNombre() == null) return false;

        String rol = usuario.getRol().getNombre().toUpperCase();
        return rol.equals("SUPER_ADMIN") || rol.equals("ADMIN") || rol.equals("JEFA_VENTAS");
    }

    /**
     * Genera automáticamente la siguiente clave correlativa consultando la última registrada en BD (Formato: CLI-0001)
     */
    public String generarSiguienteClave() {
        long totalRegistros = clientRepository.count();
        int siguientePorConteo = (int) totalRegistros + 1;
        int siguientePorClave = 1;

        List<String> ultimas = clientRepository.findUltimasClaves(PageRequest.of(0, 1));
        if (ultimas != null && !ultimas.isEmpty()) {
            String ultimaClave = ultimas.get(0); // Ej: "CLI-0005"
            try {
                String soloDigitos = ultimaClave.replaceAll("[^0-9]", "");
                if (!soloDigitos.isEmpty()) {
                    siguientePorClave = Integer.parseInt(soloDigitos) + 1;
                }
            } catch (NumberFormatException ignored) {
            }
        }

        int siguienteNumero = Math.max(siguientePorConteo, siguientePorClave);
        String clavePropuesta = String.format("CLI-%04d", siguienteNumero);
        int intentos = 1;
        while (clientRepository.existsByClaveCliente(clavePropuesta)) {
            clavePropuesta = String.format("CLI-%04d", siguienteNumero + intentos);
            intentos++;
        }
        return clavePropuesta;
    }

    /**
     * Listado contextual de clientes según el perfil del usuario autenticado.
     */
    @Transactional
    public List<Client> listar(Users usuarioActual) {
        List<Client> clientes;
        if (tieneAccesoGlobal(usuarioActual)) {
            clientes = clientRepository.findAll();
        } else {
            clientes = clientRepository.findByEjecutivaAsignadaId(usuarioActual.getId());
        }

        // Asignar automáticamente clave a clientes que hayan quedado sin clave previamente
        for (Client c : clientes) {
            if (c.getClaveCliente() == null || c.getClaveCliente().trim().isEmpty()) {
                c.setClaveCliente(generarSiguienteClave());
                clientRepository.save(c);
            }
        }

        return clientes;
    }

    /**
     * Listado contextual paginado.
     */
    public Page<Client> listarPaginado(Users usuarioActual, Pageable pageable) {
        if (tieneAccesoGlobal(usuarioActual)) {
            return clientRepository.findAll(pageable);
        }
        return clientRepository.findByEjecutivaAsignadaId(usuarioActual.getId(), pageable);
    }

    /**
     * Búsqueda dinámica contextual por clave, razón social, RFC o CURP.
     */
    public List<Client> buscar(String criterio, Users usuarioActual) {
        if (criterio == null || criterio.trim().isEmpty()) {
            return listar(usuarioActual);
        }
        String filtro = criterio.trim();
        if (tieneAccesoGlobal(usuarioActual)) {
            return clientRepository.buscarPorCriterio(filtro);
        }
        return clientRepository.buscarPorEjecutivaYCriterio(usuarioActual.getId(), filtro);
    }

    /**
     * Búsqueda dinámica contextual paginada.
     */
    public Page<Client> buscarPaginado(String criterio, Users usuarioActual, Pageable pageable) {
        if (criterio == null || criterio.trim().isEmpty()) {
            return listarPaginado(usuarioActual, pageable);
        }
        String filtro = criterio.trim();
        if (tieneAccesoGlobal(usuarioActual)) {
            return clientRepository.buscarPorCriterioPaginado(filtro, pageable);
        }
        return clientRepository.buscarPorEjecutivaYCriterioPaginado(usuarioActual.getId(), filtro, pageable);
    }

    /**
     * Consulta por ID verificando permisos de acceso sobre la cartera.
     */
    public Optional<Client> buscarPorId(UUID id, Users usuarioActual) {
        Optional<Client> clientOpt = clientRepository.findById(id);
        if (clientOpt.isEmpty()) {
            return Optional.empty();
        }

        Client client = clientOpt.get();
        if (!tieneAccesoGlobal(usuarioActual)) {
            // Verificar que pertenezca a la ejecutiva logueada
            if (client.getEjecutivaAsignada() == null || 
                !client.getEjecutivaAsignada().getId().equals(usuarioActual.getId())) {
                throw new AccessDeniedException("No tienes autorización para acceder a los datos de este cliente.");
            }
        }

        return Optional.of(client);
    }

    public Optional<Client> buscarPorClave(String claveCliente) {
        return clientRepository.findByClaveCliente(claveCliente);
    }

    public Optional<Client> buscarPorRfc(String rfc) {
        return clientRepository.findByRfc(rfc);
    }

    public Optional<Client> buscarPorCurp(String curp) {
        return clientRepository.findByCurp(curp);
    }

    /**
     * Guardar o dar de alta un cliente, atribuyendo autoría y ejecutiva.
     */
    @Transactional
    public Client guardar(Client client, Users usuarioActual) {
        if (client.getRazonSocial() == null || client.getRazonSocial().trim().isEmpty()) {
            client.setRazonSocial("PROSPECTO PENDIENTE");
        }
        if (client.getEstatus() == null || client.getEstatus().trim().isEmpty()) {
            client.setEstatus("ACTIVO");
        }

        // En alta nueva, registrar quién lo creó
        if (client.getId() == null) {
            client.setCreadoPor(usuarioActual);

            // Asignar o autogenerar clave de cliente si no fue proporcionada
            if (client.getClaveCliente() == null || client.getClaveCliente().trim().isEmpty()) {
                client.setClaveCliente(generarSiguienteClave());
            } else {
                client.setClaveCliente(client.getClaveCliente().trim().toUpperCase());
            }

            // Forzar incondicionalmente la cartera propia para usuarios sin acceso global
            if (!tieneAccesoGlobal(usuarioActual)) {
                client.setEjecutivaAsignada(usuarioActual);
            }
            return clientRepository.save(client);
        }

        // Edición de cliente existente: copiar solo campos permitidos (previene Mass Assignment)
        Client existente = clientRepository.findById(client.getId())
                .orElseThrow(() -> new IllegalArgumentException("El cliente a editar no existe."));

        boolean esGlobal = tieneAccesoGlobal(usuarioActual);
        if (!esGlobal) {
            if (existente.getEjecutivaAsignada() == null ||
                !existente.getEjecutivaAsignada().getId().equals(usuarioActual.getId())) {
                throw new AccessDeniedException("No puedes modificar un cliente que no pertenece a tu cartera.");
            }
        }

        existente.setRazonSocial(client.getRazonSocial());
        existente.setRegimenFiscal(client.getRegimenFiscal());
        existente.setCurp(client.getCurp());
        existente.setTipoEmpresa(client.getTipoEmpresa());
        existente.setEstatus(client.getEstatus());
        existente.setTelefono(client.getTelefono());
        existente.setFax(client.getFax());
        existente.setPaginaWeb(client.getPaginaWeb());
        existente.setCalle(client.getCalle());
        existente.setNumExterior(client.getNumExterior());
        existente.setNumInterior(client.getNumInterior());
        existente.setColonia(client.getColonia());
        existente.setCodigoPostal(client.getCodigoPostal());
        existente.setMunicipio(client.getMunicipio());
        existente.setEstado(client.getEstado());
        existente.setPais(client.getPais());

        // Campos sensibles/fiscales solo editables por roles con acceso global (Admin / Jefa de Ventas)
        if (esGlobal) {
            if (client.getClaveCliente() != null && !client.getClaveCliente().isBlank()) {
                existente.setClaveCliente(client.getClaveCliente().trim().toUpperCase());
            }
            if (client.getRfc() != null && !client.getRfc().isBlank()) {
                existente.setRfc(client.getRfc().trim().toUpperCase());
            }
            if (client.getSaldo() != null) {
                existente.setSaldo(client.getSaldo());
            }
            if (client.getEjecutivaAsignada() != null) {
                existente.setEjecutivaAsignada(client.getEjecutivaAsignada());
            }
        } else if (esVacio(existente.getRfc()) && !esVacio(client.getRfc())) {
            // Primera asignación del RFC (cliente dado de alta rápido sin RFC, p. ej. completado con
            // su Constancia de Situación Fiscal). La ejecutiva titular puede capturarlo igual que en
            // el alta; cambiar un RFC ya registrado sigue siendo exclusivo de los roles globales.
            existente.setRfc(normalizarRfcPrimeraAsignacion(client.getRfc()));
        }

        return clientRepository.save(existente);
    }

    private static final Pattern RFC_VALIDO =
            Pattern.compile("^[A-Z&Ñ]{3,4}\\d{6}[A-Z0-9]{3}$");

    private static boolean esVacio(String valor) {
        return valor == null || valor.isBlank();
    }

    /**
     * Normaliza y valida el RFC que una ejecutiva asigna por primera vez a un cliente de su cartera.
     * 12 caracteres (Persona Moral) o 13 (Persona Física), con homoclave.
     */
    static String normalizarRfcPrimeraAsignacion(String rfc) {
        String normalizado = rfc.trim().toUpperCase(Locale.ROOT);
        if (!RFC_VALIDO.matcher(normalizado).matches()) {
            throw new IllegalArgumentException(
                    "El RFC capturado no tiene un formato válido (12 caracteres para Persona Moral o 13 para Persona Física).");
        }
        return normalizado;
    }

    /**
     * Eliminación de cliente.
     * Permite la baja a usuarios con acceso global o a la ejecutiva asignada a la cuenta.
     */
    @Transactional
    public void eliminar(UUID id, Users usuarioActual) {
        if (usuarioActual == null) {
            throw new AccessDeniedException("Usuario no autenticado.");
        }
        Client cliente = clientRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("El cliente a eliminar no existe."));

        if (!tieneAccesoGlobal(usuarioActual)) {
            if (cliente.getEjecutivaAsignada() != null &&
                !cliente.getEjecutivaAsignada().getId().equals(usuarioActual.getId())) {
                throw new AccessDeniedException("No tienes autorización para eliminar un cliente que no pertenece a tu cartera.");
            }
        }
                clientRepository.delete(cliente);
    }

    /**
     * Búsqueda paginada en PostgreSQL con filtros opcionales de texto y estatus.
     */
    public Page<Client> buscarPaginadoConFiltros(
            String criterio,
            String estatus,
            Users usuarioActual,
            Pageable pageable
    ) {
        Long ejecutivaId = tieneAccesoGlobal(usuarioActual) ? null : usuarioActual.getId();
        String filtro = (criterio != null && !criterio.trim().isEmpty()) ? criterio.trim() : null;
        String estatusNorm = (estatus != null && !estatus.trim().isEmpty() && !"TODOS".equalsIgnoreCase(estatus.trim()))
                ? estatus.trim().toUpperCase(Locale.ROOT)
                : null;
        return clientRepository.buscarPaginadoConFiltros(ejecutivaId, filtro, estatusNorm, pageable);
    }

    /**
     * KPIs de clientes calculados directo en PostgreSQL con GROUP BY.
     */
    public Map<String, Object> obtenerKpisPorEstatus(Users usuarioActual) {
        Long ejecutivaId = tieneAccesoGlobal(usuarioActual) ? null : usuarioActual.getId();
        List<Object[]> filas = clientRepository.contarPorEstatus(ejecutivaId);

        long total = 0;
        long activos = 0;
        long seguimiento = 0;
        long unicos = 0;

        for (Object[] fila : filas) {
            String est = fila[0] != null ? fila[0].toString().trim().toUpperCase(Locale.ROOT) : "ACTIVO";
            long cnt = fila[1] instanceof Number n ? n.longValue() : 0L;
            total += cnt;
            switch (est) {
                case "ACTIVO" -> activos += cnt;
                case "SEGUIMIENTO" -> seguimiento += cnt;
                case "UNICO" -> unicos += cnt;
                default -> { }
            }
        }

        Map<String, Object> kpis = new LinkedHashMap<>();
        kpis.put("total", total);
        kpis.put("activos", activos);
        kpis.put("seguimiento", seguimiento);
        kpis.put("unicos", unicos);
        return kpis;
    }
}