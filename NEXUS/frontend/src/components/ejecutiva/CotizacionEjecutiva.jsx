import { useState, useMemo, useRef } from 'react';
import EjecutivaNav from './EjecutivaNav';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import SvgIcon from '@mui/material/SvgIcon';
import Tooltip from '@mui/material/Tooltip';
import Snackbar from '@mui/material/Snackbar';
import Alert from '@mui/material/Alert';
import CircularProgress from '@mui/material/CircularProgress';
import CotizacionDrawer from './CotizacionDrawer';
import CotizacionPreviewModal from './CotizacionPreviewModal';
import ConfirmarInvalidacionDialog from '../comun/ConfirmarInvalidacionDialog';
import { requiereAvisoInvalidacion } from '../../services/cotizacionReglasService';
import { guardarMetaVEF04, obtenerMetaVEF04 } from '../../utils/cotizacionVef04';
import { useClientes } from '../../hooks/useClientes';
import { useModelCot } from '../../hooks/useModelCot';
import { useCotizaciones } from '../../hooks/useCotizaciones';
import { whatsappService } from '../../services/whatsappService';
import { generarPdfCotizacionParaEnvio } from '../../services/cotizacionPdfService';
import '../../css/EjecutivaDashboard.css';
import '../../css/clientes_eject.css';
import '../../css/ListaGeneral.css';
import '../../css/core_control.css';
import '../../css/Cotizaciones.css';

function DocumentPlusIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 18 }}>
      <path d="M14 2H6c-1.1 0-1.99.9-1.99 2L4 20c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8l-6-6zm2 14h-3v3h-2v-3H8v-2h3v-3h2v3h3v2zm-3-7V3.5L18.5 9H13z" />
    </SvgIcon>
  );
}

function DollarIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 18 }}>
      <path d="M11.8 10.9c-2.27-.59-3-1.2-3-2.15 0-1.09 1.01-1.85 2.7-1.85 1.78 0 2.44.85 2.5 2.1h2.21c-.07-1.72-1.12-3.3-3.21-3.81V3h-3v2.16c-1.94.42-3.5 1.68-3.5 3.61 0 2.31 1.91 3.46 4.7 4.13 2.5.6 3 1.48 3 2.41 0 .69-.49 1.79-2.7 1.79-2.06 0-2.87-.92-2.98-2.1h-2.2c.12 2.19 1.76 3.42 3.68 3.83V21h3v-2.15c1.95-.37 3.5-1.5 3.5-3.55 0-2.84-2.43-3.81-4.7-4.4z" />
    </SvgIcon>
  );
}

function CheckCircleIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 18 }}>
      <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z" />
    </SvgIcon>
  );
}

function PendingIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 18 }}>
      <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 14h-2v-2h2v2zm0-4h-2V7h2v5z" />
    </SvgIcon>
  );
}

function DeleteIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 18 }}>
      <path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z" />
    </SvgIcon>
  );
}

function DownloadIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 18 }}>
      <path d="M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z" />
    </SvgIcon>
  );
}

function LinkIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 18 }}>
      <path d="M3.9 12c0-1.71 1.39-3.1 3.1-3.1h4V7H7c-2.76 0-5 2.24-5 5s2.24 5 5 5h4v-1.9H7c-1.71 0-3.1-1.39-3.1-3.1zM8 13h8v-2H8v2zm9-6h-4v1.9h4c1.71 0 3.1 1.39 3.1 3.1s-1.39 3.1-3.1 3.1h-4V17h4c2.76 0 5-2.24 5-5s-2.24-5-5-5z" />
    </SvgIcon>
  );
}

function WarningAlertIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 24 }}>
      <path d="M12 2L1 21h22L12 2zm1 14h-2v-2h2v2zm0-4h-2V8h2v4z" />
    </SvgIcon>
  );
}

function WhatsAppTableIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 15 }}>
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91C2.13 13.66 2.59 15.36 3.45 16.86L2.05 22L7.3 20.62C8.75 21.41 10.38 21.83 12.04 21.83C17.5 21.83 21.95 17.38 21.95 11.92C21.95 9.27 20.92 6.78 19.05 4.91C17.18 3.03 14.69 2 12.04 2M12.05 3.67C14.25 3.67 16.31 4.53 17.87 6.09C19.42 7.65 20.28 9.72 20.28 11.92C20.28 16.46 16.58 20.15 12.04 20.15C10.56 20.15 9.11 19.76 7.85 19L7.55 18.83L4.43 19.65L5.26 16.61L5.06 16.29C4.24 14.99 3.81 13.47 3.81 11.91C3.81 7.37 7.5 3.67 12.05 3.67M9.53 7.07C9.33 7.07 9.09 7.14 8.89 7.36C8.68 7.58 8.08 8.14 8.08 9.29C8.08 10.43 8.91 11.53 9.02 11.69C9.14 11.85 10.63 14.16 12.92 15.15C13.47 15.39 13.9 15.54 14.23 15.65C14.78 15.82 15.28 15.8 15.68 15.74C16.12 15.67 17.04 15.18 17.23 14.64C17.42 14.11 17.42 13.65 17.36 13.56C17.3 13.46 17.15 13.41 16.92 13.29C16.69 13.18 15.57 12.63 15.36 12.55C15.15 12.47 15 12.43 14.85 12.66C14.69 12.89 14.25 13.41 14.12 13.56C13.99 13.71 13.86 13.73 13.63 13.61C13.4 13.5 12.66 13.26 11.78 12.47C11.1 11.86 10.64 11.11 10.5 10.88C10.38 10.65 10.49 10.53 10.6 10.42C10.71 10.31 10.84 10.13 10.96 10C11.08 9.87 11.12 9.77 11.2 9.61C11.28 9.45 11.24 9.32 11.18 9.2C11.12 9.09 10.64 7.91 10.44 7.42C10.24 6.95 10.04 7.01 9.89 7C9.75 7 9.53 7.07 9.53 7.07Z" fill="currentColor"/>
    </SvgIcon>
  );
}

export default function CotizacionEjecutiva({ user, onLogout, activeTab = 'cotizaciones', setActiveTab }) {
  // Cotizaciones desde la base de datos viva
  const {
    cotizaciones,
    loading: loadingCotizaciones,
    error: errorCotizaciones,
    siguienteFolio,
    loadCotizaciones,
    crearNuevaCotizacion,
    updateCotizacion,
    eliminarCotizacion
  } = useCotizaciones();

  const [busqueda, setBusqueda] = useState('');
  const [filtroEstatus, setFiltroEstatus] = useState('TODOS');
  const [openDrawer, setOpenDrawer] = useState(false);
  const [cotizacionAFormalizar, setCotizacionAFormalizar] = useState(null);
  const [modoDrawerInicial, setModoDrawerInicial] = useState('FORMAL_VEF04');

  // Estado para Vista Previa / PDF VEF-04
  const [previewCotizacion, setPreviewCotizacion] = useState(null);
  const [previewMetaOverride, setPreviewMetaOverride] = useState(null);
  const [previewModoBorrador, setPreviewModoBorrador] = useState(false);

  // Estado para confirmación de invalidación de autorización / revisión
  const [confirmInvalidacion, setConfirmInvalidacion] = useState(null);
  const [guardandoInvalidacion, setGuardandoInvalidacion] = useState(false);

  // Estado para el Modal de Confirmación de Eliminación
  const [cotizacionAEliminar, setCotizacionAEliminar] = useState(null);
  const [eliminando, setEliminando] = useState(false);

  // Estado para Edición Inline en cada fila (Doble Clic)
  const [editingCell, setEditingCell] = useState({ id: null, field: null });
  const [editValue, setEditValue] = useState('');
  const savingCellRef = useRef(false);

  // Notificación del envío automático por WhatsApp
  const [whatsappToast, setWhatsappToast] = useState({
    open: false,
    severity: 'success',
    message: ''
  });

  // Estado de despacho interactivo por WhatsApp
  const [enviandoWhatsAppId, setEnviandoWhatsAppId] = useState(null);
  const [enviadosWhatsAppMap, setEnviadosWhatsAppMap] = useState({});

  // Clientes y modelos desde la base de datos
  const { clientes, createCliente } = useClientes();
  const { modelCoti: catalogoModelos, loading: loadingModelos } = useModelCot();

  // Helpers para extraer valores de campos con compatibilidad
  const getClienteNombre = (c) =>
    c.cliente?.razonSocial || c.cliente?.razon_social || c.cliente?.rfc || c.clienteNombre || 'Sin Cliente Asignado';
  const getClienteClave = (c) =>
    c.cliente?.claveCliente || c.cliente?.clave_cliente || c.clienteClave || 'CLI';
  const esClienteUnicoRow = (c) =>
    c.cliente?.estatus === 'UNICO' || Boolean(c.esClienteUnico);
  const getModeloFolio = (c) =>
    c.modelo?.folioModelo || c.modeloFolio || '—';
  const getModeloMatriz = (c) =>
    c.modelo?.matriz || c.matriz || 'AGUAS';
  const getModeloDescripcion = (c) =>
    c.modelo?.descripcion || c.modeloDescripcion || '';
  const esModeloExclusivoRow = (c) =>
    c.modelo?.activo === false || Boolean(c.esModeloUnico);
  const parseMonto = (val) =>
    typeof val === 'number' ? val : parseFloat(val) || 0;

  const filtradas = cotizaciones.filter((c) => {
    const q = busqueda.toLowerCase().trim();
    const clienteNom = getClienteNombre(c).toLowerCase();
    const clienteClv = getClienteClave(c).toLowerCase();
    const modFolio = getModeloFolio(c).toLowerCase();
    const folio = (c.folio || '').toLowerCase();

    const matchText =
      !q ||
      folio.includes(q) ||
      clienteNom.includes(q) ||
      clienteClv.includes(q) ||
      modFolio.includes(q);

    const matchEstatus = filtroEstatus === 'TODOS' || (c.estatus || '').toUpperCase() === filtroEstatus;
    return matchText && matchEstatus;
  });

  const kpis = useMemo(() => {
    const totalMonto = cotizaciones.reduce((acc, curr) => acc + parseMonto(curr.montoTotal), 0);
    const aprobadas = cotizaciones.filter((c) => (c.estatus || '').toUpperCase() === 'APROBADA').length;
    const pendientes = cotizaciones.filter((c) => (c.estatus || '').toUpperCase() === 'PENDIENTE').length;
    return { totalMonto, aprobadas, pendientes };
  }, [cotizaciones]);

  const resolveClienteDeCotizacion = (c) => {
    if (c.cliente && (c.cliente.telefono || c.cliente.razonSocial)) return c.cliente;
    if (c.clienteId) {
      const found = clientes.find((cli) => String(cli.id) === String(c.clienteId));
      if (found) return found;
    }
    return c.cliente || {};
  };

  /**
   * Pre-flight Check y despacho vía Meta Cloud API
   * Requerimiento 2: Despacho de cotización por WhatsApp
   */
  const handleEnviarCotizacionWhatsApp = async (cotizacion, telefonoOverride = null) => {
    const cliente = resolveClienteDeCotizacion(cotizacion);
    const metaLocal = obtenerMetaVEF04(cotizacion.id, cotizacion.folio);
    const rawTelefono =
      telefonoOverride ||
      metaLocal?.prospectoRapido?.whatsapp ||
      metaLocal?.datosFiscales?.telefono ||
      cliente?.telefono ||
      cliente?.telefonoContacto ||
      '';

    // A.1: Validar que el cliente tenga teléfono registrado
    if (!rawTelefono || !rawTelefono.trim()) {
      setWhatsappToast({
        open: true,
        severity: 'warning',
        message: `El cliente "${getClienteNombre(cotizacion)}" no tiene teléfono registrado.`
      });
      return;
    }

    // A.2: Limpiar caracteres no numéricos
    const telLimpio = rawTelefono.replace(/\D/g, '');

    // A.3: Validar longitud mínima de 10 dígitos
    if (telLimpio.length < 10) {
      setWhatsappToast({
        open: true,
        severity: 'warning',
        message: 'El teléfono registrado del cliente no es válido (mínimo 10 dígitos).'
      });
      return;
    }

    setEnviandoWhatsAppId(cotizacion.id);

    try {
      // B.1: PDF real de la cotización en memoria (firmas pedidas justo antes y descartadas al terminar)
      const { blob, filename } = await generarPdfCotizacionParaEnvio(cotizacion, {
        clientes,
        catalogoModelos,
        user
      });

      // B.2: El backend toma teléfono, folio, monto y ejecutiva de la base de datos; aquí solo viaja el PDF
      const res = await whatsappService.enviarCotizacion(cotizacion.id, blob, filename);

      const fechaActual = new Date().toLocaleDateString('es-MX', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
      });
      const aliasLinea = res?.linea || 'Línea Oficial Ventas';

      setEnviadosWhatsAppMap((prev) => ({
        ...prev,
        [cotizacion.id]: {
          enviado: true,
          fecha: fechaActual,
          aliasLinea
        }
      }));

      // C) Feedback de éxito con el mensaje real del backend
      const mensajeBackend = (res?.mensaje || 'Cotización enviada por WhatsApp').replace(/\.$/, '');
      setWhatsappToast({
        open: true,
        severity: 'success',
        message: `${cotizacion.folio || 'Cotización'}: ${mensajeBackend} con su PDF, mediante la línea ${aliasLinea}.`
      });

      if (loadCotizaciones) {
        loadCotizaciones().catch(() => {});
      }
    } catch (err) {
      // 401: el aviso global de sesión expirada ya regresa al login (F9)
      if (err?.status === 401) return;
      // C) Feedback de error con el mensaje real (backend, Meta o generación del PDF)
      setWhatsappToast({
        open: true,
        severity: 'warning',
        message: `No se pudo enviar la cotización por WhatsApp: ${err?.message || 'error desconocido.'}`
      });
    } finally {
      setEnviandoWhatsAppId(null);
    }
  };

  const handleAbrirNuevaCotizacion = (modo = 'FORMAL_VEF04') => {
    setCotizacionAFormalizar(null);
    setModoDrawerInicial(modo);
    setOpenDrawer(true);
  };

  const handleFormalizarAVef04 = (cotizacion) => {
    setPreviewCotizacion(null);
    setPreviewMetaOverride(null);
    setCotizacionAFormalizar(cotizacion);
    setModoDrawerInicial('FORMAL_VEF04');
    setOpenDrawer(true);
  };

  const handleCrearCotizacion = async (payload) => {
    const {
      _vef04Meta,
      _prospectoNuevo,
      _formalizarCotizacionId,
      ...restPayload
    } = payload;

    let clienteIdFinal = restPayload.clienteId;

    // Si es Modo Rápido con prospecto nuevo sin catálogo, crear cliente ligero PROSPECTO
    if (!clienteIdFinal && _prospectoNuevo?.nombreEmpresa) {
      const clavePros = `PROS-${Date.now().toString().slice(-5)}`;
      const nuevoProspecto = await createCliente({
        claveCliente: clavePros,
        razonSocial: _prospectoNuevo.nombreEmpresa.trim(),
        telefono: _prospectoNuevo.whatsapp?.trim() || '',
        correo: _prospectoNuevo.correo?.trim() || '',
        estatus: 'PROSPECTO'
      });
      clienteIdFinal = nuevoProspecto?.id;
    }

    const cleanPayload = {
      ...restPayload,
      clienteId: clienteIdFinal
    };

    if (_formalizarCotizacionId) {
      const cotActual = cotizaciones.find(
        (item) => String(item.id) === String(_formalizarCotizacionId)
      );
      const aviso = requiereAvisoInvalidacion(cotActual, cleanPayload);
      if (aviso.requiereConfirmacion) {
        const confirmado = await new Promise((resolve) => {
          setConfirmInvalidacion({
            aviso,
            onConfirm: () => resolve(true),
            onCancel: () => resolve(false)
          });
        });
        setConfirmInvalidacion(null);
        if (!confirmado) {
          throw new Error('Operación cancelada para conservar la autorización vigente.');
        }
      }
    }

    const resultado = _formalizarCotizacionId
      ? await updateCotizacion(_formalizarCotizacionId, cleanPayload)
      : await crearNuevaCotizacion(cleanPayload);

    if (resultado) {
      if (_vef04Meta) {
        guardarMetaVEF04({
          ..._vef04Meta,
          cotizacionId: resultado.id,
          folio: resultado.folio || _vef04Meta.folio
        });
      }

      if (_formalizarCotizacionId) {
        const cotActual = cotizaciones.find(
          (item) => String(item.id) === String(_formalizarCotizacionId)
        );
        setWhatsappToast({
          open: true,
          severity: 'success',
          message: cotActual?.autorizadaPor
            ? 'La cotización regresó a PENDIENTE.'
            : `Cotización ${resultado.folio || ''} formalizada exitosamente a VEF-04.`
        });
      } else {
        await handleEnviarCotizacionWhatsApp(
          resultado,
          _prospectoNuevo?.whatsapp || _vef04Meta?.datosFiscales?.telefono || null
        );
      }
    }

    return resultado;
  };

  // Extrae el valor actual editable de una celda según el campo
  const getCellCurrentValue = (c, field) => {
    switch (field) {
      case 'clienteId':
        return c.cliente?.id || c.clienteId || '';
      case 'modeloId':
        return c.modelo?.id || c.modeloId || '';
      case 'matriz':
        return getModeloMatriz(c).toUpperCase();
      case 'subtotal':
        return parseMonto(c.subtotal);
      case 'fechaEmision':
        return c.fechaEmision || '';
      case 'fechaVigencia':
        return c.fechaVigencia || '';
      case 'estatus':
        return (c.estatus || 'PENDIENTE').toUpperCase();
      default:
        return c[field] ?? '';
    }
  };

  const handleStartEdit = (cotizacion, field) => {
    savingCellRef.current = false;
    setEditingCell({ id: cotizacion.id, field });
    setEditValue(getCellCurrentValue(cotizacion, field));
  };

  const handleCancelEdit = () => {
    savingCellRef.current = false;
    setEditingCell({ id: null, field: null });
  };

  const handleCommitEdit = async (id, field) => {
    if (savingCellRef.current || editingCell.id !== id || editingCell.field !== field) return;

    const cotizacion = cotizaciones.find((item) => item.id === id);
    if (!cotizacion) {
      handleCancelEdit();
      return;
    }

    let val = editValue;
    if (field === 'subtotal') {
      const parsed = parseFloat(val);
      if (isNaN(parsed) || parsed < 0) {
        handleCancelEdit();
        return;
      }
      val = parsed;
    } else if (field === 'matriz' || field === 'estatus') {
      val = String(val || '').trim().toUpperCase();
      if (!val) {
        handleCancelEdit();
        return;
      }
    } else if (!val) {
      handleCancelEdit();
      return;
    }

    const valorActual = getCellCurrentValue(cotizacion, field);
    const sinCambios = field === 'subtotal'
      ? Number(valorActual) === Number(val)
      : String(valorActual) === String(val);

    if (sinCambios) {
      handleCancelEdit();
      return;
    }

    const cotActual = cotizaciones.find((item) => item.id === id);
    const aviso = requiereAvisoInvalidacion(cotActual, { [field]: val });

    const ejecutarGuardado = async () => {
      savingCellRef.current = true;
      try {
        await updateCotizacion(id, { [field]: val });
        if (aviso.nivel === 'autorizacion') {
          setWhatsappToast({
            open: true,
            severity: 'info',
            message: 'La cotización regresó a PENDIENTE.'
          });
        }
      } catch (err) {
        console.error('Error al actualizar cotización:', err);
        setWhatsappToast({
          open: true,
          severity: 'error',
          message: err.message || 'Error al guardar cambio en el servidor'
        });
      } finally {
        savingCellRef.current = false;
        setEditingCell({ id: null, field: null });
      }
    };

    if (aviso.requiereConfirmacion) {
      setEditingCell({ id: null, field: null });
      setConfirmInvalidacion({
        aviso,
        onConfirm: async () => {
          setGuardandoInvalidacion(true);
          try {
            await ejecutarGuardado();
          } finally {
            setGuardandoInvalidacion(false);
            setConfirmInvalidacion(null);
          }
        },
        onCancel: () => {
          setConfirmInvalidacion(null);
        }
      });
      return;
    }

    await ejecutarGuardado();
  };

  const STATIC_SELECT_OPTIONS = {
    matriz: ['AGUAS', 'EMISIONES', 'LABORALES', 'ALIMENTOS'],
    estatus: ['BORRADOR', 'PENDIENTE', 'VENCIDA']
  };

  const renderEditableCell = (c, field, displayContent, title = 'Doble clic para editar') => {
    const isEditing = editingCell.id === c.id && editingCell.field === field;

    if (isEditing) {
      const commonHandlers = {
        autoFocus: true,
        value: editValue,
        onChange: (e) => setEditValue(e.target.value),
        onBlur: () => handleCommitEdit(c.id, field),
        onKeyDown: (e) => {
          if (e.key === 'Enter') handleCommitEdit(c.id, field);
          if (e.key === 'Escape') handleCancelEdit();
        }
      };

      if (field === 'clienteId') {
        return (
          <select {...commonHandlers} className="inline-cell-select">
            {c.cliente?.id && !clientes.some((cli) => String(cli.id) === String(c.cliente.id)) && (
              <option value={c.cliente.id}>
                {getClienteClave(c)} - {getClienteNombre(c)}
              </option>
            )}
            {clientes.map((cli) => (
              <option key={cli.id} value={cli.id}>
                {cli.claveCliente || cli.clave_cliente || 'CLI'} - {cli.razonSocial || cli.razon_social || cli.rfc}
              </option>
            ))}
          </select>
        );
      }

      if (field === 'modeloId') {
        return (
          <select {...commonHandlers} className="inline-cell-select">
            {c.modelo?.id && !catalogoModelos.some((m) => String(m.id) === String(c.modelo.id)) && (
              <option value={c.modelo.id}>
                {getModeloFolio(c)} [{getModeloMatriz(c)}] (Exclusivo)
              </option>
            )}
            {catalogoModelos.map((m) => (
              <option key={m.id} value={m.id}>
                {m.folioModelo} [{m.matriz}] - ${Number(m.precioBase || 0).toLocaleString('es-MX', { minimumFractionDigits: 2 })}
              </option>
            ))}
          </select>
        );
      }

      if (STATIC_SELECT_OPTIONS[field]) {
        const opciones = STATIC_SELECT_OPTIONS[field];
        const estatusActual = field === 'estatus' ? String(c.estatus || '').toUpperCase() : '';
        const mostrarActualSoloLectura =
          field === 'estatus' &&
          estatusActual &&
          !opciones.includes(estatusActual);

        return (
          <select {...commonHandlers} className="inline-cell-select">
            {mostrarActualSoloLectura && (
              <option value={estatusActual} disabled>
                {estatusActual} (Solo lectura)
              </option>
            )}
            {opciones.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        );
      }

      const inputType = field === 'subtotal' ? 'number' : 'date';
      return (
        <input
          {...commonHandlers}
          type={inputType}
          step={field === 'subtotal' ? '0.01' : undefined}
          min={field === 'subtotal' ? '0' : undefined}
          className="inline-cell-input"
        />
      );
    }

    return (
      <div
        className="editable-cell-wrapper"
        onDoubleClick={() => handleStartEdit(c, field)}
        title={title}
      >
        {displayContent}
      </div>
    );
  };

  return (
    <div className="ejecutiva-layout">
      <EjecutivaNav
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        user={user}
        onLogout={onLogout}
      />

      <main className="ejecutiva-main">
        <div className="cotizaciones-container">
          <header className="cotizaciones-header">
            <div className="cotizaciones-titulo">
              <h2>Módulo de Cotizaciones Comerciales</h2>
              <p className="cotizaciones-subtitulo">
                Generación, cálculo fiscal automatizado y seguimiento de propuestas analíticas (Doble clic en celdas para editar)
              </p>
            </div>

            <Button
              variant="contained"
              size="small"
              startIcon={<DocumentPlusIcon />}
              onClick={() => handleAbrirNuevaCotizacion('FORMAL_VEF04')}
              sx={{
                textTransform: 'none',
                fontWeight: 600,
                borderRadius: '8px',
                backgroundColor: '#0284c7'
              }}
            >
              Nueva Cotización
            </Button>
          </header>

          {/* Stat Pills Compactos */}
          <div className="kpis-grid">
            <div className="kpi-card">
              <div className="kpi-icon-wrap kpi-icon-blue">
                <DollarIcon />
              </div>
              <div className="kpi-content">
                <span className="kpi-label">Total Cotizado:</span>
                <span className="kpi-value">
                  ${kpis.totalMonto.toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                </span>
                <span className="kpi-extra">(MXN)</span>
              </div>
            </div>

            <div className="kpi-card">
              <div className="kpi-icon-wrap kpi-icon-green">
                <CheckCircleIcon />
              </div>
              <div className="kpi-content">
                <span className="kpi-label">Aprobadas:</span>
                <span className="kpi-value">{kpis.aprobadas}</span>
                <span className="kpi-extra">cotizaciones</span>
              </div>
            </div>

            <div className="kpi-card">
              <div className="kpi-icon-wrap kpi-icon-amber">
                <PendingIcon />
              </div>
              <div className="kpi-content">
                <span className="kpi-label">Pendientes:</span>
                <span className="kpi-value">{kpis.pendientes}</span>
                <span className="kpi-extra">por autorizar</span>
              </div>
            </div>
          </div>

          {/* Tabla de Cotizaciones */}
          <div className="core-panel-card" style={{ marginTop: '16px' }}>
            <div className="core-panel-toolbar">
              <div className="core-toolbar-filters">
                <input
                  type="text"
                  placeholder="Buscar por folio (COT-...), cliente o modelo..."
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
                  <option value="APROBADA">Aprobadas</option>
                  <option value="PENDIENTE">Pendientes</option>
                  <option value="BORRADOR">Borradores</option>
                  <option value="VENCIDA">Vencidas</option>
                  <option value="RECHAZADA">Rechazadas</option>
                </select>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                {errorCotizaciones && (
                  <Button
                    size="small"
                    variant="outlined"
                    color="error"
                    onClick={loadCotizaciones}
                    sx={{ textTransform: 'none', fontSize: '11.5px' }}
                  >
                    Reintentar
                  </Button>
                )}
                <span style={{ fontSize: '12.5px', color: '#64748b', fontWeight: 600 }}>
                  {loadingCotizaciones ? 'Cargando cotizaciones...' : `${filtradas.length} cotizaciones registradas`}
                </span>
              </div>
            </div>

            {errorCotizaciones && (
              <div style={{ padding: '10px 14px', backgroundColor: '#fef2f2', color: '#b91c1c', fontSize: '12.5px', borderBottom: '1px solid #fecaca' }}>
                {errorCotizaciones}
              </div>
            )}

            <div className="core-table-wrap">
              <table className="core-table">
                <colgroup>
                  <col style={{ width: '105px' }} />
                  <col style={{ minWidth: '380px' }} />
                  <col style={{ width: '150px' }} />
                  <col style={{ width: '125px' }} />
                  <col style={{ width: '140px' }} />
                  <col style={{ width: '125px' }} />
                  <col style={{ width: '150px' }} />
                  <col style={{ width: '135px' }} />
                  <col style={{ width: '135px' }} />
                  <col style={{ width: '125px' }} />
                  <col style={{ minWidth: '240px' }} />
                </colgroup>
                <thead>
                  <tr>
                    <th>Folio</th>
                    <th>Cliente</th>
                    <th>Modelo Base</th>
                    <th>Matriz</th>
                    <th>Subtotal (Neto)</th>
                    <th>IVA (16%)</th>
                    <th>Monto Total (MXN)</th>
                    <th>Emisión</th>
                    <th>Vigencia</th>
                    <th>Estatus</th>
                    <th style={{ textAlign: 'center' }}>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {loadingCotizaciones && cotizaciones.length === 0 ? (
                    <tr>
                      <td colSpan={11} style={{ textAlign: 'center', padding: '36px', color: '#64748b' }}>
                        Cargando cotizaciones desde el servidor...
                      </td>
                    </tr>
                  ) : filtradas.length === 0 ? (
                    <tr>
                      <td colSpan={11} style={{ textAlign: 'center', padding: '36px', color: '#64748b' }}>
                        No hay cotizaciones registradas {busqueda ? 'que coincidan con la búsqueda' : 'en la base de datos'}.
                      </td>
                    </tr>
                  ) : (
                    filtradas.map((c) => {
                      const clienteNom = getClienteNombre(c);
                      const clienteClv = getClienteClave(c);
                      const esUnico = esClienteUnicoRow(c);
                      const modFolio = getModeloFolio(c);
                      const esModExclusivo = esModeloExclusivoRow(c);
                      const modDesc = getModeloDescripcion(c);
                      const modMatriz = getModeloMatriz(c);
                      const subtotalNum = parseMonto(c.subtotal);
                      const ivaNum = parseMonto(c.iva);
                      const totalNum = parseMonto(c.montoTotal);
                      const estatusStr = (c.estatus || 'PENDIENTE').toUpperCase();

                      return (
                        <tr key={c.id}>
                          <td style={{ fontWeight: 800, color: '#0284c7', whiteSpace: 'nowrap' }} title="Folio de cotización no editable">
                            {c.folio}
                          </td>
                          <td style={{ whiteSpace: 'nowrap' }}>
                            {renderEditableCell(
                              c,
                              'clienteId',
                              <div style={{ display: 'flex', flexDirection: 'column', whiteSpace: 'nowrap' }}>
                                <span style={{ fontWeight: 700, color: '#0f172a', whiteSpace: 'nowrap' }}>{clienteNom}</span>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                  <span style={{ fontSize: '11px', color: '#64748b' }}>{clienteClv}</span>
                                  {esUnico && (
                                    <span className="status-pill unico" style={{ fontSize: '9.5px', padding: '1px 5px' }}>
                                      Único
                                    </span>
                                  )}
                                </div>
                              </div>,
                              'Doble clic para cambiar cliente'
                            )}
                          </td>
                          <td style={{ whiteSpace: 'nowrap' }}>
                            {renderEditableCell(
                              c,
                              'modeloId',
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', whiteSpace: 'nowrap' }}>
                                <span style={{ fontWeight: 700, color: esModExclusivo ? '#7e22ce' : '#0f172a' }}>
                                  {modFolio}
                                </span>
                                {esModExclusivo ? (
                                  <Tooltip title={modDesc || 'Modelo exclusivo para esta cotización'} arrow>
                                    <span className="badge-modelo-unico">Exclusivo / Único</span>
                                  </Tooltip>
                                ) : (
                                  <span style={{ fontSize: '11px', color: '#64748b' }}>Catálogo 2025</span>
                                )}
                              </div>,
                              'Doble clic para cambiar modelo base'
                            )}
                          </td>
                          <td style={{ whiteSpace: 'nowrap' }}>
                            {renderEditableCell(
                              c,
                              'matriz',
                              <span className={`matriz-badge ${modMatriz.toLowerCase()}`}>
                                {modMatriz}
                              </span>,
                              'Doble clic para cambiar matriz'
                            )}
                          </td>
                          <td style={{ whiteSpace: 'nowrap' }}>
                            {renderEditableCell(
                              c,
                              'subtotal',
                              `$${subtotalNum.toLocaleString('es-MX', { minimumFractionDigits: 2 })}`,
                              'Doble clic para editar subtotal (recalcula IVA y Total)'
                            )}
                          </td>
                          <td style={{ whiteSpace: 'nowrap' }} title="Calculado automáticamente (16%)">
                            ${ivaNum.toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                          </td>
                          <td style={{ fontWeight: 800, color: '#0f172a', whiteSpace: 'nowrap' }} title="Calculado automáticamente">
                            ${totalNum.toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                          </td>
                          <td style={{ color: '#475569', whiteSpace: 'nowrap' }}>
                            {renderEditableCell(c, 'fechaEmision', c.fechaEmision || '—', 'Doble clic para editar fecha de emisión')}
                          </td>
                          <td style={{ color: '#475569', whiteSpace: 'nowrap' }}>
                            {renderEditableCell(c, 'fechaVigencia', c.fechaVigencia || '—', 'Doble clic para editar vigencia')}
                          </td>
                          <td style={{ whiteSpace: 'nowrap' }}>
                            {renderEditableCell(
                              c,
                              'estatus',
                              <span className={`status-cot ${estatusStr.toLowerCase()}`}>
                                {estatusStr}
                              </span>,
                              'Doble clic para cambiar estatus'
                            )}
                          </td>
                          <td style={{ textAlign: 'center', whiteSpace: 'nowrap' }}>
                            <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}>
                              {/* Botón / Estado interactivo WhatsApp (solo icono) */}
                              {(() => {
                                const infoEnviado = enviadosWhatsAppMap[c.id] || (c.whatsappEnviado ? {
                                  fecha: c.whatsappFechaEnvio ? new Date(c.whatsappFechaEnvio).toLocaleDateString('es-MX') : 'recientemente',
                                  aliasLinea: c.canalWhatsApp?.aliasLinea || 'Línea Oficial'
                                } : null);
                                const isEnviado = Boolean(infoEnviado);
                                const isEnviando = enviandoWhatsAppId === c.id;

                                if (isEnviado) {
                                  return (
                                    <Tooltip
                                      title={`WhatsApp enviado el ${infoEnviado.fecha} vía ${infoEnviado.aliasLinea}`}
                                      arrow
                                    >
                                      <span
                                        style={{
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          justifyContent: 'center',
                                          width: '28px',
                                          height: '28px',
                                          borderRadius: '50%',
                                          backgroundColor: '#dcfce7',
                                          color: '#15803d',
                                          border: '1px solid #bbf7d0',
                                          cursor: 'default'
                                        }}
                                      >
                                        <WhatsAppTableIcon />
                                      </span>
                                    </Tooltip>
                                  );
                                }

                                if (isEnviando) {
                                  return (
                                    <Tooltip title="Enviando a Meta..." arrow>
                                      <span>
                                        <IconButton
                                          size="small"
                                          disabled
                                          sx={{
                                            width: 28,
                                            height: 28,
                                            color: '#047857',
                                            backgroundColor: '#ecfdf5'
                                          }}
                                        >
                                          <CircularProgress size={14} color="inherit" />
                                        </IconButton>
                                      </span>
                                    </Tooltip>
                                  );
                                }

                                return (
                                  <Tooltip title="Enviar cotización a WhatsApp del cliente" arrow>
                                    <IconButton
                                      size="small"
                                      onClick={() => handleEnviarCotizacionWhatsApp(c)}
                                      sx={{
                                        width: 28,
                                        height: 28,
                                        color: '#ffffff',
                                        backgroundColor: '#25D366',
                                        boxShadow: '0 1px 2px rgba(37,211,102,0.3)',
                                        '&:hover': {
                                          backgroundColor: '#1eb855'
                                        }
                                      }}
                                    >
                                      <WhatsAppTableIcon />
                                    </IconButton>
                                  </Tooltip>
                                );
                              })()}

                              <Tooltip title="Vista Previa / PDF VEF-04" arrow>
                                <IconButton
                                  size="small"
                                  onClick={() => {
                                    setPreviewMetaOverride(null);
                                    setPreviewModoBorrador(false);
                                    setPreviewCotizacion(c);
                                  }}
                                  sx={{
                                    color: '#64748b',
                                    '&:hover': { color: '#0284c7', backgroundColor: '#f0f9ff' }
                                  }}
                                >
                                  <DownloadIcon />
                                </IconButton>
                              </Tooltip>
                              {obtenerMetaVEF04(c.id, c.folio)?.tipoEmision === 'RAPIDA' && (
                                <Tooltip title="Formalizar cotización rápida a formato oficial VEF-04" arrow>
                                  <IconButton
                                    size="small"
                                    onClick={() => handleFormalizarAVef04(c)}
                                    sx={{
                                      color: '#d97706',
                                      backgroundColor: '#fef3c7',
                                      '&:hover': { backgroundColor: '#fde68a', color: '#b45309' }
                                    }}
                                  >
                                    <DocumentPlusIcon />
                                  </IconButton>
                                </Tooltip>
                              )}
                              <Tooltip title="Eliminar cotización" arrow>
                                <IconButton
                                  size="small"
                                  className="delete-btn"
                                  onClick={() => setCotizacionAEliminar(c)}
                                  sx={{
                                    color: '#94a3b8',
                                    '&:hover': { color: '#ef4444', backgroundColor: '#fef2f2' }
                                  }}
                                >
                                  <DeleteIcon />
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
          </div>
        </div>

        {/* Modal de Confirmación de Eliminación */}
        {cotizacionAEliminar && (
          <div className="modal-eliminar-overlay" onClick={() => !eliminando && setCotizacionAEliminar(null)}>
            <div className="modal-eliminar-card" onClick={(e) => e.stopPropagation()}>
              <div className="modal-eliminar-header">
                <div className="modal-eliminar-icon-wrap">
                  <WarningAlertIcon />
                </div>
                <div>
                  <h3 className="modal-eliminar-titulo">¿Eliminar cotización comercial?</h3>
                  <p className="modal-eliminar-subtitulo">
                    Estás por remover este registro de cotización del sistema.
                  </p>
                </div>
              </div>

              <div className="modal-eliminar-info-box">
                <div className="modal-eliminar-cliente-nombre">
                  {cotizacionAEliminar.folio} — {getClienteNombre(cotizacionAEliminar)}
                </div>
                <div className="modal-eliminar-cliente-meta">
                  <span className="modal-eliminar-clave-tag">
                    {getClienteClave(cotizacionAEliminar)}
                  </span>
                  <span>
                    <strong>Monto Total:</strong> ${parseMonto(cotizacionAEliminar.montoTotal).toLocaleString('es-MX', { minimumFractionDigits: 2 })} MXN
                  </span>
                </div>
              </div>

              <div className="modal-eliminar-warning">
                Esta acción eliminará de forma permanente el registro de la cotización y su cálculo comercial.
              </div>

              <div className="modal-eliminar-actions">
                <Button
                  variant="outlined"
                  size="small"
                  disabled={eliminando}
                  className="btn-modal-cancelar"
                  onClick={() => setCotizacionAEliminar(null)}
                >
                  Cancelar
                </Button>
                <Button
                  variant="contained"
                  size="small"
                  disabled={eliminando}
                  className="btn-modal-confirmar"
                  startIcon={<DeleteIcon />}
                  onClick={async () => {
                    try {
                      setEliminando(true);
                      await eliminarCotizacion(cotizacionAEliminar.id);
                      setCotizacionAEliminar(null);
                    } catch (err) {
                      console.error('Error al eliminar cotización:', err);
                      alert('No se pudo eliminar la cotización: ' + (err.message || 'Error en el servidor'));
                    } finally {
                      setEliminando(false);
                    }
                  }}
                >
                  {eliminando ? 'Eliminando...' : 'Sí, eliminar cotización'}
                </Button>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Panel Lateral Drawer para Crear / Formalizar Cotización */}
      <CotizacionDrawer
        open={openDrawer}
        onClose={() => {
          setOpenDrawer(false);
          setCotizacionAFormalizar(null);
        }}
        onSave={handleCrearCotizacion}
        clientes={clientes}
        catalogoModelos={catalogoModelos}
        loadingModelos={loadingModelos}
        siguienteFolio={siguienteFolio}
        user={user}
        totalCotizaciones={cotizaciones.length}
        cotizacionInicial={cotizacionAFormalizar}
        modoInicial={modoDrawerInicial}
        onAbrirVistaPrevia={(borrador, meta) => {
          setPreviewMetaOverride(meta || null);
          setPreviewModoBorrador(true);
          setPreviewCotizacion(borrador);
        }}
      />

      {/* Modal de Vista Previa / Impresión PDF VEF-04 y Modo Rápido */}
      <CotizacionPreviewModal
        open={Boolean(previewCotizacion)}
        onClose={() => {
          setPreviewCotizacion(null);
          setPreviewMetaOverride(null);
          setPreviewModoBorrador(false);
        }}
        cotizacion={previewCotizacion}
        clientes={clientes}
        catalogoModelos={catalogoModelos}
        user={user}
        metaOverride={previewMetaOverride}
        modoVistaPreviaBorrador={previewModoBorrador}
        onFormalizarVEF04={(cot) => handleFormalizarAVef04(cot)}
        onEnviarWhatsApp={(cot, telOverride) => handleEnviarCotizacionWhatsApp(cot, telOverride)}
      />

      <ConfirmarInvalidacionDialog
        open={Boolean(confirmInvalidacion)}
        titulo={confirmInvalidacion?.aviso?.titulo}
        mensaje={confirmInvalidacion?.aviso?.mensaje}
        detalle={confirmInvalidacion?.aviso?.detalle}
        loading={guardandoInvalidacion}
        onCancel={() => confirmInvalidacion?.onCancel?.()}
        onConfirm={() => confirmInvalidacion?.onConfirm?.()}
      />

      {/* Notificación del envío automático de WhatsApp */}
      <Snackbar
        open={whatsappToast.open}
        autoHideDuration={6000}
        onClose={() => setWhatsappToast((prev) => ({ ...prev, open: false }))}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        <Alert
          onClose={() => setWhatsappToast((prev) => ({ ...prev, open: false }))}
          severity={whatsappToast.severity}
          variant="filled"
          sx={{ width: '100%' }}
        >
          {whatsappToast.message}
        </Alert>
      </Snackbar>
    </div>
  );
}
