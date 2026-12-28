import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Drawer from '@mui/material/Drawer';
import IconButton from '@mui/material/IconButton';
import MenuItem from '@mui/material/MenuItem';
import SvgIcon from '@mui/material/SvgIcon';
import type { SvgIconProps } from '@mui/material/SvgIcon';
import TextField from '@mui/material/TextField';
import {
  construirPartidasInicialesDesdeCotizacion,
  formatearDireccionClienteSs,
} from '../../services/solicitudServicioService';
import type {
  GuardarSolicitudServicioPayload,
  SolicitudServicioItem,
  SolicitudServicioPartidaItem,
} from '../../services/solicitudServicioService';
import { obtenerFechaHoyIsoLocal } from '../../services/fechaService';
import { formatMoneyMXN, numeroALetrasMXN } from '../../utils/cotizacionVef04';
import '../../css/ClienteDrawer.css';
import '../../css/Cotizaciones.css';

function CloseIcon(props: SvgIconProps) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 20 }}>
      <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" />
    </SvgIcon>
  );
}

function PlusIcon(props: SvgIconProps) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 17 }}>
      <path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z" />
    </SvgIcon>
  );
}

function DeleteIcon(props: SvgIconProps) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 16 }}>
      <path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z" />
    </SvgIcon>
  );
}

export interface CotizacionElegibleSs {
  id: string;
  folio?: string;
  estatus?: string;
  puntosMuestreo?: number;
  subtotal?: number | string;
  descuentoPorcentaje?: number | string;
  clienteId?: string;
  cliente?: {
    id: string;
    claveCliente?: string;
    razonSocial?: string;
    rfc?: string;
    telefono?: string;
    calle?: string;
    numExterior?: string;
    colonia?: string;
    codigoPostal?: string;
    municipio?: string;
    estado?: string;
  };
  modelo?: {
    folioModelo?: string;
    matriz?: string;
    norma?: string;
    modalidad?: string;
    descripcion?: string;
    precioBase?: number | string;
  };
}

export interface SolicitudServicioDrawerProps {
  open: boolean;
  onClose: () => void;
  solicitudEditar: SolicitudServicioItem | null;
  cotizacionesElegibles: CotizacionElegibleSs[];
  folioSugerido: string;
  ultimoConsecutivo: number | null;
  cotizacionPreseleccionada?: CotizacionElegibleSs | null;
  guardando: boolean;
  onGuardar: (payload: GuardarSolicitudServicioPayload, idEditar: string | null) => Promise<void>;
}

interface FormSsState {
  id: string | null;
  cotizacionId: string;
  folioSs: string;
  fechaEmision: string;
  atencion: string;
  giro: string;
  facturar: boolean;
  formaPago: string;
  tiempoEntregaDias: number;
  descuento: number;
  claveSgc: string;
  revisionSgc: string;
  fechaSgc: string;
  actualizacionSgc: string;
  partidas: SolicitudServicioPartidaItem[];
}

const crearFormVacio = (folioInicial = ''): FormSsState => ({
  id: null,
  cotizacionId: '',
  folioSs: folioInicial,
  fechaEmision: obtenerFechaHoyIsoLocal(),
  atencion: '',
  giro: '',
  facturar: true,
  formaPago: 'CONTADO',
  tiempoEntregaDias: 10,
  descuento: 0,
  claveSgc: 'VEF-01',
  revisionSgc: '14',
  fechaSgc: '23/07/23',
  actualizacionSgc: '00',
  partidas: [],
});

export default function SolicitudServicioDrawer({
  open,
  onClose,
  solicitudEditar,
  cotizacionesElegibles,
  folioSugerido,
  ultimoConsecutivo,
  cotizacionPreseleccionada = null,
  guardando,
  onGuardar,
}: SolicitudServicioDrawerProps) {
  const [form, setForm] = useState<FormSsState>(() => crearFormVacio());
  const [errorForm, setErrorForm] = useState('');

  useEffect(() => {
    if (!open) return;
    setErrorForm('');

    if (solicitudEditar) {
      setForm({
        id: solicitudEditar.id,
        cotizacionId: solicitudEditar.cotizacion?.id ? String(solicitudEditar.cotizacion.id) : '',
        folioSs: solicitudEditar.folioSs || '',
        fechaEmision: solicitudEditar.fechaEmision || obtenerFechaHoyIsoLocal(),
        atencion: solicitudEditar.atencion || '',
        giro: solicitudEditar.giro || '',
        facturar: solicitudEditar.facturar !== false,
        formaPago: solicitudEditar.formaPago || 'CONTADO',
        tiempoEntregaDias: solicitudEditar.tiempoEntregaDias || 10,
        descuento: Number(solicitudEditar.descuento || 0),
        claveSgc: solicitudEditar.claveSgc || 'VEF-01',
        revisionSgc: solicitudEditar.revisionSgc || '14',
        fechaSgc: solicitudEditar.fechaSgc || '23/07/23',
        actualizacionSgc: solicitudEditar.actualizacionSgc || '00',
        partidas: (solicitudEditar.partidas || []).map((p) => ({
          cantidad: Number(p.cantidad || 0),
          clave: p.clave || '',
          descripcion: p.descripcion || '',
          norma: p.norma || '',
          precioUnitario: Number(p.precioUnitario || 0),
        })),
      });
      return;
    }

    const cot = cotizacionPreseleccionada || null;
    const partidasIniciales = cot
      ? construirPartidasInicialesDesdeCotizacion(cot as unknown as Record<string, unknown>)
      : [];
    const descuentoMonto =
      cot && Number(cot.descuentoPorcentaje || 0) > 0
        ? Number(((Number(cot.subtotal || 0) * Number(cot.descuentoPorcentaje || 0)) / 100).toFixed(2))
        : 0;

    setForm({
      ...crearFormVacio(folioSugerido),
      cotizacionId: cot ? String(cot.id) : '',
      descuento: descuentoMonto,
      partidas: partidasIniciales,
    });
  }, [open, solicitudEditar, folioSugerido, cotizacionPreseleccionada]);

  const cotizacionActual = useMemo(
    () => cotizacionesElegibles.find((c) => String(c.id) === String(form.cotizacionId)) || null,
    [cotizacionesElegibles, form.cotizacionId],
  );

  const clienteResumen = solicitudEditar?.cliente || cotizacionActual?.cliente || null;

  const handleSeleccionarCotizacion = (cotId: string) => {
    const cot = cotizacionesElegibles.find((c) => String(c.id) === String(cotId));
    if (!cot) {
      setForm((prev) => ({ ...prev, cotizacionId: cotId, partidas: [] }));
      return;
    }
    const partidasIniciales = construirPartidasInicialesDesdeCotizacion(
      cot as unknown as Record<string, unknown>,
    );
    const descuentoMonto =
      Number(cot.descuentoPorcentaje || 0) > 0
        ? Number(((Number(cot.subtotal || 0) * Number(cot.descuentoPorcentaje || 0)) / 100).toFixed(2))
        : 0;
    setForm((prev) => ({
      ...prev,
      cotizacionId: String(cot.id),
      descuento: descuentoMonto,
      partidas: partidasIniciales,
    }));
  };

  const actualizarPartida = (
    idx: number,
    campo: keyof SolicitudServicioPartidaItem,
    valor: string | number,
  ) => {
    setForm((prev) => {
      const next = [...prev.partidas];
      next[idx] = { ...next[idx], [campo]: valor };
      return { ...prev, partidas: next };
    });
  };

  const agregarPartida = () => {
    setForm((prev) => ({
      ...prev,
      partidas: [
        ...prev.partidas,
        { cantidad: 1, clave: '', descripcion: '', norma: '', precioUnitario: 0 },
      ],
    }));
  };

  const eliminarPartida = (idx: number) => {
    setForm((prev) => ({
      ...prev,
      partidas: prev.partidas.filter((_, i) => i !== idx),
    }));
  };

  const totales = useMemo(() => {
    const subtotal = form.partidas.reduce(
      (acc, p) => acc + Number(p.cantidad || 0) * Number(p.precioUnitario || 0),
      0,
    );
    const descuento = Math.min(Math.max(Number(form.descuento || 0), 0), subtotal);
    const base = Math.max(0, subtotal - descuento);
    const impuesto = base * 0.16;
    const total = base + impuesto;
    return { subtotal, descuento, impuesto, total };
  }, [form.partidas, form.descuento]);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorForm('');

    if (!form.cotizacionId) {
      setErrorForm('Selecciona la cotización origen.');
      return;
    }
    if (!form.folioSs.trim()) {
      setErrorForm('Captura el número de Solicitud de Servicio.');
      return;
    }
    const partidasValidas = form.partidas.filter((p) => (p.descripcion || '').trim());
    if (partidasValidas.length === 0) {
      setErrorForm('Agrega al menos una partida con descripción.');
      return;
    }

    const payload: GuardarSolicitudServicioPayload = {
      cotizacionId: form.cotizacionId,
      folioSs: form.folioSs.trim(),
      fechaEmision: form.fechaEmision || obtenerFechaHoyIsoLocal(),
      atencion: form.atencion.trim() || null,
      giro: form.giro.trim() || null,
      facturar: Boolean(form.facturar),
      formaPago: form.formaPago.trim() || null,
      tiempoEntregaDias: Math.max(1, Number(form.tiempoEntregaDias || 10)),
      observacionesCaptura: null,
      observacionesFacturacion: null,
      descuento: Math.max(0, Number(form.descuento || 0)),
      claveSgc: form.claveSgc.trim() || 'VEF-01',
      revisionSgc: form.revisionSgc.trim() || '14',
      fechaSgc: form.fechaSgc.trim() || '23/07/23',
      actualizacionSgc: form.actualizacionSgc.trim() || '00',
      partidas: partidasValidas.map((p) => ({
        cantidad: Math.max(0, Number(p.cantidad || 0)),
        clave: p.clave?.trim() || null,
        descripcion: p.descripcion.trim(),
        norma: p.norma?.trim() || null,
        precioUnitario: Math.max(0, Number(p.precioUnitario || 0)),
      })),
    };

    try {
      await onGuardar(payload, form.id);
    } catch (err) {
      setErrorForm(err instanceof Error ? err.message : 'No se pudo guardar la Solicitud de Servicio.');
    }
  };

  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={() => !guardando && onClose()}
      slotProps={{
        paper: {
          className: 'drawer-paper',
          sx: { width: { xs: '100%', sm: 720, md: 820 }, maxWidth: '100vw' },
        },
      }}
    >
      {/* Encabezado fijo */}
      <header className="drawer-header">
        <div>
          <h2 className="drawer-title">
            {form.id
              ? `Editar Solicitud de Servicio No. ${form.folioSs}`
              : 'Registrar Solicitud de Servicio (VEF-01)'}
          </h2>
          <p className="drawer-subtitle">
            Formato oficial VEF-01 · Consecutivo editable, condiciones comerciales y desglose de partidas
          </p>
        </div>
        <IconButton
          size="small"
          onClick={onClose}
          disabled={guardando}
          className="drawer-close-btn"
          title="Cerrar panel"
        >
          <CloseIcon />
        </IconButton>
      </header>

      {/* Formulario con scroll */}
      <form onSubmit={handleSubmit} className="drawer-body">
        {errorForm && (
          <Alert severity="error" sx={{ mb: 2, borderRadius: '8px', fontSize: '12.5px' }}>
            {errorForm}
          </Alert>
        )}

        {/* Sección 1: Cotización y Folio SS */}
        <section className="drawer-section" style={{ marginBottom: '16px' }}>
          <h3 className="drawer-section-title" style={{ marginBottom: '12px' }}>
            1. Cotización origen y folio de SS
          </h3>

          <div className="form-row full-width" style={{ marginBottom: '10px' }}>
            <TextField
              select
              size="small"
              fullWidth
              label="Cotización origen *"
              value={form.cotizacionId}
              disabled={Boolean(form.id)}
              onChange={(e) => handleSeleccionarCotizacion(e.target.value)}
            >
              <MenuItem value="">— Selecciona una cotización —</MenuItem>
              {cotizacionesElegibles.map((c) => (
                <MenuItem key={c.id} value={String(c.id)}>
                  {c.folio} · {c.cliente?.razonSocial || 'Cliente'} ({c.estatus})
                </MenuItem>
              ))}
            </TextField>
          </div>

          <div className="form-row">
            <TextField
              size="small"
              required
              fullWidth
              label="Solicitud de Servicio No. *"
              placeholder="Ej. 20090"
              value={form.folioSs}
              onChange={(e) => setForm((p) => ({ ...p, folioSs: e.target.value }))}
              helperText={
                ultimoConsecutivo != null
                  ? `Última registrada: ${ultimoConsecutivo} (consecutivo sugerido)`
                  : 'Captura el número actual para iniciar el consecutivo'
              }
            />
            <TextField
              size="small"
              type="date"
              fullWidth
              label="Fecha de emisión"
              value={form.fechaEmision}
              onChange={(e) => setForm((p) => ({ ...p, fechaEmision: e.target.value }))}
              slotProps={{ inputLabel: { shrink: true } }}
            />
          </div>

          {clienteResumen && (
            <div
              style={{
                marginTop: '10px',
                padding: '10px 12px',
                backgroundColor: '#f8fafc',
                borderRadius: '8px',
                border: '1px solid #e2e8f0',
                fontSize: '12px',
                color: '#334155',
                lineHeight: 1.5,
              }}
            >
              <div style={{ fontWeight: 700, color: '#0f2a4a' }}>
                {clienteResumen.razonSocial || 'Cliente sin razón social'}{' '}
                {clienteResumen.claveCliente ? `(${clienteResumen.claveCliente})` : ''}
              </div>
              <div>
                RFC: <strong>{clienteResumen.rfc || '—'}</strong> · Tel:{' '}
                <strong>{clienteResumen.telefono || '—'}</strong>
              </div>
              <div>Dirección: {formatearDireccionClienteSs(clienteResumen) || '—'}</div>
            </div>
          )}
        </section>

        {/* Sección 2: Datos comerciales y operativos VEF-01 */}
        <section className="drawer-section" style={{ marginBottom: '16px' }}>
          <h3 className="drawer-section-title" style={{ marginBottom: '12px' }}>
            2. Datos operativos y facturación
          </h3>

          <div className="form-row" style={{ marginBottom: '10px' }}>
            <TextField
              size="small"
              fullWidth
              label="Atención"
              placeholder="Ej. ING. OSCAR KEPLER"
              value={form.atencion}
              onChange={(e) => setForm((p) => ({ ...p, atencion: e.target.value }))}
            />
            <TextField
              size="small"
              fullWidth
              label="Giro"
              placeholder="Ej. ALIMENTOS"
              value={form.giro}
              onChange={(e) => setForm((p) => ({ ...p, giro: e.target.value }))}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '0.8fr 1.2fr 1fr', gap: '10px' }}>
            <TextField
              select
              size="small"
              fullWidth
              label="Facturar"
              value={form.facturar ? 'SI' : 'NO'}
              onChange={(e) => setForm((p) => ({ ...p, facturar: e.target.value === 'SI' }))}
            >
              <MenuItem value="SI">SI</MenuItem>
              <MenuItem value="NO">NO</MenuItem>
            </TextField>
            <TextField
              size="small"
              fullWidth
              label="Forma de Pago"
              placeholder="Ej. 120 DIAS / CONTADO"
              value={form.formaPago}
              onChange={(e) => setForm((p) => ({ ...p, formaPago: e.target.value }))}
            />
            <TextField
              size="small"
              type="number"
              fullWidth
              label="Entrega (días háb.)"
              value={form.tiempoEntregaDias}
              onChange={(e) => setForm((p) => ({ ...p, tiempoEntregaDias: Number(e.target.value) }))}
              slotProps={{ htmlInput: { min: 1 } }}
            />
          </div>
        </section>

        {/* Sección 3: Partidas VEF-01 */}
        <section className="drawer-section" style={{ marginBottom: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
            <h3 className="drawer-section-title" style={{ margin: 0 }}>
              3. Partidas / Desglose VEF-01 ({form.partidas.length})
            </h3>
            <Button
              type="button"
              size="small"
              variant="outlined"
              startIcon={<PlusIcon />}
              onClick={agregarPartida}
              sx={{ textTransform: 'none', fontWeight: 700 }}
            >
              Agregar fila
            </Button>
          </div>

          {form.partidas.length === 0 ? (
            <Alert severity="info" sx={{ fontSize: '12px' }}>
              Selecciona una cotización para precargar las partidas o agrega filas manualmente.
            </Alert>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {form.partidas.map((p, idx) => (
                <div
                  key={idx}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '68px 96px 1fr 115px 98px 34px',
                    gap: '6px',
                    alignItems: 'start',
                    backgroundColor: '#f8fafc',
                    padding: '8px',
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                  }}
                >
                  <TextField
                    size="small"
                    type="number"
                    label="Cant."
                    value={p.cantidad}
                    onChange={(e) => actualizarPartida(idx, 'cantidad', Number(e.target.value))}
                    slotProps={{ htmlInput: { min: 0, step: 'any' } }}
                  />
                  <TextField
                    size="small"
                    label="Clave"
                    value={p.clave}
                    onChange={(e) => actualizarPartida(idx, 'clave', e.target.value)}
                  />
                  <TextField
                    size="small"
                    multiline
                    minRows={1}
                    maxRows={4}
                    label="Descripción"
                    value={p.descripcion}
                    onChange={(e) => actualizarPartida(idx, 'descripcion', e.target.value)}
                  />
                  <TextField
                    size="small"
                    label="Norma"
                    value={p.norma}
                    onChange={(e) => actualizarPartida(idx, 'norma', e.target.value)}
                  />
                  <TextField
                    size="small"
                    type="number"
                    label="Precio U."
                    value={p.precioUnitario}
                    onChange={(e) => actualizarPartida(idx, 'precioUnitario', Number(e.target.value))}
                    slotProps={{ htmlInput: { min: 0, step: '0.001' } }}
                  />
                  <IconButton size="small" color="error" onClick={() => eliminarPartida(idx)} sx={{ mt: 0.4 }}>
                    <DeleteIcon />
                  </IconButton>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Sección 4: Control SGC y Descuento */}
        <section className="drawer-section" style={{ marginBottom: '16px' }}>
          <h3 className="drawer-section-title" style={{ marginBottom: '12px' }}>
            4. Control SGC y descuento
          </h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '8px' }}>
            <TextField
              size="small"
              label="Clave SGC"
              value={form.claveSgc}
              onChange={(e) => setForm((p) => ({ ...p, claveSgc: e.target.value }))}
            />
            <TextField
              size="small"
              label="Revisión"
              value={form.revisionSgc}
              onChange={(e) => setForm((p) => ({ ...p, revisionSgc: e.target.value }))}
            />
            <TextField
              size="small"
              label="Fecha SGC"
              value={form.fechaSgc}
              onChange={(e) => setForm((p) => ({ ...p, fechaSgc: e.target.value }))}
            />
            <TextField
              size="small"
              label="Actualiz."
              value={form.actualizacionSgc}
              onChange={(e) => setForm((p) => ({ ...p, actualizacionSgc: e.target.value }))}
            />
            <TextField
              size="small"
              type="number"
              label="Descuento ($)"
              value={form.descuento}
              onChange={(e) => setForm((p) => ({ ...p, descuento: Number(e.target.value) }))}
              slotProps={{ htmlInput: { min: 0, step: '0.01' } }}
            />
          </div>
        </section>

        {/* Tarjeta resumen financiero (estilo CotizacionDrawer) */}
        <section
          style={{
            background: 'linear-gradient(135deg, #0f2a4a 0%, #1e3a5f 100%)',
            color: '#ffffff',
            borderRadius: '12px',
            padding: '14px 16px',
            marginBottom: '12px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', opacity: 0.9, marginBottom: '4px' }}>
            <span>Subtotal</span>
            <strong>{formatMoneyMXN(totales.subtotal)}</strong>
          </div>
          {totales.descuento > 0 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: '#fde68a', marginBottom: '4px' }}>
              <span>Descuento</span>
              <strong>-{formatMoneyMXN(totales.descuento)}</strong>
            </div>
          )}
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', opacity: 0.9, marginBottom: '6px' }}>
            <span>Impuesto / IVA (16%)</span>
            <strong>{formatMoneyMXN(totales.impuesto)}</strong>
          </div>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'baseline',
              borderTop: '1px solid rgba(255,255,255,0.2)',
              paddingTop: '8px',
            }}
          >
            <span style={{ fontSize: '13px', fontWeight: 700 }}>TOTAL SOLICITUD (MXN)</span>
            <span style={{ fontSize: '20px', fontWeight: 800, color: '#38bdf8' }}>
              {formatMoneyMXN(totales.total)}
            </span>
          </div>
          <div style={{ fontSize: '10.5px', opacity: 0.78, marginTop: '4px', textAlign: 'right' }}>
            ({numeroALetrasMXN(totales.total)})
          </div>
        </section>

        {/* Pie de acciones */}
        <footer
          className="drawer-footer"
          style={{ padding: '12px 0 4px', display: 'flex', justifyContent: 'space-between', gap: '8px' }}
        >
          <Button
            type="button"
            variant="outlined"
            size="small"
            onClick={onClose}
            disabled={guardando}
            sx={{ textTransform: 'none', fontWeight: 600 }}
          >
            Cancelar
          </Button>
          <Button
            type="submit"
            variant="contained"
            size="small"
            disabled={guardando}
            sx={{
              textTransform: 'none',
              fontWeight: 700,
              backgroundColor: '#0f2a4a',
              borderRadius: '8px',
              px: 2.5,
              '&:hover': { backgroundColor: '#1e3a5f' },
            }}
          >
            {guardando
              ? 'Guardando...'
              : form.id
                ? 'Guardar cambios VEF-01'
                : 'Emitir SS y ver PDF'}
          </Button>
        </footer>
      </form>
    </Drawer>
  );
}
