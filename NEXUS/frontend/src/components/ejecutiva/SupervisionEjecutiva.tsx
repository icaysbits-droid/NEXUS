import { useState, useEffect, useMemo, useCallback } from 'react';
import EjecutivaNav from './EjecutivaNav';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import TextField from '@mui/material/TextField';
import MenuItem from '@mui/material/MenuItem';
import Tooltip from '@mui/material/Tooltip';
import Alert from '@mui/material/Alert';
import Snackbar from '@mui/material/Snackbar';
import CircularProgress from '@mui/material/CircularProgress';
import SvgIcon from '@mui/material/SvgIcon';
import type { SvgIconProps } from '@mui/material/SvgIcon';
import { supervisionService } from '../../services/supervisionService';
import { formatearFecha } from '../../services/fechaService';
import { HttpError } from '../../services/sesionService';
import {
  bandejasDisponibles,
  clasificarBandeja,
  contarPorBandeja,
  esDictamenCerrado,
  ETIQUETAS_BANDEJA,
  filtrarPorBandeja,
  publicarConteos,
  seleccionarBandeja,
  useBandejaSupervision
} from '../../services/supervisionBandejaService';
import type { BandejaSupervision } from '../../services/supervisionBandejaService';
import TextoRecortado from '../comun/TextoRecortado';
import type {
  CotizacionSupervision,
  EstatusDictamenSupervision,
  EstatusSupervision,
  SupervisionAsignacion,
  UsuarioResumen
} from '../../services/supervisionService';
import '../../css/EjecutivaDashboard.css';
import '../../css/clientes_eject.css';
import '../../css/ListaGeneral.css';
import '../../css/core_control.css';
import '../../css/Cotizaciones.css';
import '../../css/SupervisionBandejas.css';

export interface UsuarioSesionSupervision {
  id?: number | string;
  nombre?: string;
  apellido?: string;
  email?: string;
  role?: string;
  roles?: string;
  superUsuario?: boolean;
  tieneFirmaRegistrada?: boolean;
  rol?: {
    id?: number;
    nombre?: string;
  } | null;
}

export interface SupervisionEjecutivaProps {
  user?: UsuarioSesionSupervision | null;
  onLogout?: () => void;
  activeTab?: string;
  setActiveTab?: (tab: string) => void;
  embedded?: boolean;
}

interface ToastState {
  open: boolean;
  severity: 'success' | 'error' | 'info' | 'warning';
  message: string;
}

function ShieldCheckIcon(props: SvgIconProps) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 16 }}>
      <path
        d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <polyline
        points="9 12 11 14 15 10"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </SvgIcon>
  );
}

function StampIcon(props: SvgIconProps) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 15 }}>
      <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" />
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

const ESTATUS_SUPERVISION_CONFIG: Record<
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
    label: 'REVISADA',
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

const formatNombre = (u?: UsuarioResumen | null): string => {
  if (!u) return '—';
  return `${u.nombre || ''} ${u.apellido || ''}`.trim() || u.email || '—';
};

const parseMonto = (val: number | string | undefined | null): number =>
  typeof val === 'number' ? val : parseFloat(String(val ?? 0)) || 0;

// Estatus comerciales en los que la Jefa de Ventas todavía puede autorizar o rechazar (Firma 2)
const ESTATUS_AUTORIZABLES = ['PENDIENTE', 'BORRADOR'];

const MOTIVO_NO_AUTORIZABLE: Record<string, string> = {
  APROBADA: 'Esta cotización ya fue autorizada',
  RECHAZADA: 'Esta cotización fue rechazada',
  VENCIDA: 'Esta cotización está vencida'
};

const MENSAJES_VACIO_BANDEJA: Record<BandejaSupervision, string> = {
  POR_REVISAR: 'No hay cotizaciones por revisar.',
  POR_AUTORIZAR: 'No hay cotizaciones por autorizar.',
  COMPLETAS: 'No hay cotizaciones completas.'
};

const CODIGO_DICTAMEN_CERRADO = 'DICTAMEN_CERRADO';

const esErrorDictamenCerrado = (err: unknown): boolean =>
  err instanceof HttpError && err.code === CODIGO_DICTAMEN_CERRADO;

// Texto del toast cuando una acción mueve la cotización de bandeja
const textoCambioBandeja = (
  nueva: BandejaSupervision | null,
  actual: BandejaSupervision,
  puedeAutorizar: boolean
): string => {
  if (nueva === null) return ' Ya no aparece en Supervisión; puedes consultarla en Cotizaciones.';
  if (nueva === 'POR_AUTORIZAR' && !puedeAutorizar) {
    return ' Queda en espera de que la Jefa de Ventas la autorice.';
  }
  return nueva !== actual ? ` Pasó a ${ETIQUETAS_BANDEJA[nueva]}.` : '';
};

export default function SupervisionEjecutiva({
  user = null,
  onLogout,
  activeTab = 'supervision',
  setActiveTab,
  embedded = false
}: SupervisionEjecutivaProps) {
  const esJefaOAdmin = useMemo(() => {
    if (embedded) return true;
    if (user?.superUsuario) return true;
    const rolRaw = (
      user?.rol?.nombre ||
      user?.role ||
      user?.roles ||
      ''
    ).toUpperCase();
    return (
      rolRaw.includes('JEFA_VENTAS') ||
      rolRaw.includes('SUPER_ADMIN') ||
      rolRaw === 'ADMIN' ||
      rolRaw === 'ROLE_ADMIN'
    );
  }, [embedded, user]);

  const [cotizaciones, setCotizaciones] = useState<CotizacionSupervision[]>([]);
  const [misAsignaciones, setMisAsignaciones] = useState<SupervisionAsignacion[]>([]);
  const [catalogoEjecutivas, setCatalogoEjecutivas] = useState<UsuarioResumen[]>([]);

  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [cargaExitosa, setCargaExitosa] = useState<boolean>(false);

  const [search, setSearch] = useState<string>('');

  // La bandeja se elige desde el menú lateral (NavSupervisionDesplegable) y vive en un estado compartido.
  // La ejecutiva solo revisa: nunca entra a "Por autorizar" (Firma 2 exclusiva de la Jefa).
  const bandejaSeleccionada = useBandejaSupervision();
  const bandejaInicial: BandejaSupervision = esJefaOAdmin ? 'POR_AUTORIZAR' : 'POR_REVISAR';
  const bandejaPermitida =
    bandejaSeleccionada !== null && bandejasDisponibles(esJefaOAdmin).includes(bandejaSeleccionada);
  const bandeja: BandejaSupervision = bandejaPermitida && bandejaSeleccionada ? bandejaSeleccionada : bandejaInicial;

  useEffect(() => {
    if (!bandejaPermitida) {
      seleccionarBandeja(bandejaInicial);
    }
  }, [bandejaPermitida, bandejaInicial]);

  // Autorización comercial (Firma 2) por Jefa de Ventas / Admin
  const [cotizacionAutorizar, setCotizacionAutorizar] = useState<CotizacionSupervision | null>(null);
  const [autorizando, setAutorizando] = useState<boolean>(false);
  const [errorAutorizacion, setErrorAutorizacion] = useState<string | null>(null);

  // Estado del Modal de Dictamen / Reasignación / Detalle
  const [cotizacionSeleccionada, setCotizacionSeleccionada] = useState<CotizacionSupervision | null>(null);
  const [dialogSoloLectura, setDialogSoloLectura] = useState<boolean>(false);
  const [dictamenEstatus, setDictamenEstatus] = useState<EstatusDictamenSupervision>('APROBADA');
  const [dictamenObservaciones, setDictamenObservaciones] = useState<string>('');
  const [errorDictamen, setErrorDictamen] = useState<string | null>(null);
  const [guardandoDictamen, setGuardandoDictamen] = useState<boolean>(false);

  const [revisorPuntualId, setRevisorPuntualId] = useState<string>('');
  const [guardandoRevisor, setGuardandoRevisor] = useState<boolean>(false);

  const [toast, setToast] = useState<ToastState>({
    open: false,
    severity: 'success',
    message: ''
  });

  const cargarDatosSupervision = useCallback(async (): Promise<CotizacionSupervision[] | null> => {
    try {
      setLoading(true);
      setError(null);

      const promesas: [
        Promise<CotizacionSupervision[]>,
        Promise<SupervisionAsignacion[]>,
        Promise<UsuarioResumen[]>
      ] = [
        supervisionService.listarSupervision({ excluirBorradores: true }),
        supervisionService.listarMisAsignaciones().catch(() => []),
        esJefaOAdmin
          ? supervisionService.listarEjecutivas().catch(() => [])
          : Promise.resolve([])
      ];

      const [listaCot, listaMisAsig, listaEjecutivas] = await Promise.all(promesas);
      const lista = Array.isArray(listaCot) ? listaCot : [];
      setCotizaciones(lista);
      setMisAsignaciones(Array.isArray(listaMisAsig) ? listaMisAsig : []);
      setCatalogoEjecutivas(Array.isArray(listaEjecutivas) ? listaEjecutivas : []);
      setCargaExitosa(true);
      return lista;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudieron cargar las cotizaciones por revisar.';
      setError(msg);
      return null;
    } finally {
      setLoading(false);
    }
  }, [esJefaOAdmin]);

  useEffect(() => {
    void cargarDatosSupervision();
  }, [cargarDatosSupervision]);

  // Totales por bandeja para el menú lateral: lista completa, sin el filtro del buscador
  useEffect(() => {
    if (cargaExitosa) {
      publicarConteos(contarPorBandeja(cotizaciones));
    }
  }, [cargaExitosa, cotizaciones]);

  const esAutorPropio = useCallback(
    (cot: CotizacionSupervision): boolean => {
      if (!user || !cot.ejecutiva) return false;
      if (user.id !== undefined && cot.ejecutiva.id !== undefined) {
        if (String(user.id) === String(cot.ejecutiva.id)) return true;
      }
      if (user.email && cot.ejecutiva.email) {
        if (user.email.trim().toLowerCase() === cot.ejecutiva.email.trim().toLowerCase()) {
          return true;
        }
      }
      return false;
    },
    [user]
  );

  const companerasSupervisadasNombres = useMemo(() => {
    return misAsignaciones
      .filter((a) => a.activa && a.ejecutivaRevisada)
      .map((a) => formatNombre(a.ejecutivaRevisada));
  }, [misAsignaciones]);

  const itemsBuscados = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return cotizaciones;

    return cotizaciones.filter((c) => {
      const folio = (c.folio || '').toLowerCase();
      const clienteNom = (c.cliente?.razonSocial || '').toLowerCase();
      const clienteClave = (c.cliente?.claveCliente || '').toLowerCase();
      const modFolio = (c.modelo?.folioModelo || '').toLowerCase();
      const modNorma = (c.modelo?.norma || '').toLowerCase();
      const elaboro = formatNombre(c.ejecutiva).toLowerCase();
      const reviso = formatNombre(c.supervisadaPor || c.revisorAsignado).toLowerCase();
      const autorizo = formatNombre(c.autorizadaPor).toLowerCase();

      return (
        folio.includes(q) ||
        clienteNom.includes(q) ||
        clienteClave.includes(q) ||
        modFolio.includes(q) ||
        modNorma.includes(q) ||
        elaboro.includes(q) ||
        reviso.includes(q) ||
        autorizo.includes(q)
      );
    });
  }, [cotizaciones, search]);

  const filteredItems = useMemo(
    () => filtrarPorBandeja(itemsBuscados, bandeja),
    [itemsBuscados, bandeja]
  );

  const handleAbrirDictamen = (cot: CotizacionSupervision, soloLectura = false) => {
    setCotizacionSeleccionada(cot);
    setDialogSoloLectura(soloLectura);
    const estActual = (cot.estatusSupervision || 'PENDIENTE_REVISION').toUpperCase();
    setDictamenEstatus(
      estActual === 'CON_OBSERVACIONES' || estActual === 'EN_REVISION' || estActual === 'APROBADA'
        ? (estActual as EstatusDictamenSupervision)
        : 'APROBADA'
    );
    setDictamenObservaciones(cot.observacionesSupervision || '');
    setRevisorPuntualId(cot.revisorAsignado?.id ? String(cot.revisorAsignado.id) : '');
    setErrorDictamen(null);
  };

  // El backend respondió 409 DICTAMEN_CERRADO (los datos en pantalla eran viejos): se recarga
  // la lista y el diálogo pasa a solo lectura con los datos frescos, conservando el mensaje.
  const manejarDictamenCerrado = async (cotizacionId: string) => {
    const lista = await cargarDatosSupervision();
    const fresca = lista?.find((item) => item.id === cotizacionId);
    if (fresca) {
      setCotizacionSeleccionada(fresca);
    }
    setDialogSoloLectura(true);
  };

  const handleGuardarDictamen = async () => {
    if (!cotizacionSeleccionada) return;

    if (dictamenEstatus === 'CON_OBSERVACIONES' && !dictamenObservaciones.trim()) {
      setErrorDictamen(
        'Cuando el dictamen es CON OBSERVACIONES, debes detallar las observaciones técnicas o comerciales.'
      );
      return;
    }

    try {
      setGuardandoDictamen(true);
      setErrorDictamen(null);
      const actualizada = await supervisionService.dictaminarSupervision(
        cotizacionSeleccionada.id,
        {
          estatusSupervision: dictamenEstatus,
          observaciones: dictamenObservaciones.trim() || undefined
        }
      );

      setCotizaciones((prev) =>
        prev.map((item) => (item.id === actualizada.id ? actualizada : item))
      );

      const destinoTexto = textoCambioBandeja(clasificarBandeja(actualizada), bandeja, esJefaOAdmin);

      setToast({
        open: true,
        severity: dictamenEstatus === 'CON_OBSERVACIONES' ? 'warning' : 'success',
        message: `Dictamen "${ESTATUS_SUPERVISION_CONFIG[dictamenEstatus].label}" registrado en ${actualizada.folio}.${destinoTexto}`
      });
      setCotizacionSeleccionada(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error al registrar el dictamen.';
      setErrorDictamen(msg);
      if (esErrorDictamenCerrado(err)) {
        await manejarDictamenCerrado(cotizacionSeleccionada.id);
      }
    } finally {
      setGuardandoDictamen(false);
    }
  };

  const handleGuardarRevisorPuntual = async () => {
    if (!cotizacionSeleccionada) return;
    try {
      setGuardandoRevisor(true);
      setErrorDictamen(null);
      const nuevoId = revisorPuntualId ? Number(revisorPuntualId) : null;
      const actualizada = await supervisionService.asignarSupervisorPuntual(
        cotizacionSeleccionada.id,
        nuevoId
      );

      setCotizacionSeleccionada(actualizada);
      setCotizaciones((prev) =>
        prev.map((item) => (item.id === actualizada.id ? actualizada : item))
      );

      setToast({
        open: true,
        severity: 'info',
        message: nuevoId
          ? `Revisora puntual asignada en ${actualizada.folio}.`
          : `Se restableció la regla general de matriz para ${actualizada.folio}.`
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudo reasignar la revisora.';
      setErrorDictamen(msg);
      if (esErrorDictamenCerrado(err)) {
        await manejarDictamenCerrado(cotizacionSeleccionada.id);
      }
    } finally {
      setGuardandoRevisor(false);
    }
  };

  const handleAbrirAutorizacion = (cot: CotizacionSupervision) => {
    setCotizacionAutorizar(cot);
    setErrorAutorizacion(null);
  };

  const handleAutorizar = async (aprobar: boolean) => {
    if (!cotizacionAutorizar) return;
    try {
      setAutorizando(true);
      setErrorAutorizacion(null);
      const actualizada = await supervisionService.autorizarCotizacion(cotizacionAutorizar.id, aprobar);

      setCotizaciones((prev) =>
        prev.map((item) => (item.id === actualizada.id ? actualizada : item))
      );

      const destinoTexto = textoCambioBandeja(clasificarBandeja(actualizada), bandeja, esJefaOAdmin);

      setToast({
        open: true,
        severity: aprobar ? 'success' : 'info',
        message: `Cotización ${actualizada.folio} ${aprobar ? 'autorizada (Firma 2)' : 'rechazada'} correctamente.${destinoTexto}`
      });
      setCotizacionAutorizar(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudo registrar la autorización.';
      setErrorAutorizacion(msg);
    } finally {
      setAutorizando(false);
    }
  };

  const renderBadgeSupervision = (estatusRaw?: string | null) => {
    const key = ((estatusRaw || 'PENDIENTE_REVISION').toUpperCase() as EstatusSupervision);
    const cfg = ESTATUS_SUPERVISION_CONFIG[key] || ESTATUS_SUPERVISION_CONFIG.PENDIENTE_REVISION;
    return (
      <span
        style={{
          display: 'inline-block',
          padding: '3px 9px',
          borderRadius: '999px',
          fontSize: '10.5px',
          fontWeight: 800,
          backgroundColor: cfg.bg,
          color: cfg.color,
          border: `1px solid ${cfg.border}`,
          whiteSpace: 'nowrap'
        }}
      >
        {cfg.label}
      </span>
    );
  };

  const contenido = (
    <div className="cotizaciones-container">
      {/* Encabezado homologado */}
      <header className="cotizaciones-header">
        <div className="cotizaciones-titulo">
          <h2>Supervisión — {ETIQUETAS_BANDEJA[bandeja]}</h2>
          <p className="cotizaciones-subtitulo">
            Revisión cruzada ISO/IEC 17025: control de calidad técnico-comercial entre pares con trazabilidad de Elaboración, Revisión y Autorización
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <Button
            size="small"
            variant="outlined"
            onClick={() => void cargarDatosSupervision()}
            disabled={loading}
            sx={{ textTransform: 'none', fontWeight: 600, borderRadius: '8px' }}
          >
            Actualizar
          </Button>
        </div>
      </header>

      {/* BANNER INFORMATIVO DE ASIGNACIONES PROPIAS (EJECUTIVAS) */}
      {/* La matriz de revisión cruzada se administra desde la pestaña Ejecutivas de la Jefa de Ventas */}
        <>
          {!esJefaOAdmin && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '12px',
                padding: '10px 16px',
                marginBottom: '14px',
                borderRadius: '10px',
                backgroundColor: companerasSupervisadasNombres.length > 0 ? '#f0f9ff' : '#f8fafc',
                border:
                  companerasSupervisadasNombres.length > 0
                    ? '1px solid #bae6fd'
                    : '1px solid #e2e8f0'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12.5px', color: '#0f172a' }}>
                <ShieldCheckIcon sx={{ color: '#0284c7', fontSize: 18 }} />
                {companerasSupervisadasNombres.length > 0 ? (
                  <span>
                    Actualmente revisas cotizaciones de:{' '}
                    <strong style={{ color: '#0369a1' }}>
                      {companerasSupervisadasNombres.join(', ')}
                    </strong>
                  </span>
                ) : (
                  <span style={{ color: '#64748b' }}>
                    Aún no tienes compañeras fijas asignadas en la matriz de revisión cruzada (solo verás cotizaciones donde te asignen puntualmente).
                  </span>
                )}
              </div>
            </div>
          )}

          {error && (
            <Alert severity="error" sx={{ mb: 2, borderRadius: '8px' }}>
              {error}
            </Alert>
          )}

          {/* TABLA PRINCIPAL DE SUPERVISIÓN ISO 17025 */}
          <div className="core-panel-card">
            <div className="core-panel-toolbar">
              <div className="core-toolbar-filters">
                <input
                  type="text"
                  placeholder="Buscar por folio, cliente, norma o responsable..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="core-search-input"
                  style={{ minWidth: '300px' }}
                />
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span style={{ fontSize: '12.5px', color: '#64748b', fontWeight: 600 }}>
                  {loading ? 'Cargando...' : `${filteredItems.length} cotizaciones en bandeja`}
                </span>
              </div>
            </div>

            <div className="core-table-wrap">
              <table className="core-table supervision-table">
                <colgroup><col className="supervision-col-folio" /><col className="supervision-col-cliente" /><col className="supervision-col-servicios" /><col className="supervision-col-responsable" /><col className="supervision-col-responsable" /><col className="supervision-col-responsable" /><col className="supervision-col-estatus" /><col className="supervision-col-accion" /></colgroup>
                <thead>
                  <tr>
                    <th>Folio / Fecha</th>
                    <th>Cliente</th>
                    <th>Servicios que lleva</th>
                    <th>Elaboró</th>
                    <th>Revisó</th>
                    <th>Autorizó</th>
                    <th style={{ textAlign: 'center' }}>Estatus Revisión</th>
                    <th style={{ textAlign: 'center' }}>Acción</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan={8} style={{ textAlign: 'center', padding: '36px', color: '#64748b' }}>
                        <CircularProgress size={20} sx={{ mr: 1, verticalAlign: 'middle' }} />
                        Consultando cotizaciones...
                      </td>
                    </tr>
                  ) : filteredItems.length === 0 ? (
                    <tr>
                      <td colSpan={8} style={{ textAlign: 'center', padding: '38px 24px', color: '#64748b' }}>
                        {cotizaciones.length === 0 && companerasSupervisadasNombres.length === 0 && !esJefaOAdmin && !search.trim()
                          ? 'No tienes cotizaciones asignadas para revisar en este momento.'
                          : search.trim()
                            ? 'No hay cotizaciones que coincidan con la búsqueda en esta bandeja.'
                            : MENSAJES_VACIO_BANDEJA[bandeja]}
                      </td>
                    </tr>
                  ) : (
                    filteredItems.map((cot) => {
                      const propia = esAutorPropio(cot);
                      const matriz = (cot.modelo?.matriz || cot.matriz || 'AGUAS').toUpperCase();
                      const monto = parseMonto(cot.montoTotal);
                      const obs = cot.observacionesSupervision?.trim();
                      const estatusComercial = (cot.estatus || '').toUpperCase();
                      const puedeAutorizar = ESTATUS_AUTORIZABLES.includes(estatusComercial);
                      const cerrada = esDictamenCerrado(cot);
                      const bandejaFila = clasificarBandeja(cot);
                      const detalleCliente = [
                        cot.cliente?.claveCliente,
                        cot.cliente?.rfc ? `RFC: ${cot.cliente.rfc}` : ''
                      ]
                        .filter(Boolean)
                        .join(' · ');
                      const textoServicio = `${cot.modelo?.norma || 'Servicio Analítico'}${
                        cot.modelo?.modalidad ? ` · ${cot.modelo.modalidad}` : ''
                      }`;

                      return (
                        <tr key={cot.id}>
                          {/* 1. Folio / Fecha */}
                          <td>
                            <div style={{ fontWeight: 800, color: '#0284c7', fontSize: '13px' }}>
                              {cot.folio}
                            </div>
                            <div style={{ fontSize: '11px', color: '#64748b' }}>
                              Emisión: {formatearFecha(cot.fechaEmision)}
                            </div>
                          </td>

                          {/* 2. Cliente */}
                          <td>
                            <TextoRecortado
                              texto={cot.cliente?.razonSocial || 'Sin Cliente'}
                              lineas={1}
                              detalle={detalleCliente || undefined}
                              ariaLabel={`Cliente ${cot.cliente?.razonSocial || 'Sin Cliente'}`}
                              style={{ fontWeight: 700, color: '#0f172a', fontSize: '13px' }}
                            />
                            <div style={{ fontSize: '11px', color: '#64748b', fontFamily: 'monospace', marginTop: '2px' }}>
                              {cot.cliente?.claveCliente || 'CLI'}
                            </div>
                          </td>

                          {/* 3. Servicios que lleva */}
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap' }}>
                              <span style={{ fontWeight: 700, fontSize: '12px', color: '#0f2a4a', fontFamily: 'monospace' }}>
                                {cot.modelo?.folioModelo || 'MOD'}
                              </span>
                              <span className={`matriz-badge ${matriz.toLowerCase()}`}>{matriz}</span>
                              <span style={{ fontSize: '11px', color: '#475569', fontWeight: 600 }}>
                                {cot.puntosMuestreo || 1} pto{(cot.puntosMuestreo || 1) === 1 ? '' : 's'}.
                              </span>
                            </div>
                            <TextoRecortado
                              texto={textoServicio}
                              lineas={2}
                              ariaLabel={textoServicio}
                              style={{ fontSize: '12px', color: '#334155', fontWeight: 600, marginTop: '2px', lineHeight: 1.3 }}
                            />
                            <div style={{ fontSize: '11.5px', fontWeight: 800, color: '#0f172a', marginTop: '3px' }}>
                              ${monto.toLocaleString('es-MX', { minimumFractionDigits: 2 })} MXN
                            </div>
                          </td>

                          {/* 4. Elaboró (Firma 1) */}
                          <td style={{ fontSize: '12px' }}>
                            <div className="supervision-nombre-2lineas" style={{ fontWeight: 700, color: '#0f172a' }}>
                              {formatNombre(cot.ejecutiva)}
                            </div>
                          </td>

                          {/* 5. Revisó (revisión cruzada) */}
                          <td style={{ fontSize: '12px' }}>
                            {cot.supervisadaPor ? (
                              <>
                                <div className="supervision-nombre-2lineas" style={{ fontWeight: 700, color: '#15803d' }}>
                                  {formatNombre(cot.supervisadaPor)}
                                </div>
                                {cot.fechaSupervision && (
                                  <div style={{ fontSize: '10.5px', color: '#64748b', marginTop: '2px' }}>
                                    {formatearFecha(cot.fechaSupervision)}
                                  </div>
                                )}
                              </>
                            ) : cot.revisorAsignado ? (
                              <div className="supervision-nombre-2lineas" style={{ color: '#0369a1', fontWeight: 600 }}>
                                {formatNombre(cot.revisorAsignado)}{' '}
                                <span style={{ fontSize: '10.5px', fontWeight: 500 }}>(asignada)</span>
                              </div>
                            ) : (
                              <span style={{ color: '#94a3b8' }}>Pendiente</span>
                            )}
                          </td>

                          {/* 6. Autorizó (Firma 2 - Jefa de Ventas) */}
                          <td style={{ fontSize: '12px' }}>
                            {estatusComercial === 'RECHAZADA' ? (
                              <>
                                <div className="supervision-nombre-2lineas" style={{ color: '#b91c1c', fontWeight: 700 }}>
                                  Rechazó: {formatNombre(cot.autorizadaPor)}
                                </div>
                                {cot.fechaAutorizacion && (
                                  <div style={{ fontSize: '10.5px', color: '#64748b', marginTop: '2px' }}>
                                    {formatearFecha(cot.fechaAutorizacion)}
                                  </div>
                                )}
                              </>
                            ) : estatusComercial === 'APROBADA' ? (
                              cot.autorizadaPor ? (
                                <>
                                  <div className="supervision-nombre-2lineas" style={{ fontWeight: 700, color: '#0f2a4a' }}>
                                    {formatNombre(cot.autorizadaPor)}
                                  </div>
                                  {cot.fechaAutorizacion && (
                                    <div style={{ fontSize: '10.5px', color: '#64748b', marginTop: '2px' }}>
                                      {formatearFecha(cot.fechaAutorizacion)}
                                    </div>
                                  )}
                                </>
                              ) : (
                                <span style={{ color: '#475569' }}>Aprobada (sin Firma 2)</span>
                              )
                            ) : (
                              <span style={{ color: '#94a3b8' }}>Pendiente Firma 2</span>
                            )}
                          </td>

                          {/* 7. Estatus Revisión + Observaciones */}
                          <td style={{ textAlign: 'center' }}>
                            {renderBadgeSupervision(cot.estatusSupervision)}
                            {obs && (
                              <Tooltip title={obs} arrow>
                                <div
                                  style={{
                                    marginTop: '4px',
                                    fontSize: '11px',
                                    color: '#475569',
                                    whiteSpace: 'nowrap',
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                    cursor: 'help'
                                  }}
                                >
                                  💬 {obs}
                                </div>
                              </Tooltip>
                            )}
                          </td>

                          {/* 8. Acción según bandeja (revisión cerrada → solo lectura, regla R11 del backend) */}
                          <td style={{ textAlign: 'center' }}>
                            <div className="supervision-accion-stack">
                              {!cerrada && bandejaFila === 'POR_REVISAR' ? (
                                <Tooltip
                                  title={
                                    propia
                                      ? 'Candado ISO/IEC 17025: no puedes revisar una cotización elaborada por ti'
                                      : 'Revisar alcance técnico-comercial y emitir dictamen'
                                  }
                                  arrow
                                >
                                  <span style={{ width: '100%' }}>
                                    <Button
                                      size="small"
                                      fullWidth
                                      variant="contained"
                                      disabled={propia}
                                      startIcon={<ReviewDocIcon />}
                                      onClick={() => handleAbrirDictamen(cot, false)}
                                      sx={{
                                        textTransform: 'none',
                                        fontWeight: 700,
                                        fontSize: '11px',
                                        borderRadius: '7px',
                                        backgroundColor: '#0f2a4a',
                                        boxShadow: 'none',
                                        px: 1,
                                        '&:hover': { backgroundColor: '#1e3a5f', boxShadow: 'none' }
                                      }}
                                    >
                                      Revisar / Dictaminar
                                    </Button>
                                  </span>
                                </Tooltip>
                              ) : !cerrada && bandejaFila === 'POR_AUTORIZAR' ? (
                                esJefaOAdmin ? (
                                  <>
                                    <Tooltip
                                      title={
                                        puedeAutorizar
                                          ? 'Autorizar o rechazar la cotización (Firma 2 - Jefa de Ventas)'
                                          : MOTIVO_NO_AUTORIZABLE[estatusComercial] || 'No disponible para autorización'
                                      }
                                      arrow
                                    >
                                      <span style={{ width: '100%' }}>
                                        <Button
                                          size="small"
                                          fullWidth
                                          variant="contained"
                                          disabled={!puedeAutorizar}
                                          startIcon={<StampIcon />}
                                          onClick={() => handleAbrirAutorizacion(cot)}
                                          sx={{
                                            textTransform: 'none',
                                            fontWeight: 700,
                                            fontSize: '11.5px',
                                            borderRadius: '7px',
                                            backgroundColor: '#16a34a',
                                            boxShadow: 'none',
                                            '&:hover': { backgroundColor: '#15803d', boxShadow: 'none' }
                                          }}
                                        >
                                          Autorizar
                                        </Button>
                                      </span>
                                    </Tooltip>
                                    <button
                                      type="button"
                                      className="supervision-link-secundario"
                                      onClick={() => handleAbrirDictamen(cot, false)}
                                    >
                                      Ver dictamen
                                    </button>
                                  </>
                                ) : (
                                  <Button
                                    size="small"
                                    fullWidth
                                    variant="outlined"
                                    startIcon={<ReviewDocIcon />}
                                    onClick={() => handleAbrirDictamen(cot, false)}
                                    sx={{
                                      textTransform: 'none',
                                      fontWeight: 700,
                                      fontSize: '11.5px',
                                      borderRadius: '7px',
                                      color: '#0f2a4a',
                                      borderColor: '#cbd5e1'
                                    }}
                                  >
                                    Ver dictamen
                                  </Button>
                                )
                              ) : (
                                <Button
                                  size="small"
                                  fullWidth
                                  variant="outlined"
                                  onClick={() => handleAbrirDictamen(cot, true)}
                                  sx={{
                                    textTransform: 'none',
                                    fontWeight: 700,
                                    fontSize: '11.5px',
                                    borderRadius: '7px',
                                    color: '#334155',
                                    borderColor: '#cbd5e1'
                                  }}
                                >
                                  Ver detalle
                                </Button>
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
        </>

      {/* MODAL DE REVISIÓN Y DICTAMEN ISO 17025 */}
      <Dialog
        open={Boolean(cotizacionSeleccionada)}
        onClose={() => !guardandoDictamen && setCotizacionSeleccionada(null)}
        maxWidth="sm"
        fullWidth
        slotProps={{
          paper: {
            sx: { borderRadius: '14px' }
          }
        }}
      >
        <DialogTitle sx={{ fontWeight: 800, color: '#0f2a4a', fontSize: '16px', pb: 1 }}>
          Revisión Cruzada ISO/IEC 17025 — {cotizacionSeleccionada?.folio}
        </DialogTitle>

        <DialogContent dividers sx={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {cotizacionSeleccionada && (
            <>
              {/* Resumen de la cotización */}
              <div
                style={{
                  backgroundColor: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: '8px',
                  padding: '10px 12px',
                  fontSize: '12px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '5px'
                }}
              >
                <div>
                  <strong>Cliente:</strong> {cotizacionSeleccionada.cliente?.razonSocial || '—'} (
                  {cotizacionSeleccionada.cliente?.claveCliente || 'CLI'})
                </div>
                <div>
                  <strong>Servicio / Modelo:</strong> [{cotizacionSeleccionada.modelo?.matriz || 'AGUAS'}]{' '}
                  {cotizacionSeleccionada.modelo?.folioModelo || ''} — {cotizacionSeleccionada.modelo?.norma || ''}
                  {cotizacionSeleccionada.modelo?.modalidad ? ` (${cotizacionSeleccionada.modelo.modalidad})` : ''}
                </div>
                {cotizacionSeleccionada.modelo?.descripcion && (
                  <div style={{ color: '#475569' }}>{cotizacionSeleccionada.modelo.descripcion}</div>
                )}
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '4px', paddingTop: '5px', borderTop: '1px solid #e2e8f0' }}>
                  <span>
                    <strong>Puntos:</strong> {cotizacionSeleccionada.puntosMuestreo || 1} ·{' '}
                    <strong>Desc.:</strong> {Number(cotizacionSeleccionada.descuentoPorcentaje || 0)}%
                  </span>
                  <strong style={{ color: '#0f2a4a', fontSize: '13px' }}>
                    Total: ${parseMonto(cotizacionSeleccionada.montoTotal).toLocaleString('es-MX', { minimumFractionDigits: 2 })} MXN
                  </strong>
                </div>
                <div style={{ fontSize: '11.5px', color: '#475569' }}>
                  <strong>Elaboró:</strong> {formatNombre(cotizacionSeleccionada.ejecutiva)} ·{' '}
                  <strong>Estatus Comercial:</strong> {cotizacionSeleccionada.estatus}
                </div>
              </div>

              {/* Notas de la cotización */}
              {cotizacionSeleccionada.notas && cotizacionSeleccionada.notas.length > 0 && (
                <div
                  style={{
                    border: '1px solid #e2e8f0',
                    borderRadius: '8px',
                    padding: '8px 12px',
                    fontSize: '11.5px'
                  }}
                >
                  <div style={{ fontWeight: 700, color: '#0f2a4a', marginBottom: '4px' }}>
                    Notas Operativas Registradas ({cotizacionSeleccionada.notas.length})
                  </div>
                  <ul style={{ margin: 0, paddingLeft: '16px', color: '#334155' }}>
                    {cotizacionSeleccionada.notas.map((n, idx) => (
                      <li key={n.id ?? idx} style={{ marginBottom: '3px' }}>
                        {n.descripcion}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Reasignación puntual exclusiva para Jefa de Ventas / Admin (oculto en solo lectura) */}
              {esJefaOAdmin && !dialogSoloLectura && (
                <div
                  style={{
                    backgroundColor: '#f0f9ff',
                    border: '1px solid #bae6fd',
                    borderRadius: '8px',
                    padding: '10px 12px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px'
                  }}
                >
                  <div style={{ fontSize: '12px', fontWeight: 700, color: '#0369a1' }}>
                    Reasignar Revisora Puntual (Excepción de Jefa de Ventas)
                  </div>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <TextField
                      select
                      size="small"
                      fullWidth
                      label="Revisora puntual para esta cotización"
                      value={revisorPuntualId}
                      onChange={(e) => setRevisorPuntualId(e.target.value)}
                      sx={{ backgroundColor: '#ffffff' }}
                    >
                      <MenuItem value="">
                        <em>Usar regla general de la matriz</em>
                      </MenuItem>
                      {catalogoEjecutivas
                        .filter((u) => u.id !== cotizacionSeleccionada.ejecutiva?.id)
                        .map((u) => (
                          <MenuItem key={u.id} value={String(u.id)}>
                            {formatNombre(u)}
                          </MenuItem>
                        ))}
                    </TextField>
                    <Button
                      size="small"
                      variant="outlined"
                      disabled={guardandoRevisor}
                      onClick={() => void handleGuardarRevisorPuntual()}
                      sx={{ textTransform: 'none', fontWeight: 700, whiteSpace: 'nowrap' }}
                    >
                      {guardandoRevisor ? 'Guardando...' : 'Aplicar'}
                    </Button>
                  </div>
                </div>
              )}

              {errorDictamen && (
                <Alert severity="error" sx={{ borderRadius: '8px', fontSize: '12px' }}>
                  {errorDictamen}
                </Alert>
              )}

              {/* Formulario de Dictamen o Detalle en Solo Lectura */}
              {dialogSoloLectura ? (
                <>
                {esDictamenCerrado(cotizacionSeleccionada) && (
                  <Alert severity="info" sx={{ borderRadius: '8px', fontSize: '12px' }}>
                    La revisión está cerrada. Para revisarla de nuevo hay que editar la cotización; al guardar regresa a PENDIENTE.
                  </Alert>
                )}
                <div
                  style={{
                    backgroundColor: '#f8fafc',
                    border: '1px solid #cbd5e1',
                    borderRadius: '8px',
                    padding: '12px',
                    fontSize: '12px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                    <strong>Dictamen de revisión:</strong>
                    {renderBadgeSupervision(cotizacionSeleccionada.estatusSupervision)}
                  </div>
                  <div>
                    <strong>Observaciones:</strong>{' '}
                    <span style={{ color: '#334155' }}>
                      {cotizacionSeleccionada.observacionesSupervision?.trim() || 'Sin observaciones registradas.'}
                    </span>
                  </div>
                  <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: '8px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <div>
                      <strong>Revisó:</strong>{' '}
                      {cotizacionSeleccionada.supervisadaPor
                        ? `${formatNombre(cotizacionSeleccionada.supervisadaPor)}${
                            cotizacionSeleccionada.fechaSupervision
                              ? ` (${formatearFecha(cotizacionSeleccionada.fechaSupervision)})`
                              : ''
                          }`
                        : 'Pendiente'}
                    </div>
                    <div>
                      <strong>Autorizó (Firma 2):</strong>{' '}
                      {cotizacionSeleccionada.autorizadaPor
                        ? `${formatNombre(cotizacionSeleccionada.autorizadaPor)}${
                            cotizacionSeleccionada.fechaAutorizacion
                              ? ` (${formatearFecha(cotizacionSeleccionada.fechaAutorizacion)})`
                              : ''
                          }`
                        : 'Pendiente'}
                    </div>
                  </div>
                </div>
                </>
              ) : esAutorPropio(cotizacionSeleccionada) ? (
                <Alert severity="info" sx={{ borderRadius: '8px', fontSize: '12px' }}>
                  Por norma ISO/IEC 17025, como autora de esta cotización no puedes emitir tu propio dictamen de revisión cruzada.
                </Alert>
              ) : (
                <>
                  <TextField
                    select
                    size="small"
                    fullWidth
                    label="Dictamen de revisión *"
                    value={dictamenEstatus}
                    onChange={(e) => {
                      setDictamenEstatus(e.target.value as EstatusDictamenSupervision);
                      setErrorDictamen(null);
                    }}
                  >
                    <MenuItem value="EN_REVISION">EN REVISIÓN (Revisión técnica en curso)</MenuItem>
                    <MenuItem value="APROBADA">REVISADA (Alcance, precios y normas correctos)</MenuItem>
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
            </>
          )}
        </DialogContent>

        <DialogActions sx={{ px: 3, py: 1.5 }}>
          <Button
            onClick={() => setCotizacionSeleccionada(null)}
            disabled={guardandoDictamen}
            sx={{ textTransform: 'none', color: '#64748b', fontWeight: 600 }}
          >
            Cerrar
          </Button>
          {cotizacionSeleccionada && !dialogSoloLectura && !esAutorPropio(cotizacionSeleccionada) && (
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
              {guardandoDictamen ? 'Registrando...' : 'Guardar Dictamen'}
            </Button>
          )}
        </DialogActions>
      </Dialog>

      {/* MODAL DE AUTORIZACIÓN COMERCIAL (FIRMA 2 - JEFA DE VENTAS) */}
      <Dialog
        open={Boolean(cotizacionAutorizar)}
        onClose={() => !autorizando && setCotizacionAutorizar(null)}
        maxWidth="xs"
        fullWidth
        slotProps={{
          paper: {
            sx: { borderRadius: '14px' }
          }
        }}
      >
        <DialogTitle sx={{ fontWeight: 800, color: '#0f2a4a', fontSize: '16px', pb: 1 }}>
          Autorización Comercial — {cotizacionAutorizar?.folio}
        </DialogTitle>

        <DialogContent dividers sx={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {cotizacionAutorizar && (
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
                  gap: '5px'
                }}
              >
                <div>
                  <strong>Cliente:</strong> {cotizacionAutorizar.cliente?.razonSocial || '—'}
                </div>
                <div>
                  <strong>Total:</strong>{' '}
                  ${parseMonto(cotizacionAutorizar.montoTotal).toLocaleString('es-MX', { minimumFractionDigits: 2 })} MXN
                </div>
                <div style={{ paddingTop: '5px', borderTop: '1px solid #e2e8f0' }}>
                  <strong>Elaboró:</strong> {formatNombre(cotizacionAutorizar.ejecutiva)}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                  <strong>Revisó:</strong>{' '}
                  {cotizacionAutorizar.supervisadaPor ? formatNombre(cotizacionAutorizar.supervisadaPor) : 'Pendiente'}
                  {renderBadgeSupervision(cotizacionAutorizar.estatusSupervision)}
                </div>
              </div>

              {(cotizacionAutorizar.estatusSupervision || '').toUpperCase() !== 'APROBADA' && (
                <Alert severity="warning" sx={{ borderRadius: '8px', fontSize: '12px' }}>
                  La revisión cruzada de esta cotización todavía no está aprobada. Por ISO/IEC 17025 lo
                  recomendable es autorizar después de la revisión.
                </Alert>
              )}

              {user?.tieneFirmaRegistrada === false && (
                <Alert severity="info" sx={{ borderRadius: '8px', fontSize: '12px' }}>
                  Tu firma no está registrada: el PDF autorizado saldrá solo con tu nombre. Regístrala en <strong>Mi firma</strong>.
                </Alert>
              )}

              {errorAutorizacion && (
                <Alert severity="error" sx={{ borderRadius: '8px', fontSize: '12px' }}>
                  {errorAutorizacion}
                </Alert>
              )}
            </>
          )}
        </DialogContent>

        <DialogActions sx={{ px: 3, py: 1.5, gap: 1 }}>
          <Button
            onClick={() => setCotizacionAutorizar(null)}
            disabled={autorizando}
            sx={{ textTransform: 'none', color: '#64748b', fontWeight: 600, mr: 'auto' }}
          >
            Cancelar
          </Button>
          <Button
            variant="outlined"
            color="error"
            disabled={autorizando}
            onClick={() => void handleAutorizar(false)}
            sx={{ textTransform: 'none', fontWeight: 700, borderRadius: '8px' }}
          >
            Rechazar
          </Button>
          <Button
            variant="contained"
            disabled={autorizando}
            onClick={() => void handleAutorizar(true)}
            sx={{
              textTransform: 'none',
              fontWeight: 700,
              borderRadius: '8px',
              backgroundColor: '#16a34a',
              '&:hover': { backgroundColor: '#15803d' }
            }}
          >
            {autorizando ? 'Guardando...' : 'Autorizar (Firma 2)'}
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={toast.open}
        autoHideDuration={4500}
        onClose={() => setToast((p) => ({ ...p, open: false }))}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        <Alert
          onClose={() => setToast((p) => ({ ...p, open: false }))}
          severity={toast.severity}
          variant="filled"
          sx={{ width: '100%' }}
        >
          {toast.message}
        </Alert>
      </Snackbar>
    </div>
  );

  if (embedded) {
    return contenido;
  }

  return (
    <div className="ejecutiva-layout">
      <EjecutivaNav
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        user={user}
        onLogout={onLogout}
      />
      <main className="ejecutiva-main">{contenido}</main>
    </div>
  );
}
