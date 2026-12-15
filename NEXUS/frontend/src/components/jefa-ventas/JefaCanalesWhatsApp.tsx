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
  ActualizarCanalPayload,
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

function EditIcon(props: SvgIconProps) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 15, ...(props.sx || {}) }}>
      <path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/>
    </SvgIcon>
  );
}

const FORM_EDICION_VACIO: ActualizarCanalPayload = {
  aliasLinea: '',
  numeroTelefono: '',
  phoneNumberId: '',
  wabaId: '',
  esLineaDefault: false
};

const MENSAJE_GESTION_TI =
  'La configuración técnica de líneas oficiales y Meta Cloud API es administrada por TI / Soporte Técnico. ' +
  'Todas las cotizaciones se envían desde la Línea Institucional activa.';

/** Los Phone Number ID reales de Meta son solo dígitos; "phone-52…" es un marcador provisional. */
const esPhoneIdReal = (id?: string | null): boolean => Boolean(id && /^\d+$/.test(id));

const soloDigitos = (valor?: string | null): string => (valor || '').replace(/\D/g, '');

const estadoHttp = (err: unknown): number | undefined =>
  typeof err === 'object' && err !== null && 'status' in err ? Number((err as { status: unknown }).status) : undefined;

const mensajeDeError = (err: unknown, respaldo: string): string =>
  err instanceof Error && err.message ? err.message : respaldo;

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

  // Edición técnica (solo TI)
  const [canalEditando, setCanalEditando] = useState<WhatsAppCanal | null>(null);
  const [formEdicion, setFormEdicion] = useState<ActualizarCanalPayload>(FORM_EDICION_VACIO);
  const [guardandoEdicion, setGuardandoEdicion] = useState<boolean>(false);

  // Activar / desactivar (solo TI)
  const [canalPorDesactivar, setCanalPorDesactivar] = useState<WhatsAppCanal | null>(null);
  const [cambiandoEstadoId, setCambiandoEstadoId] = useState<string | number | null>(null);

  // Notificaciones
  const [toast, setToast] = useState<ToastState>({ open: false, severity: 'success', message: '' });

  const cargarDatos = async (): Promise<void> => {
    setLoading(true);
    try {
      // TI ve también las líneas inactivas (para reactivarlas); la Jefa solo consulta las activas.
      const [canalesData, usersData] = await Promise.allSettled([
        isSuperAdmin ? whatsappService.getTodosLosCanales() : whatsappService.getCanales(),
        isSuperAdmin ? getCoreUsers() : Promise.resolve([])
      ]);

      if (canalesData.status === 'fulfilled') {
        setCanales(canalesData.value);
      } else {
        setCanales([]);
        if (estadoHttp(canalesData.reason) !== 401) {
          setToast({
            open: true,
            severity: 'error',
            message: mensajeDeError(canalesData.reason, 'No se pudo cargar la información de líneas WhatsApp.')
          });
        }
      }

      setUsuarios(
        usersData.status === 'fulfilled' && Array.isArray(usersData.value)
          ? (usersData.value as ColaboradorUsuario[])
          : []
      );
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

  const handleAbrirEditar = (canal: WhatsAppCanal): void => {
    setCanalEditando(canal);
    setFormEdicion({
      aliasLinea: canal.aliasLinea || '',
      numeroTelefono: canal.numeroTelefono || '',
      phoneNumberId: esPhoneIdReal(canal.phoneNumberId) ? canal.phoneNumberId : '',
      wabaId: canal.wabaId || '',
      esLineaDefault: Boolean(canal.esLineaDefault)
    });
  };

  const handleGuardarEdicion = async (): Promise<void> => {
    if (!canalEditando) return;

    const telefono = soloDigitos(formEdicion.numeroTelefono);
    const phoneId = (formEdicion.phoneNumberId || '').trim();
    const waba = (formEdicion.wabaId || '').trim();
    const avisoValidacion = !formEdicion.aliasLinea.trim()
      ? 'Captura el alias de la línea.'
      : telefono.length < 10 || telefono.length > 15
        ? 'El número oficial debe tener 10 dígitos (o incluir la lada de país 52).'
        : phoneId && !/^\d+$/.test(phoneId)
          ? 'El Phone Number ID de Meta debe contener solo dígitos.'
          : waba && !/^\d+$/.test(waba)
            ? 'El WABA ID debe contener solo dígitos.'
            : '';
    if (avisoValidacion) {
      setToast({ open: true, severity: 'warning', message: avisoValidacion });
      return;
    }

    setGuardandoEdicion(true);
    try {
      const actualizado = await whatsappService.actualizarCanal(canalEditando.id, {
        aliasLinea: formEdicion.aliasLinea,
        numeroTelefono: telefono,
        phoneNumberId: phoneId || null,
        wabaId: waba || null,
        esLineaDefault: Boolean(formEdicion.esLineaDefault)
      });

      // Solo puede haber una Línea Institucional por Defecto: el backend desmarca las demás.
      setCanales((prev) =>
        prev.map((c) =>
          c.id === actualizado.id
            ? actualizado
            : actualizado.esLineaDefault && c.esLineaDefault
              ? { ...c, esLineaDefault: false }
              : c
        )
      );
      setToast({
        open: true,
        severity: 'success',
        message: `Línea "${actualizado.aliasLinea}" actualizada correctamente.`
      });
      setCanalEditando(null);
    } catch (err) {
      if (estadoHttp(err) !== 401) {
        setToast({ open: true, severity: 'error', message: mensajeDeError(err, 'Error al actualizar la línea.') });
      }
    } finally {
      setGuardandoEdicion(false);
    }
  };

  const cambiarEstadoCanal = async (canal: WhatsAppCanal): Promise<void> => {
    setCambiandoEstadoId(canal.id);
    try {
      const actualizado = await whatsappService.toggleActiva(canal.id);
      setCanales((prev) => prev.map((c) => (c.id === actualizado.id ? actualizado : c)));
      setToast({
        open: true,
        severity: 'success',
        message: actualizado.activa
          ? `Línea "${actualizado.aliasLinea}" activada.`
          : `Línea "${actualizado.aliasLinea}" desactivada.`
      });
    } catch (err) {
      if (estadoHttp(err) !== 401) {
        setToast({ open: true, severity: 'error', message: mensajeDeError(err, 'Error al cambiar el estado de la línea.') });
      }
    } finally {
      setCambiandoEstadoId(null);
      setCanalPorDesactivar(null);
    }
  };

  // Desactivar pide confirmación (deja de despachar); activar es directo.
  const handleToggleActiva = (canal: WhatsAppCanal): void => {
    if (canal.activa === false) {
      void cambiarEstadoCanal(canal);
    } else {
      setCanalPorDesactivar(canal);
    }
  };

  const conectadasCount = useMemo<number>(
    () =>
      canales.filter((c) => c.activa !== false && (c.estatusMeta || '').toUpperCase() === 'CONECTADA').length,
    [canales]
  );

  const totalColumnas = isSuperAdmin ? 6 : 4;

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
            {isSuperAdmin
              ? 'Configuración técnica de Meta Cloud API y Línea Institucional de despacho central'
              : 'Consulta del estatus de las líneas oficiales de WhatsApp'}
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
          {isSuperAdmin && (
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
          )}
        </div>
      </header>

      {!isSuperAdmin && (
        <Alert severity="info" sx={{ mb: 2, borderRadius: '8px', fontSize: '13px' }}>
          {MENSAJE_GESTION_TI}
        </Alert>
      )}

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
                {isSuperAdmin && <th style={{ textAlign: 'center' }}>Acciones</th>}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={totalColumnas} style={{ padding: '36px', textAlign: 'center', color: '#64748b' }}>
                    <CircularProgress size={24} sx={{ color: '#0284c7', mb: 1 }} />
                    <div>Cargando canales de WhatsApp...</div>
                  </td>
                </tr>
              ) : canalesFiltrados.length === 0 ? (
                <tr>
                  <td colSpan={totalColumnas} style={{ padding: '36px', textAlign: 'center', color: '#94a3b8' }}>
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
                          {esPhoneIdReal(canal.phoneNumberId) ? (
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
                              {canal.phoneNumberId}
                            </code>
                          ) : (
                            <span
                              title={canal.phoneNumberId || undefined}
                              style={{
                                display: 'inline-block',
                                backgroundColor: '#fef3c7',
                                color: '#92400e',
                                fontSize: '11px',
                                fontWeight: 700,
                                padding: '2px 8px',
                                borderRadius: '6px',
                                border: '1px solid #fde68a'
                              }}
                            >
                              Pendiente de configurar
                            </span>
                          )}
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
                        {canal.activa === false ? (
                          <span className="status-cot" style={{ fontSize: '10.5px', backgroundColor: '#f1f5f9', color: '#64748b' }}>
                            ● Inactiva
                          </span>
                        ) : estaConectada ? (
                          <span className="status-cot aprobada" style={{ fontSize: '10.5px' }}>
                            ● Conectada
                          </span>
                        ) : (
                          <span className="status-cot rechazada" style={{ fontSize: '10.5px' }}>
                            ● Requiere Revisión
                          </span>
                        )}
                      </td>

                      {/* Acciones técnicas: solo TI / Super Admin */}
                      {isSuperAdmin && (
                        <td style={{ textAlign: 'center' }}>
                          <div style={{ display: 'flex', justifyContent: 'center', gap: '6px', flexWrap: 'wrap' }}>
                            <Button
                              variant="contained"
                              size="small"
                              onClick={() => handleAbrirEditar(canal)}
                              startIcon={<EditIcon />}
                              sx={{
                                textTransform: 'none',
                                fontWeight: 700,
                                fontSize: '11.5px',
                                backgroundColor: '#0284c7',
                                borderRadius: '7px',
                                padding: '3px 10px',
                                boxShadow: 'none',
                                '&:hover': { backgroundColor: '#0369a1' }
                              }}
                            >
                              Editar / Configurar Meta
                            </Button>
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
                            <Button
                              variant="outlined"
                              size="small"
                              disabled={cambiandoEstadoId === canal.id}
                              onClick={() => handleToggleActiva(canal)}
                              sx={{
                                textTransform: 'none',
                                fontWeight: 700,
                                fontSize: '11.5px',
                                borderRadius: '7px',
                                padding: '3px 10px',
                                ...(canal.activa === false
                                  ? { color: '#15803d', borderColor: '#86efac', backgroundColor: '#f0fdf4' }
                                  : { color: '#b91c1c', borderColor: '#fecaca', backgroundColor: '#fef2f2' })
                              }}
                            >
                              {cambiandoEstadoId === canal.id
                                ? 'Guardando...'
                                : canal.activa === false
                                  ? 'Activar'
                                  : 'Desactivar'}
                            </Button>
                          </div>
                        </td>
                      )}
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
              <details open style={{ marginTop: '4px', padding: '10px 12px', backgroundColor: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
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
                  <strong>Línea Institucional por Defecto (Despacho Central)</strong>: las cotizaciones de las
                  ejecutivas sin línea propia salen por aquí.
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

      {/* MODAL DE EDICIÓN TÉCNICA (SOLO TI) */}
      {isSuperAdmin && (
        <Dialog
          open={Boolean(canalEditando)}
          onClose={() => {
            if (!guardandoEdicion) setCanalEditando(null);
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
            ⚙️ Editar / Configurar Línea en Meta
          </DialogTitle>
          <DialogContent dividers>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {canalEditando && !esPhoneIdReal(canalEditando.phoneNumberId) && (
                <Alert severity="warning" sx={{ borderRadius: '8px', fontSize: '12.5px' }}>
                  Esta línea aún no tiene el Phone Number ID real de Meta. Captúralo para poder despachar
                  cotizaciones desde ella.
                </Alert>
              )}

              <TextField
                label="Alias de la Línea *"
                placeholder="Ej. ICAYS Cotizaciones Oficial"
                size="small"
                fullWidth
                value={formEdicion.aliasLinea}
                onChange={(e) => setFormEdicion({ ...formEdicion, aliasLinea: e.target.value })}
                disabled={guardandoEdicion}
              />

              <TextField
                label="Número Oficial *"
                placeholder="Ej. 4421234567 o 524421234567"
                helperText="10 dígitos o con lada de país 52."
                size="small"
                fullWidth
                value={formEdicion.numeroTelefono}
                onChange={(e) => setFormEdicion({ ...formEdicion, numeroTelefono: e.target.value })}
                disabled={guardandoEdicion}
                slotProps={{ htmlInput: { inputMode: 'numeric' } }}
              />

              <TextField
                label="Phone Number ID de Meta"
                placeholder="Ej. 1500177026510477"
                helperText="El ID que entrega Meta Business Manager para este número. Si lo dejas vacío se conserva el actual."
                size="small"
                fullWidth
                value={formEdicion.phoneNumberId || ''}
                onChange={(e) => setFormEdicion({ ...formEdicion, phoneNumberId: e.target.value })}
                disabled={guardandoEdicion}
                slotProps={{ htmlInput: { inputMode: 'numeric' } }}
              />

              <TextField
                label="WABA ID"
                placeholder="Ej. 109827364512398"
                helperText="WhatsApp Business Account ID (opcional)."
                size="small"
                fullWidth
                value={formEdicion.wabaId || ''}
                onChange={(e) => setFormEdicion({ ...formEdicion, wabaId: e.target.value })}
                disabled={guardandoEdicion}
                slotProps={{ htmlInput: { inputMode: 'numeric' } }}
              />

              <FormControlLabel
                control={
                  <Checkbox
                    checked={Boolean(formEdicion.esLineaDefault)}
                    onChange={(e) => setFormEdicion({ ...formEdicion, esLineaDefault: e.target.checked })}
                    color="primary"
                    disabled={guardandoEdicion}
                  />
                }
                label={
                  <span style={{ fontSize: '12.5px', color: '#334155' }}>
                    <strong>Línea Institucional por Defecto (Despacho Central)</strong>
                  </span>
                }
              />
              {formEdicion.esLineaDefault && !canalEditando?.esLineaDefault && (
                <div style={{ fontSize: '12px', color: '#92400e', marginTop: '-6px' }}>
                  La línea default actual dejará de serlo: solo puede haber una Línea Institucional.
                </div>
              )}
              {canalEditando?.activa === false && formEdicion.esLineaDefault && (
                <div style={{ fontSize: '12px', color: '#b91c1c' }}>
                  Esta línea está inactiva: actívala para que las cotizaciones salgan por ella.
                </div>
              )}
            </div>
          </DialogContent>
          <DialogActions style={{ padding: '14px 18px' }}>
            <Button
              onClick={() => setCanalEditando(null)}
              disabled={guardandoEdicion}
              sx={{ textTransform: 'none', color: '#64748b', fontWeight: 600 }}
            >
              Cancelar
            </Button>
            <Button
              variant="contained"
              onClick={handleGuardarEdicion}
              disabled={guardandoEdicion}
              sx={{
                backgroundColor: '#0284c7',
                textTransform: 'none',
                fontWeight: 700,
                borderRadius: '8px',
                '&:hover': { backgroundColor: '#0369a1' }
              }}
            >
              {guardandoEdicion ? 'Guardando...' : 'Guardar Configuración'}
            </Button>
          </DialogActions>
        </Dialog>
      )}

      {/* CONFIRMACIÓN PARA DESACTIVAR (SOLO TI) */}
      {isSuperAdmin && (
        <Dialog
          open={Boolean(canalPorDesactivar)}
          onClose={() => {
            if (cambiandoEstadoId === null) setCanalPorDesactivar(null);
          }}
          maxWidth="xs"
          fullWidth
          slotProps={{
            paper: {
              sx: { borderRadius: '12px', padding: '4px' }
            }
          }}
        >
          <DialogTitle sx={{ fontWeight: 800, color: '#0f172a', fontSize: '16px' }}>
            ¿Desactivar la línea "{canalPorDesactivar?.aliasLinea}"?
          </DialogTitle>
          <DialogContent dividers>
            <div style={{ fontSize: '13px', color: '#334155', lineHeight: 1.5 }}>
              {canalPorDesactivar?.esLineaDefault
                ? 'Es la Línea Institucional por Defecto. Mientras esté desactivada, las cotizaciones de las ejecutivas sin línea propia no se podrán enviar por WhatsApp.'
                : 'Las cotizaciones dejarán de salir por esta línea; las de su titular usarán la Línea Institucional por Defecto.'}
            </div>
          </DialogContent>
          <DialogActions style={{ padding: '14px 18px' }}>
            <Button
              onClick={() => setCanalPorDesactivar(null)}
              disabled={cambiandoEstadoId !== null}
              sx={{ textTransform: 'none', color: '#64748b', fontWeight: 600 }}
            >
              Cancelar
            </Button>
            <Button
              variant="contained"
              color="error"
              onClick={() => canalPorDesactivar && cambiarEstadoCanal(canalPorDesactivar)}
              disabled={cambiandoEstadoId !== null}
              sx={{ textTransform: 'none', fontWeight: 700, borderRadius: '8px' }}
            >
              {cambiandoEstadoId !== null ? 'Desactivando...' : 'Desactivar línea'}
            </Button>
          </DialogActions>
        </Dialog>
      )}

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
