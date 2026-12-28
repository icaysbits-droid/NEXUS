import { useCallback, useEffect, useMemo, useState } from 'react';
import EjecutivaNav from './EjecutivaNav';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import IconButton from '@mui/material/IconButton';
import Snackbar from '@mui/material/Snackbar';
import SvgIcon from '@mui/material/SvgIcon';
import Tooltip from '@mui/material/Tooltip';
import SolicitudServicioDrawer from './SolicitudServicioDrawer';
import SolicitudServicioPdfModal from './SolicitudServicioPdfModal';
import { useCotizaciones } from '../../hooks/useCotizaciones';
import { solicitudServicioService } from '../../services/solicitudServicioService';
import '../../css/EjecutivaDashboard.css';
import '../../css/clientes_eject.css';
import '../../css/ListaGeneral.css';
import '../../css/core_control.css';
import '../../css/Cotizaciones.css';

function EyeIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 16 }}>
      <path d="M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zM12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z" />
    </SvgIcon>
  );
}

function EditIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 16 }}>
      <path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a.996.996 0 0 0 0-1.41l-2.34-2.34a.996.996 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z" />
    </SvgIcon>
  );
}

function PlusIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 18 }}>
      <path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z" />
    </SvgIcon>
  );
}

const formatMoney = (v) =>
  Number(v || 0).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function GenerarSsEjecutiva({ user, onLogout, activeTab = 'generar-ss', setActiveTab }) {
  const { cotizaciones } = useCotizaciones();
  const [solicitudes, setSolicitudes] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState('');
  const [busqueda, setBusqueda] = useState('');

  // Drawer de emisión / edición VEF-01
  const [drawerAbierto, setDrawerAbierto] = useState(false);
  const [solicitudEditar, setSolicitudEditar] = useState(null);
  const [folioSugerido, setFolioSugerido] = useState('');
  const [ultimoConsecutivo, setUltimoConsecutivo] = useState(null);
  const [guardando, setGuardando] = useState(false);

  // Modal de vista previa PDF VEF-01
  const [ssPreview, setSsPreview] = useState(null);
  const [toast, setToast] = useState({ open: false, severity: 'success', message: '' });

  const cargarSolicitudes = useCallback(async () => {
    setCargando(true);
    setErrorCarga('');
    try {
      const data = await solicitudServicioService.listar();
      setSolicitudes(data);
    } catch (err) {
      setErrorCarga(err instanceof Error ? err.message : 'No se pudieron cargar las Solicitudes de Servicio.');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    void cargarSolicitudes();
  }, [cargarSolicitudes]);

  const cotizacionesElegibles = useMemo(
    () => (Array.isArray(cotizaciones) ? cotizaciones.filter((c) => Boolean(c.cliente?.id || c.clienteId)) : []),
    [cotizaciones],
  );

  const solicitudesFiltradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    if (!q) return solicitudes;
    return solicitudes.filter((s) => {
      const folio = (s.folioSs || '').toLowerCase();
      const cotFolio = (s.cotizacion?.folio || '').toLowerCase();
      const cliente = (s.cliente?.razonSocial || '').toLowerCase();
      const clave = (s.cliente?.claveCliente || '').toLowerCase();
      return folio.includes(q) || cotFolio.includes(q) || cliente.includes(q) || clave.includes(q);
    });
  }, [solicitudes, busqueda]);

  const abrirDrawerNueva = async () => {
    setSolicitudEditar(null);
    let siguiente = '';
    let ultimo = null;
    try {
      const info = await solicitudServicioService.obtenerSiguienteFolio();
      siguiente = info.siguienteFolio || '';
      ultimo = info.ultimoNumero;
    } catch {
      siguiente = '';
    }
    setFolioSugerido(siguiente);
    setUltimoConsecutivo(ultimo);
    setDrawerAbierto(true);
  };

  const abrirDrawerEditar = (ss) => {
    setSolicitudEditar(ss);
    setFolioSugerido(ss.folioSs || '');
    setUltimoConsecutivo(null);
    setDrawerAbierto(true);
  };

  const handleGuardarSolicitud = async (payload, idEditar) => {
    setGuardando(true);
    try {
      const guardada = idEditar
        ? await solicitudServicioService.actualizar(idEditar, payload)
        : await solicitudServicioService.crear(payload);

      setDrawerAbierto(false);
      await cargarSolicitudes();
      setSsPreview(guardada);
      setToast({
        open: true,
        severity: 'success',
        message: idEditar
          ? `Solicitud de Servicio No. ${guardada.folioSs} actualizada.`
          : `Solicitud de Servicio No. ${guardada.folioSs} emitida correctamente.`,
      });
    } finally {
      setGuardando(false);
    }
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
          <header
            className="cotizaciones-header"
            style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}
          >
            <div>
              <h1 style={{ margin: 0, fontSize: '22px', fontWeight: 800, color: '#0f2a4a' }}>
                Solicitudes de Servicio (VEF-01)
              </h1>
              <p style={{ margin: '4px 0 0', fontSize: '13px', color: '#64748b' }}>
                Emisión oficial de Solicitudes de Servicio ligadas a cotizaciones, con consecutivo editable y formato PDF VEF-01.
              </p>
            </div>

            <Button
              variant="contained"
              startIcon={<PlusIcon />}
              onClick={() => void abrirDrawerNueva()}
              sx={{
                textTransform: 'none',
                fontWeight: 700,
                borderRadius: '10px',
                backgroundColor: '#0284c7',
                px: 2.2,
              }}
            >
              Nueva Solicitud de Servicio
            </Button>
          </header>

          {errorCarga && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {errorCarga}
            </Alert>
          )}

          <div className="core-panel-card" style={{ padding: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', marginBottom: '14px', flexWrap: 'wrap' }}>
              <input
                type="text"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar por No. de SS, folio de cotización, clave o cliente..."
                className="core-search-input"
                style={{ minWidth: '300px', flex: '1 1 300px' }}
              />
              <span style={{ fontSize: '12.5px', color: '#64748b', fontWeight: 600 }}>
                {solicitudesFiltradas.length} solicitud(es) emitida(s)
              </span>
            </div>

            {cargando ? (
              <div style={{ textAlign: 'center', padding: '32px' }}>
                <CircularProgress size={26} />
              </div>
            ) : solicitudesFiltradas.length === 0 ? (
              <Alert severity="info">
                Aún no hay Solicitudes de Servicio registradas. Haz clic en <strong>Nueva Solicitud de Servicio</strong> para abrir el drawer de registro y capturar el último número de SS que llevan.
              </Alert>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table className="clientes-table" style={{ width: '100%' }}>
                  <thead>
                    <tr>
                      <th>No. SS</th>
                      <th>Fecha</th>
                      <th>Cotización</th>
                      <th>Cliente</th>
                      <th>Facturar</th>
                      <th>Forma de Pago</th>
                      <th style={{ textAlign: 'right' }}>Total MXN</th>
                      <th style={{ textAlign: 'center' }}>Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {solicitudesFiltradas.map((ss) => (
                      <tr key={ss.id}>
                        <td style={{ fontWeight: 800, color: '#0f2a4a' }}>{ss.folioSs}</td>
                        <td>{ss.fechaEmision}</td>
                        <td style={{ fontFamily: 'monospace', fontWeight: 700 }}>{ss.cotizacion?.folio || '—'}</td>
                        <td>
                          <div style={{ fontWeight: 700 }}>{ss.cliente?.razonSocial || '—'}</div>
                          <div style={{ fontSize: '11.5px', color: '#64748b' }}>{ss.cliente?.claveCliente || ''}</div>
                        </td>
                        <td>{ss.facturar ? 'SI' : 'NO'}</td>
                        <td>{ss.formaPago || '—'}</td>
                        <td style={{ textAlign: 'right', fontWeight: 700 }}>
                          ${formatMoney(ss.total)}
                        </td>
                        <td style={{ textAlign: 'center', whiteSpace: 'nowrap' }}>
                          <Tooltip title="Ver / Imprimir PDF VEF-01" arrow>
                            <IconButton
                              size="small"
                              onClick={() => setSsPreview(ss)}
                              sx={{ color: '#0284c7' }}
                            >
                              <EyeIcon />
                            </IconButton>
                          </Tooltip>
                          <Tooltip title="Editar Solicitud de Servicio" arrow>
                            <IconButton
                              size="small"
                              onClick={() => abrirDrawerEditar(ss)}
                              sx={{ color: '#475569' }}
                            >
                              <EditIcon />
                            </IconButton>
                          </Tooltip>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Drawer lateral de registro / edición VEF-01 */}
      <SolicitudServicioDrawer
        open={drawerAbierto}
        onClose={() => setDrawerAbierto(false)}
        solicitudEditar={solicitudEditar}
        cotizacionesElegibles={cotizacionesElegibles}
        folioSugerido={folioSugerido}
        ultimoConsecutivo={ultimoConsecutivo}
        guardando={guardando}
        onGuardar={handleGuardarSolicitud}
      />

      {/* Visor PDF Oficial VEF-01 */}
      <SolicitudServicioPdfModal
        open={Boolean(ssPreview)}
        onClose={() => setSsPreview(null)}
        solicitud={ssPreview}
      />

      <Snackbar
        open={toast.open}
        autoHideDuration={5000}
        onClose={() => setToast((p) => ({ ...p, open: false }))}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        <Alert severity={toast.severity} variant="filled" onClose={() => setToast((p) => ({ ...p, open: false }))}>
          {toast.message}
        </Alert>
      </Snackbar>
    </div>
  );
}
