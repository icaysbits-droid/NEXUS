import { useState, useMemo } from 'react';
import Button from '@mui/material/Button';
import SvgIcon from '@mui/material/SvgIcon';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogActions from '@mui/material/DialogActions';
import Snackbar from '@mui/material/Snackbar';
import Alert from '@mui/material/Alert';

function CheckIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 15 }}>
      <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" />
    </SvgIcon>
  );
}

function CloseIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 15 }}>
      <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" />
    </SvgIcon>
  );
}

const parseMonto = (val) => (typeof val === 'number' ? val : parseFloat(val) || 0);

/**
 * Bandeja de Autorización de Cotizaciones (Firma 2) para la Jefa de Ventas.
 * Consume PATCH /api/cotizaciones/{id}/autorizar?aprobar=true|false.
 */
export default function JefaCotizacionesAutorizacion({ cotizacionesState }) {
  const {
    cotizaciones = [],
    loading,
    error,
    loadCotizaciones,
    autorizarORechazar
  } = cotizacionesState;

  const [busqueda, setBusqueda] = useState('');
  const [filtroEstatus, setFiltroEstatus] = useState('TODOS');
  const [filtroEjecutiva, setFiltroEjecutiva] = useState('TODAS');

  const [accionModal, setAccionModal] = useState(null); // { cotizacion, aprobar }
  const [procesando, setProcesando] = useState(false);
  const [toast, setToast] = useState({ open: false, severity: 'success', message: '' });

  const getEjecutivaNombre = (u) => {
    if (!u) return 'Sin asignar';
    return `${u.nombre || ''} ${u.apellido || ''}`.trim() || u.email || 'Sin asignar';
  };

  const getClienteNombre = (c) =>
    c.cliente?.razonSocial || c.cliente?.razon_social || c.cliente?.rfc || c.clienteNombre || 'Sin Cliente';

  const ejecutivasDisponibles = useMemo(() => {
    const set = new Set();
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
        message: `Cotización ${cotizacion.folio} ${aprobar ? 'aprobada (Firma 2)' : 'rechazada'} correctamente.`
      });
      setAccionModal(null);
    } catch (err) {
      setToast({
        open: true,
        severity: 'error',
        message: err.message || 'No se pudo procesar la autorización.'
      });
    } finally {
      setProcesando(false);
    }
  };

  return (
    <div className="cotizaciones-container">
      <header className="cotizaciones-header">
        <div className="cotizaciones-titulo">
          <h2>Autorización de Cotizaciones (Firma 2)</h2>
          <p className="cotizaciones-subtitulo">
            Revisión comercial, validación de descuentos y autorización oficial de propuestas emitidas por las ejecutivas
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
              <option value="PENDIENTE">Pendientes Firma 2</option>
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
              <Button size="small" variant="outlined" color="error" onClick={loadCotizaciones}>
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
                <th>Ejecutiva (Firma 1)</th>
                <th>Cliente</th>
                <th>Modelo / Matriz</th>
                <th style={{ textAlign: 'center' }}>Desc. %</th>
                <th>Monto Total (MXN)</th>
                <th>Emisión / Vigencia</th>
                <th style={{ textAlign: 'center' }}>Estatus</th>
                <th>Autorizó (Firma 2)</th>
                <th style={{ textAlign: 'center' }}>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {loading && cotizaciones.length === 0 ? (
                <tr>
                  <td colSpan={10} style={{ textAlign: 'center', padding: '36px', color: '#64748b' }}>
                    Cargando cotizaciones globales...
                  </td>
                </tr>
              ) : filtradas.length === 0 ? (
                <tr>
                  <td colSpan={10} style={{ textAlign: 'center', padding: '36px', color: '#64748b' }}>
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
                        <span className={`status-cot ${est.toLowerCase()}`}>{est}</span>
                      </td>
                      <td style={{ fontSize: '12.5px', color: '#475569' }}>
                        {c.autorizadaPor ? getEjecutivaNombre(c.autorizadaPor) : '—'}
                      </td>
                      <td style={{ textAlign: 'center', whiteSpace: 'nowrap' }}>
                        {puedeAutorizar ? (
                          <div style={{ display: 'inline-flex', gap: '6px' }}>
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
                          </div>
                        ) : (
                          <span style={{ fontSize: '11.5px', color: '#94a3b8' }}>Procesada</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Diálogo de Confirmación Firma 2 */}
      <Dialog
        open={Boolean(accionModal)}
        onClose={() => !procesando && setAccionModal(null)}
        maxWidth="xs"
        fullWidth
        PaperProps={{ sx: { borderRadius: '14px', p: 0.5 } }}
      >
        <DialogTitle sx={{ fontWeight: 800, color: '#0f172a', fontSize: '17px' }}>
          {accionModal?.aprobar ? '¿Aprobar cotización (Firma 2)?' : '¿Rechazar cotización?'}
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
            onClick={handleConfirmarAutorizacion}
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
