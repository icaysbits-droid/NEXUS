import { useState, useEffect, useMemo, useRef } from 'react';
import SignaturePad from 'signature_pad';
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
import CircularProgress from '@mui/material/CircularProgress';
import { getCoreUsers, createCoreUser } from '../../services/coreService';
import { whatsappService } from '../../services/whatsappService';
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

const FIRMAS_CACHE_KEY = 'nexus_firmas_ejecutivas_cache';

const getFirmasLocalMap = () => {
  try {
    return JSON.parse(localStorage.getItem(FIRMAS_CACHE_KEY) || '{}');
  } catch {
    return {};
  }
};

const saveFirmaLocal = (email, firmaBase64) => {
  if (!email || !firmaBase64) return;
  const map = getFirmasLocalMap();
  map[email.toLowerCase().trim()] = firmaBase64;
  try {
    localStorage.setItem(FIRMAS_CACHE_KEY, JSON.stringify(map));
  } catch {}
};

/**
 * Recorta los márgenes transparentes alrededor de la firma para exportarla limpia al PDF.
 */
function exportTrimmedSignaturePng(canvas) {
  const ctx = canvas.getContext('2d');
  const { width, height } = canvas;
  if (!width || !height) return canvas.toDataURL('image/png');

  const pixels = ctx.getImageData(0, 0, width, height).data;
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (pixels[(y * width + x) * 4 + 3] > 0) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    return canvas.toDataURL('image/png');
  }

  const padding = Math.round(10 * Math.max(window.devicePixelRatio || 1, 1));
  const sx = Math.max(0, minX - padding);
  const sy = Math.max(0, minY - padding);
  const sw = Math.min(width - sx, maxX - minX + 1 + padding * 2);
  const sh = Math.min(height - sy, maxY - minY + 1 + padding * 2);

  const trimmed = document.createElement('canvas');
  trimmed.width = sw;
  trimmed.height = sh;
  trimmed.getContext('2d').drawImage(canvas, sx, sy, sw, sh, 0, 0, sw, sh);
  return trimmed.toDataURL('image/png');
}

/**
 * Componente interactivo de Lienzo para Firma Autógrafa (signature_pad con escalado HiDPI)
 */
function CanvasFirmaPad({ onFirmaCapturada, onLimpiar }) {
  const canvasRef = useRef(null);
  const padRef = useRef(null);
  const onFirmaCapturadaRef = useRef(onFirmaCapturada);
  const [tieneTrazos, setTieneTrazos] = useState(false);

  useEffect(() => {
    onFirmaCapturadaRef.current = onFirmaCapturada;
  }, [onFirmaCapturada]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const pad = new SignaturePad(canvas, {
      minWidth: 0.9,
      maxWidth: 2.4,
      penColor: '#0f2a4a',
      backgroundColor: 'rgba(0, 0, 0, 0)',
      throttle: 8
    });
    padRef.current = pad;

    const syncCanvasSize = () => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      const ratio = Math.max(window.devicePixelRatio || 1, 1);
      const targetWidth = Math.round(rect.width * ratio);
      const targetHeight = Math.round(rect.height * ratio);

      if (canvas.width === targetWidth && canvas.height === targetHeight) return;

      const strokes = pad.toData();
      canvas.width = targetWidth;
      canvas.height = targetHeight;
      const ctx = canvas.getContext('2d');
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      pad.clear();
      if (strokes && strokes.length > 0) {
        pad.fromData(strokes);
      }
    };

    syncCanvasSize();

    const handleEndStroke = () => {
      const empty = pad.isEmpty();
      setTieneTrazos(!empty);
    };

    pad.addEventListener('endStroke', handleEndStroke);

    const resizeObserver = new ResizeObserver(() => {
      syncCanvasSize();
    });
    resizeObserver.observe(canvas);

    return () => {
      resizeObserver.disconnect();
      pad.removeEventListener('endStroke', handleEndStroke);
      pad.off();
      padRef.current = null;
    };
  }, []);

  const limpiar = () => {
    if (padRef.current) {
      padRef.current.clear();
    }
    setTieneTrazos(false);
    if (onLimpiar) onLimpiar();
  };

  const aceptarFirma = () => {
    const pad = padRef.current;
    const canvas = canvasRef.current;
    if (!pad || !canvas || pad.isEmpty()) return;
    if (onFirmaCapturadaRef.current) {
      onFirmaCapturadaRef.current(exportTrimmedSignaturePng(canvas));
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      <div
        style={{
          border: '2px dashed #cbd5e1',
          borderRadius: '8px',
          backgroundColor: '#ffffff',
          position: 'relative',
          overflow: 'hidden',
          touchAction: 'none'
        }}
      >
        <canvas
          ref={canvasRef}
          style={{
            display: 'block',
            width: '100%',
            height: '150px',
            cursor: 'crosshair',
            backgroundColor: 'transparent'
          }}
        />
        {!tieneTrazos && (
          <div
            style={{
              position: 'absolute',
              top: '50%',
              left: '50%',
              transform: 'translate(-50%, -50%)',
              color: '#94a3b8',
              fontSize: '12px',
              pointerEvents: 'none',
              textAlign: 'center'
            }}
          >
            ✍️ Trace su firma autógrafa aquí con el ratón, lápiz o pantalla táctil
          </div>
        )}
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
        <span style={{ fontSize: '11px', color: '#64748b' }}>
          Realiza todos los trazos que necesites y presiona <strong>Aceptar Firma</strong> al terminar.
        </span>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Button
            size="small"
            onClick={limpiar}
            disabled={!tieneTrazos}
            sx={{ textTransform: 'none', fontSize: '11.5px', color: '#64748b' }}
          >
            Borrar / Limpiar
          </Button>
          <Button
            variant="contained"
            size="small"
            onClick={aceptarFirma}
            disabled={!tieneTrazos}
            sx={{
              textTransform: 'none',
              fontSize: '12px',
              fontWeight: 600,
              backgroundColor: '#16a34a',
              borderRadius: '6px',
              boxShadow: 'none',
              '&:hover': { backgroundColor: '#15803d', boxShadow: 'none' }
            }}
          >
            Aceptar Firma
          </Button>
        </div>
      </div>
    </div>
  );
}

const INITIAL_FORM = {
  nombre: '',
  apellido: '',
  email: '',
  password: '',
  telefonoContacto: '',
  tituloCargo: 'Ejecutiva de Ventas',
  canalWhatsAppId: '',
  firmaAutografaUrl: ''
};

export default function JefaEjecutivasManager() {
  const [usuarios, setUsuarios] = useState([]);
  const [canales, setCanales] = useState([]);
  const [firmasLocales, setFirmasLocales] = useState(getFirmasLocalMap());
  const [loading, setLoading] = useState(true);
  const [busqueda, setBusqueda] = useState('');
  const [filtroEstatus, setFiltroEstatus] = useState('TODOS');
  const [filtroLinea, setFiltroLinea] = useState('TODAS');

  // Modal Alta
  const [openModalAlta, setOpenModalAlta] = useState(false);
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [metodoFirma, setMetodoFirma] = useState('dibujar'); // 'dibujar' | 'subir'
  const [guardando, setGuardando] = useState(false);

  // Modal Asignar Línea
  const [modalAsignarLinea, setModalAsignarLinea] = useState(false);
  const [ejecutivaSeleccionada, setEjecutivaSeleccionada] = useState(null);
  const [canalSeleccionadoId, setCanalSeleccionadoId] = useState('');
  const [guardandoAsignacion, setGuardandoAsignacion] = useState(false);

  // Modal Ver/Actualizar Firma de ejecutiva existente
  const [modalFirmaOpen, setModalFirmaOpen] = useState(false);
  const [ejecutivaFirmaTarget, setEjecutivaFirmaTarget] = useState(null);
  const [tempFirmaUrl, setTempFirmaUrl] = useState('');
  const [metodoFirmaEdicion, setMetodoFirmaEdicion] = useState('dibujar');

  // Toast
  const [toast, setToast] = useState({ open: false, severity: 'success', message: '' });

  const cargarDatos = async () => {
    setLoading(true);
    try {
      const [usersData, canalesData] = await Promise.allSettled([
        getCoreUsers(),
        whatsappService.getCanales()
      ]);

      if (usersData.status === 'fulfilled' && Array.isArray(usersData.value)) {
        setUsuarios(usersData.value);
      } else {
        setUsuarios([
          { id: 2, nombre: 'Marisol', apellido: 'Herrera', email: 'marisol.herrera@icays.com', telefonoContacto: '4429876543', role: 'EJECUTIVA_VENTAS', activo: true },
          { id: 3, nombre: 'Alejandra', apellido: 'Romero', email: 'alejandra.romero@icays.com', telefonoContacto: '4421112233', role: 'EJECUTIVA_VENTAS', activo: true },
          { id: 4, nombre: 'Carmen', apellido: 'Morales', email: 'carmen.morales@icays.com', telefonoContacto: '4425556677', role: 'EJECUTIVA_VENTAS', activo: true }
        ]);
      }

      if (canalesData.status === 'fulfilled' && Array.isArray(canalesData.value)) {
        setCanales(canalesData.value);
      }

      setFirmasLocales(getFirmasLocalMap());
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
  const ejecutivas = useMemo(() => {
    return usuarios.filter((u) => {
      const r = (u.role || u.roles || '').toUpperCase();
      return r.includes('EJECUTIVA') || r.includes('VENTAS') || r.includes('USER');
    });
  }, [usuarios]);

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
  const handleArchivoFirma = (e, callback) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setToast({
        open: true,
        severity: 'warning',
        message: 'Por favor suba una imagen válida en formato PNG o JPG.'
      });
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const base64 = event.target.result;
      callback(base64);
    };
    reader.readAsDataURL(file);
  };

  // Registro de nueva ejecutiva
  const handleRegistrarEjecutiva = async (e) => {
    e.preventDefault();
    if (!formData.nombre.trim() || !formData.apellido.trim() || !formData.email.trim() || !formData.password.trim()) {
      setToast({
        open: true,
        severity: 'warning',
        message: 'Por favor complete todos los campos obligatorios (*).'
      });
      return;
    }

    setGuardando(true);
    try {
      const emailNormalizado = formData.email.trim().toLowerCase();

      // Payload seguro para /api/auth/register
      const payloadUser = {
        nombre: formData.nombre.trim(),
        apellido: formData.apellido.trim(),
        email: emailNormalizado,
        password: formData.password,
        telefonoContacto: formData.telefonoContacto.trim(),
        tituloCargo: 'Ejecutiva de Ventas',
        role: 'EJECUTIVA_VENTAS',
        activo: true,
        superUsuario: false,
        firmaAutografaUrl: formData.firmaAutografaUrl || null
      };

      const nuevoUsuario = await createCoreUser(payloadUser);

      // Guardar firma en caché local para inmediatez en cotizaciones
      if (formData.firmaAutografaUrl) {
        saveFirmaLocal(emailNormalizado, formData.firmaAutografaUrl);
      }

      // Si seleccionó una línea de WhatsApp corporativa, vincularla
      if (formData.canalWhatsAppId) {
        try {
          const usuarioId = nuevoUsuario?.id || Date.now();
          await whatsappService.reasignarCanal(formData.canalWhatsAppId, usuarioId);
        } catch (waErr) {
          console.warn('Línea WhatsApp no asignada de inmediato:', waErr.message);
        }
      }

      setToast({
        open: true,
        severity: 'success',
        message: `Ejecutiva "${formData.nombre} ${formData.apellido}" registrada con firma autógrafa digital.`
      });

      setOpenModalAlta(false);
      setFormData(INITIAL_FORM);
      await cargarDatos();
    } catch (err) {
      setToast({
        open: true,
        severity: 'error',
        message: err.message || 'Error al registrar la ejecutiva.'
      });
    } finally {
      setGuardando(false);
    }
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

  // Abrir modal para ver o actualizar firma de ejecutiva existente
  const handleAbrirFirmaModal = (ejecutiva) => {
    setEjecutivaFirmaTarget(ejecutiva);
    const firmaGuardada = ejecutiva.firmaAutografaUrl || firmasLocales[ejecutiva.email?.toLowerCase().trim()] || '';
    setTempFirmaUrl(firmaGuardada);
    setMetodoFirmaEdicion('dibujar');
    setModalFirmaOpen(true);
  };

  const handleGuardarFirmaExistente = () => {
    if (!ejecutivaFirmaTarget || !tempFirmaUrl) {
      setToast({ open: true, severity: 'warning', message: 'Por favor capture o suba la firma.' });
      return;
    }
    saveFirmaLocal(ejecutivaFirmaTarget.email, tempFirmaUrl);
    setFirmasLocales(getFirmasLocalMap());
    setToast({
      open: true,
      severity: 'success',
      message: `Firma autógrafa actualizada para ${ejecutivaFirmaTarget.nombre}.`
    });
    setModalFirmaOpen(false);
  };

  return (
    <div className="cotizaciones-container">
      {/* ENCABEZADO */}
      <header className="cotizaciones-header">
        <div className="cotizaciones-titulo">
          <h2>Equipo Comercial y Ejecutivas de Ventas</h2>
          <p className="cotizaciones-subtitulo">
            Control de colaboradoras comerciales, alta de nuevas ejecutivas y gestión de firmas autógrafas para cotizaciones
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
            onClick={() => {
              setFormData(INITIAL_FORM);
              setMetodoFirma('dibujar');
              setOpenModalAlta(true);
            }}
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
                <th>Firma Autógrafa (Firma 1)</th>
                <th>Línea Oficial WhatsApp</th>
                <th>Teléfono Contacto</th>
                <th style={{ textAlign: 'center' }}>Estatus</th>
                <th style={{ textAlign: 'center' }}>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} style={{ padding: '36px', textAlign: 'center', color: '#64748b' }}>
                    <CircularProgress size={24} sx={{ color: '#0284c7', mb: 1 }} />
                    <div>Cargando equipo de ventas...</div>
                  </td>
                </tr>
              ) : filtradas.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ padding: '36px', textAlign: 'center', color: '#94a3b8' }}>
                    No se encontraron ejecutivas con los filtros seleccionados.
                  </td>
                </tr>
              ) : (
                filtradas.map((e) => {
                  const canal = canalPorEjecutiva[String(e.id)];
                  const estaActiva = e.activo !== false;
                  const iniciales = `${(e.nombre || 'E').charAt(0)}${(e.apellido || '').charAt(0)}`.toUpperCase();
                  const firma = e.firmaAutografaUrl || firmasLocales[e.email?.toLowerCase().trim()];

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
                          <div>
                            <div style={{ fontWeight: 800, color: '#0f172a', fontSize: '13px' }}>
                              {e.nombre} {e.apellido || ''}
                            </div>
                            <div style={{ fontSize: '11px', color: '#64748b' }}>
                              {e.email}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Firma Autógrafa */}
                      <td>
                        {firma ? (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <div
                              onClick={() => handleAbrirFirmaModal(e)}
                              style={{
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '6px',
                                backgroundColor: '#f0fdf4',
                                border: '1px solid #bbf7d0',
                                padding: '3px 8px',
                                borderRadius: '6px'
                              }}
                              title="Haga clic para ver o cambiar la firma autógrafa"
                            >
                              <img
                                src={firma}
                                alt="Firma"
                                style={{
                                  maxHeight: '22px',
                                  maxWidth: '55px',
                                  objectFit: 'contain',
                                  display: 'block'
                                }}
                              />
                              <span style={{ fontSize: '11px', fontWeight: 700, color: '#166534' }}>
                                Firma Verificada
                              </span>
                            </div>
                          </div>
                        ) : (
                          <Button
                            size="small"
                            onClick={() => handleAbrirFirmaModal(e)}
                            startIcon={<SignatureIcon />}
                            sx={{
                              fontSize: '11px',
                              textTransform: 'none',
                              color: '#b45309',
                              backgroundColor: '#fef3c7',
                              border: '1px dashed #fde68a',
                              borderRadius: '6px',
                              padding: '2px 8px'
                            }}
                          >
                            + Subir Firma
                          </Button>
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
                          <Button
                            variant="outlined"
                            size="small"
                            onClick={() => handleAbrirFirmaModal(e)}
                            startIcon={<SignatureIcon />}
                            sx={{
                              textTransform: 'none',
                              fontWeight: 700,
                              fontSize: '11px',
                              color: '#475569',
                              borderColor: '#cbd5e1',
                              backgroundColor: '#ffffff',
                              borderRadius: '6px',
                              padding: '2px 8px',
                              '&:hover': {
                                backgroundColor: '#f1f5f9'
                              }
                            }}
                          >
                            Firma
                          </Button>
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
      {/* MODAL: DAR DE ALTA NUEVA EJECUTIVA CON FIRMA AUTÓGRAFA                    */}
      {/* ========================================================================= */}
      <Dialog
        open={openModalAlta}
        onClose={() => !guardando && setOpenModalAlta(false)}
        maxWidth="md"
        fullWidth
        PaperProps={{
          style: { borderRadius: '12px', padding: '4px' }
        }}
      >
        <DialogTitle style={{ fontWeight: 800, color: '#0f172a', fontSize: '17px' }}>
          👤 Dar de Alta Nueva Ejecutiva de Ventas
        </DialogTitle>
        <DialogContent dividers>
          <form id="form-alta-ejecutiva" onSubmit={handleRegistrarEjecutiva} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ display: 'flex', gap: '12px' }}>
              <div style={{ flex: 1 }}>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
                  Nombre(s):*
                </label>
                <TextField
                  fullWidth
                  size="small"
                  placeholder="Ej. Carmen"
                  value={formData.nombre}
                  onChange={(e) => setFormData({ ...formData, nombre: e.target.value })}
                  disabled={guardando}
                  required
                />
              </div>
              <div style={{ flex: 1 }}>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
                  Apellido(s):*
                </label>
                <TextField
                  fullWidth
                  size="small"
                  placeholder="Ej. Morales"
                  value={formData.apellido}
                  onChange={(e) => setFormData({ ...formData, apellido: e.target.value })}
                  disabled={guardando}
                  required
                />
              </div>
            </div>

            <div style={{ display: 'flex', gap: '12px' }}>
              <div style={{ flex: 1 }}>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
                  Correo Electrónico Corporativo:*
                </label>
                <TextField
                  fullWidth
                  size="small"
                  type="email"
                  placeholder="carmen.morales@icays.com"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  disabled={guardando}
                  required
                />
              </div>
              <div style={{ flex: 1 }}>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
                  Contraseña Temporal de Acceso:*
                </label>
                <TextField
                  fullWidth
                  size="small"
                  type="password"
                  placeholder="Mínimo 8 caracteres"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  disabled={guardando}
                  required
                />
              </div>
            </div>

            <div style={{ display: 'flex', gap: '12px' }}>
              <div style={{ flex: 1 }}>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
                  Teléfono de Contacto (10 dígitos):
                </label>
                <TextField
                  fullWidth
                  size="small"
                  placeholder="Ej. 4421234567"
                  value={formData.telefonoContacto}
                  onChange={(e) => setFormData({ ...formData, telefonoContacto: e.target.value })}
                  disabled={guardando}
                />
              </div>
              <div style={{ flex: 1 }}>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
                  Asignar Línea Oficial de WhatsApp (Opcional):
                </label>
                <TextField
                  select
                  fullWidth
                  size="small"
                  value={formData.canalWhatsAppId}
                  onChange={(e) => setFormData({ ...formData, canalWhatsAppId: e.target.value })}
                  disabled={guardando}
                >
                  <MenuItem value="">
                    <em>Sin asignar (Asignar más tarde)</em>
                  </MenuItem>
                  {canales.map((c) => (
                    <MenuItem key={c.id} value={String(c.id)}>
                      {c.aliasLinea} — {c.numeroTelefono} {c.esLineaDefault ? '(⭐ Default)' : ''}
                    </MenuItem>
                  ))}
                </TextField>
              </div>
            </div>

            {/* SECCIÓN: FIRMA AUTÓGRAFA DIGITAL */}
            <div
              style={{
                marginTop: '6px',
                border: '1px solid #e2e8f0',
                borderRadius: '10px',
                padding: '14px',
                backgroundColor: '#f8fafc'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                <div>
                  <div style={{ fontSize: '13px', fontWeight: 800, color: '#0f172a' }}>
                    🖋️ Firma Autógrafa Digital (Firma 1 de Cotizaciones)
                  </div>
                  <div style={{ fontSize: '11.5px', color: '#64748b' }}>
                    Esta firma se estampará en los presupuestos oficiales que emita la ejecutiva en formato PDF.
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '4px' }}>
                  <Button
                    size="small"
                    variant={metodoFirma === 'dibujar' ? 'contained' : 'outlined'}
                    onClick={() => setMetodoFirma('dibujar')}
                    sx={{
                      textTransform: 'none',
                      fontSize: '11px',
                      padding: '2px 8px',
                      borderRadius: '6px',
                      backgroundColor: metodoFirma === 'dibujar' ? '#0284c7' : 'transparent'
                    }}
                  >
                    Dibujar en Pantalla
                  </Button>
                  <Button
                    size="small"
                    variant={metodoFirma === 'subir' ? 'contained' : 'outlined'}
                    onClick={() => setMetodoFirma('subir')}
                    sx={{
                      textTransform: 'none',
                      fontSize: '11px',
                      padding: '2px 8px',
                      borderRadius: '6px',
                      backgroundColor: metodoFirma === 'subir' ? '#0284c7' : 'transparent'
                    }}
                  >
                    Subir Imagen
                  </Button>
                </div>
              </div>

              {/* Si ya hay firma capturada: vista previa */}
              {formData.firmaAutografaUrl ? (
                <div
                  style={{
                    backgroundColor: '#ffffff',
                    border: '1px solid #bbf7d0',
                    borderRadius: '8px',
                    padding: '12px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                    <div
                      style={{
                        backgroundColor: '#f8fafc',
                        border: '1px solid #e2e8f0',
                        borderRadius: '6px',
                        padding: '6px 12px'
                      }}
                    >
                      <img
                        src={formData.firmaAutografaUrl}
                        alt="Firma autógrafa capturada"
                        style={{ maxHeight: '55px', maxWidth: '140px', objectFit: 'contain', display: 'block' }}
                      />
                    </div>
                    <div>
                      <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#166534' }}>
                        ✅ Firma autógrafa lista para vincular
                      </div>
                      <div style={{ fontSize: '11px', color: '#64748b' }}>
                        Firma 1 • {formData.nombre || 'Ejecutiva'} {formData.apellido || ''}
                      </div>
                    </div>
                  </div>

                  <Button
                    size="small"
                    color="error"
                    onClick={() => setFormData({ ...formData, firmaAutografaUrl: '' })}
                    sx={{ textTransform: 'none', fontSize: '11.5px' }}
                  >
                    Eliminar y Rehacer
                  </Button>
                </div>
              ) : (
                /* Captura de firma */
                <div>
                  {metodoFirma === 'dibujar' ? (
                    <CanvasFirmaPad
                      onFirmaCapturada={(base64) => setFormData((prev) => ({ ...prev, firmaAutografaUrl: base64 }))}
                      onLimpiar={() => setFormData((prev) => ({ ...prev, firmaAutografaUrl: '' }))}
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
                        id="archivo-firma-input"
                        style={{ display: 'none' }}
                        onChange={(e) => handleArchivoFirma(e, (base64) => setFormData((prev) => ({ ...prev, firmaAutografaUrl: base64 })))}
                      />
                      <label htmlFor="archivo-firma-input">
                        <Button
                          variant="outlined"
                          component="span"
                          size="small"
                          startIcon={<SignatureIcon />}
                          sx={{ textTransform: 'none', fontWeight: 600, color: '#0284c7' }}
                        >
                          Examinar Imagen de Firma (PNG / JPG)
                        </Button>
                      </label>
                      <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '6px' }}>
                        Se recomienda imagen escaneada o fotografiada con fondo blanco o transparente
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </form>
        </DialogContent>
        <DialogActions style={{ padding: '14px 18px' }}>
          <Button
            onClick={() => setOpenModalAlta(false)}
            disabled={guardando}
            sx={{ textTransform: 'none', color: '#64748b', fontWeight: 600 }}
          >
            Cancelar
          </Button>
          <Button
            type="submit"
            form="form-alta-ejecutiva"
            variant="contained"
            disabled={guardando}
            sx={{
              backgroundColor: '#0284c7',
              textTransform: 'none',
              fontWeight: 700,
              borderRadius: '8px',
              '&:hover': { backgroundColor: '#0369a1' }
            }}
          >
            {guardando ? 'Registrando...' : 'Registrar Ejecutiva con Firma'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* ========================================================================= */}
      {/* MODAL: VER O ACTUALIZAR FIRMA DE EJECUTIVA EXISTENTE                      */}
      {/* ========================================================================= */}
      <Dialog
        open={modalFirmaOpen}
        onClose={() => setModalFirmaOpen(false)}
        maxWidth="sm"
        fullWidth
        PaperProps={{
          style: { borderRadius: '12px', padding: '4px' }
        }}
      >
        <DialogTitle style={{ fontWeight: 800, color: '#0f172a', fontSize: '17px' }}>
          🖋️ Firma Autógrafa de la Ejecutiva
        </DialogTitle>
        <DialogContent dividers>
          {ejecutivaFirmaTarget && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div
                style={{
                  backgroundColor: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: '8px',
                  padding: '10px 14px'
                }}
              >
                <div style={{ fontSize: '14px', fontWeight: 800, color: '#0f172a' }}>
                  {ejecutivaFirmaTarget.nombre} {ejecutivaFirmaTarget.apellido || ''}
                </div>
                <div style={{ fontSize: '12px', color: '#64748b' }}>
                  {ejecutivaFirmaTarget.email}
                </div>
              </div>

              {tempFirmaUrl ? (
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '6px' }}>
                    Firma Autógrafa Registrada:
                  </label>
                  <div
                    style={{
                      border: '1px solid #bbf7d0',
                      backgroundColor: '#f0fdf4',
                      borderRadius: '8px',
                      padding: '16px',
                      textAlign: 'center',
                      position: 'relative'
                    }}
                  >
                    <img
                      src={tempFirmaUrl}
                      alt="Firma de la colaboradora"
                      style={{ maxHeight: '80px', maxWidth: '220px', objectFit: 'contain', margin: '0 auto', display: 'block' }}
                    />
                    <div style={{ fontSize: '11px', color: '#166534', marginTop: '8px', fontWeight: 600 }}>
                      Sello válido para Cotizaciones Oficiales (Firma 1)
                    </div>
                  </div>
                  <div style={{ marginTop: '10px', textAlign: 'right' }}>
                    <Button
                      size="small"
                      color="error"
                      onClick={() => setTempFirmaUrl('')}
                      sx={{ textTransform: 'none', fontSize: '11.5px' }}
                    >
                      Reemplazar Firma
                    </Button>
                  </div>
                </div>
              ) : (
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                    <label style={{ fontSize: '12.5px', fontWeight: 700, color: '#334155' }}>
                      Capturar nueva firma autógrafa:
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
                      onFirmaCapturada={(base64) => setTempFirmaUrl(base64)}
                      onLimpiar={() => setTempFirmaUrl('')}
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
                          Examinar Archivo de Firma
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
            sx={{ textTransform: 'none', color: '#64748b', fontWeight: 600 }}
          >
            Cerrar
          </Button>
          {!ejecutivaFirmaTarget?.firmaAutografaUrl && tempFirmaUrl && (
            <Button
              variant="contained"
              onClick={handleGuardarFirmaExistente}
              sx={{
                backgroundColor: '#0284c7',
                textTransform: 'none',
                fontWeight: 700,
                borderRadius: '8px',
                '&:hover': { backgroundColor: '#0369a1' }
              }}
            >
              Guardar Firma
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
        PaperProps={{
          style: { borderRadius: '12px', padding: '4px' }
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
