package com.nexus.backend.service;

import com.nexus.backend.model.Client;
import com.nexus.backend.model.Rol;
import com.nexus.backend.model.Users;
import com.nexus.backend.repository.ClientRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Regla del RFC en la edición de clientes: la ejecutiva titular solo puede asignarlo
 * cuando el expediente no tiene RFC (p. ej. completado con la CSF); cambiar uno existente
 * sigue siendo exclusivo de los roles globales.
 */
class ClientServiceTest {

    private ClientRepository clientRepository;
    private ClientService clientService;
    private Users ejecutiva;
    private Users jefa;
    private UUID clienteId;

    @BeforeEach
    void setUp() {
        clientRepository = mock(ClientRepository.class);
        clientService = new ClientService(clientRepository);
        when(clientRepository.save(any(Client.class))).thenAnswer(inv -> inv.getArgument(0));

        ejecutiva = Users.builder().id(10L).rol(Rol.builder().nombre("EJECUTIVA").build()).build();
        jefa = Users.builder().id(4L).rol(Rol.builder().nombre("JEFA_VENTAS").build()).build();
        clienteId = UUID.randomUUID();
    }

    private Client existente(String rfc) {
        return Client.builder()
                .id(clienteId)
                .claveCliente("CLI-0008")
                .razonSocial("PROSPECTO PENDIENTE")
                .rfc(rfc)
                .estatus("SEGUIMIENTO")
                .ejecutivaAsignada(ejecutiva)
                .build();
    }

    private Client edicionCon(String rfc) {
        return Client.builder()
                .id(clienteId)
                .razonSocial("CONSTRUCTORA DEL VALLE SA DE CV")
                .rfc(rfc)
                .estatus("SEGUIMIENTO")
                .build();
    }

    @Test
    void ejecutivaAsignaRfcCuandoElExpedienteNoTiene() {
        Client actual = existente(null);
        when(clientRepository.findById(clienteId)).thenReturn(Optional.of(actual));

        Client guardado = clientService.guardar(edicionCon("  cva080312ab1 "), ejecutiva);

        assertEquals("CVA080312AB1", guardado.getRfc());
        assertEquals("CONSTRUCTORA DEL VALLE SA DE CV", guardado.getRazonSocial());
    }

    @Test
    void ejecutivaAsignaRfcDePersonaFisicaCuandoEstaVacio() {
        Client actual = existente("  ");
        when(clientRepository.findById(clienteId)).thenReturn(Optional.of(actual));

        Client guardado = clientService.guardar(edicionCon("GODE561231GR8"), ejecutiva);

        assertEquals("GODE561231GR8", guardado.getRfc());
    }

    @Test
    void ejecutivaNoPuedeCambiarUnRfcYaRegistrado() {
        Client actual = existente("CVA080312AB1");
        when(clientRepository.findById(clienteId)).thenReturn(Optional.of(actual));

        Client guardado = clientService.guardar(edicionCon("XYZ990101AB2"), ejecutiva);

        assertEquals("CVA080312AB1", guardado.getRfc());
    }

    @Test
    void ejecutivaConRfcInvalidoRecibe400SinGuardar() {
        Client actual = existente(null);
        when(clientRepository.findById(clienteId)).thenReturn(Optional.of(actual));

        IllegalArgumentException ex = assertThrows(IllegalArgumentException.class,
                () -> clientService.guardar(edicionCon("RFC-INVALIDO"), ejecutiva));

        assertEquals(
                "El RFC capturado no tiene un formato válido (12 caracteres para Persona Moral o 13 para Persona Física).",
                ex.getMessage());
        verify(clientRepository, never()).save(any(Client.class));
    }

    @Test
    void jefaSigueCambiandoUnRfcExistente() {
        Client actual = existente("CVA080312AB1");
        when(clientRepository.findById(clienteId)).thenReturn(Optional.of(actual));

        Client guardado = clientService.guardar(edicionCon("xyz990101ab2"), jefa);

        assertEquals("XYZ990101AB2", guardado.getRfc());
    }
}
