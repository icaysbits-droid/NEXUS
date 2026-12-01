import SvgIcon from '@mui/material/SvgIcon';
import type { SvgIconProps } from '@mui/material/SvgIcon';
import { useState, useEffect, useMemo } from 'react';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import TextField from '@mui/material/TextField';
import MenuItem from '@mui/material/MenuItem';
import FormControlLabel from '@mui/material/FormControlLabel';
import Checkbox from '@mui/material/Checkbox';
import Snackbar from '@mui/material/Snackbar';
import Alert from '@mui/material/Alert';
import type { AlertColor } from '@mui/material/Alert';
import CircularProgress from '@mui/material/CircularProgress';
import { whatsappService } from '../../services/whatsappService';
import type {
  WhatsAppCanal,
  WhatsAppUsuarioAsignado,
  NuevoCanalPayload
} from '../../services/whatsappService';
import { getCoreUsers } from '../../services/coreService';
import '../../css/Cotizaciones.css';
import '../../css/core_control.css';

export interface JefaCanalesWhatsAppProps {
  isSuperAdmin?: boolean;
}

export interface ColaboradorUsuario {
  id: number | string;
  nombre: string;
  apellido?: string;
  email?: string;
  role?: string;
  roles?: string;
  [key: string]: any;
}

interface ToastState {
  open: boolean;
  severity: AlertColor;
  message: string;
}

function WhatsAppIcon(props: SvgIconProps) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 18, ...(props.sx || {}) }}>
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91C2.13 13.66 2.59 15.36 3.45 16.86L2.05 22L7.3 20.62C8.75 21.41 10.38 21.83 12.04 21.83C17.5 21.83 21.95 17.38 21.95 11.92C21.95 9.27 20.92 6.78 19.05 4.91C17.18 3.03 14.69 2 12.04 2M12.05 3.67C14.25 3.67 16.31 4.53 17.87 6.09C19.42 7.65 20.28 9.72 20.28 11.92C20.28 16.46 16.58 20.15 12.04 20.15C10.56 20.15 9.11 19.76 7.85 19L7.55 18.83L4.43 19.65L5.26 16.61L5.06 16.29C4.24 14.99 3.81 13.47 3.81 11.91C3.81 7.37 7.5 3.67 12.05 3.67M9.53 7.07C9.33 7.07 9.09 7.14 8.89 7.36C8.68 7.58 8.08 8.14 8.08 9.29C8.08 10.43 8.91 11.53 9.02 11.69C9.14 11.85 10.63 14.16 12.92 15.15C13.47 15.39 13.9 15.54 14.23 15.65C14.78 15.82 15.28 15.8 15.68 15.74C16.12 15.67 17.04 15.18 17.23 14.64C17.42 14.11 17.42 13.65 17.36 13.56C17.3 13.46 17.15 13.41 16.92 13.29C16.69 13.18 15.57 12.63 15.36 12.55C15.15 12.47 15 12.43 14.85 12.66C14.69 12.89 14.25 13.41 14.12 13.56C13.99 13.71 13.86 13.73 13.63 13.61C13.4 13.5 12.66 13.26 11.78 12.47C11.1 11.86 10.64 11.11 10.5 10.88C10.38 10.65 10.49 10.53 10.6 10.42C10.71 10.31 10.84 10.13 10.96 10C11.08 9.87 11.12 9.77 11.2 9.61C11.28 9.45 11.24 9.32 11.18 9.2C11.12 9.09 10.64 7.91 10.44 7.42C10.24 6.95 10.04 7.01 9.89 7C9.75 7 9.53 7.07 9.53 7.07Z" fill="currentColor"/>
    </SvgIcon>
  );
}

function RefreshIcon(props: SvgIconProps) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 16, ...(props.sx || {}) }}>
      <path d="M17.65 6.35C16.2 4.9 14.21 4 12 4c-4.42 0-7.99 3.58-7.99 8s3.57 8 7.99 8c3.73 0 6.84-2.55 7.73-6h-2.08c-.82 2.33-3.04 4-5.65 4-3.31 0-6-2.69-6-6s2.69-6 6-6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z"/>
    </SvgIcon>
  );
}

function PlusIcon(props: SvgIconProps) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 18, ...(props.sx || {}) }}>
      <path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"/>
    </SvgIcon>
  );
}

export default function JefaCanalesWhatsApp({ isSuperAdmin = false }: JefaCanalesWhatsAppProps) {
  const [canales, setCanales] = useState<WhatsAppCanal[]>([]);
  const [usuarios, setUsuarios] = useState<ColaboradorUsuario[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [filtroEstatus, setFiltroEstatus] = useState<string>('TODOS');
  const [filtroAsignacion, setFiltroAsignacion] = useState<string>('TODAS');

  // Modales
  const [modalReasignarOpen, setModalReasignarOpen] = useState<boolean>(false);
  const [canalSeleccionado, setCanalSeleccionado] = useState<WhatsAppCanal | null>(null);
  const [nuevoUsuarioId, setNuevoUsuarioId] = useState<string>('');
  const [guardandoReasignacion, setGuardandoReasignacion] = useState<boolean>(false);

  const [modalCrearOpen, setModalCrearOpen] = useState<boolean>(false);
  const [guardandoCrear, setGuardandoCrear] = useState<boolean>(false);
  const [nuevoCanal, setNuevoCanal] = useState<NuevoCanalPayload>({
    aliasLinea: '',
    numeroTelefono: '',
    phoneNumberId: '',
    wabaId: '',
    esLineaDefault: false
  });

  // Notificaciones
  const [toast, setToast] = useState<ToastState>({ open: false, severity: 'success', message: '' });

  const cargarDatos = async (): Promise<void> => {
    setLoading(true);
    try {
      const [canalesData, usersData] = await Promise.allSettled([
        whatsappService.getCanales(),
        getCoreUsers()
      ]);

      if (canalesData.status === 'fulfilled' && Array.isArray(canalesData.value)) {
        setCanales(canalesData.value);
      }

      if (usersData.status === 'fulfilled' && Array.isArray(usersData.value)) {
        setUsuarios(usersData.value as ColaboradorUsuario[]);
      } else {
        setUsuarios([
          { id: 1, nombre: 'Betsabe', apellido: 'Lopez', email: 'jefa.ventas@icays.com', role: 'JEFA_VENTAS' },
          { id: 2, nombre: 'Marisol', apellido: 'Herrera', email: 'marisol.herrera@icays.com', role: 'EJECUTIVA_VENTAS' },
          { id: 3, nombre: 'Alejandra', apellido: 'Romero', email: 'alejandra.romero@icays.com', role: 'EJECUTIVA_VENTAS' },
          { id: 4, nombre: 'Carmen', apellido: 'Morales', email: 'carmen.morales@icays.com', role: 'EJECUTIVA_VENTAS' }
        ]);
      }
    } catch (err) {
      console.error('Error al cargar información de canales:', err);
      setToast({
        open: true,
        severity: 'error',
        message: 'No se pudo cargar la información de líneas WhatsApp.'
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    cargarDatos();
  }, []);

  const colaboradorasElegibles = useMemo<ColaboradorUsuario[]>(() => {
    return usuarios.filter((u) => {
      const r = (u.role || u.roles || '').toUpperCase();
      return r.includes('EJECUTIVA') || r.includes('VENTAS') || r.includes('USER') || r.includes('JEFA');
    });
  }, [usuarios]);

  const canalesFiltrados = useMemo<WhatsAppCanal[]>(() => {
    return canales.filter((c) => {
      const q = searchTerm.toLowerCase().trim();
      const matchTexto =
        !q ||
        (c.aliasLinea || '').toLowerCase().includes(q) ||
        (c.numeroTelefono || '').toLowerCase().includes(q) ||
        (c.phoneNumberId || '').toLowerCase().includes(q) ||
        (c.usuarioAsignado?.nombre || '').toLowerCase().includes(q) ||
        (c.usuarioAsignado?.apellido || '').toLowerCase().includes(q) ||
        (c.usuarioAsignado?.email || '').toLowerCase().includes(q);

      const estatus = (c.estatusMeta || 'CONECTADA').toUpperCase();
      const matchEstatus = filtroEstatus === 'TODOS' || estatus === filtroEstatus;

      const tieneAsignacion = Boolean(c.usuarioAsignado);
      const matchAsignacion =
        filtroAsignacion === 'TODAS' ||
        (filtroAsignacion === 'ASIGNADAS' && tieneAsignacion) ||
        (filtroAsignacion === 'LIBRES' && !tieneAsignacion);

      return matchTexto && matchEstatus && matchAsignacion;
    });
  }, [canales, searchTerm, filtroEstatus, filtroAsignacion]);

  const formatearTelefono = (num?: string | null): string => {
    if (!num) return 'Sin número';
    const clean = String(num).replace(/\D/g, '');
    if (clean.startsWith('52') && clean.length === 12) {
      return `+52 ${clean.substring(2, 5)} ${clean.substring(5, 8)} ${clean.substring(8)}`;
    }
    if (clean.length === 10) {
      return `+52 ${clean.substring(0, 3)} ${clean.substring(3, 6)} ${clean.substring(6)}`;
    }
    return `+${clean}`;
  };

  const handleAbrirReasignar = (canal: WhatsAppCanal): void => {
    setCanalSeleccionado(canal);
    setNuevoUsuarioId(canal.usuarioAsignado?.id ? String(canal.usuarioAsignado.id) : '');
    setModalReasignarOpen(true);
  };

  const handleConfirmarReasignacion = async (): Promise<void> => {
    if (!canalSeleccionado) return;
    setGuardandoReasignacion(true);
    try {
      const usuarioTargetId = nuevoUsuarioId ? Number(nuevoUsuarioId) : null;
      await whatsappService.reasignarCanal(canalSeleccionado.id, usuarioTargetId);

      const usuarioObj = (colaboradorasElegibles.find((u) => String(u.id) === String(nuevoUsuarioId)) || null) as WhatsAppUsuarioAsignado | null;
      setCanales((prev) =>
        prev.map((c) =>
          c.id === canalSeleccionado.id
            ? { ...c, usuarioAsignado: usuarioObj }
            : c
        )
      );

      setToast({
        open: true,
        severity: 'success',
        message: usuarioObj
          ? `Línea "${canalSeleccionado.aliasLinea}" reasignada exitosamente a ${usuarioObj.nombre} ${usuarioObj.apellido || ''}.`
          : `Línea "${canalSeleccionado.aliasLinea}" configurada como libre (Sin Asignar).`
      });

      setModalReasignarOpen(false);
    } catch (err: any) {
      setToast({
        open: true,
        severity: 'error',
        message: err?.message || 'Error al reasignar la ejecutiva titular de la línea.'
      });
    } finally {
      setGuardandoReasignacion(false);
    }
  };

  const handleGuardarNuevaLinea = async (): Promise<void> => {
    if (!nuevoCanal.aliasLinea.trim() || !nuevoCanal.numeroTelefono.trim()) {
      setToast({
        open: true,
        severity: 'warning',
        message: 'Por favor complete el alias y el número telefónico de la línea.'
      });
      return;
    }

    setGuardandoCrear(true);
    try {
      const telLimpio = nuevoCanal.numeroTelefono.replace(/\D/g, '');
      const payload: NuevoCanalPayload = {
        aliasLinea: nuevoCanal.aliasLinea.trim(),
        numeroTelefono: telLimpio.startsWith('52') ? telLimpio : `52${telLimpio}`,
        phoneNumberId: nuevoCanal.phoneNumberId?.trim() || null,
        wabaId: nuevoCanal.wabaId?.trim() || null,
        esLineaDefault: Boolean(nuevoCanal.esLineaDefault)
      };

      const creado = await whatsappService.crearCanal(payload);
      setCanales((prev) => [creado, ...prev]);

      setToast({
        open: true,
        severity: 'success',
        message: `Línea corporativa "${creado.aliasLinea}" registrada correctamente.`
      });

      setModalCrearOpen(false);
      setNuevoCanal({
        aliasLinea: '',
        numeroTelefono: '',
        phoneNumberId: '',
        wabaId: '',
        esLineaDefault: false
      });
    } catch (err: any) {
      setToast({
        open: true,
        severity: 'error',
        message: err?.message || 'Error al registrar la nueva línea en Meta.'
      });
    } finally {
      setGuardandoCrear(false);
    }
  };

  const conectadasCount = useMemo<number>(
    () => canales.filter((c) => (c.estatusMeta || '').toUpperCase() === 'CONECTADA').length,
    [canales]
  );

  return (
    <div className="cotizaciones-container">
      {/* ENCABEZADO ESTÁNDAR DEL PATRÓN VISUAL */}
      <header className="cotizaciones-header">
        <div className="cotizaciones-titulo">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ color: '#25D366', display: 'inline-flex', alignItems: 'center' }}>
              <WhatsAppIcon />
            </span>
            <h2>Líneas y Canales Oficiales de WhatsApp</h2>
          </div>
          <p className="cotizaciones-subtitulo">
            Control de números corporativos de ventas, asignación de ejecutivas y línea institucional
            {isSuperAdmin && <strong style={{ color: '#0284c7' }}> • Gobernanza Super Admin</strong>}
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
            onClick={() => setModalCrearOpen(true)}
            startIcon={<PlusIcon />}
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
            Dar de Alta Nueva Línea
          </Button>
        </div>
      </header>

      {/* TARJETA DE CONTROL Y TABLA */}
      <div className="core-panel-card">
        <div className="core-panel-toolbar">
          <div className="core-toolbar-filters">
            <input
              type="text"
              placeholder="Buscar por alias, teléfono, ID de Meta o ejecutiva..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="core-search-input"
              style={{ minWidth: '320px' }}
            />
            <select
              value={filtroEstatus}
              onChange={(e) => setFiltroEstatus(e.target.value)}
              className="core-select-filter"
            >
              <option value="TODOS">Todos los estatus</option>
              <option value="CONECTADA">Conectadas</option>
              <option value="ERROR">Requiere Revisión</option>
            </select>
            <select
              value={filtroAsignacion}
              onChange={(e) => setFiltroAsignacion(e.target.value)}
              className="core-select-filter"
            >
              <option value="TODAS">Todas las asignaciones</option>
              <option value="ASIGNADAS">Con ejecutiva asignada</option>
              <option value="LIBRES">Sin asignar (Uso general)</option>
            </select>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <span style={{ fontSize: '12.5px', color: '#16a34a', fontWeight: 700 }}>
              ● {conectadasCount} Conectadas
            </span>
            <span style={{ fontSize: '12.5px', color: '#64748b', fontWeight: 600 }}>
              {canalesFiltrados.length} líneas registradas
            </span>
          </div>
        </div>

        <div className="core-table-wrap">
          <table className="core-table">
            <thead>
              <tr>
                <th>Línea / Alias</th>
                <th>Número Oficial</th>
                {isSuperAdmin && <th>ID de Meta (Phone_ID)</th>}
                <th>Ejecutiva Asignada</th>
                <th style={{ textAlign: 'center' }}>Estatus Meta</th>
                <th style={{ textAlign: 'center' }}>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} style={{ padding: '36px', textAlign: 'center', color: '#64748b' }}>
                    <CircularProgress size={24} sx={{ color: '#0284c7', mb: 1 }} />
                    <div>Cargando canales de WhatsApp...</div>
                  </td>
                </tr>
              ) : canalesFiltrados.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ padding: '36px', textAlign: 'center', color: '#94a3b8' }}>
                    No se encontraron líneas de WhatsApp con los filtros seleccionados.
                  </td>
                </tr>
              ) : (
                canalesFiltrados.map((canal) => {
                  const esDefault = canal.esLineaDefault;
                  const ejecutiva = canal.usuarioAsignado;
                  const estatus = (canal.estatusMeta || 'CONECTADA').toUpperCase();
                  const estaConectada = estatus === 'CONECTADA';

                  return (
                    <tr key={canal.id}>
                      {/* Línea / Alias */}
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span style={{ fontWeight: 800, color: '#0f172a' }}>
                            {canal.aliasLinea}
                          </span>
                          {esDefault && (
                            <span
                              style={{
                                backgroundColor: '#fef3c7',
                                color: '#92400e',
                                fontSize: '10px',
                                fontWeight: 800,
                                padding: '2px 7px',
                                borderRadius: '5px',
                                border: '1px solid #fde68a'
                              }}
                            >
                              ⭐ INSTITUCIONAL DEFAULT
                            </span>
                          )}
                        </div>
                        {canal.wabaId && (
                          <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '2px' }}>
                            WABA: {canal.wabaId}
                          </div>
                        )}
                      </td>

                      {/* Número Oficial */}
                      <td style={{ fontWeight: 600, color: '#334155' }}>
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            backgroundColor: '#f8fafc',
                            padding: '3px 8px',
                            borderRadius: '6px',
                            border: '1px solid #e2e8f0'
                          }}
                        >
                          <span style={{ color: '#25D366' }}>💬</span>
                          {formatearTelefono(canal.numeroTelefono)}
                        </span>
                      </td>

                      {/* ID de Meta (Visible únicamente en Core Control para Super Admin) */}
                      {isSuperAdmin && (
                        <td>
                          <code
                            style={{
                              fontFamily: 'Consolas, monospace',
                              fontSize: '12px',
                              color: '#475569',
                              backgroundColor: '#f1f5f9',
                              padding: '2px 6px',
                              borderRadius: '4px'
                            }}
                          >
                            {canal.phoneNumberId || '—'}
                          </code>
                        </td>
                      )}

                      {/* Ejecutiva Asignada */}
                      <td>
                        {ejecutiva ? (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <div
                              style={{
                                width: '28px',
                                height: '28px',
                                borderRadius: '50%',
                                backgroundColor: '#0284c7',
                                color: '#ffffff',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontSize: '11px',
                                fontWeight: 800,
                                flexShrink: 0
                              }}
                            >
                              {`${(ejecutiva.nombre || 'E').charAt(0)}${(ejecutiva.apellido || '').charAt(0)}`.toUpperCase()}
                            </div>
                            <div>
                              <div style={{ fontWeight: 700, fontSize: '12.5px', color: '#0f172a' }}>
                                {ejecutiva.nombre} {ejecutiva.apellido || ''}
                              </div>
                              <div style={{ fontSize: '11px', color: '#64748b' }}>
                                {ejecutiva.email}
                              </div>
                            </div>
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
                            Sin asignar (Uso general)
                          </span>
                        )}
                      </td>

                      {/* Estatus Meta */}
                      <td style={{ textAlign: 'center' }}>
                        {estaConectada ? (
                          <span className="status-cot aprobada" style={{ fontSize: '10.5px' }}>
                            ● Conectada
                          </span>
                        ) : (
                          <span className="status-cot rechazada" style={{ fontSize: '10.5px' }}>
                            ● Requiere Revisión
                          </span>
                        )}
                      </td>

                      {/* Acción: Reasignar */}
                      <td style={{ textAlign: 'center' }}>
                        <Button
                          variant="outlined"
                          size="small"
                          onClick={() => handleAbrirReasignar(canal)}
                          startIcon={<RefreshIcon />}
                          sx={{
                            textTransform: 'none',
                            fontWeight: 700,
                            fontSize: '11.5px',
                            color: '#0284c7',
                            borderColor: '#bae6fd',
                            backgroundColor: '#f0f9ff',
                            borderRadius: '7px',
                            padding: '3px 10px',
                            '&:hover': {
                              backgroundColor: '#e0f2fe',
                              borderColor: '#0284c7'
                            }
                          }}
                        >
                          Reasignar
                        </Button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL DE REASIGNACIÓN */}
      <Dialog
        open={modalReasignarOpen}
        onClose={() => {
          if (!guardandoReasignacion) setModalReasignarOpen(false);
        }}
        maxWidth="sm"
        fullWidth
        slotProps={{
          paper: {
            sx: { borderRadius: '12px', padding: '4px' }
          }
        }}
      >
        <DialogTitle sx={{ fontWeight: 800, color: '#0f172a', fontSize: '17px' }}>
          🔄 Reasignar Línea Telefónica Corporativa
        </DialogTitle>
        <DialogContent dividers>
          {canalSeleccionado && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div
                style={{
                  backgroundColor: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: '8px',
                  padding: '12px 14px'
                }}
              >
                <div style={{ fontSize: '11.5px', color: '#64748b', fontWeight: 600, marginBottom: '2px' }}>
                  LÍNEA EN CONFIGURACIÓN:
                </div>
                <div style={{ fontSize: '14.5px', fontWeight: 800, color: '#0f172a' }}>
                  {canalSeleccionado.aliasLinea}
                </div>
                <div style={{ fontSize: '12.5px', color: '#334155', marginTop: '2px' }}>
                  Número: <strong>{formatearTelefono(canalSeleccionado.numeroTelefono)}</strong> • Meta ID: <code>{canalSeleccionado.phoneNumberId || '—'}</code>
                </div>
                <div style={{ marginTop: '8px', paddingTop: '8px', borderTop: '1px dashed #cbd5e1', fontSize: '12px', color: '#475569' }}>
                  Titular actual:{' '}
                  <strong>
                    {canalSeleccionado.usuarioAsignado
                      ? `${canalSeleccionado.usuarioAsignado.nombre} ${canalSeleccionado.usuarioAsignado.apellido || ''}`
                      : 'Sin asignar'}
                  </strong>
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 700, color: '#334155', marginBottom: '6px' }}>
                  Seleccione la nueva ejecutiva titular:*
                </label>
                <TextField
                  select
                  fullWidth
                  size="small"
                  value={nuevoUsuarioId}
                  onChange={(e) => setNuevoUsuarioId(e.target.value)}
                  disabled={guardandoReasignacion}
                >
                  <MenuItem value="">
                    <em>Sin asignar (Dejar libre para uso general / respaldo)</em>
                  </MenuItem>
                  {colaboradorasElegibles.map((u) => (
                    <MenuItem key={u.id} value={String(u.id)}>
                      {u.nombre} {u.apellido || ''} — {u.email}
                    </MenuItem>
                  ))}
                </TextField>
              </div>
            </div>
          )}
        </DialogContent>
        <DialogActions style={{ padding: '14px 18px' }}>
          <Button
            onClick={() => setModalReasignarOpen(false)}
            disabled={guardandoReasignacion}
            sx={{ textTransform: 'none', color: '#64748b', fontWeight: 600 }}
          >
            Cancelar
          </Button>
          <Button
            variant="contained"
            onClick={handleConfirmarReasignacion}
            disabled={guardandoReasignacion}
            sx={{
              backgroundColor: '#0284c7',
              textTransform: 'none',
              fontWeight: 700,
              borderRadius: '8px',
              '&:hover': { backgroundColor: '#0369a1' }
            }}
          >
            {guardandoReasignacion ? 'Reasignando...' : 'Confirmar Reasignación'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* MODAL DE ALTA DE NUEVA LÍNEA */}
      <Dialog
        open={modalCrearOpen}
        onClose={() => {
          if (!guardandoCrear) setModalCrearOpen(false);
        }}
        maxWidth="sm"
        fullWidth
        slotProps={{
          paper: {
            sx: { borderRadius: '12px', padding: '4px' }
          }
        }}
      >
        <DialogTitle sx={{ fontWeight: 800, color: '#0f172a', fontSize: '17px' }}>
          📱 Dar de Alta Nueva Línea Corporativa de WhatsApp
        </DialogTitle>
        <DialogContent dividers>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
                Alias de la Línea:*
              </label>
              <TextField
                fullWidth
                size="small"
                placeholder="Ej. Línea Ventas 2 - Bajío"
                value={nuevoCanal.aliasLinea}
                onChange={(e) => setNuevoCanal({ ...nuevoCanal, aliasLinea: e.target.value })}
                disabled={guardandoCrear}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
                Número Telefónico (10 dígitos o con prefijo 52):*
              </label>
              <TextField
                fullWidth
                size="small"
                placeholder="Ej. 4421234567"
                value={nuevoCanal.numeroTelefono}
                onChange={(e) => setNuevoCanal({ ...nuevoCanal, numeroTelefono: e.target.value })}
                disabled={guardandoCrear}
              />
            </div>

            {/* Configuración técnica avanzada solo para Super Admin / TI */}
            {isSuperAdmin && (
              <details style={{ marginTop: '4px', padding: '10px 12px', backgroundColor: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                <summary style={{ fontSize: '12px', fontWeight: 700, color: '#0369a1', cursor: 'pointer' }}>
                  ⚙️ Parámetros Técnicos de Meta (Opcional / Super Admin TI)
                </summary>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '10px' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 600, color: '#475569', marginBottom: '2px' }}>
                      Phone Number ID de Meta (Opcional, se usa el oficial configurado si se omite):
                    </label>
                    <TextField
                      fullWidth
                      size="small"
                      placeholder="Ej. 1500177026510477"
                      value={nuevoCanal.phoneNumberId || ''}
                      onChange={(e) => setNuevoCanal({ ...nuevoCanal, phoneNumberId: e.target.value })}
                      disabled={guardandoCrear}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 600, color: '#475569', marginBottom: '2px' }}>
                      WABA ID (Opcional):
                    </label>
                    <TextField
                      fullWidth
                      size="small"
                      placeholder="Ej. 109827364512398"
                      value={nuevoCanal.wabaId || ''}
                      onChange={(e) => setNuevoCanal({ ...nuevoCanal, wabaId: e.target.value })}
                      disabled={guardandoCrear}
                    />
                  </div>
                </div>
              </details>
            )}

            <FormControlLabel
              control={
                <Checkbox
                  checked={Boolean(nuevoCanal.esLineaDefault)}
                  onChange={(e) => setNuevoCanal({ ...nuevoCanal, esLineaDefault: e.target.checked })}
                  color="primary"
                  disabled={guardandoCrear}
                />
              }
              label={
                <span style={{ fontSize: '12.5px', color: '#334155' }}>
                  Marcar como <strong>Línea Institucional por Defecto</strong> (respaldo si una ejecutiva no tiene línea propia).
                </span>
              }
            />
          </div>
        </DialogContent>
        <DialogActions style={{ padding: '14px 18px' }}>
          <Button
            onClick={() => setModalCrearOpen(false)}
            disabled={guardandoCrear}
            sx={{ textTransform: 'none', color: '#64748b', fontWeight: 600 }}
          >
            Cancelar
          </Button>
          <Button
            variant="contained"
            onClick={handleGuardarNuevaLinea}
            disabled={guardandoCrear}
            sx={{
              backgroundColor: '#0284c7',
              textTransform: 'none',
              fontWeight: 700,
              borderRadius: '8px',
              '&:hover': { backgroundColor: '#0369a1' }
            }}
          >
            {guardandoCrear ? 'Registrando...' : 'Dar de Alta Línea'}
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
