import { useCallback, useEffect, useMemo, useState } from 'react';
import Alert from '@mui/material/Alert';
import Autocomplete from '@mui/material/Autocomplete';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import IconButton from '@mui/material/IconButton';
import MenuItem from '@mui/material/MenuItem';
import Snackbar from '@mui/material/Snackbar';
import SvgIcon from '@mui/material/SvgIcon';
import TextField from '@mui/material/TextField';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Tooltip from '@mui/material/Tooltip';
import EjecutivaNav from './EjecutivaNav';
import CotizacionDrawer from './CotizacionDrawer';
import CrmCalendarioPanel from './CrmCalendarioPanel';
import GoogleCalendarConexion from './GoogleCalendarConexion';
import { gmailService } from '../../services/gmailService';
import TextoRecortado from '../comun/TextoRecortado';
import BarraPaginacion from '../comun/BarraPaginacion';
import CampoBusquedaServidor from '../comun/CampoBusquedaServidor';
import AutocompleteClienteServidor from '../comun/AutocompleteClienteServidor';
import crmService, {
  calcularFechaVencimientoEstimada,
  describirVencimiento,
  DIAS_POR_PERIODICIDAD,
  formatearHoraVencimiento,
  HORA_VENCIMIENTO_DEFAULT,
  limpiarNombreServicio,
  normalizarHoraVencimiento,
  paginaDesdeListadoSeguimientos,
} from '../../services/crmService';
import { useConsultaServidor, usePaginacionServidor } from '../../services/paginacionService';
import {
  formatearFecha,
  formatearFechaHora,
  obtenerFechaHoyIsoLocal,
} from '../../services/fechaService';
import {
  aFechaIsoLocal,
  filtrarRecordatoriosPorCliente,
  filtrarSeguimientosPorCliente,
  mesDeFechaCalendario,
  rangoCuadriculaMes,
} from '../../services/crmCalendarioService';
import recordatoriosService, {
  componerAvisoMinutos,
  crearFormRecordatorio,
  describirAvisoRecordatorio,
  formDesdeRecordatorio,
  LARGO_MAXIMO_TITULO_RECORDATORIO,
  OPCIONES_UNIDAD_AVISO,
  payloadDesdeFormRecordatorio,
  validarFormRecordatorio,
} from '../../services/recordatoriosService';
import {
  claveOpcionCatalogo,
  etiquetaModeloCatalogo,
  filtrarModelosCatalogo,
  mismaOpcionCatalogo,
  SLOT_PROPS_AUTOCOMPLETE_CATALOGO,
  TEXTO_SIN_MODELOS,
} from '../../services/catalogoBusquedaService';
import {
  OpcionModeloCatalogo,
} from '../comun/OpcionCatalogoAutocomplete';
import {
  createCotizacion,
  getSiguienteFolioCotizacion,
} from '../../services/cotizacionService';
import { createCliente } from '../../services/clientService';
import { supervisionService } from '../../services/supervisionService';
import { guardarMetaVEF04 } from '../../utils/cotizacionVef04';
import { useModelCot } from '../../hooks/useModelCot';
import '../../css/EjecutivaDashboard.css';
import '../../css/clientes_eject.css';
import '../../css/ListaGeneral.css';
import '../../css/core_control.css';
import '../../css/Cotizaciones.css';
import '../../css/SeguimientoCrm.css';

function PlusIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 16 }}>
      <path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z" />
    </SvgIcon>
  );
}

function BoltIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 16 }}>
      <path d="M13 2L3 14h7l-1 8 10-12h-7l1-8z" />
    </SvgIcon>
  );
}

function RenovarIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 17 }}>
      <path d="M12 6v3l4-4-4-4v3c-4.42 0-8 3.58-8 8 0 1.57.46 3.03 1.24 4.26L6.7 14.8c-.45-.83-.7-1.79-.7-2.8 0-3.31 2.69-6 6-6zm6.76 1.74L17.3 9.2c.44.84.7 1.79.7 2.8 0 3.31-2.69 6-6 6v-3l-4 4 4 4v-3c4.42 0 8-3.58 8-8 0-1.57-.46-3.03-1.24-4.26z" />
    </SvgIcon>
  );
}

function CalendarioIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 16 }}>
      <path d="M19 4h-1V2h-2v2H8V2H6v2H5c-1.11 0-1.99.9-1.99 2L3 20a2 2 0 0 0 2 2h14c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 16H5V10h14v10zM9 14H7v-2h2v2zm4 0h-2v-2h2v2zm4 0h-2v-2h2v2zm-8 4H7v-2h2v2zm4 0h-2v-2h2v2zm4 0h-2v-2h2v2z" />
    </SvgIcon>
  );
}

function EditarIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 16 }}>
      <path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04c.39-.39.39-1.02 0-1.41l-2.34-2.34a.996.996 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z" />
    </SvgIcon>
  );
}

/** Colores del badge de "Días Restantes" (mismos tonos que el semáforo de Estatus). */
const COLORES_NIVEL_VENCIMIENTO = {
  VIGENTE: { bg: '#dcfce7', color: '#15803d', border: '#86efac' },
  PROXIMO: { bg: '#fef3c7', color: '#b45309', border: '#fcd34d' },
  URGENTE: { bg: '#ffedd5', color: '#c2410c', border: '#fdba74' },
  HOY: { bg: '#fee2e2', color: '#b91c1c', border: '#fca5a5' },
  VENCIDO: { bg: '#fee2e2', color: '#991b1b', border: '#f87171' },
};

/** Botones compactos de la columna Acciones (misma altura que los IconButton). */
const SX_BOTON_ACCION = {
  textTransform: 'none',
  fontSize: '11px',
  fontWeight: 700,
  borderRadius: '6px',
  minWidth: 0,
  height: 28,
  px: 1,
  py: 0,
  whiteSpace: 'nowrap',
  flexShrink: 0,
};

const SX_ICONO_ACCION = {
  width: 28,
  height: 28,
  borderRadius: '6px',
  border: '1px solid',
  flexShrink: 0,
};

const MATRICES_CRM = ['AGUAS', 'ALIMENTOS', 'EMISIONES', 'LABORALES', 'SUELOS'];

const PERIODICIDADES_OPCIONES = [
  { value: 'MENSUAL', label: 'Mensual (30 días)' },
  { value: 'BIMESTRAL', label: 'Bimestral (60 días)' },
  { value: 'TRIMESTRAL', label: 'Trimestral (90 días)' },
  { value: 'SEMESTRAL', label: 'Semestral (180 días)' },
  { value: 'ANUAL', label: 'Anual (365 días)' },
  { value: 'PERSONALIZADA', label: 'Personalizada' },
];

const ESTATUS_CRM_CONFIG = {
  VIGENTE: { label: 'VIGENTE', bg: '#dcfce7', color: '#15803d', border: '#86efac' },
  PROXIMO_VENCER: { label: 'PRÓXIMO A VENCER', bg: '#fef3c7', color: '#b45309', border: '#fcd34d' },
  URGENTE: { label: 'URGENTE', bg: '#ffedd5', color: '#c2410c', border: '#fdba74' },
  VENCIDO: { label: 'VENCIDO', bg: '#fee2e2', color: '#b91c1c', border: '#fca5a5' },
  CONTACTADO: { label: 'CONTACTADO', bg: '#e0e7ff', color: '#3730a3', border: '#a5b4fc' },
  RECOTIZADO: { label: 'RE-COTIZADO', bg: '#e0f2fe', color: '#0369a1', border: '#7dd3fc' },
  PAUSADO: { label: 'PAUSADO', bg: '#f1f5f9', color: '#475569', border: '#cbd5e1' },
};

const TIPOS_CONTACTO = [
  { value: 'LLAMADA', label: 'Llamada telefónica' },
  { value: 'WHATSAPP', label: 'WhatsApp' },
  { value: 'CORREO', label: 'Correo electrónico' },
  { value: 'VISITA', label: 'Visita presencial' },
];

const RESULTADOS_CONTACTO = [
  { value: 'CONTACTADO', label: 'Contactado' },
  { value: 'SIN_RESPUESTA', label: 'Sin respuesta' },
  { value: 'SOLICITA_COTIZACION', label: 'Solicita re-cotización' },
  { value: 'REPROGRAMADO', label: 'Reprogramado' },
];

const formatNombre = (u) => {
  if (!u) return '—';
  return `${u.nombre || ''} ${u.apellido || ''}`.trim() || u.email || '—';
};

const crearFormInicial = () => ({
  clienteId: '',
  // Objeto del cliente elegido (la búsqueda es en el servidor; no hay lista completa en memoria)
  cliente: null,
  ejecutivaId: '',
  modeloId: '',
  nombreServicio: '',
  matriz: 'AGUAS',
  norma: '',
  periodicidad: 'ANUAL',
  diasPeriodicidad: 365,
  fechaUltimoServicio: obtenerFechaHoyIsoLocal(),
  // '' = se calcula con la periodicidad; 'YYYY-MM-DD' = fecha fijada (p. ej. al elegir un día del calendario)
  fechaVencimientoManual: '',
  horaVencimiento: HORA_VENCIMIENTO_DEFAULT,
  diasAnticipacion: 30,
  notasComerciales: '',
});

export default function SeguimientoCrm({
  user = null,
  onLogout,
  activeTab = 'crm',
  setActiveTab,
  embedded = false,
}) {
  const esJefaOAdmin = useMemo(() => {
    if (embedded) return true;
    if (user?.superUsuario) return true;
    const rolRaw = (user?.rol?.nombre || user?.role || user?.roles || '').toUpperCase();
    return (
      rolRaw.includes('JEFA_VENTAS') ||
      rolRaw.includes('SUPER_ADMIN') ||
      rolRaw === 'ADMIN' ||
      rolRaw === 'ROLE_ADMIN'
    );
  }, [embedded, user]);

  // Cliente, Servicio, Norma, Periodicidad, Último Servicio, Fecha de Vencimiento,
  // Días Restantes, Estatus, [Ejecutiva], Acciones
  const totalColumnas = esJefaOAdmin ? 10 : 9;

  const { modelCoti: catalogoModelos = [], loading: loadingModelos } = useModelCot();

  // Reloj de la tabla: refresca cada minuto "Vence hoy · faltan …" y el paso a "Venció hoy"
  const [ahora, setAhora] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setAhora(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, []);
  const [kpis, setKpis] = useState({
    total: 0,
    vigentes: 0,
    proximos: 0,
    urgentes: 0,
    vencidos: 0,
    contactados: 0,
    recotizados: 0,
  });
  const [ejecutivas, setEjecutivas] = useState([]);

  const [evaluandoAlertas, setEvaluandoAlertas] = useState(false);

  // Vista: 'TABLA' | 'CALENDARIO' (comparten filtros y tarjetas KPI)
  const [vista, setVista] = useState('TABLA');
  // Calendario: null = Instancia 1 (todos los clientes); { id, claveCliente, razonSocial, rfc } =
  // Instancia 2 (solo las fechas de ese cliente). La Vista Tabla no se ve afectada.
  const [clienteCalendario, setClienteCalendario] = useState(null);
  // Cambia solo al cambiar el día (el reloj marca cada minuto)
  const fechaHoyIso = useMemo(() => aFechaIsoLocal(ahora), [ahora]);
  // Mes visible del calendario ({ anio, mes }); se controla aquí para pedir los recordatorios de ese rango.
  // Abre en el mes actual; el atajo "Ver calendario" de la tabla lo mueve al mes del vencimiento.
  const [mesCalendario, setMesCalendario] = useState(() => mesDeFechaCalendario(fechaHoyIso));

  // Recordatorios: formulario (alta/edición) y confirmación para eliminar
  const [openRecordatorio, setOpenRecordatorio] = useState(false);
  const [recordatorioEditandoId, setRecordatorioEditandoId] = useState(null);
  const [formRecordatorio, setFormRecordatorio] = useState(() => crearFormRecordatorio(fechaHoyIso));
  const [guardandoRecordatorio, setGuardandoRecordatorio] = useState(false);
  const [errorRecordatorio, setErrorRecordatorio] = useState(null);
  const [recordatorioAEliminar, setRecordatorioAEliminar] = useState(null);
  const [eliminandoRecordatorio, setEliminandoRecordatorio] = useState(false);

  // Filtros
  // Criterio con debounce de 300 ms (lo entrega CampoBusquedaServidor; escribir no repinta la tabla)
  const [criterioBusqueda, setCriterioBusqueda] = useState('');
  const [filtroEstatus, setFiltroEstatus] = useState('TODOS');
  const [filtroMatriz, setFiltroMatriz] = useState('TODAS');

  // Modal Alta / Edición de Seguimiento
  const [openFormModal, setOpenFormModal] = useState(false);
  const [editandoId, setEditandoId] = useState(null);
  const [formSeg, setFormSeg] = useState(crearFormInicial);
  const [guardandoForm, setGuardandoForm] = useState(false);
  const [errorForm, setErrorForm] = useState(null);

  // Modal Bitácora de Interacciones
  const [segBitacora, setSegBitacora] = useState(null);
  const [interacciones, setInteracciones] = useState([]);
  const [loadingInteracciones, setLoadingInteracciones] = useState(false);
  const [formInteraccion, setFormInteraccion] = useState({
    tipoContacto: 'LLAMADA',
    resultado: 'CONTACTADO',
    comentario: '',
    proximaFechaContacto: '',
    enviarCorreo: false,
    correoDestino: '',
    correoAsunto: '',
  });
  const [guardandoInteraccion, setGuardandoInteraccion] = useState(false);
  const [errorInteraccion, setErrorInteraccion] = useState(null);

  // Modal Renovar Ciclo
  const [segRenovar, setSegRenovar] = useState(null);
  const [fechaRenovacion, setFechaRenovacion] = useState(obtenerFechaHoyIsoLocal);
  const [guardandoRenovacion, setGuardandoRenovacion] = useState(false);
  const [errorRenovacion, setErrorRenovacion] = useState(null);

  // Re-cotizar en 1 clic (CotizacionDrawer)
  const [segRecotizar, setSegRecotizar] = useState(null);
  const [siguienteFolio, setSiguienteFolio] = useState('COT-0001');

  const [toast, setToast] = useState({
    open: false,
    severity: 'success',
    message: '',
  });

  // Búsqueda en PostgreSQL (cliente, clave, RFC, servicio, norma, modelo, ejecutiva)
  const filtrosServidor = useMemo(
    () => ({ criterio: criterioBusqueda, estatus: filtroEstatus, matriz: filtroMatriz }),
    [criterioBusqueda, filtroEstatus, filtroMatriz],
  );

  // Los KPIs (GROUP BY en PostgreSQL) llegan en cada respuesta y son de toda la cartera
  const actualizarKpis = useCallback((data) => {
    if (data?.kpis) setKpis(data.kpis);
  }, []);

  // Vista Tabla: una página por consulta (page/size en el servidor)
  const tabla = usePaginacionServidor({
    habilitado: vista === 'TABLA',
    filtros: filtrosServidor,
    mensajeError: 'No se pudo cargar el módulo de Seguimiento de Monitoreo.',
    cargar: async ({ page, size, filtros, signal }) => {
      const data = await crmService.listarSeguimientos({ ...filtros, page, size, signal });
      actualizarKpis(data);
      return paginaDesdeListadoSeguimientos(data, page, size);
    },
  });

  // Vista Calendario: todos los seguimientos del filtro (sin page/size) para no perder eventos del mes
  const calendario = useConsultaServidor(
    async (signal) => {
      const data = await crmService.listarSeguimientos({ ...filtrosServidor, signal });
      actualizarKpis(data);
      return data.seguimientos;
    },
    JSON.stringify(filtrosServidor),
    'No se pudo cargar el calendario de Seguimiento de Monitoreo.',
    vista === 'CALENDARIO',
  );

  const loading = vista === 'TABLA' ? tabla.loading : calendario.loading;
  const error = vista === 'TABLA' ? tabla.error : calendario.error;
  // Seguimientos del calendario: los del filtro (búsqueda, estatus, matriz) y, si hay cliente, solo los suyos
  const seguimientosCalendario = useMemo(
    () => filtrarSeguimientosPorCliente(calendario.data ?? [], clienteCalendario),
    [calendario.data, clienteCalendario],
  );

  // Recordatorios de los 42 días visibles del calendario (solo se piden con la vista Calendario)
  const rangoCalendario = useMemo(
    () => rangoCuadriculaMes(mesCalendario.anio, mesCalendario.mes),
    [mesCalendario],
  );
  const consultaRecordatorios = useConsultaServidor(
    (signal) => recordatoriosService.listar({ ...rangoCalendario, signal }),
    `${rangoCalendario.desde}|${rangoCalendario.hasta}`,
    'No se pudieron cargar los recordatorios.',
    vista === 'CALENDARIO',
  );
  // Si hay cliente elegido, solo sus recordatorios
  const recordatoriosCalendario = useMemo(
    () => filtrarRecordatoriosPorCliente(consultaRecordatorios.data ?? [], clienteCalendario),
    [consultaRecordatorios.data, clienteCalendario],
  );

  // Tras crear, editar, contactar, renovar o re-cotizar se refrescan página, calendario y KPIs
  const { recargar: recargarTabla } = tabla;
  const { recargar: recargarCalendario } = calendario;
  const { recargar: recargarRecordatorios } = consultaRecordatorios;
  const cargarSeguimientos = useCallback(() => {
    recargarTabla();
    recargarCalendario();
    recargarRecordatorios();
  }, [recargarTabla, recargarCalendario, recargarRecordatorios]);

  useEffect(() => {
    if (!esJefaOAdmin) return;
    supervisionService
      .listarEjecutivas()
      .then((lista) => setEjecutivas(Array.isArray(lista) ? lista : []))
      .catch(() => {});
  }, [esJefaOAdmin]);

  const fechaVencimientoPreview = useMemo(
    () =>
      calcularFechaVencimientoEstimada(
        formSeg.fechaUltimoServicio,
        formSeg.periodicidad,
        formSeg.diasPeriodicidad,
      ),
    [formSeg.fechaUltimoServicio, formSeg.periodicidad, formSeg.diasPeriodicidad],
  );

  const fechaVencimientoEfectiva = formSeg.fechaVencimientoManual || fechaVencimientoPreview;

  // Valores controlados de los Autocomplete del formulario (buscables con cientos de registros)
  const clienteFormSeleccionado =
    formSeg.cliente && formSeg.clienteId && String(formSeg.cliente.id) === String(formSeg.clienteId)
      ? formSeg.cliente
      : null;

  const modeloFormSeleccionado = useMemo(
    () =>
      formSeg.modeloId
        ? catalogoModelos.find((m) => String(m.id) === String(formSeg.modeloId)) || null
        : null,
    [catalogoModelos, formSeg.modeloId],
  );

  const fechaVencimientoRenovacionPreview = useMemo(() => {
    if (!segRenovar) return '';
    return calcularFechaVencimientoEstimada(
      fechaRenovacion,
      segRenovar.periodicidad || 'ANUAL',
      segRenovar.diasPeriodicidad,
    );
  }, [segRenovar, fechaRenovacion]);

  const handleEvaluarAlertas = async () => {
    try {
      setEvaluandoAlertas(true);
      const res = await crmService.evaluarAlertasManualmente();
      const evaluados = res?.evaluados ?? 0;
      const actualizados = res?.actualizados ?? 0;
      const generadas = res?.notificacionesGeneradas ?? 0;
      setToast({
        open: true,
        severity: 'info',
        message: `Alertas evaluadas: ${evaluados} revisados, ${actualizados} actualizados, ${generadas} notificaciones generadas.`,
      });
      await cargarSeguimientos();
    } catch (err) {
      setToast({
        open: true,
        severity: 'error',
        message: err instanceof Error ? err.message : 'Error al evaluar las alertas de monitoreo.',
      });
    } finally {
      setEvaluandoAlertas(false);
    }
  };

  const abrirFormularioNuevo = (fechaVencimientoManual = '', cliente = null) => {
    setEditandoId(null);
    setFormSeg({
      ...crearFormInicial(),
      fechaVencimientoManual,
      ...(cliente?.id != null ? { clienteId: cliente.id, cliente } : {}),
    });
    setErrorForm(null);
    setOpenFormModal(true);
  };

  const handleAbrirNuevo = () => abrirFormularioNuevo();

  // Calendario: clic en un día → nuevo seguimiento con ese día como vencimiento
  // (y con el cliente prellenado si el calendario es el exclusivo de un cliente)
  const handleNuevoEnFecha = (fechaIso) => abrirFormularioNuevo(fechaIso, clienteCalendario);

  const handleCambiarVista = (valor) => {
    if (!valor) return;
    setMesCalendario(mesDeFechaCalendario(fechaHoyIso));
    setVista(valor);
  };

  // Atajo de la tabla: calendario exclusivo del cliente, abierto en el mes de ese vencimiento
  const handleVerCalendarioCliente = (seg) => {
    if (seg.cliente?.id == null) return;
    setClienteCalendario(seg.cliente);
    setMesCalendario(mesDeFechaCalendario(seg.fechaVencimiento) ?? mesDeFechaCalendario(fechaHoyIso));
    setVista('CALENDARIO');
  };

  // Recordatorios ----------------------------------------------------------
  const handleAbrirNuevoRecordatorio = () => {
    // Con el calendario exclusivo de un cliente activo, ese cliente llega prellenado (editable)
    const cliente = vista === 'CALENDARIO' ? clienteCalendario : null;
    setRecordatorioEditandoId(null);
    setFormRecordatorio(crearFormRecordatorio(fechaHoyIso, cliente));
    setErrorRecordatorio(null);
    setOpenRecordatorio(true);
  };

  const handleEditarRecordatorio = (rec) => {
    setRecordatorioEditandoId(rec.id);
    setFormRecordatorio(formDesdeRecordatorio(rec));
    setErrorRecordatorio(null);
    setOpenRecordatorio(true);
  };

  const handleGuardarRecordatorio = async () => {
    const mensaje = validarFormRecordatorio(formRecordatorio);
    if (mensaje) {
      setErrorRecordatorio(mensaje);
      return;
    }
    try {
      setGuardandoRecordatorio(true);
      setErrorRecordatorio(null);
      const payload = payloadDesdeFormRecordatorio(formRecordatorio);
      if (recordatorioEditandoId) {
        await recordatoriosService.actualizar(recordatorioEditandoId, payload);
      } else {
        await recordatoriosService.crear(payload);
      }
      setOpenRecordatorio(false);
      setToast({
        open: true,
        severity: 'success',
        message: recordatorioEditandoId
          ? 'Recordatorio actualizado correctamente.'
          : 'Recordatorio registrado correctamente.',
      });
      recargarRecordatorios();
    } catch (err) {
      setErrorRecordatorio(err instanceof Error ? err.message : 'No se pudo guardar el recordatorio.');
    } finally {
      setGuardandoRecordatorio(false);
    }
  };

  const handleCompletarRecordatorio = async (rec) => {
    try {
      await recordatoriosService.completar(rec.id);
      setToast({ open: true, severity: 'success', message: 'Recordatorio marcado como completado.' });
      recargarRecordatorios();
    } catch (err) {
      setToast({
        open: true,
        severity: 'error',
        message: err instanceof Error ? err.message : 'No se pudo marcar el recordatorio como completado.',
      });
    }
  };

  const handleConfirmarEliminarRecordatorio = async () => {
    if (!recordatorioAEliminar) return;
    try {
      setEliminandoRecordatorio(true);
      await recordatoriosService.eliminar(recordatorioAEliminar.id);
      setRecordatorioAEliminar(null);
      setToast({ open: true, severity: 'success', message: 'Recordatorio eliminado.' });
      recargarRecordatorios();
    } catch (err) {
      setToast({
        open: true,
        severity: 'error',
        message: err instanceof Error ? err.message : 'No se pudo eliminar el recordatorio.',
      });
    } finally {
      setEliminandoRecordatorio(false);
    }
  };

  const minutosAvisoForm = componerAvisoMinutos(formRecordatorio.avisoCantidad, formRecordatorio.avisoUnidad);

  const handleAbrirEditar = (seg) => {
    const periodicidad = (seg.periodicidad || 'ANUAL').toUpperCase();
    const calculada = calcularFechaVencimientoEstimada(
      seg.fechaUltimoServicio,
      periodicidad,
      seg.diasPeriodicidad,
    );
    setEditandoId(seg.id);
    setFormSeg({
      clienteId: seg.cliente?.id || '',
      cliente: seg.cliente || null,
      ejecutivaId: seg.ejecutiva?.id ? String(seg.ejecutiva.id) : '',
      modeloId: seg.modelo?.id || '',
      nombreServicio: seg.nombreServicio || '',
      matriz: (seg.matriz || 'AGUAS').toUpperCase(),
      norma: seg.norma || '',
      periodicidad,
      diasPeriodicidad: seg.diasPeriodicidad || 365,
      fechaUltimoServicio: seg.fechaUltimoServicio || obtenerFechaHoyIsoLocal(),
      // Si la fecha guardada no coincide con la calculada, se conserva como fijada (no se mueve al editar)
      fechaVencimientoManual:
        seg.fechaVencimiento && seg.fechaVencimiento !== calculada ? seg.fechaVencimiento : '',
      horaVencimiento: normalizarHoraVencimiento(seg.horaVencimiento),
      diasAnticipacion: seg.diasAnticipacion || 30,
      notasComerciales: seg.notasComerciales || '',
    });
    setErrorForm(null);
    setOpenFormModal(true);
  };

  const handleSeleccionarModelo = (modeloId) => {
    const mod = catalogoModelos.find((m) => String(m.id) === String(modeloId));
    setFormSeg((prev) => ({
      ...prev,
      modeloId,
      ...(mod
        ? {
            matriz: (mod.matriz || prev.matriz || 'AGUAS').toUpperCase(),
            norma: mod.norma || prev.norma,
            nombreServicio:
              prev.nombreServicio ||
              `${mod.folioModelo || 'Servicio'}${mod.norma ? ` - ${mod.norma}` : ''}`,
          }
        : {}),
    }));
  };

  const handleGuardarSeguimiento = async () => {
    if (!formSeg.clienteId) {
      setErrorForm('Selecciona un cliente para el seguimiento.');
      return;
    }
    if (!formSeg.nombreServicio.trim()) {
      setErrorForm('Captura el nombre del servicio a monitorear.');
      return;
    }
    if (!formSeg.fechaUltimoServicio) {
      setErrorForm('Indica la fecha del último servicio.');
      return;
    }
    if (fechaVencimientoEfectiva && fechaVencimientoEfectiva < formSeg.fechaUltimoServicio) {
      setErrorForm('La fecha de vencimiento no puede ser anterior a la fecha del último servicio.');
      return;
    }

    const diasPer =
      formSeg.periodicidad === 'PERSONALIZADA'
        ? Math.max(1, Number(formSeg.diasPeriodicidad) || 30)
        : DIAS_POR_PERIODICIDAD[formSeg.periodicidad] || 365;

    const payload = {
      clienteId: formSeg.clienteId,
      ejecutivaId: esJefaOAdmin && formSeg.ejecutivaId ? Number(formSeg.ejecutivaId) : undefined,
      modeloId: formSeg.modeloId || null,
      nombreServicio: formSeg.nombreServicio.trim(),
      matriz: formSeg.matriz || 'AGUAS',
      norma: formSeg.norma.trim() || null,
      periodicidad: formSeg.periodicidad,
      diasPeriodicidad: diasPer,
      fechaUltimoServicio: formSeg.fechaUltimoServicio,
      fechaVencimiento: fechaVencimientoEfectiva || null,
      horaVencimiento: normalizarHoraVencimiento(formSeg.horaVencimiento),
      diasAnticipacion: Math.max(1, Number(formSeg.diasAnticipacion) || 30),
      notasComerciales: formSeg.notasComerciales.trim() || null,
    };

    try {
      setGuardandoForm(true);
      setErrorForm(null);
      if (editandoId) {
        await crmService.actualizarSeguimiento(editandoId, payload);
        setToast({
          open: true,
          severity: 'success',
          message: 'Seguimiento de monitoreo actualizado correctamente.',
        });
      } else {
        await crmService.crearSeguimiento(payload);
        setToast({
          open: true,
          severity: 'success',
          message: 'Seguimiento de monitoreo registrado correctamente.',
        });
      }
      setOpenFormModal(false);
      await cargarSeguimientos();
    } catch (err) {
      setErrorForm(err instanceof Error ? err.message : 'No se pudo guardar el seguimiento.');
    } finally {
      setGuardandoForm(false);
    }
  };

  const handleAbrirBitacora = async (seg) => {
    setSegBitacora(seg);
    setInteracciones([]);
    setErrorInteraccion(null);
    setFormInteraccion({
      tipoContacto: 'LLAMADA',
      resultado: 'CONTACTADO',
      comentario: '',
      proximaFechaContacto: '',
      enviarCorreo: false,
      correoDestino: seg.cliente?.correo || '',
      correoAsunto: `Seguimiento ${seg.nombreServicio || 'de servicio'} — ICAYS`,
    });
    try {
      setLoadingInteracciones(true);
      const historial = await crmService.listarInteracciones(seg.id);
      setInteracciones(Array.isArray(historial) ? historial : []);
    } catch (err) {
      setErrorInteraccion(
        err instanceof Error ? err.message : 'No se pudo consultar el historial de contactos.',
      );
    } finally {
      setLoadingInteracciones(false);
    }
  };

  const handleRegistrarInteraccion = async () => {
    if (!segBitacora) return;
    if (!formInteraccion.comentario.trim()) {
      setErrorInteraccion('Captura un comentario o resumen del contacto.');
      return;
    }

    try {
      setGuardandoInteraccion(true);
      setErrorInteraccion(null);
      const creada = await crmService.registrarInteraccion(segBitacora.id, {
        tipoContacto: formInteraccion.tipoContacto,
        resultado: formInteraccion.resultado,
        comentario: formInteraccion.comentario.trim(),
        proximaFechaContacto: formInteraccion.proximaFechaContacto || null,
      });
      setInteracciones((prev) => [creada, ...prev]);

      let mensajeToast = 'Interacción registrada en la bitácora del cliente.';
      let severidadToast = 'success';
      if (formInteraccion.enviarCorreo) {
        try {
          const resCorreo = await gmailService.enviarSeguimiento({
            seguimientoId: segBitacora.id,
            destinatario: formInteraccion.correoDestino,
            asunto: formInteraccion.correoAsunto.trim() || `Seguimiento ${segBitacora.nombreServicio || ''} — ICAYS`,
            mensaje: formInteraccion.comentario.trim(),
          });
          mensajeToast = `Interacción registrada y ${resCorreo?.mensaje || 'correo enviado.'}`;
        } catch (errCorreo) {
          severidadToast = 'warning';
          mensajeToast = `Interacción guardada en bitácora, pero no se pudo enviar el correo: ${
            errCorreo instanceof Error ? errCorreo.message : 'error al enviar'
          }`;
        }
      }

      setFormInteraccion({
        tipoContacto: 'LLAMADA',
        resultado: 'CONTACTADO',
        comentario: '',
        proximaFechaContacto: '',
        enviarCorreo: false,
        correoDestino: segBitacora.cliente?.correo || '',
        correoAsunto: `Seguimiento ${segBitacora.nombreServicio || 'de servicio'} — ICAYS`,
      });
      setToast({
        open: true,
        severity: severidadToast,
        message: mensajeToast,
      });
      await cargarSeguimientos();
    } catch (err) {
      setErrorInteraccion(
        err instanceof Error ? err.message : 'No se pudo registrar la interacción.',
      );
    } finally {
      setGuardandoInteraccion(false);
    }
  };

  const handleAbrirRenovar = (seg) => {
    setSegRenovar(seg);
    setFechaRenovacion(obtenerFechaHoyIsoLocal());
    setErrorRenovacion(null);
  };

  const handleConfirmarRenovar = async () => {
    if (!segRenovar || !fechaRenovacion) return;
    try {
      setGuardandoRenovacion(true);
      setErrorRenovacion(null);
      await crmService.renovarCiclo(segRenovar.id, fechaRenovacion);
      setSegRenovar(null);
      setToast({
        open: true,
        severity: 'success',
        message: 'Ciclo de re-muestreo renovado y vigencia recalculada.',
      });
      await cargarSeguimientos();
    } catch (err) {
      setErrorRenovacion(err instanceof Error ? err.message : 'No se pudo renovar el ciclo.');
    } finally {
      setGuardandoRenovacion(false);
    }
  };

  const handleAbrirRecotizar = async (seg) => {
    setSegRecotizar(seg);
    try {
      const folio = await getSiguienteFolioCotizacion();
      setSiguienteFolio(folio || 'COT-0001');
    } catch {
      setSiguienteFolio('COT-0001');
    }
  };

  const handleGuardarRecotizacion = async (payload) => {
    if (!segRecotizar) return;
    const {
      _vef04Meta,
      _prospectoNuevo,
      _formalizarCotizacionId: _ignoredId,
      ...restPayload
    } = payload;

    let clienteIdFinal = restPayload.clienteId || segRecotizar.cliente?.id;
    if (!clienteIdFinal && _prospectoNuevo?.nombreEmpresa) {
      const nuevoProspecto = await createCliente({
        claveCliente: `PROS-${Date.now().toString().slice(-5)}`,
        razonSocial: _prospectoNuevo.nombreEmpresa.trim(),
        telefono: _prospectoNuevo.whatsapp?.trim() || '',
        correo: _prospectoNuevo.correo?.trim() || '',
        estatus: 'PROSPECTO',
      });
      clienteIdFinal = nuevoProspecto?.id;
    }

    const nuevaCot = await createCotizacion({
      ...restPayload,
      clienteId: clienteIdFinal,
    });

    if (nuevaCot?.id) {
      if (_vef04Meta) {
        guardarMetaVEF04({
          ..._vef04Meta,
          cotizacionId: nuevaCot.id,
          folio: nuevaCot.folio || _vef04Meta.folio,
        });
      }
      await crmService.vincularCotizacion(segRecotizar.id, String(nuevaCot.id));
      setToast({
        open: true,
        severity: 'success',
        message: `Cotización ${nuevaCot.folio || ''} creada y vinculada. Seguimiento marcado como RE-COTIZADO.`,
      });
      setSegRecotizar(null);
      await cargarSeguimientos();
    }

    return nuevaCot;
  };

  const renderDiasRestantes = (seg) => {
    const venc = describirVencimiento(
      seg.fechaVencimiento,
      seg.horaVencimiento,
      seg.diasAnticipacion,
      ahora,
    );
    if (!venc) return <span className="crm-dato-vacio">—</span>;
    const colores = COLORES_NIVEL_VENCIMIENTO[venc.nivel];
    return (
      <div className="crm-dias-restantes">
        <span
          className="crm-badge-dias"
          style={{ backgroundColor: colores.bg, color: colores.color, borderColor: colores.border }}
        >
          {venc.etiqueta}
        </span>
        {venc.detalle && <span className="crm-dias-detalle">{venc.detalle}</span>}
      </div>
    );
  };

  const renderBadgeEstatusCrm = (estatusRaw) => {
    const key = (estatusRaw || 'VIGENTE').toUpperCase();
    const cfg = ESTATUS_CRM_CONFIG[key] || ESTATUS_CRM_CONFIG.VIGENTE;
    return (
      <span
        style={{
          display: 'inline-block',
          padding: '3px 8px',
          borderRadius: '999px',
          fontSize: '10px',
          fontWeight: 800,
          backgroundColor: cfg.bg,
          color: cfg.color,
          border: `1px solid ${cfg.border}`,
        }}
      >
        {cfg.label}
      </span>
    );
  };

  const toggleKpiFiltro = (estatusKey) => {
    setFiltroEstatus((prev) => (prev === estatusKey ? 'TODOS' : estatusKey));
  };

  const cotizacionInicialRecotizar = useMemo(() => {
    if (!segRecotizar) return null;
    return {
      id: '',
      clienteId: segRecotizar.cliente?.id,
      cliente: segRecotizar.cliente || null,
      modeloId: segRecotizar.modelo?.id,
      modelo: segRecotizar.modelo || {
        id: '',
        matriz: segRecotizar.matriz || 'AGUAS',
        norma: segRecotizar.norma || '',
        descripcion: segRecotizar.nombreServicio || '',
      },
      puntosMuestreo: 1,
    };
  }, [segRecotizar]);

  const contenido = (
    <div className="cotizaciones-container">
      {/* Encabezado */}
      <header className="cotizaciones-header">
        <div className="cotizaciones-titulo">
          <h2>Seguimiento de Monitoreo · Vencimientos y Re-muestreo</h2>
          <p className="cotizaciones-subtitulo">
            Monitoreo preventivo de ciclos analíticos, bitácora de contactos comerciales y re-cotización oportuna
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          {esJefaOAdmin && (
            <Button
              size="small"
              variant="outlined"
              startIcon={evaluandoAlertas ? <CircularProgress size={14} /> : <BoltIcon />}
              onClick={() => void handleEvaluarAlertas()}
              disabled={evaluandoAlertas}
              sx={{
                textTransform: 'none',
                fontWeight: 700,
                borderRadius: '8px',
                borderColor: '#f59e0b',
                color: '#b45309',
                '&:hover': { borderColor: '#d97706', backgroundColor: '#fffbeb' },
              }}
            >
              {evaluandoAlertas ? 'Evaluando...' : 'Evaluar Alertas Ahora'}
            </Button>
          )}

          <Button
            size="small"
            variant="outlined"
            onClick={() => void cargarSeguimientos()}
            disabled={loading}
            sx={{ textTransform: 'none', fontWeight: 600, borderRadius: '8px' }}
          >
            Actualizar
          </Button>

          <Button
            size="small"
            variant="outlined"
            startIcon={<PlusIcon />}
            onClick={handleAbrirNuevoRecordatorio}
            sx={{
              textTransform: 'none',
              fontWeight: 700,
              borderRadius: '8px',
              color: '#0f2a4a',
              borderColor: '#0f2a4a',
              '&:hover': { borderColor: '#1e3a5f', backgroundColor: '#f1f5f9' },
            }}
          >
            Nuevo Recordatorio
          </Button>

          <Button
            size="small"
            variant="contained"
            startIcon={<PlusIcon />}
            onClick={handleAbrirNuevo}
            sx={{
              textTransform: 'none',
              fontWeight: 700,
              borderRadius: '8px',
              backgroundColor: '#0f2a4a',
              '&:hover': { backgroundColor: '#1e3a5f' },
            }}
          >
            Nuevo Seguimiento
          </Button>
        </div>
      </header>

      {/* Tarjetas KPI clickeables */}
      <section className="crm-kpis-grid" aria-label="Indicadores de monitoreo">
        <button
          type="button"
          className={`crm-kpi-card ${filtroEstatus === 'VIGENTE' ? 'active' : ''}`}
          onClick={() => toggleKpiFiltro('VIGENTE')}
        >
          <span className="crm-kpi-label">Vigentes</span>
          <span className="crm-kpi-value" style={{ color: '#15803d' }}>
            {kpis.vigentes ?? 0}
          </span>
          <span className="crm-kpi-sub">Ciclo en regla (&gt; 30d)</span>
        </button>

        <button
          type="button"
          className={`crm-kpi-card ${filtroEstatus === 'PROXIMO_VENCER' ? 'active' : ''}`}
          onClick={() => toggleKpiFiltro('PROXIMO_VENCER')}
        >
          <span className="crm-kpi-label">Próximos a vencer</span>
          <span className="crm-kpi-value" style={{ color: '#b45309' }}>
            {kpis.proximos ?? 0}
          </span>
          <span className="crm-kpi-sub">Ventana ≤ 30 días</span>
        </button>

        <button
          type="button"
          className={`crm-kpi-card ${filtroEstatus === 'URGENTE' ? 'active' : ''}`}
          onClick={() => toggleKpiFiltro('URGENTE')}
        >
          <span className="crm-kpi-label">Urgentes</span>
          <span className="crm-kpi-value" style={{ color: '#c2410c' }}>
            {kpis.urgentes ?? 0}
          </span>
          <span className="crm-kpi-sub">Atención ≤ 15 días</span>
        </button>

        <button
          type="button"
          className={`crm-kpi-card ${filtroEstatus === 'VENCIDO' ? 'active' : ''}`}
          onClick={() => toggleKpiFiltro('VENCIDO')}
        >
          <span className="crm-kpi-label">Vencidos</span>
          <span className="crm-kpi-value" style={{ color: '#b91c1c' }}>
            {kpis.vencidos ?? 0}
          </span>
          <span className="crm-kpi-sub">Requieren contacto inmediato</span>
        </button>

        <button
          type="button"
          className={`crm-kpi-card ${filtroEstatus === 'RECOTIZADO' ? 'active' : ''}`}
          onClick={() => toggleKpiFiltro('RECOTIZADO')}
        >
          <span className="crm-kpi-label">Re-cotizados</span>
          <span className="crm-kpi-value" style={{ color: '#0369a1' }}>
            {kpis.recotizados ?? 0}
          </span>
          <span className="crm-kpi-sub">Cotización vinculada</span>
        </button>
      </section>

      {error && (
        <Alert severity="error" sx={{ mb: 2, borderRadius: '8px' }}>
          {error}
        </Alert>
      )}

      {/* Panel Tabla */}
      <div className="core-panel-card">
        <div className="core-panel-toolbar">
          <div className="core-toolbar-filters">
            <CampoBusquedaServidor
              onBuscar={setCriterioBusqueda}
              placeholder="Buscar por cliente, clave, RFC, servicio o norma..."
              ariaLabel="Buscar seguimientos"
              style={{ minWidth: '280px' }}
            />

            <select
              value={filtroEstatus}
              onChange={(e) => setFiltroEstatus(e.target.value)}
              className="core-select-filter"
              aria-label="Filtrar por estatus"
            >
              <option value="TODOS">Todos los estatus ({kpis.total ?? 0})</option>
              <option value="VIGENTE">Vigente</option>
              <option value="PROXIMO_VENCER">Próximo a vencer</option>
              <option value="URGENTE">Urgente</option>
              <option value="VENCIDO">Vencido</option>
              <option value="CONTACTADO">Contactado</option>
              <option value="RECOTIZADO">Re-cotizado</option>
              <option value="PAUSADO">Pausado</option>
            </select>

            <select
              value={filtroMatriz}
              onChange={(e) => setFiltroMatriz(e.target.value)}
              className="core-select-filter"
              aria-label="Filtrar por matriz"
            >
              <option value="TODAS">Todas las matrices</option>
              {MATRICES_CRM.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>

            <ToggleButtonGroup
              size="small"
              exclusive
              value={vista}
              onChange={(_, valor) => handleCambiarVista(valor)}
              aria-label="Vista del seguimiento"
              className="crm-vista-toggle"
            >
              <ToggleButton value="TABLA" aria-label="Vista de tabla">
                Tabla
              </ToggleButton>
              <ToggleButton value="CALENDARIO" aria-label="Vista de calendario">
                Calendario
              </ToggleButton>
            </ToggleButtonGroup>

            <GoogleCalendarConexion
              onAviso={(severity, message) => setToast({ open: true, severity, message })}
            />
          </div>

          <span style={{ fontSize: '12.5px', color: '#64748b', fontWeight: 600 }}>
            {vista === 'TABLA'
              ? tabla.cargandoInicial
                ? 'Cargando...'
                : `${tabla.totalElements.toLocaleString('es-MX')} seguimientos`
              : calendario.data === null
                ? 'Cargando...'
                : `${seguimientosCalendario.length.toLocaleString('es-MX')} seguimientos`}
          </span>
        </div>

        {vista === 'CALENDARIO' ? (
          <CrmCalendarioPanel
            seguimientos={seguimientosCalendario}
            recordatorios={recordatoriosCalendario}
            errorRecordatorios={consultaRecordatorios.error}
            loading={loading || consultaRecordatorios.loading}
            fechaHoyIso={fechaHoyIso}
            estatusConfig={ESTATUS_CRM_CONFIG}
            clienteSeleccionado={clienteCalendario}
            onClienteChange={setClienteCalendario}
            mesVisible={mesCalendario}
            onMesVisibleChange={setMesCalendario}
            onContacto={(seg) => void handleAbrirBitacora(seg)}
            onRecotizar={(seg) => void handleAbrirRecotizar(seg)}
            onRenovar={handleAbrirRenovar}
            onEditar={handleAbrirEditar}
            onNuevoEnFecha={handleNuevoEnFecha}
            onEditarRecordatorio={handleEditarRecordatorio}
            onCompletarRecordatorio={(rec) => void handleCompletarRecordatorio(rec)}
            onEliminarRecordatorio={setRecordatorioAEliminar}
          />
        ) : (
        <>
        <div className="core-table-wrap">
          <table className={`core-table crm-table${esJefaOAdmin ? ' crm-table--con-ejecutiva' : ''}`}>
            <colgroup>
              <col className="crm-col-cliente" />
              <col className="crm-col-servicio" />
              <col className="crm-col-norma" />
              <col className="crm-col-periodicidad" />
              <col className="crm-col-fecha" />
              <col className="crm-col-vencimiento" />
              <col className="crm-col-dias" />
              <col className="crm-col-estatus" />
              {esJefaOAdmin ? <col className="crm-col-ejecutiva" /> : null}
              <col className="crm-col-acciones" />
            </colgroup>
            <thead>
              <tr>
                <th>Cliente</th>
                <th>Servicio</th>
                <th>Norma</th>
                <th>Periodicidad</th>
                <th>Último Servicio</th>
                <th>Fecha de Vencimiento</th>
                <th>Días Restantes</th>
                <th style={{ textAlign: 'center' }}>Estatus</th>
                {esJefaOAdmin && <th>Ejecutiva</th>}
                <th className="crm-th-acciones">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {tabla.cargandoInicial || (tabla.loading && tabla.items.length === 0) ? (
                <tr>
                  <td colSpan={totalColumnas} style={{ textAlign: 'center', padding: '36px', color: '#64748b' }}>
                    <CircularProgress size={20} sx={{ mr: 1, verticalAlign: 'middle' }} />
                    Consultando seguimientos de monitoreo...
                  </td>
                </tr>
              ) : tabla.items.length === 0 ? (
                <tr>
                  <td colSpan={totalColumnas} style={{ textAlign: 'center', padding: '38px 24px', color: '#64748b' }}>
                    No hay seguimientos de monitoreo que coincidan con los filtros actuales.
                  </td>
                </tr>
              ) : (
                tabla.items.map((seg) => {
                  const matriz = (seg.matriz || seg.modelo?.matriz || 'AGUAS').toUpperCase();
                  const detalleCliente = [
                    seg.cliente?.claveCliente,
                    seg.cliente?.rfc ? `RFC: ${seg.cliente.rfc}` : '',
                  ]
                    .filter(Boolean)
                    .join(' · ');
                  const norma = (seg.norma || seg.modelo?.norma || '').trim();
                  const textoServicio =
                    limpiarNombreServicio(seg.nombreServicio, norma) || 'Servicio Analítico';

                  return (
                    <tr key={seg.id}>
                      {/* 1. Cliente */}
                      <td>
                        <TextoRecortado
                          texto={seg.cliente?.razonSocial || 'Sin Cliente'}
                          lineas={1}
                          detalle={detalleCliente}
                          ariaLabel={seg.cliente?.razonSocial || 'Cliente'}
                          style={{ fontWeight: 700, color: '#0f172a', fontSize: '13px' }}
                        />
                        <div style={{ fontSize: '11px', color: '#64748b', fontFamily: 'monospace', marginTop: '2px' }}>
                          {seg.cliente?.claveCliente || 'CLI'}
                        </div>
                      </td>

                      {/* 2. Servicio (matriz + nombre sin la norma) */}
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap', marginBottom: '2px' }}>
                          <span className={`matriz-badge ${matriz.toLowerCase()}`}>{matriz}</span>
                          {seg.cotizacionOrigen?.folio && (
                            <span style={{ fontSize: '10.5px', color: '#0284c7', fontWeight: 700, fontFamily: 'monospace' }}>
                              {seg.cotizacionOrigen.folio}
                            </span>
                          )}
                        </div>
                        <TextoRecortado
                          texto={textoServicio}
                          lineas={2}
                          detalle={seg.notasComerciales || ''}
                          ariaLabel={textoServicio}
                          style={{ fontSize: '12px', color: '#334155', fontWeight: 600, lineHeight: 1.3 }}
                        />
                      </td>

                      {/* 3. Norma */}
                      <td>
                        {norma ? (
                          <TextoRecortado
                            texto={norma}
                            lineas={2}
                            ariaLabel={`Norma ${norma}`}
                            style={{ fontSize: '11.5px', color: '#0f2a4a', fontWeight: 600, lineHeight: 1.3 }}
                          />
                        ) : (
                          <span className="crm-dato-vacio">Sin norma</span>
                        )}
                      </td>

                      {/* 4. Periodicidad */}
                      <td style={{ fontSize: '12px' }}>
                        <div style={{ fontWeight: 700, color: '#0f2a4a' }}>
                          {(seg.periodicidad || 'ANUAL').toUpperCase()}
                        </div>
                        <div style={{ fontSize: '11px', color: '#64748b' }}>
                          Cada {seg.diasPeriodicidad || 365} d
                        </div>
                      </td>

                      {/* 5. Último Servicio */}
                      <td style={{ fontSize: '12px', color: '#334155' }}>
                        {formatearFecha(seg.fechaUltimoServicio)}
                      </td>

                      {/* 6. Fecha de Vencimiento (fecha + hora) */}
                      <td>
                        <div className="crm-fecha-vencimiento">{formatearFecha(seg.fechaVencimiento)}</div>
                        <div className="crm-hora-vencimiento">
                          {formatearHoraVencimiento(seg.horaVencimiento)}
                        </div>
                      </td>

                      {/* 7. Días Restantes (semáforo) */}
                      <td>{renderDiasRestantes(seg)}</td>

                      {/* 8. Estatus */}
                      <td style={{ textAlign: 'center' }}>
                        {renderBadgeEstatusCrm(seg.estatusCrm)}
                      </td>

                      {/* 9. Ejecutiva (solo Jefa/Admin) */}
                      {esJefaOAdmin && (
                        <td style={{ fontSize: '12px', fontWeight: 600, color: '#0f172a' }}>
                          {formatNombre(seg.ejecutiva)}
                        </td>
                      )}

                      {/* 10. Acciones rápidas: una sola fila, sin apilar */}
                      <td className="crm-td-acciones">
                        <div className="crm-acciones-fila">
                          <Tooltip title="Bitácora y registrar contacto" arrow>
                            <Button
                              size="small"
                              variant="outlined"
                              onClick={() => void handleAbrirBitacora(seg)}
                              sx={SX_BOTON_ACCION}
                            >
                              Contacto
                            </Button>
                          </Tooltip>

                          <Tooltip title="Re-cotizar en 1 clic con cliente y modelo prellenados" arrow>
                            <Button
                              size="small"
                              variant="contained"
                              onClick={() => void handleAbrirRecotizar(seg)}
                              sx={{
                                ...SX_BOTON_ACCION,
                                backgroundColor: '#0284c7',
                                boxShadow: 'none',
                                '&:hover': { backgroundColor: '#0369a1', boxShadow: 'none' },
                              }}
                            >
                              Re-cotizar
                            </Button>
                          </Tooltip>

                          <Tooltip title="Ver calendario de este cliente" arrow>
                            <span className="crm-accion-envoltura">
                              <IconButton
                                size="small"
                                aria-label={`Ver calendario de ${seg.cliente?.razonSocial || 'este cliente'}`}
                                onClick={() => handleVerCalendarioCliente(seg)}
                                disabled={seg.cliente?.id == null}
                                sx={{
                                  ...SX_ICONO_ACCION,
                                  color: '#4338ca',
                                  borderColor: '#c7d2fe',
                                  '&:hover': { backgroundColor: '#eef2ff', borderColor: '#818cf8' },
                                }}
                              >
                                <CalendarioIcon />
                              </IconButton>
                            </span>
                          </Tooltip>

                          <Tooltip title="Renovar ciclo con nueva fecha de último servicio" arrow>
                            <IconButton
                              size="small"
                              aria-label={`Renovar ciclo de ${textoServicio}`}
                              onClick={() => handleAbrirRenovar(seg)}
                              sx={{
                                ...SX_ICONO_ACCION,
                                color: '#15803d',
                                borderColor: '#86efac',
                                '&:hover': { backgroundColor: '#f0fdf4', borderColor: '#22c55e' },
                              }}
                            >
                              <RenovarIcon />
                            </IconButton>
                          </Tooltip>

                          <Tooltip title="Editar seguimiento" arrow>
                            <IconButton
                              size="small"
                              aria-label={`Editar seguimiento de ${textoServicio}`}
                              onClick={() => handleAbrirEditar(seg)}
                              sx={{
                                ...SX_ICONO_ACCION,
                                color: '#475569',
                                borderColor: '#cbd5e1',
                                '&:hover': { backgroundColor: '#f1f5f9', borderColor: '#94a3b8' },
                              }}
                            >
                              <EditarIcon />
                            </IconButton>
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
        <BarraPaginacion
          page={tabla.page}
          size={tabla.size}
          totalElements={tabla.totalElements}
          totalPages={tabla.totalPages}
          onPageChange={tabla.setPage}
          onSizeChange={tabla.setSize}
          loading={tabla.loading}
          sustantivo="seguimientos"
        />
        </>
        )}
      </div>

      {/* MODAL ALTA / EDICIÓN DE SEGUIMIENTO */}
      <Dialog
        open={openFormModal}
        onClose={() => !guardandoForm && setOpenFormModal(false)}
        maxWidth="sm"
        fullWidth
        slotProps={{ paper: { sx: { borderRadius: '14px' } } }}
      >
        <DialogTitle sx={{ fontWeight: 800, color: '#0f2a4a', fontSize: '16px' }}>
          {editandoId ? 'Editar Seguimiento de Monitoreo' : 'Nuevo Seguimiento de Monitoreo'}
        </DialogTitle>
        <DialogContent dividers sx={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {errorForm && <Alert severity="error">{errorForm}</Alert>}

          <AutocompleteClienteServidor
            id="seguimiento-cliente-catalogo"
            value={clienteFormSeleccionado}
            onChange={(nuevo) =>
              setFormSeg((p) => ({ ...p, clienteId: nuevo ? nuevo.id : '', cliente: nuevo }))
            }
            label="Cliente"
            required
          />

          {esJefaOAdmin && ejecutivas.length > 0 && (
            <TextField
              select
              size="small"
              fullWidth
              label="Ejecutiva Responsable (Opcional)"
              value={formSeg.ejecutivaId}
              onChange={(e) => setFormSeg((p) => ({ ...p, ejecutivaId: e.target.value }))}
            >
              <MenuItem value="">
                <em>Asignarme a mí / conservar actual</em>
              </MenuItem>
              {ejecutivas.map((ej) => (
                <MenuItem key={ej.id} value={String(ej.id)}>
                  {formatNombre(ej)}
                </MenuItem>
              ))}
            </TextField>
          )}

          <Autocomplete
            id="seguimiento-modelo-catalogo"
            options={catalogoModelos}
            value={modeloFormSeleccionado}
            onChange={(_event, newValue) => handleSeleccionarModelo(newValue ? newValue.id : '')}
            filterOptions={filtrarModelosCatalogo}
            getOptionLabel={etiquetaModeloCatalogo}
            getOptionKey={claveOpcionCatalogo}
            isOptionEqualToValue={mismaOpcionCatalogo}
            renderOption={(props, option) => {
              const { key, ...liProps } = props;
              return <OpcionModeloCatalogo key={key} liProps={liProps} modelo={option} />;
            }}
            noOptionsText={TEXTO_SIN_MODELOS}
            loading={loadingModelos}
            loadingText="Cargando modelos..."
            autoHighlight
            fullWidth
            size="small"
            slotProps={SLOT_PROPS_AUTOCOMPLETE_CATALOGO}
            renderInput={(params) => (
              <TextField
                {...params}
                label="Modelo del Catálogo (Opcional — autocompleta matriz y norma)"
                placeholder="Sin modelo · busca por folio, matriz, norma o descripción"
              />
            )}
          />

          <TextField
            size="small"
            fullWidth
            required
            label="Nombre del Servicio / Punto"
            placeholder="Ej: Descarga Planta 1 - NOM-002"
            value={formSeg.nombreServicio}
            onChange={(e) => setFormSeg((p) => ({ ...p, nombreServicio: e.target.value }))}
          />

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <TextField
              select
              size="small"
              fullWidth
              label="Matriz"
              value={formSeg.matriz}
              onChange={(e) => setFormSeg((p) => ({ ...p, matriz: e.target.value }))}
            >
              {MATRICES_CRM.map((m) => (
                <MenuItem key={m} value={m}>
                  {m}
                </MenuItem>
              ))}
            </TextField>

            <TextField
              size="small"
              fullWidth
              label="Norma"
              placeholder="Ej: NOM-002-SEMARNAT-1996"
              value={formSeg.norma}
              onChange={(e) => setFormSeg((p) => ({ ...p, norma: e.target.value }))}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <TextField
              select
              size="small"
              fullWidth
              label="Periodicidad"
              value={formSeg.periodicidad}
              onChange={(e) => {
                const per = e.target.value;
                setFormSeg((p) => ({
                  ...p,
                  periodicidad: per,
                  diasPeriodicidad:
                    per === 'PERSONALIZADA'
                      ? p.diasPeriodicidad
                      : DIAS_POR_PERIODICIDAD[per] || 365,
                }));
              }}
            >
              {PERIODICIDADES_OPCIONES.map((opt) => (
                <MenuItem key={opt.value} value={opt.value}>
                  {opt.label}
                </MenuItem>
              ))}
            </TextField>

            {formSeg.periodicidad === 'PERSONALIZADA' ? (
              <TextField
                size="small"
                fullWidth
                type="number"
                label="Días del ciclo"
                value={formSeg.diasPeriodicidad}
                onChange={(e) =>
                  setFormSeg((p) => ({ ...p, diasPeriodicidad: Number(e.target.value) }))
                }
                slotProps={{ htmlInput: { min: 1, max: 3650 } }}
              />
            ) : (
              <TextField
                size="small"
                fullWidth
                type="number"
                label="Días de anticipación (alerta)"
                value={formSeg.diasAnticipacion}
                onChange={(e) =>
                  setFormSeg((p) => ({ ...p, diasAnticipacion: Number(e.target.value) }))
                }
                slotProps={{ htmlInput: { min: 1, max: 365 } }}
              />
            )}
          </div>

          <div className="crm-form-vencimiento">
            <TextField
              size="small"
              fullWidth
              required
              type="date"
              label="Fecha último servicio"
              value={formSeg.fechaUltimoServicio}
              onChange={(e) => setFormSeg((p) => ({ ...p, fechaUltimoServicio: e.target.value }))}
              slotProps={{ inputLabel: { shrink: true } }}
            />

            <TextField
              size="small"
              fullWidth
              type="date"
              label="Fecha de vencimiento"
              value={fechaVencimientoEfectiva}
              onChange={(e) => {
                const valor = e.target.value;
                // Elegir la misma fecha que daría la periodicidad vuelve al cálculo automático
                setFormSeg((p) => ({
                  ...p,
                  fechaVencimientoManual: valor && valor !== fechaVencimientoPreview ? valor : '',
                }));
              }}
              helperText={
                formSeg.fechaVencimientoManual ? (
                  <span>
                    Fijada ·{' '}
                    <button
                      type="button"
                      className="crm-link-boton"
                      onClick={() => setFormSeg((p) => ({ ...p, fechaVencimientoManual: '' }))}
                      title={`Usar la calculada: ${formatearFecha(fechaVencimientoPreview)}`}
                    >
                      usar calculada
                    </button>
                  </span>
                ) : (
                  'Según la periodicidad'
                )
              }
              slotProps={{
                input: {
                  sx: {
                    backgroundColor: formSeg.fechaVencimientoManual ? '#fffbeb' : '#f0f9ff',
                    fontWeight: 700,
                  },
                },
                inputLabel: { shrink: true },
              }}
            />

            <TextField
              size="small"
              fullWidth
              type="time"
              label="Hora de vencimiento"
              value={formSeg.horaVencimiento}
              onChange={(e) => setFormSeg((p) => ({ ...p, horaVencimiento: e.target.value }))}
              onBlur={() =>
                setFormSeg((p) => ({ ...p, horaVencimiento: normalizarHoraVencimiento(p.horaVencimiento) }))
              }
              helperText="Hora de México"
              slotProps={{ inputLabel: { shrink: true }, htmlInput: { step: 300 } }}
            />
          </div>

          {formSeg.periodicidad === 'PERSONALIZADA' && (
            <TextField
              size="small"
              fullWidth
              type="number"
              label="Días de anticipación (alerta)"
              value={formSeg.diasAnticipacion}
              onChange={(e) =>
                setFormSeg((p) => ({ ...p, diasAnticipacion: Number(e.target.value) }))
              }
              slotProps={{ htmlInput: { min: 1, max: 365 } }}
            />
          )}

          <TextField
            size="small"
            fullWidth
            multiline
            rows={2}
            label="Notas comerciales (Opcional)"
            value={formSeg.notasComerciales}
            onChange={(e) => setFormSeg((p) => ({ ...p, notasComerciales: e.target.value }))}
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 1.5 }}>
          <Button
            onClick={() => setOpenFormModal(false)}
            disabled={guardandoForm}
            sx={{ textTransform: 'none', color: '#64748b', fontWeight: 600 }}
          >
            Cancelar
          </Button>
          <Button
            variant="contained"
            disabled={guardandoForm}
            onClick={() => void handleGuardarSeguimiento()}
            sx={{
              textTransform: 'none',
              fontWeight: 700,
              borderRadius: '8px',
              backgroundColor: '#0f2a4a',
              '&:hover': { backgroundColor: '#1e3a5f' },
            }}
          >
            {guardandoForm ? 'Guardando...' : editandoId ? 'Guardar cambios' : 'Registrar seguimiento'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* MODAL BITÁCORA / REGISTRAR CONTACTO */}
      <Dialog
        open={Boolean(segBitacora)}
        onClose={() => !guardandoInteraccion && setSegBitacora(null)}
        maxWidth="sm"
        fullWidth
        slotProps={{ paper: { sx: { borderRadius: '14px' } } }}
      >
        <DialogTitle sx={{ fontWeight: 800, color: '#0f2a4a', fontSize: '16px' }}>
          Bitácora de Contactos — {segBitacora?.cliente?.razonSocial || 'Cliente'}
        </DialogTitle>
        <DialogContent dividers sx={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {segBitacora && (
            <div
              style={{
                backgroundColor: '#f8fafc',
                border: '1px solid #e2e8f0',
                borderRadius: '8px',
                padding: '8px 12px',
                fontSize: '12px',
              }}
            >
              <strong>{segBitacora.nombreServicio}</strong>
              {segBitacora.norma ? ` · ${segBitacora.norma}` : ''} · Vence:{' '}
              <strong>
                {formatearFecha(segBitacora.fechaVencimiento)}{' '}
                {formatearHoraVencimiento(segBitacora.horaVencimiento)}
              </strong>
            </div>
          )}

          {errorInteraccion && <Alert severity="error">{errorInteraccion}</Alert>}

          {/* Formulario rápido de nueva interacción */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <TextField
              select
              size="small"
              fullWidth
              label="Medio de contacto"
              value={formInteraccion.tipoContacto}
              onChange={(e) =>
                setFormInteraccion((p) => ({ ...p, tipoContacto: e.target.value }))
              }
            >
              {TIPOS_CONTACTO.map((t) => (
                <MenuItem key={t.value} value={t.value}>
                  {t.label}
                </MenuItem>
              ))}
            </TextField>

            <TextField
              select
              size="small"
              fullWidth
              label="Resultado"
              value={formInteraccion.resultado}
              onChange={(e) =>
                setFormInteraccion((p) => ({ ...p, resultado: e.target.value }))
              }
            >
              {RESULTADOS_CONTACTO.map((r) => (
                <MenuItem key={r.value} value={r.value}>
                  {r.label}
                </MenuItem>
              ))}
            </TextField>
          </div>

          <TextField
            size="small"
            fullWidth
            multiline
            rows={2}
            required
            label="Resumen del contacto *"
            placeholder="Ej: Se confirmó fecha tentativa de re-muestreo para la próxima semana..."
            value={formInteraccion.comentario}
            onChange={(e) =>
              setFormInteraccion((p) => ({ ...p, comentario: e.target.value }))
            }
          />

          <div
            style={{
              backgroundColor: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: '8px',
              padding: '8px 10px',
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
            }}
          >
            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                fontSize: '12.5px',
                fontWeight: 600,
                color: '#0f2a4a',
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={Boolean(formInteraccion.enviarCorreo)}
                onChange={(e) =>
                  setFormInteraccion((p) => ({ ...p, enviarCorreo: e.target.checked }))
                }
              />
              También enviar este mensaje por correo (@icays.mx) al cliente
            </label>

            {formInteraccion.enviarCorreo && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <TextField
                  size="small"
                  fullWidth
                  type="email"
                  label="Correo de destino"
                  value={formInteraccion.correoDestino}
                  onChange={(e) =>
                    setFormInteraccion((p) => ({ ...p, correoDestino: e.target.value }))
                  }
                />
                <TextField
                  size="small"
                  fullWidth
                  label="Asunto del correo"
                  value={formInteraccion.correoAsunto}
                  onChange={(e) =>
                    setFormInteraccion((p) => ({ ...p, correoAsunto: e.target.value }))
                  }
                />
              </div>
            )}
          </div>

          <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
            <TextField
              size="small"
              type="date"
              label="Próximo seguimiento (opcional)"
              value={formInteraccion.proximaFechaContacto}
              onChange={(e) =>
                setFormInteraccion((p) => ({ ...p, proximaFechaContacto: e.target.value }))
              }
              slotProps={{ inputLabel: { shrink: true } }}
              sx={{ flex: 1 }}
            />
            <Button
              variant="contained"
              disabled={guardandoInteraccion}
              onClick={() => void handleRegistrarInteraccion()}
              sx={{
                textTransform: 'none',
                fontWeight: 700,
                borderRadius: '8px',
                backgroundColor: '#0284c7',
                whiteSpace: 'nowrap',
              }}
            >
              {guardandoInteraccion ? 'Guardando...' : 'Registrar Contacto'}
            </Button>
          </div>

          {/* Historial */}
          <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: '10px' }}>
            <div style={{ fontWeight: 700, fontSize: '12.5px', color: '#0f2a4a', marginBottom: '8px' }}>
              Historial de Interacciones ({interacciones.length})
            </div>

            {loadingInteracciones ? (
              <div style={{ textAlign: 'center', padding: '16px', color: '#64748b', fontSize: '12px' }}>
                <CircularProgress size={16} sx={{ mr: 1, verticalAlign: 'middle' }} />
                Cargando historial...
              </div>
            ) : interacciones.length === 0 ? (
              <div style={{ color: '#64748b', fontSize: '12px', fontStyle: 'italic' }}>
                Aún no hay contactos registrados para este seguimiento.
              </div>
            ) : (
              <div className="crm-interacciones-lista">
                {interacciones.map((it) => (
                  <div key={it.id} className="crm-interaccion-item">
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: '8px',
                        fontSize: '11px',
                        color: '#64748b',
                        marginBottom: '4px',
                      }}
                    >
                      <span>
                        <strong style={{ color: '#0f2a4a' }}>{it.tipoContacto}</strong> ·{' '}
                        <strong style={{ color: '#0369a1' }}>{it.resultado}</strong>
                      </span>
                      <span>{formatearFechaHora(it.createdAt)}</span>
                    </div>
                    <div style={{ fontSize: '12px', color: '#1e293b', lineHeight: 1.35 }}>
                      {it.comentario}
                    </div>
                    <div style={{ fontSize: '11px', color: '#64748b', marginTop: '4px', display: 'flex', justifyContent: 'space-between' }}>
                      <span>Registró: {formatNombre(it.ejecutiva)}</span>
                      {it.proximaFechaContacto && (
                        <span>Próximo contacto: {formatearFecha(it.proximaFechaContacto)}</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 1.5 }}>
          <Button
            onClick={() => setSegBitacora(null)}
            sx={{ textTransform: 'none', color: '#64748b', fontWeight: 600 }}
          >
            Cerrar
          </Button>
        </DialogActions>
      </Dialog>

      {/* MODAL RENOVAR CICLO */}
      <Dialog
        open={Boolean(segRenovar)}
        onClose={() => !guardandoRenovacion && setSegRenovar(null)}
        maxWidth="xs"
        fullWidth
        slotProps={{ paper: { sx: { borderRadius: '14px' } } }}
      >
        <DialogTitle sx={{ fontWeight: 800, color: '#0f2a4a', fontSize: '16px' }}>
          Renovar Ciclo de Re-muestreo
        </DialogTitle>
        <DialogContent dividers sx={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {errorRenovacion && <Alert severity="error">{errorRenovacion}</Alert>}
          <div style={{ fontSize: '12.5px', color: '#334155' }}>
            <strong>{segRenovar?.cliente?.razonSocial}</strong>
            <div>{segRenovar?.nombreServicio}</div>
          </div>
          <TextField
            size="small"
            fullWidth
            type="date"
            label="Nueva fecha de último servicio"
            value={fechaRenovacion}
            onChange={(e) => setFechaRenovacion(e.target.value)}
            slotProps={{ inputLabel: { shrink: true } }}
          />
          <Alert severity="info" sx={{ fontSize: '12px' }}>
            Nuevo vencimiento calculado:{' '}
            <strong>
              {formatearFecha(fechaVencimientoRenovacionPreview)}{' '}
              {formatearHoraVencimiento(segRenovar?.horaVencimiento)}
            </strong>
            <div style={{ marginTop: '2px', color: '#475569' }}>
              Se conserva la hora de vencimiento del ciclo actual.
            </div>
          </Alert>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 1.5 }}>
          <Button
            onClick={() => setSegRenovar(null)}
            disabled={guardandoRenovacion}
            sx={{ textTransform: 'none', color: '#64748b', fontWeight: 600 }}
          >
            Cancelar
          </Button>
          <Button
            variant="contained"
            color="success"
            disabled={guardandoRenovacion || !fechaRenovacion}
            onClick={() => void handleConfirmarRenovar()}
            sx={{ textTransform: 'none', fontWeight: 700, borderRadius: '8px' }}
          >
            {guardandoRenovacion ? 'Renovando...' : 'Confirmar Renovación'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* MODAL ALTA / EDICIÓN DE RECORDATORIO */}
      <Dialog
        open={openRecordatorio}
        onClose={() => !guardandoRecordatorio && setOpenRecordatorio(false)}
        maxWidth="sm"
        fullWidth
        slotProps={{ paper: { sx: { borderRadius: '14px' } } }}
      >
        <DialogTitle sx={{ fontWeight: 800, color: '#0f2a4a', fontSize: '16px' }}>
          {recordatorioEditandoId ? 'Editar Recordatorio' : 'Nuevo Recordatorio'}
        </DialogTitle>
        <DialogContent dividers sx={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {errorRecordatorio && <Alert severity="error">{errorRecordatorio}</Alert>}

          <TextField
            size="small"
            fullWidth
            required
            label="Título"
            value={formRecordatorio.titulo}
            onChange={(e) => setFormRecordatorio((p) => ({ ...p, titulo: e.target.value }))}
            slotProps={{ htmlInput: { maxLength: LARGO_MAXIMO_TITULO_RECORDATORIO } }}
          />

          <AutocompleteClienteServidor
            id="recordatorio-cliente-catalogo"
            value={formRecordatorio.cliente}
            onChange={(nuevo) => setFormRecordatorio((p) => ({ ...p, cliente: nuevo }))}
            label="Cliente (opcional)"
          />

          <div className="crm-form-recordatorio-fila">
            <TextField
              size="small"
              fullWidth
              required
              type="date"
              label="Fecha"
              value={formRecordatorio.fecha}
              onChange={(e) => setFormRecordatorio((p) => ({ ...p, fecha: e.target.value }))}
              slotProps={{ inputLabel: { shrink: true } }}
            />
            <TextField
              size="small"
              fullWidth
              required
              type="time"
              label="Hora"
              value={formRecordatorio.hora}
              onChange={(e) => setFormRecordatorio((p) => ({ ...p, hora: e.target.value }))}
              slotProps={{ inputLabel: { shrink: true }, htmlInput: { step: 60 } }}
            />
          </div>

          <div className="crm-form-recordatorio-fila">
            <TextField
              size="small"
              fullWidth
              type="number"
              label="Aviso antes"
              value={formRecordatorio.avisoCantidad}
              onChange={(e) => setFormRecordatorio((p) => ({ ...p, avisoCantidad: e.target.value }))}
              helperText={Number.isNaN(minutosAvisoForm) ? ' ' : describirAvisoRecordatorio(minutosAvisoForm)}
              slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: 0, step: 1 } }}
            />
            <TextField
              select
              size="small"
              fullWidth
              label="Unidad"
              value={formRecordatorio.avisoUnidad}
              onChange={(e) => setFormRecordatorio((p) => ({ ...p, avisoUnidad: e.target.value }))}
            >
              {OPCIONES_UNIDAD_AVISO.map((op) => (
                <MenuItem key={op.value} value={op.value}>
                  {op.label}
                </MenuItem>
              ))}
            </TextField>
          </div>

          <TextField
            size="small"
            fullWidth
            multiline
            minRows={3}
            label="Descripción"
            value={formRecordatorio.descripcion}
            onChange={(e) => setFormRecordatorio((p) => ({ ...p, descripcion: e.target.value }))}
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 1.5 }}>
          <Button
            onClick={() => setOpenRecordatorio(false)}
            disabled={guardandoRecordatorio}
            sx={{ textTransform: 'none', color: '#64748b', fontWeight: 600 }}
          >
            Cancelar
          </Button>
          <Button
            variant="contained"
            disabled={guardandoRecordatorio}
            onClick={() => void handleGuardarRecordatorio()}
            sx={{
              textTransform: 'none',
              fontWeight: 700,
              borderRadius: '8px',
              backgroundColor: '#0f2a4a',
              '&:hover': { backgroundColor: '#1e3a5f' },
            }}
          >
            {guardandoRecordatorio
              ? 'Guardando...'
              : recordatorioEditandoId
                ? 'Guardar cambios'
                : 'Registrar recordatorio'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* CONFIRMAR ELIMINAR RECORDATORIO */}
      <Dialog
        open={Boolean(recordatorioAEliminar)}
        onClose={() => !eliminandoRecordatorio && setRecordatorioAEliminar(null)}
        maxWidth="xs"
        fullWidth
        slotProps={{ paper: { sx: { borderRadius: '14px' } } }}
      >
        <DialogTitle sx={{ fontWeight: 800, color: '#0f2a4a', fontSize: '16px' }}>Eliminar recordatorio</DialogTitle>
        <DialogContent dividers sx={{ fontSize: '13.5px', color: '#334155' }}>
          ¿Eliminar el recordatorio «{recordatorioAEliminar?.titulo}»?
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 1.5 }}>
          <Button
            onClick={() => setRecordatorioAEliminar(null)}
            disabled={eliminandoRecordatorio}
            sx={{ textTransform: 'none', color: '#64748b', fontWeight: 600 }}
          >
            Cancelar
          </Button>
          <Button
            variant="contained"
            color="error"
            disabled={eliminandoRecordatorio}
            onClick={() => void handleConfirmarEliminarRecordatorio()}
            sx={{ textTransform: 'none', fontWeight: 700, borderRadius: '8px' }}
          >
            {eliminandoRecordatorio ? 'Eliminando...' : 'Eliminar'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* DRAWER RE-COTIZAR EN 1 CLIC */}
      <CotizacionDrawer
        open={Boolean(segRecotizar)}
        onClose={() => setSegRecotizar(null)}
        onSave={handleGuardarRecotizacion}
        catalogoModelos={catalogoModelos}
        loadingModelos={loadingModelos}
        siguienteFolio={siguienteFolio}
        user={user}
        cotizacionInicial={cotizacionInicialRecotizar}
        modoInicial="FORMAL_VEF04"
      />

      <Snackbar
        open={toast.open}
        autoHideDuration={5000}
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
