import { useState, useMemo } from 'react';
import Button from '@mui/material/Button';
import SvgIcon from '@mui/material/SvgIcon';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogActions from '@mui/material/DialogActions';
import TextField from '@mui/material/TextField';
import MenuItem from '@mui/material/MenuItem';
import Snackbar from '@mui/material/Snackbar';
import Alert from '@mui/material/Alert';
import Tooltip from '@mui/material/Tooltip';
import type { SvgIconProps } from '@mui/material/SvgIcon';
import { supervisionService } from '../../services/supervisionService';
import type {
  EstatusDictamenSupervision,
  EstatusSupervision,
  UsuarioResumen
} from '../../services/supervisionService';

export interface CotizacionAutorizacionItem {
  id: string;
  folio?: string;
  ejecutiva?: UsuarioResumen | null;
  autorizadaPor?: UsuarioResumen | null;
  supervisadaPor?: UsuarioResumen | null;
  revisorAsignado?: UsuarioResumen | null;
  estatusSupervision?: EstatusSupervision | string | null;
  observacionesSupervision?: string | null;
  fechaSupervision?: string | null;
  cliente?: {
    id?: string;
    claveCliente?: string;
    razonSocial?: string;
    razon_social?: string;
    rfc?: string;
  } | null;
  clienteNombre?: string;
  modelo?: {
    folioModelo?: string;
    matriz?: string;
  } | null;
  matriz?: string;
  descuentoPorcentaje?: number | string;
  montoTotal?: number | string;
  fechaEmision?: string;
  fechaVigencia?: string;
  estatus?: string;
}

export interface CotizacionesStateProp {
  cotizaciones: CotizacionAutorizacionItem[];
  loading: boolean;
  error: string | null;
  loadCotizaciones: () => Promise<void> | void;
  autorizarORechazar: (id: string, aprobar: boolean) => Promise<unknown>;
}

export interface JefaCotizacionesAutorizacionProps {
  user?: UsuarioResumen | null;
  cotizacionesState: CotizacionesStateProp;
}

interface AccionModalState {
  cotizacion: CotizacionAutorizacionItem;
  aprobar: boolean;
}

interface ToastState {
  open: boolean;
  severity: 'success' | 'info' | 'warning' | 'error';
  message: string;
}

function CheckIcon(props: SvgIconProps) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 15 }}>
      <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" />
    </SvgIcon>
  );
}

function CloseIcon(props: SvgIconProps) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 15 }}>
      <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" />
    </SvgIcon>
  );
}

function ReviewDocIcon(props: SvgIconProps) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 15 }}>
      <path d="M14 2H6c-1.1 0-1.99.9-1.99 2L4 20c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8l-6-6zm-3.06 16L7.4 14.46l1.41-1.41 2.12 2.12 4.24-4.24 1.41 1.41L10.94 18zM13 9V3.5L18.5 9H13z" />
    </SvgIcon>
  );
}

const parseMonto = (val: number | string | undefined | null): number =>
  typeof val === 'number' ? val : parseFloat(String(val ?? 0)) || 0;

const SUPERVISION_BADGE_MAP: Record<
  EstatusSupervision,
  { label: string; bg: string; color: string; border: string }
> = {
  PENDIENTE_REVISION: {
    label: 'PENDIENTE REVISIÓN',
    bg: '#f1f5f9',
    color: '#475569',
    border: '#cbd5e1'
  },
  EN_REVISION: {
    label: 'EN REVISIÓN',
    bg: '#e0f2fe',
    color: '#0369a1',
    border: '#7dd3fc'
  },
  APROBADA: {
    label: 'APROBADA',
    bg: '#dcfce7',
    color: '#15803d',
    border: '#86efac'
  },
  CON_OBSERVACIONES: {
    label: 'CON OBSERVACIONES',
    bg: '#fef3c7',
    color: '#b45309',
    border: '#fcd34d'
  }
};

/**
 * Bandeja de Autorización de Cotizaciones (Firma 2) para la Jefa de Ventas.
 * Incluye columna de Revisión Cruzada (ISO/IEC 17025) previa a la autorización oficial.
 */
export default function JefaCotizacionesAutorizacion({
  user = null,
  cotizacionesState
}: JefaCotizacionesAutorizacionProps) {
  const {
    cotizaciones = [],
    loading,
    error,
    loadCotizaciones,
    autorizarORechazar
  } = cotizacionesState;

  const [busqueda, setBusqueda] = useState<string>('');
  const [filtroEstatus, setFiltroEstatus] = useState<string>('TODOS');
  const [filtroEjecutiva, setFiltroEjecutiva] = useState<string>('TODAS');

  const [accionModal, setAccionModal] = useState<AccionModalState | null>(null);
  const [procesando, setProcesando] = useState<boolean>(false);

  // Estado del diálogo de Revisión Cruzada (dictamen ISO/IEC 17025)
  const [cotizacionRevisar, setCotizacionRevisar] = useState<CotizacionAutorizacionItem | null>(null);
  const [dictamenEstatus, setDictamenEstatus] = useState<EstatusDictamenSupervision>('APROBADA');
  const [dictamenObservaciones, setDictamenObservaciones] = useState<string>('');
  const [errorDictamen, setErrorDictamen] = useState<string | null>(null);
  const [guardandoDictamen, setGuardandoDictamen] = useState<boolean>(false);

  const [toast, setToast] = useState<ToastState>({
    open: false,
    severity: 'success',
    message: ''
  });

  const esAutorPropio = (c: CotizacionAutorizacionItem): boolean => {
    if (!user || !c.ejecutiva) return false;
    if (user.id !== undefined && c.ejecutiva.id !== undefined && String(user.id) === String(c.ejecutiva.id)) {
      return true;
    }
    if (user.email && c.ejecutiva.email && user.email.trim().toLowerCase() === c.ejecutiva.email.trim().toLowerCase()) {
      return true;
    }
    return false;
  };

  const getEjecutivaNombre = (u?: UsuarioResumen | null): string => {
    if (!u) return 'Sin asignar';
    return `${u.nombre || ''} ${u.apellido || ''}`.trim() || u.email || 'Sin asignar';
  };

  const getClienteNombre = (c: CotizacionAutorizacionItem): string =>
    c.cliente?.razonSocial ||
    c.cliente?.razon_social ||
    c.cliente?.rfc ||
    c.clienteNombre ||
    'Sin Cliente';

  const ejecutivasDisponibles = useMemo<string[]>(() => {
    const set = new Set<string>();
    cotizaciones.forEach((c) => set.add(getEjecutivaNombre(c.ejecutiva)));
    return Array.from(set).sort();
  }, [cotizaciones]);

  const filtradas = useMemo(() => {
    const q = busqueda.toLowerCase().trim();
    return cotizaciones.filter((c) => {
      const folio = (c.folio || '').toLowerCase();
      const clienteNom = getClienteNombre(c).toLowerCase();
      const ejNombre = getEjecutivaNombre(c.ejecutiva);
      const modeloFolio = (c.modelo?.folioModelo || '').toLowerCase();
      const estatus = (c.estatus || 'PENDIENTE').toUpperCase();

      const matchTexto =
        !q ||
        folio.includes(q) ||
        clienteNom.includes(q) ||
        ejNombre.toLowerCase().includes(q) ||
        modeloFolio.includes(q);

      const matchEstatus = filtroEstatus === 'TODOS' || estatus === filtroEstatus;
      const matchEjecutiva = filtroEjecutiva === 'TODAS' || ejNombre === filtroEjecutiva;

      return matchTexto && matchEstatus && matchEjecutiva;
    });
  }, [cotizaciones, busqueda, filtroEstatus, filtroEjecutiva]);

  const pendientesCount = useMemo(
    () => cotizaciones.filter((c) => (c.estatus || '').toUpperCase() === 'PENDIENTE').length,
    [cotizaciones]
  );

  const handleConfirmarAutorizacion = async () => {
    if (!accionModal) return;
    const { cotizacion, aprobar } = accionModal;
    try {
      setProcesando(true);
      await autorizarORechazar(cotizacion.id, aprobar);
      setToast({
        open: true,
        severity: aprobar ? 'success' : 'info',
        message: `Cotización ${cotizacion.folio || ''} ${aprobar ? 'aprobada (Firma 2)' : 'rechazada'} correctamente.`
      });
      setAccionModal(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudo procesar la autorización.';
      setToast({
        open: true,
        severity: 'error',
        message: msg
      });
    } finally {
      setProcesando(false);
    }
  };

  const handleAbrirRevision = (c: CotizacionAutorizacionItem) => {
    setCotizacionRevisar(c);
    const estActual = (c.estatusSupervision || 'PENDIENTE_REVISION').toUpperCase();
    setDictamenEstatus(
      estActual === 'CON_OBSERVACIONES' || estActual === 'EN_REVISION' || estActual === 'APROBADA'
        ? (estActual as EstatusDictamenSupervision)
        : 'APROBADA'
    );
    setDictamenObservaciones(c.observacionesSupervision || '');
    setErrorDictamen(null);
  };

  const handleGuardarDictamen = async () => {
    if (!cotizacionRevisar) return;
    if (dictamenEstatus === 'CON_OBSERVACIONES' && !dictamenObservaciones.trim()) {
      setErrorDictamen('Cuando el dictamen es CON OBSERVACIONES debes detallar los hallazgos.');
      return;
    }

    try {
      setGuardandoDictamen(true);
      setErrorDictamen(null);
      const actualizada = await supervisionService.dictaminarSupervision(cotizacionRevisar.id, {
        estatusSupervision: dictamenEstatus,
        observaciones: dictamenObservaciones.trim() || undefined
      });
      await loadCotizaciones();
      setToast({
        open: true,
        severity: dictamenEstatus === 'CON_OBSERVACIONES' ? 'warning' : 'success',
        message: `Dictamen "${SUPERVISION_BADGE_MAP[dictamenEstatus].label}" registrado en ${actualizada.folio}.`
      });
      setCotizacionRevisar(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudo registrar el dictamen.';
      setErrorDictamen(msg);
    } finally {
      setGuardandoDictamen(false);
    }
  };

  const formatearFechaCorta = (iso?: string | null): string => {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleDateString('es-MX', { day: '2-digit', month: '2-digit', year: 'numeric' });
  };

  const renderCeldaRevisionCruzada = (c: CotizacionAutorizacionItem) => {
    const rawEst = ((c.estatusSupervision || 'PENDIENTE_REVISION').toUpperCase() as EstatusSupervision);
    const cfg = SUPERVISION_BADGE_MAP[rawEst] || SUPERVISION_BADGE_MAP.PENDIENTE_REVISION;
    const fechaTxt = formatearFechaCorta(c.fechaSupervision);
    const revisor = c.supervisadaPor
      ? `Revisó: ${getEjecutivaNombre(c.supervisadaPor)}${fechaTxt ? ` (${fechaTxt})` : ''}`
      : c.revisorAsignado
        ? `Asignada a: ${getEjecutivaNombre(c.revisorAsignado)} (Pendiente)`
        : 'Sin dictamen aún (Pendiente)';

    const tooltipTxt = c.observacionesSupervision
      ? `${revisor} — Obs.: ${c.observacionesSupervision}`
      : revisor;

    return (
      <Tooltip title={tooltipTxt} arrow>
        <div style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'center', gap: '2px', cursor: 'help' }}>
          <span
            style={{
              display: 'inline-block',
              padding: '2px 8px',
              borderRadius: '999px',
              fontSize: '10px',
              fontWeight: 800,
              backgroundColor: cfg.bg,
              color: cfg.color,
              border: `1px solid ${cfg.border}`,
              whiteSpace: 'nowrap'
            }}
          >
            {cfg.label}
          </span>
          {c.supervisadaPor ? (
            <>
              <span style={{ fontSize: '10.5px', color: '#334155', fontWeight: 600, whiteSpace: 'nowrap' }}>
                {getEjecutivaNombre(c.supervisadaPor)}
              </span>
              {fechaTxt && (
                <span style={{ fontSize: '10px', color: '#64748b', whiteSpace: 'nowrap' }}>
                  {fechaTxt}
                </span>
              )}
            </>
          ) : c.revisorAsignado ? (
            <span style={{ fontSize: '10.5px', color: '#0369a1', fontWeight: 600, whiteSpace: 'nowrap' }}>
              {getEjecutivaNombre(c.revisorAsignado)} · Pendiente
            </span>
          ) : (
            <span style={{ fontSize: '10.5px', color: '#94a3b8' }}>Pendiente</span>
          )}
        </div>
      </Tooltip>
    );
  };

  return (
    <div className="cotizaciones-container">
      <header className="cotizaciones-header">
        <div className="cotizaciones-titulo">
          <h2>Autorización de Cotizaciones</h2>
          <p className="cotizaciones-subtitulo">
            Validación comercial, verificación de revisión cruzada (ISO/IEC 17025) y autorización oficial de propuestas
          </p>
        </div>

        <Button
          variant={filtroEstatus === 'PENDIENTE' ? 'contained' : 'outlined'}
          size="small"
          onClick={() =>
            setFiltroEstatus((prev) => (prev === 'PENDIENTE' ? 'TODOS' : 'PENDIENTE'))
          }
          sx={{
            textTransform: 'none',
            fontWeight: 600,
            borderRadius: '8px',
            ...(filtroEstatus === 'PENDIENTE'
              ? { backgroundColor: '#b45309', '&:hover': { backgroundColor: '#92400e' } }
              : { borderColor: '#d97706', color: '#b45309' })
          }}
        >
          {filtroEstatus === 'PENDIENTE'
            ? 'Mostrando Pendientes (Ver todas)'
            : `Filtrar Pendientes (${pendientesCount})`}
        </Button>
      </header>

      <div className="core-panel-card">
        <div className="core-panel-toolbar">
          <div className="core-toolbar-filters">
            <input
              type="text"
              placeholder="Buscar por folio, cliente, ejecutiva o modelo..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="core-search-input"
              style={{ minWidth: '300px' }}
            />
            <select
              value={filtroEstatus}
              onChange={(e) => setFiltroEstatus(e.target.value)}
              className="core-select-filter"
            >
              <option value="TODOS">Todos los estatus</option>
              <option value="PENDIENTE">Pendientes de Autorizar</option>
              <option value="APROBADA">Aprobadas</option>
              <option value="RECHAZADA">Rechazadas</option>
              <option value="BORRADOR">Borradores</option>
              <option value="VENCIDA">Vencidas</option>
            </select>
            <select
              value={filtroEjecutiva}
              onChange={(e) => setFiltroEjecutiva(e.target.value)}
              className="core-select-filter"
            >
              <option value="TODAS">Todas las ejecutivas</option>
              {ejecutivasDisponibles.map((ej) => (
                <option key={ej} value={ej}>
                  {ej}
                </option>
              ))}
            </select>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            {error && (
              <Button size="small" variant="outlined" color="error" onClick={() => void loadCotizaciones()}>
                Reintentar
              </Button>
            )}
            <span style={{ fontSize: '12.5px', color: '#64748b', fontWeight: 600 }}>
              {loading ? 'Cargando...' : `${filtradas.length} cotizaciones`}
            </span>
          </div>
        </div>

        <div className="core-table-wrap">
          <table className="core-table">
            <thead>
              <tr>
                <th>Folio</th>
                <th>Elaboró</th>
                <th>Cliente</th>
                <th>Modelo / Matriz</th>
                <th style={{ textAlign: 'center' }}>Desc. %</th>
                <th>Monto Total (MXN)</th>
                <th>Emisión / Vigencia</th>
                <th style={{ textAlign: 'center' }}>Revisión Cruzada (ISO 17025)</th>
                <th style={{ textAlign: 'center' }}>Estatus</th>
                <th>Autorizó</th>
                <th style={{ textAlign: 'center' }}>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {loading && cotizaciones.length === 0 ? (
                <tr>
                  <td colSpan={11} style={{ textAlign: 'center', padding: '36px', color: '#64748b' }}>
                    Cargando cotizaciones globales...
                  </td>
                </tr>
              ) : filtradas.length === 0 ? (
                <tr>
                  <td colSpan={11} style={{ textAlign: 'center', padding: '36px', color: '#64748b' }}>
                    No hay cotizaciones que coincidan con los filtros seleccionados.
                  </td>
                </tr>
              ) : (
                filtradas.map((c) => {
                  const est = (c.estatus || 'PENDIENTE').toUpperCase();
                  const puedeAutorizar = est === 'PENDIENTE' || est === 'BORRADOR';
                  const matriz = (c.modelo?.matriz || c.matriz || 'AGUAS').toUpperCase();

                  return (
                    <tr key={c.id}>
                      <td style={{ fontWeight: 800, color: '#0284c7', whiteSpace: 'nowrap' }}>
                        {c.folio}
                      </td>
                      <td style={{ fontWeight: 600, color: '#0369a1', fontSize: '12.5px' }}>
                        {getEjecutivaNombre(c.ejecutiva)}
                      </td>
                      <td>
                        <div style={{ fontWeight: 700, color: '#0f172a' }}>{getClienteNombre(c)}</div>
                        <div style={{ fontSize: '11px', color: '#64748b' }}>
                          {c.cliente?.claveCliente || '—'}
                        </div>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600, color: '#334155', fontSize: '12.5px' }}>
                          {c.modelo?.folioModelo || '—'}
                        </div>
                        <span className={`matriz-badge ${matriz.toLowerCase()}`}>{matriz}</span>
                      </td>
                      <td style={{ textAlign: 'center', fontWeight: 600 }}>
                        {Number(c.descuentoPorcentaje || 0)}%
                      </td>
                      <td style={{ fontWeight: 800, color: '#0f172a', whiteSpace: 'nowrap' }}>
                        ${parseMonto(c.montoTotal).toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                      </td>
                      <td style={{ fontSize: '12px', color: '#64748b', whiteSpace: 'nowrap' }}>
                        <div>{c.fechaEmision || '—'}</div>
                        <div>Vig: {c.fechaVigencia || '—'}</div>
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        {renderCeldaRevisionCruzada(c)}
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <span className={`status-cot ${est.toLowerCase()}`}>{est}</span>
                      </td>
                      <td style={{ fontSize: '12.5px', color: '#475569' }}>
                        {c.autorizadaPor ? getEjecutivaNombre(c.autorizadaPor) : '—'}
                      </td>
                      <td style={{ textAlign: 'center', whiteSpace: 'nowrap' }}>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                          {(() => {
                            const propia = esAutorPropio(c);
                            return (
                              <Tooltip
                                title={
                                  propia
                                    ? 'Candado ISO/IEC 17025: no puedes revisar una cotización elaborada por ti'
                                    : 'Emitir dictamen de revisión cruzada (ISO/IEC 17025)'
                                }
                                arrow
                              >
                                <span>
                                  <Button
                                    size="small"
                                    variant="outlined"
                                    disabled={propia}
                                    startIcon={<ReviewDocIcon />}
                                    onClick={() => handleAbrirRevision(c)}
                                    sx={{
                                      textTransform: 'none',
                                      fontWeight: 600,
                                      fontSize: '11.5px',
                                      py: 0.3,
                                      px: 1,
                                      borderRadius: '6px',
                                      color: '#0f2a4a',
                                      borderColor: '#cbd5e1',
                                      '&:hover': { borderColor: '#0284c7', color: '#0284c7', backgroundColor: '#f0f9ff' }
                                    }}
                                  >
                                    Revisar
                                  </Button>
                                </span>
                              </Tooltip>
                            );
                          })()}

                          {puedeAutorizar ? (
                            <>
                              <Button
                                size="small"
                                variant="contained"
                                startIcon={<CheckIcon />}
                                onClick={() => setAccionModal({ cotizacion: c, aprobar: true })}
                                sx={{
                                  backgroundColor: '#16a34a',
                                  textTransform: 'none',
                                  fontWeight: 600,
                                  fontSize: '11.5px',
                                  py: 0.3,
                                  px: 1.1,
                                  borderRadius: '6px',
                                  boxShadow: 'none',
                                  '&:hover': { backgroundColor: '#15803d' }
                                }}
                              >
                                Aprobar
                              </Button>
                              <Button
                                size="small"
                                variant="outlined"
                                color="error"
                                startIcon={<CloseIcon />}
                                onClick={() => setAccionModal({ cotizacion: c, aprobar: false })}
                                sx={{
                                  textTransform: 'none',
                                  fontWeight: 600,
                                  fontSize: '11.5px',
                                  py: 0.3,
                                  px: 1.1,
                                  borderRadius: '6px'
                                }}
                              >
                                Rechazar
                              </Button>
                            </>
                          ) : (
                            <span style={{ fontSize: '11.5px', color: '#94a3b8' }}>Procesada</span>
                          )}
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

      {/* Diálogo de Confirmación de Autorización */}
      <Dialog
        open={Boolean(accionModal)}
        onClose={() => !procesando && setAccionModal(null)}
        maxWidth="xs"
        fullWidth
        slotProps={{ paper: { sx: { borderRadius: '14px', p: 0.5 } } }}
      >
        <DialogTitle sx={{ fontWeight: 800, color: '#0f172a', fontSize: '17px' }}>
          {accionModal?.aprobar ? '¿Autorizar cotización comercial?' : '¿Rechazar cotización?'}
        </DialogTitle>
        <DialogContent>
          <DialogContentText sx={{ fontSize: '13.5px', color: '#475569' }}>
            {accionModal && (
              <>
                Estás por <strong>{accionModal.aprobar ? 'aprobar' : 'rechazar'}</strong> la cotización{' '}
                <strong>{accionModal.cotizacion.folio}</strong> de{' '}
                <strong>{getClienteNombre(accionModal.cotizacion)}</strong> por{' '}
                <strong>
                  ${parseMonto(accionModal.cotizacion.montoTotal).toLocaleString('es-MX', {
                    minimumFractionDigits: 2
                  })}{' '}
                  MXN
                </strong>
                .
              </>
            )}
          </DialogContentText>

          {accionModal?.aprobar &&
            (accionModal.cotizacion.estatusSupervision || 'PENDIENTE_REVISION').toUpperCase() !==
              'APROBADA' && (
              <Alert severity="warning" sx={{ mt: 1.5, fontSize: '12px', borderRadius: '8px' }}>
                <strong>Aviso ISO 17025:</strong> Esta cotización tiene estatus de revisión cruzada{' '}
                <strong>
                  {(accionModal.cotizacion.estatusSupervision || 'PENDIENTE_REVISION').toUpperCase()}
                </strong>
                {accionModal.cotizacion.observacionesSupervision
                  ? ` (${accionModal.cotizacion.observacionesSupervision})`
                  : ''}
                .
              </Alert>
            )}

          {accionModal?.aprobar && user?.tieneFirmaRegistrada === false && (
            <Alert severity="info" sx={{ mt: 1.5, fontSize: '12px', borderRadius: '8px' }}>
              Tu firma no está registrada: el PDF autorizado saldrá solo con tu nombre. Regístrala en <strong>Mi firma</strong>.
            </Alert>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button
            onClick={() => setAccionModal(null)}
            disabled={procesando}
            sx={{ textTransform: 'none', color: '#64748b', fontWeight: 600 }}
          >
            Cancelar
          </Button>
          <Button
            variant="contained"
            disabled={procesando}
            onClick={() => void handleConfirmarAutorizacion()}
            color={accionModal?.aprobar ? 'success' : 'error'}
            sx={{ textTransform: 'none', fontWeight: 700, borderRadius: '8px' }}
          >
            {procesando
              ? 'Procesando...'
              : accionModal?.aprobar
                ? 'Confirmar Aprobación'
                : 'Confirmar Rechazo'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Diálogo de Dictamen de Revisión Cruzada (ISO/IEC 17025) */}
      <Dialog
        open={Boolean(cotizacionRevisar)}
        onClose={() => !guardandoDictamen && setCotizacionRevisar(null)}
        maxWidth="sm"
        fullWidth
        slotProps={{ paper: { sx: { borderRadius: '14px' } } }}
      >
        <DialogTitle sx={{ fontWeight: 800, color: '#0f2a4a', fontSize: '16px', pb: 1 }}>
          Revisión Cruzada ISO/IEC 17025 — {cotizacionRevisar?.folio}
        </DialogTitle>
        <DialogContent dividers sx={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {cotizacionRevisar && (
            <>
              <div
                style={{
                  backgroundColor: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: '8px',
                  padding: '10px 12px',
                  fontSize: '12px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '4px'
                }}
              >
                <div>
                  <strong>Cliente:</strong> {getClienteNombre(cotizacionRevisar)}
                </div>
                <div>
                  <strong>Elaboró:</strong> {getEjecutivaNombre(cotizacionRevisar.ejecutiva)} ·{' '}
                  <strong>Total:</strong> $
                  {parseMonto(cotizacionRevisar.montoTotal).toLocaleString('es-MX', {
                    minimumFractionDigits: 2
                  })}{' '}
                  MXN
                </div>
              </div>

              {errorDictamen && (
                <Alert severity="error" sx={{ borderRadius: '8px', fontSize: '12px' }}>
                  {errorDictamen}
                </Alert>
              )}

              <TextField
                select
                size="small"
                fullWidth
                label="Dictamen de Supervisión *"
                value={dictamenEstatus}
                onChange={(e) => {
                  setDictamenEstatus(e.target.value as EstatusDictamenSupervision);
                  setErrorDictamen(null);
                }}
              >
                <MenuItem value="EN_REVISION">EN REVISIÓN (Revisión técnica en curso)</MenuItem>
                <MenuItem value="APROBADA">APROBADA (Alcance, precios y normas correctos)</MenuItem>
                <MenuItem value="CON_OBSERVACIONES">
                  CON OBSERVACIONES (Requiere corrección de la ejecutiva)
                </MenuItem>
              </TextField>

              <TextField
                label={
                  dictamenEstatus === 'CON_OBSERVACIONES'
                    ? 'Observaciones Técnicas / Comerciales (Obligatorio) *'
                    : 'Comentarios u Observaciones de Revisión (Opcional)'
                }
                placeholder="Detalla hallazgos en normas, puntos de muestreo, descuentos o notas..."
                multiline
                rows={3}
                size="small"
                fullWidth
                value={dictamenObservaciones}
                onChange={(e) => setDictamenObservaciones(e.target.value)}
              />
            </>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 1.5 }}>
          <Button
            onClick={() => setCotizacionRevisar(null)}
            disabled={guardandoDictamen}
            sx={{ textTransform: 'none', color: '#64748b', fontWeight: 600 }}
          >
            Cancelar
          </Button>
          <Button
            variant="contained"
            disabled={guardandoDictamen}
            onClick={() => void handleGuardarDictamen()}
            sx={{
              textTransform: 'none',
              fontWeight: 700,
              borderRadius: '8px',
              backgroundColor:
                dictamenEstatus === 'CON_OBSERVACIONES'
                  ? '#d97706'
                  : dictamenEstatus === 'APROBADA'
                    ? '#16a34a'
                    : '#0284c7'
            }}
          >
            {guardandoDictamen ? 'Guardando...' : 'Guardar Dictamen'}
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={toast.open}
        autoHideDuration={5000}
        onClose={() => setToast((prev) => ({ ...prev, open: false }))}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        <Alert
          onClose={() => setToast((prev) => ({ ...prev, open: false }))}
          severity={toast.severity}
          variant="filled"
          sx={{ width: '100%' }}
        >
          {toast.message}
        </Alert>
      </Snackbar>
    </div>
  );
}
