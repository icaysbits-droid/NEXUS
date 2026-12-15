import { useState, useEffect, useMemo } from 'react';
import Button from '@mui/material/Button';
import SvgIcon from '@mui/material/SvgIcon';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import TextField from '@mui/material/TextField';
import MenuItem from '@mui/material/MenuItem';
import Snackbar from '@mui/material/Snackbar';
import Alert from '@mui/material/Alert';
import Tooltip from '@mui/material/Tooltip';
import Checkbox from '@mui/material/Checkbox';
import CircularProgress from '@mui/material/CircularProgress';
import { getCoreUsers } from '../../services/coreService';
import { whatsappService } from '../../services/whatsappService';
import { supervisionService } from '../../services/supervisionService';
import { actualizarFirmaUsuario, prepararImagenFirma } from '../../services/firmaService';
import CanvasFirmaPad from './CanvasFirmaPad';
import AltaDrawer from './AltaDrawer';
import '../../css/Cotizaciones.css';
import '../../css/core_control.css';

function UserPlusIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 18 }}>
      <path d="M15 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm-9-2V7H4v3H1v2h3v3h2v-3h3v-2H6zm9 4c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
    </SvgIcon>
  );
}

function PhoneIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 15 }}>
      <path d="M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z" />
    </SvgIcon>
  );
}

function RefreshIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 16 }}>
      <path d="M17.65 6.35C16.2 4.9 14.21 4 12 4c-4.42 0-7.99 3.58-7.99 8s3.57 8 7.99 8c3.73 0 6.84-2.55 7.73-6h-2.08c-.82 2.33-3.04 4-5.65 4-3.31 0-6-2.69-6-6s2.69-6 6-6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z"/>
    </SvgIcon>
  );
}

function SignatureIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 16 }}>
      <path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04c.39-.39.39-1.02 0-1.41l-2.34-2.34c-.39-.39-1.02-.39-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/>
    </SvgIcon>
  );
}

function CrossReviewIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 16 }}>
      <path d="M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z" />
    </SvgIcon>
  );
}

function CheckIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 16 }}>
      <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" />
    </SvgIcon>
  );
}

// Roles que se consideran Ejecutiva de Ventas (EJECUTIVA_VENTAS es alias aceptado por SecurityConfig)
const ROLES_EJECUTIVA = ['EJECUTIVA', 'EJECUTIVA_VENTAS'];

// El backend serializa Users con el objeto `rol` ({ nombre }); `role` se conserva por compatibilidad
const getRolNombre = (u) => String(u?.rol?.nombre || u?.role || '').trim().toUpperCase();

const formatNombre = (u) =>
  `${u?.nombre || ''} ${u?.apellido || ''}`.trim() || u?.email || `ID #${u?.id}`;

export default function JefaEjecutivasManager() {
  const [usuarios, setUsuarios] = useState([]);
  const [canales, setCanales] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busqueda, setBusqueda] = useState('');
  const [filtroEstatus, setFiltroEstatus] = useState('TODOS');
  const [filtroLinea, setFiltroLinea] = useState('TODAS');

  // Drawer de Alta de Ejecutiva
  const [altaDrawerOpen, setAltaDrawerOpen] = useState(false);

  // Modal Asignar Línea
  const [modalAsignarLinea, setModalAsignarLinea] = useState(false);
  const [ejecutivaSeleccionada, setEjecutivaSeleccionada] = useState(null);
  const [canalSeleccionadoId, setCanalSeleccionadoId] = useState('');
  const [guardandoAsignacion, setGuardandoAsignacion] = useState(false);

  // Modal Registrar/Reemplazar Firma de ejecutiva existente (D1: nunca muestra firma almacenada)
  const [modalFirmaOpen, setModalFirmaOpen] = useState(false);
  const [ejecutivaFirmaTarget, setEjecutivaFirmaTarget] = useState(null);
  const [tempFirmaUrl, setTempFirmaUrl] = useState('');
  const [metodoFirmaEdicion, setMetodoFirmaEdicion] = useState('dibujar');
  const [confirmandoReemplazo, setConfirmandoReemplazo] = useState(false);
  const [guardandoFirma, setGuardandoFirma] = useState(false);
  const [errorFirmaModal, setErrorFirmaModal] = useState(null);

  // Revisión cruzada (matriz de supervisión: revisora -> compañeras revisadas)
  const [asignacionesRevision, setAsignacionesRevision] = useState([]);
  const [modalRevisionOpen, setModalRevisionOpen] = useState(false);
  const [revisoraTarget, setRevisoraTarget] = useState(null);
  const [revisadasSeleccionadas, setRevisadasSeleccionadas] = useState([]);
  const [guardandoRevision, setGuardandoRevision] = useState(false);

  // Toast
  const [toast, setToast] = useState({ open: false, severity: 'success', message: '' });

  const cargarDatos = async () => {
    setLoading(true);
    try {
      const [usersData, canalesData, catalogoComercialData, asignacionesData] = await Promise.allSettled([
        getCoreUsers(),
        whatsappService.getCanales(),
        supervisionService.listarEjecutivas(),
        supervisionService.listarAsignaciones()
      ]);

      // /api/auth/users es exclusivo de Admin/TI (incluye cuentas inactivas).
      // La Jefa de Ventas recibe 403 ahí, así que usa el catálogo comercial de supervisión (solo cuentas activas).
      if (usersData.status === 'fulfilled' && Array.isArray(usersData.value)) {
        setUsuarios(usersData.value);
      } else if (catalogoComercialData.status === 'fulfilled' && Array.isArray(catalogoComercialData.value)) {
        setUsuarios(catalogoComercialData.value);
      } else {
        setUsuarios([]);
        setToast({
          open: true,
          severity: 'error',
          message: 'No se pudo cargar la lista de ejecutivas desde el servidor.'
        });
      }

      if (canalesData.status === 'fulfilled' && Array.isArray(canalesData.value)) {
        setCanales(canalesData.value);
      }

      if (asignacionesData.status === 'fulfilled' && Array.isArray(asignacionesData.value)) {
        setAsignacionesRevision(asignacionesData.value.filter((a) => a.activa));
      } else {
        setAsignacionesRevision([]);
      }
    } catch (err) {
      console.error('Error al cargar colaboradoras:', err);
      setToast({
        open: true,
        severity: 'error',
        message: 'No se pudo sincronizar la lista de ejecutivas.'
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    cargarDatos();
  }, []);

  // Filtrar solo ejecutivas de ventas
  const ejecutivas = useMemo(
    () => usuarios.filter((u) => ROLES_EJECUTIVA.includes(getRolNombre(u))),
    [usuarios]
  );

  // Revisión cruzada: a quién revisa cada ejecutiva y quién la revisa a ella
  const revisionPorEjecutiva = useMemo(() => {
    const map = {};
    const entrada = (id) => {
      const key = String(id);
      if (!map[key]) map[key] = { revisaA: [], revisadaPor: [] };
      return map[key];
    };
    asignacionesRevision.forEach((a) => {
      if (!a.revisora?.id || !a.ejecutivaRevisada?.id) return;
      entrada(a.revisora.id).revisaA.push(a.ejecutivaRevisada);
      entrada(a.ejecutivaRevisada.id).revisadaPor.push(a.revisora);
    });
    return map;
  }, [asignacionesRevision]);

  // Compañeras que puede revisar la ejecutiva seleccionada (activas y nunca ella misma)
  const candidatasRevision = useMemo(() => {
    if (!revisoraTarget) return [];
    return ejecutivas.filter((u) => u.activo !== false && u.id !== revisoraTarget.id);
  }, [ejecutivas, revisoraTarget]);

  // Mapa de línea de WhatsApp por ejecutiva
  const canalPorEjecutiva = useMemo(() => {
    const map = {};
    canales.forEach((canal) => {
      if (canal.usuarioAsignado?.id) {
        map[String(canal.usuarioAsignado.id)] = canal;
      }
    });
    return map;
  }, [canales]);

  // Lista filtrada
  const filtradas = useMemo(() => {
    return ejecutivas.filter((e) => {
      const q = busqueda.toLowerCase().trim();
      const canal = canalPorEjecutiva[String(e.id)];

      const matchTexto =
        !q ||
        (e.nombre || '').toLowerCase().includes(q) ||
        (e.apellido || '').toLowerCase().includes(q) ||
        (e.email || '').toLowerCase().includes(q) ||
        (e.telefonoContacto || e.telefono || '').toLowerCase().includes(q) ||
        (canal?.aliasLinea || '').toLowerCase().includes(q);

      const estaActiva = e.activo !== false;
      const matchEstatus =
        filtroEstatus === 'TODOS' ||
        (filtroEstatus === 'ACTIVA' && estaActiva) ||
        (filtroEstatus === 'INACTIVA' && !estaActiva);

      const tieneLinea = Boolean(canal);
      const matchLinea =
        filtroLinea === 'TODAS' ||
        (filtroLinea === 'CON_LINEA' && tieneLinea) ||
        (filtroLinea === 'SIN_LINEA' && !tieneLinea);

      return matchTexto && matchEstatus && matchLinea;
    });
  }, [ejecutivas, busqueda, filtroEstatus, filtroLinea, canalPorEjecutiva]);

  // Subir archivo de imagen para firma
  const handleArchivoFirma = async (e, callback) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorFirmaModal(null);
    try {
      callback(await prepararImagenFirma(file));
    } catch (err) {
      setErrorFirmaModal(err.message);
    }
  };

  // Alta registrada desde el AltaDrawer
  const handleEjecutivaRegistrada = async ({ ejecutiva, aviso }) => {
    setAltaDrawerOpen(false);
    setToast({
      open: true,
      severity: aviso ? 'warning' : 'success',
      message: aviso || `Ejecutiva "${formatNombre(ejecutiva)}" registrada correctamente.`
    });
    await cargarDatos();
  };

  // Abrir modal de asignación de línea
  const handleAbrirAsignarLinea = (ejecutiva) => {
    setEjecutivaSeleccionada(ejecutiva);
    const canalActual = canalPorEjecutiva[String(ejecutiva.id)];
    setCanalSeleccionadoId(canalActual?.id ? String(canalActual.id) : '');
    setModalAsignarLinea(true);
  };

  // Guardar asignación de línea
  const handleGuardarAsignacionLinea = async () => {
    if (!ejecutivaSeleccionada) return;
    setGuardandoAsignacion(true);
    try {
      if (canalSeleccionadoId) {
        await whatsappService.reasignarCanal(canalSeleccionadoId, ejecutivaSeleccionada.id);
      } else {
        const canalPrevio = canalPorEjecutiva[String(ejecutivaSeleccionada.id)];
        if (canalPrevio) {
          await whatsappService.reasignarCanal(canalPrevio.id, null);
        }
      }

      setToast({
        open: true,
        severity: 'success',
        message: `Línea de WhatsApp actualizada para ${ejecutivaSeleccionada.nombre}.`
      });

      setModalAsignarLinea(false);
      await cargarDatos();
    } catch (err) {
      setToast({
        open: true,
        severity: 'error',
        message: err.message || 'Error al actualizar la línea corporativa.'
      });
    } finally {
      setGuardandoAsignacion(false);
    }
  };

  // Abrir modal para registrar o reemplazar firma de ejecutiva existente (D1: sin mostrar imagen almacenada)
  const handleAbrirFirmaModal = (ejecutiva) => {
    setEjecutivaFirmaTarget(ejecutiva);
    setTempFirmaUrl('');
    setMetodoFirmaEdicion('dibujar');
    setConfirmandoReemplazo(false);
    setErrorFirmaModal(null);
    setModalFirmaOpen(true);
  };

  const handleGuardarFirmaExistente = async () => {
    if (!ejecutivaFirmaTarget || !tempFirmaUrl) {
      setErrorFirmaModal('Por favor capture o suba una firma válida.');
      return;
    }

    // Si ya tenía firma registrada, pedir confirmación antes de reemplazar
    if (ejecutivaFirmaTarget.tieneFirmaRegistrada && !confirmandoReemplazo) {
      setConfirmandoReemplazo(true);
      return;
    }

    setGuardandoFirma(true);
    setErrorFirmaModal(null);
    try {
      const dataUrlPreparada = await prepararImagenFirma(tempFirmaUrl);
      const respuesta = await actualizarFirmaUsuario(ejecutivaFirmaTarget.id, dataUrlPreparada);

      setUsuarios((prev) =>
        prev.map((u) =>
          String(u.id) === String(ejecutivaFirmaTarget.id)
            ? { ...u, tieneFirmaRegistrada: Boolean(respuesta.tieneFirmaRegistrada) }
            : u
        )
      );

      setToast({
        open: true,
        severity: 'success',
        message: `Firma autógrafa guardada en el servidor para ${ejecutivaFirmaTarget.nombre}.`
      });
      setModalFirmaOpen(false);
      setTempFirmaUrl('');
      setConfirmandoReemplazo(false);
    } catch (err) {
      setErrorFirmaModal(err.message || 'No se pudo guardar la firma autógrafa.');
      setConfirmandoReemplazo(false);
    } finally {
      setGuardandoFirma(false);
    }
  };

  // Abrir modal de revisión cruzada precargando las compañeras que ya revisa
  const handleAbrirRevision = (ejecutiva) => {
    const idsCandidatas = new Set(
      ejecutivas.filter((u) => u.activo !== false && u.id !== ejecutiva.id).map((u) => u.id)
    );
    const actuales = (revisionPorEjecutiva[String(ejecutiva.id)]?.revisaA || [])
      .map((u) => u.id)
      .filter((id) => idsCandidatas.has(id));

    setRevisoraTarget(ejecutiva);
    setRevisadasSeleccionadas(actuales);
    setModalRevisionOpen(true);
  };

  const toggleRevisada = (id) => {
    setRevisadasSeleccionadas((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleGuardarRevision = async () => {
    if (!revisoraTarget) return;
    setGuardandoRevision(true);
    try {
      await supervisionService.guardarAsignaciones({
        revisoraId: revisoraTarget.id,
        ejecutivasRevisadasIds: revisadasSeleccionadas,
        reemplazar: true
      });

      const asignaciones = await supervisionService.listarAsignaciones();
      setAsignacionesRevision(Array.isArray(asignaciones) ? asignaciones.filter((a) => a.activa) : []);

      setToast({
        open: true,
        severity: 'success',
        message:
          revisadasSeleccionadas.length > 0
            ? `${formatNombre(revisoraTarget)} revisará las cotizaciones de ${revisadasSeleccionadas.length} compañera(s).`
            : `${formatNombre(revisoraTarget)} ya no tiene compañeras asignadas para revisión.`
      });
      setModalRevisionOpen(false);
    } catch (err) {
      setToast({
        open: true,
        severity: 'error',
        message: err.message || 'No se pudo guardar la revisión cruzada.'
      });
    } finally {
      setGuardandoRevision(false);
    }
  };

  return (
    <div className="cotizaciones-container">
      {/* ENCABEZADO */}
      <header className="cotizaciones-header">
        <div className="cotizaciones-titulo">
          <h2>Equipo Comercial y Ejecutivas de Ventas</h2>
          <p className="cotizaciones-subtitulo">
            Control de colaboradoras comerciales, alta de nuevas ejecutivas, firmas autógrafas y revisión cruzada de cotizaciones
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <Button
            variant="outlined"
            size="small"
            onClick={cargarDatos}
            startIcon={<RefreshIcon />}
            sx={{
              textTransform: 'none',
              fontWeight: 600,
              color: '#475569',
              borderColor: '#cbd5e1',
              borderRadius: '8px'
            }}
          >
            Actualizar
          </Button>
          <Button
            variant="contained"
            size="small"
            onClick={() => setAltaDrawerOpen(true)}
            startIcon={<UserPlusIcon />}
            sx={{
              backgroundColor: '#0284c7',
              textTransform: 'none',
              fontWeight: 700,
              borderRadius: '8px',
              padding: '6px 14px',
              boxShadow: '0 1px 3px rgba(2,132,199,0.3)',
              '&:hover': { backgroundColor: '#0369a1' }
            }}
          >
            Dar de Alta Ejecutiva
          </Button>
        </div>
      </header>

      {/* TARJETA DE CONTROL Y TABLA */}
      <div className="core-panel-card">
        <div className="core-panel-toolbar">
          <div className="core-toolbar-filters">
            <input
              type="text"
              placeholder="Buscar por nombre, correo, teléfono o línea..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="core-search-input"
              style={{ minWidth: '320px' }}
            />
            <select
              value={filtroEstatus}
              onChange={(e) => setFiltroEstatus(e.target.value)}
              className="core-select-filter"
            >
              <option value="TODOS">Todos los estatus</option>
              <option value="ACTIVA">Activas</option>
              <option value="INACTIVA">Inactivas</option>
            </select>
            <select
              value={filtroLinea}
              onChange={(e) => setFiltroLinea(e.target.value)}
              className="core-select-filter"
            >
              <option value="TODAS">Todas las líneas</option>
              <option value="CON_LINEA">Con línea WhatsApp asignada</option>
              <option value="SIN_LINEA">Sin línea asignada</option>
            </select>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontSize: '12.5px', color: '#64748b', fontWeight: 600 }}>
              {loading ? 'Cargando...' : `${filtradas.length} ejecutivas comerciales`}
            </span>
          </div>
        </div>

        <div className="core-table-wrap">
          <table className="core-table">
            <thead>
              <tr>
                <th>Colaboradora / Ejecutiva</th>
                <th>Correo</th>
                <th>Revisión Cruzada (Revisa a)</th>
                <th>Línea Oficial WhatsApp</th>
                <th title="Teléfono de la ejecutiva para contacto y seguimiento con clientes (puede ser su WhatsApp Business). Las cotizaciones se envían desde la Línea Institucional.">
                  Teléfono Contacto (seguimiento)
                </th>
                <th style={{ textAlign: 'center' }}>Estatus</th>
                <th style={{ textAlign: 'center' }}>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} style={{ padding: '36px', textAlign: 'center', color: '#64748b' }}>
                    <CircularProgress size={24} sx={{ color: '#0284c7', mb: 1 }} />
                    <div>Cargando equipo de ventas...</div>
                  </td>
                </tr>
              ) : filtradas.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ padding: '36px', textAlign: 'center', color: '#94a3b8' }}>
                    No se encontraron ejecutivas con los filtros seleccionados.
                  </td>
                </tr>
              ) : (
                filtradas.map((e) => {
                  const canal = canalPorEjecutiva[String(e.id)];
                  const estaActiva = e.activo !== false;
                  const iniciales = `${(e.nombre || 'E').charAt(0)}${(e.apellido || '').charAt(0)}`.toUpperCase();
                  const tieneFirma = Boolean(e.tieneFirmaRegistrada);
                  const revision = revisionPorEjecutiva[String(e.id)] || { revisaA: [], revisadaPor: [] };

                  return (
                    <tr key={e.id}>
                      {/* Colaboradora */}
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <div
                            style={{
                              width: '32px',
                              height: '32px',
                              borderRadius: '50%',
                              backgroundColor: '#0284c7',
                              color: '#ffffff',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontSize: '12px',
                              fontWeight: 800,
                              flexShrink: 0
                            }}
                          >
                            {iniciales}
                          </div>
                          <div style={{ fontWeight: 800, color: '#0f172a', fontSize: '13px' }}>
                            {e.nombre} {e.apellido || ''}
                          </div>
                        </div>
                      </td>

                      {/* Correo */}
                      <td style={{ color: '#475569', fontSize: '12px' }}>
                        {e.email || '—'}
                      </td>

                      {/* Revisión Cruzada */}
                      <td>
                        {revision.revisaA.length > 0 ? (
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', maxWidth: '240px' }}>
                            {revision.revisaA.map((u) => (
                              <span
                                key={u.id}
                                style={{
                                  display: 'inline-block',
                                  backgroundColor: '#eef2ff',
                                  color: '#3730a3',
                                  fontSize: '11px',
                                  fontWeight: 700,
                                  padding: '2px 8px',
                                  borderRadius: '999px',
                                  border: '1px solid #c7d2fe'
                                }}
                              >
                                {formatNombre(u)}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span
                            style={{
                              display: 'inline-block',
                              backgroundColor: '#f1f5f9',
                              color: '#64748b',
                              fontSize: '11px',
                              fontWeight: 600,
                              padding: '2px 8px',
                              borderRadius: '6px',
                              border: '1px dashed #cbd5e1'
                            }}
                          >
                            Sin asignar
                          </span>
                        )}
                        {revision.revisadaPor.length > 0 && (
                          <div style={{ fontSize: '10.5px', color: '#64748b', marginTop: '4px' }}>
                            La revisa: {revision.revisadaPor.map(formatNombre).join(', ')}
                          </div>
                        )}
                      </td>

                      {/* Línea WhatsApp Asignada */}
                      <td>
                        {canal ? (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <span
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '6px',
                                backgroundColor: '#f0fdf4',
                                color: '#166534',
                                fontSize: '11.5px',
                                fontWeight: 700,
                                padding: '3px 8px',
                                borderRadius: '6px',
                                border: '1px solid #bbf7d0'
                              }}
                            >
                              <span style={{ color: '#25D366' }}>💬</span>
                              {canal.aliasLinea} ({canal.numeroTelefono})
                            </span>
                          </div>
                        ) : (
                          <span
                            style={{
                              display: 'inline-block',
                              backgroundColor: '#f1f5f9',
                              color: '#64748b',
                              fontSize: '11px',
                              fontWeight: 600,
                              padding: '2px 8px',
                              borderRadius: '6px',
                              border: '1px dashed #cbd5e1'
                            }}
                          >
                            Sin línea asignada
                          </span>
                        )}
                      </td>

                      {/* Teléfono */}
                      <td style={{ color: '#334155', fontWeight: 600 }}>
                        {e.telefonoContacto || e.telefono || '—'}
                      </td>

                      {/* Estatus */}
                      <td style={{ textAlign: 'center' }}>
                        {estaActiva ? (
                          <span className="status-cot aprobada" style={{ fontSize: '10.5px' }}>
                            ● Activa
                          </span>
                        ) : (
                          <span className="status-cot rechazada" style={{ fontSize: '10.5px' }}>
                            ● Inactiva
                          </span>
                        )}
                      </td>

                      {/* Acciones */}
                      <td style={{ textAlign: 'center' }}>
                        <div style={{ display: 'inline-flex', gap: '6px' }}>
                          <Button
                            variant="outlined"
                            size="small"
                            onClick={() => handleAbrirAsignarLinea(e)}
                            startIcon={<PhoneIcon />}
                            sx={{
                              textTransform: 'none',
                              fontWeight: 700,
                              fontSize: '11px',
                              color: '#0284c7',
                              borderColor: '#bae6fd',
                              backgroundColor: '#f0f9ff',
                              borderRadius: '6px',
                              padding: '2px 8px',
                              '&:hover': {
                                backgroundColor: '#e0f2fe',
                                borderColor: '#0284c7'
                              }
                            }}
                          >
                            Línea
                          </Button>
                          <Tooltip
                            title={tieneFirma ? 'Firma registrada: reemplazar firma' : 'Sin firma registrada: capturar firma'}
                            arrow
                          >
                            <Button
                              variant="outlined"
                              size="small"
                              onClick={() => handleAbrirFirmaModal(e)}
                              startIcon={tieneFirma ? <CheckIcon /> : <SignatureIcon />}
                              sx={{
                                textTransform: 'none',
                                fontWeight: 700,
                                fontSize: '11px',
                                color: tieneFirma ? '#166534' : '#b45309',
                                borderColor: tieneFirma ? '#bbf7d0' : '#fde68a',
                                backgroundColor: tieneFirma ? '#f0fdf4' : '#fef3c7',
                                borderRadius: '6px',
                                padding: '2px 8px',
                                '&:hover': {
                                  backgroundColor: tieneFirma ? '#dcfce7' : '#fde68a',
                                  borderColor: tieneFirma ? '#16a34a' : '#f59e0b'
                                }
                              }}
                            >
                              {tieneFirma ? 'Firma registrada' : 'Sin firma'}
                            </Button>
                          </Tooltip>
                          <Tooltip
                            title={estaActiva ? 'Asignar de quién revisa cotizaciones' : 'La cuenta está inactiva'}
                            arrow
                          >
                            <span>
                              <Button
                                variant="outlined"
                                size="small"
                                disabled={!estaActiva}
                                onClick={() => handleAbrirRevision(e)}
                                startIcon={<CrossReviewIcon />}
                                sx={{
                                  textTransform: 'none',
                                  fontWeight: 700,
                                  fontSize: '11px',
                                  color: '#4338ca',
                                  borderColor: '#c7d2fe',
                                  backgroundColor: '#eef2ff',
                                  borderRadius: '6px',
                                  padding: '2px 8px',
                                  '&:hover': {
                                    backgroundColor: '#e0e7ff',
                                    borderColor: '#4338ca'
                                  }
                                }}
                              >
                                Revisión
                              </Button>
                            </span>
                          </Tooltip>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* DRAWER: DAR DE ALTA NUEVA EJECUTIVA DE VENTAS                             */}
      {/* ========================================================================= */}
      <AltaDrawer
        open={altaDrawerOpen}
        onClose={() => setAltaDrawerOpen(false)}
        canales={canales}
        onRegistrada={handleEjecutivaRegistrada}
      />

      {/* ========================================================================= */}
      {/* MODAL: REGISTRAR O REEMPLAZAR FIRMA DE EJECUTIVA EXISTENTE                */}
      {/* ========================================================================= */}
      <Dialog
        open={modalFirmaOpen}
        onClose={() => !guardandoFirma && setModalFirmaOpen(false)}
        maxWidth="sm"
        fullWidth
        slotProps={{
          paper: { style: { borderRadius: '12px', padding: '4px' } }
        }}
      >
        <DialogTitle style={{ fontWeight: 800, color: '#0f172a', fontSize: '17px' }}>
          Firma Autógrafa de la Ejecutiva
        </DialogTitle>
        <DialogContent dividers>
          {ejecutivaFirmaTarget && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div
                style={{
                  backgroundColor: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: '8px',
                  padding: '10px 14px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '10px',
                  flexWrap: 'wrap'
                }}
              >
                <div>
                  <div style={{ fontSize: '14px', fontWeight: 800, color: '#0f172a' }}>
                    {ejecutivaFirmaTarget.nombre} {ejecutivaFirmaTarget.apellido || ''}
                  </div>
                  <div style={{ fontSize: '12px', color: '#64748b' }}>
                    {ejecutivaFirmaTarget.email}
                  </div>
                </div>
                <span
                  style={{
                    fontSize: '11px',
                    fontWeight: 700,
                    padding: '4px 10px',
                    borderRadius: '999px',
                    backgroundColor: ejecutivaFirmaTarget.tieneFirmaRegistrada ? '#dcfce7' : '#fef3c7',
                    color: ejecutivaFirmaTarget.tieneFirmaRegistrada ? '#166534' : '#b45309',
                    border: ejecutivaFirmaTarget.tieneFirmaRegistrada ? '1px solid #86efac' : '1px solid #fcd34d'
                  }}
                >
                  {ejecutivaFirmaTarget.tieneFirmaRegistrada
                    ? 'Esta ejecutiva ya tiene firma registrada'
                    : 'Sin firma registrada'}
                </span>
              </div>

              {errorFirmaModal && (
                <Alert severity="error" sx={{ borderRadius: '8px', fontSize: '12.5px' }}>
                  {errorFirmaModal}
                </Alert>
              )}

              {confirmandoReemplazo && (
                <Alert severity="warning" sx={{ borderRadius: '8px', fontSize: '12.5px' }}>
                  Esta ejecutiva ya cuenta con una firma en el sistema. Al confirmar, se reemplazará de forma permanente para los próximos documentos oficiales.
                </Alert>
              )}

              {tempFirmaUrl ? (
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '6px' }}>
                    Vista previa de la nueva firma capturada (pendiente de guardar):
                  </label>
                  <div
                    style={{
                      border: '1px solid #bae6fd',
                      backgroundColor: '#f0f9ff',
                      borderRadius: '8px',
                      padding: '16px',
                      textAlign: 'center'
                    }}
                  >
                    <img
                      src={tempFirmaUrl}
                      alt="Vista previa de nueva firma"
                      style={{ maxHeight: '80px', maxWidth: '220px', objectFit: 'contain', margin: '0 auto', display: 'block' }}
                    />
                  </div>
                  <div style={{ marginTop: '10px', textAlign: 'right' }}>
                    <Button
                      size="small"
                      color="error"
                      disabled={guardandoFirma}
                      onClick={() => {
                        setTempFirmaUrl('');
                        setConfirmandoReemplazo(false);
                        setErrorFirmaModal(null);
                      }}
                      sx={{ textTransform: 'none', fontSize: '11.5px' }}
                    >
                      Descartar y capturar de nuevo
                    </Button>
                  </div>
                </div>
              ) : (
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                    <label style={{ fontSize: '12.5px', fontWeight: 700, color: '#334155' }}>
                      {ejecutivaFirmaTarget.tieneFirmaRegistrada
                        ? 'Capturar firma de reemplazo:'
                        : 'Capturar nueva firma autógrafa:'}
                    </label>
                    <div style={{ display: 'flex', gap: '4px' }}>
                      <Button
                        size="small"
                        variant={metodoFirmaEdicion === 'dibujar' ? 'contained' : 'outlined'}
                        onClick={() => setMetodoFirmaEdicion('dibujar')}
                        sx={{ fontSize: '11px', textTransform: 'none', padding: '2px 8px' }}
                      >
                        Dibujar
                      </Button>
                      <Button
                        size="small"
                        variant={metodoFirmaEdicion === 'subir' ? 'contained' : 'outlined'}
                        onClick={() => setMetodoFirmaEdicion('subir')}
                        sx={{ fontSize: '11px', textTransform: 'none', padding: '2px 8px' }}
                      >
                        Subir Archivo
                      </Button>
                    </div>
                  </div>

                  {metodoFirmaEdicion === 'dibujar' ? (
                    <CanvasFirmaPad
                      onFirmaCapturada={(base64) => {
                        setTempFirmaUrl(base64);
                        setErrorFirmaModal(null);
                      }}
                      onLimpiar={() => {
                        setTempFirmaUrl('');
                        setConfirmandoReemplazo(false);
                      }}
                    />
                  ) : (
                    <div
                      style={{
                        border: '2px dashed #cbd5e1',
                        borderRadius: '8px',
                        padding: '20px',
                        textAlign: 'center',
                        backgroundColor: '#ffffff'
                      }}
                    >
                      <input
                        type="file"
                        accept="image/png, image/jpeg"
                        id="archivo-firma-edicion-input"
                        style={{ display: 'none' }}
                        onChange={(e) => handleArchivoFirma(e, (base64) => setTempFirmaUrl(base64))}
                      />
                      <label htmlFor="archivo-firma-edicion-input">
                        <Button
                          variant="outlined"
                          component="span"
                          size="small"
                          startIcon={<SignatureIcon />}
                          sx={{ textTransform: 'none', fontWeight: 600, color: '#0284c7' }}
                        >
                          Examinar Archivo de Firma (PNG / JPEG)
                        </Button>
                      </label>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </DialogContent>
        <DialogActions style={{ padding: '14px 18px' }}>
          <Button
            onClick={() => setModalFirmaOpen(false)}
            disabled={guardandoFirma}
            sx={{ textTransform: 'none', color: '#64748b', fontWeight: 600 }}
          >
            Cerrar
          </Button>
          {tempFirmaUrl && (
            <Button
              variant="contained"
              disabled={guardandoFirma}
              onClick={handleGuardarFirmaExistente}
              sx={{
                backgroundColor: confirmandoReemplazo ? '#d97706' : '#0284c7',
                textTransform: 'none',
                fontWeight: 700,
                borderRadius: '8px',
                '&:hover': { backgroundColor: confirmandoReemplazo ? '#b45309' : '#0369a1' }
              }}
            >
              {guardandoFirma
                ? 'Guardando...'
                : confirmandoReemplazo
                  ? 'Confirmar Reemplazo de Firma'
                  : ejecutivaFirmaTarget?.tieneFirmaRegistrada
                    ? 'Reemplazar Firma'
                    : 'Guardar Firma'}
            </Button>
          )}
        </DialogActions>
      </Dialog>

      {/* ========================================================================= */}
      {/* MODAL: ASIGNAR LÍNEA WHATSAPP A EJECUTIVA                                 */}
      {/* ========================================================================= */}
      <Dialog
        open={modalAsignarLinea}
        onClose={() => !guardandoAsignacion && setModalAsignarLinea(false)}
        maxWidth="sm"
        fullWidth
        slotProps={{
          paper: { style: { borderRadius: '12px', padding: '4px' } }
        }}
      >
        <DialogTitle style={{ fontWeight: 800, color: '#0f172a', fontSize: '17px' }}>
          📱 Asignar Línea de WhatsApp a Colaboradora
        </DialogTitle>
        <DialogContent dividers>
          {ejecutivaSeleccionada && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div
                style={{
                  backgroundColor: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: '8px',
                  padding: '12px 14px'
                }}
              >
                <div style={{ fontSize: '11.5px', color: '#64748b', fontWeight: 600 }}>EJECUTIVA:</div>
                <div style={{ fontSize: '15px', fontWeight: 800, color: '#0f172a' }}>
                  {ejecutivaSeleccionada.nombre} {ejecutivaSeleccionada.apellido || ''}
                </div>
                <div style={{ fontSize: '12.5px', color: '#475569' }}>
                  {ejecutivaSeleccionada.email}
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 700, color: '#334155', marginBottom: '6px' }}>
                  Seleccione la línea corporativa oficial que utilizará:*
                </label>
                <TextField
                  select
                  fullWidth
                  size="small"
                  value={canalSeleccionadoId}
                  onChange={(e) => setCanalSeleccionadoId(e.target.value)}
                  disabled={guardandoAsignacion}
                >
                  <MenuItem value="">
                    <em>Sin línea asignada (Usará la línea default institucional)</em>
                  </MenuItem>
                  {canales.map((c) => (
                    <MenuItem key={c.id} value={String(c.id)}>
                      {c.aliasLinea} — {c.numeroTelefono} {c.esLineaDefault ? '(⭐ Default)' : ''}
                    </MenuItem>
                  ))}
                </TextField>
              </div>
            </div>
          )}
        </DialogContent>
        <DialogActions style={{ padding: '14px 18px' }}>
          <Button
            onClick={() => setModalAsignarLinea(false)}
            disabled={guardandoAsignacion}
            sx={{ textTransform: 'none', color: '#64748b', fontWeight: 600 }}
          >
            Cancelar
          </Button>
          <Button
            variant="contained"
            onClick={handleGuardarAsignacionLinea}
            disabled={guardandoAsignacion}
            sx={{
              backgroundColor: '#0284c7',
              textTransform: 'none',
              fontWeight: 700,
              borderRadius: '8px',
              '&:hover': { backgroundColor: '#0369a1' }
            }}
          >
            {guardandoAsignacion ? 'Guardando...' : 'Confirmar Asignación'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* ========================================================================= */}
      {/* MODAL: REVISIÓN CRUZADA (A QUIÉN REVISA CADA EJECUTIVA)                   */}
      {/* ========================================================================= */}
      <Dialog
        open={modalRevisionOpen}
        onClose={() => !guardandoRevision && setModalRevisionOpen(false)}
        maxWidth="sm"
        fullWidth
        slotProps={{
          paper: { style: { borderRadius: '12px', padding: '4px' } }
        }}
      >
        <DialogTitle style={{ fontWeight: 800, color: '#0f172a', fontSize: '17px' }}>
          Revisión Cruzada de Cotizaciones
        </DialogTitle>
        <DialogContent dividers>
          {revisoraTarget && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div
                style={{
                  backgroundColor: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: '8px',
                  padding: '12px 14px'
                }}
              >
                <div style={{ fontSize: '11.5px', color: '#64748b', fontWeight: 600 }}>EJECUTIVA REVISORA:</div>
                <div style={{ fontSize: '15px', fontWeight: 800, color: '#0f172a' }}>
                  {formatNombre(revisoraTarget)}
                </div>
                <div style={{ fontSize: '12.5px', color: '#475569' }}>
                  {revisoraTarget.email}
                </div>
              </div>

              <div>
                <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
                  ¿De qué compañeras revisará las cotizaciones?
                </div>
                <div style={{ fontSize: '11.5px', color: '#64748b', marginBottom: '10px' }}>
                  Una ejecutiva nunca puede revisar sus propias cotizaciones. Si no seleccionas a nadie, se quitan todas sus asignaciones.
                </div>

                {candidatasRevision.length === 0 ? (
                  <div
                    style={{
                      padding: '14px',
                      borderRadius: '8px',
                      border: '1px dashed #cbd5e1',
                      color: '#64748b',
                      fontSize: '12.5px',
                      textAlign: 'center'
                    }}
                  >
                    No hay otras ejecutivas activas para asignar.
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {candidatasRevision.map((cand) => {
                      const checked = revisadasSeleccionadas.includes(cand.id);
                      return (
                        <label
                          key={cand.id}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            padding: '6px 10px',
                            borderRadius: '8px',
                            border: checked ? '1.5px solid #4338ca' : '1px solid #cbd5e1',
                            backgroundColor: checked ? '#eef2ff' : '#ffffff',
                            cursor: guardandoRevision ? 'default' : 'pointer'
                          }}
                        >
                          <Checkbox
                            size="small"
                            checked={checked}
                            disabled={guardandoRevision}
                            onChange={() => toggleRevisada(cand.id)}
                            sx={{ p: 0.25 }}
                          />
                          <div>
                            <div style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a' }}>
                              {formatNombre(cand)}
                            </div>
                            {cand.email && (
                              <div style={{ fontSize: '11px', color: '#64748b' }}>{cand.email}</div>
                            )}
                          </div>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </DialogContent>
        <DialogActions style={{ padding: '14px 18px' }}>
          <Button
            onClick={() => setModalRevisionOpen(false)}
            disabled={guardandoRevision}
            sx={{ textTransform: 'none', color: '#64748b', fontWeight: 600 }}
          >
            Cancelar
          </Button>
          <Button
            variant="contained"
            onClick={handleGuardarRevision}
            disabled={guardandoRevision}
            sx={{
              backgroundColor: '#4338ca',
              textTransform: 'none',
              fontWeight: 700,
              borderRadius: '8px',
              '&:hover': { backgroundColor: '#3730a3' }
            }}
          >
            {guardandoRevision ? 'Guardando...' : 'Guardar Revisión Cruzada'}
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={toast.open}
        autoHideDuration={6000}
        onClose={() => setToast((prev) => ({ ...prev, open: false }))}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        <Alert
          onClose={() => setToast((prev) => ({ ...prev, open: false }))}
          severity={toast.severity}
          variant="filled"
          sx={{ width: '100%', fontWeight: 600, borderRadius: '8px' }}
        >
          {toast.message}
        </Alert>
      </Snackbar>
    </div>
  );
}
