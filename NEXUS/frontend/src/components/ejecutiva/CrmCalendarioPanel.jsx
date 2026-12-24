import { useMemo, useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import FormControlLabel from '@mui/material/FormControlLabel';
import Popover from '@mui/material/Popover';
import Switch from '@mui/material/Switch';
import Tooltip from '@mui/material/Tooltip';
import AutocompleteClienteServidor from '../comun/AutocompleteClienteServidor';
import {
  abreviarPeriodicidad,
  construirCuadriculaMes,
  describirDiaLargo,
  desplazarMes,
  ENCABEZADOS_SEMANA,
  etiquetaClienteCalendario,
  generarEventosCalendario,
  nombreCompletoUsuario,
  resumirMesCalendario,
  tituloMesCalendario,
} from '../../services/crmCalendarioService';
import { formatearHoraVencimiento, limpiarNombreServicio } from '../../services/crmService';
import { formatearFecha, parsearFechaLocal } from '../../services/fechaService';
import { describirAvisoRecordatorio } from '../../services/recordatoriosService';

/** Eventos visibles por día antes de agrupar el resto en "+N más". */
const MAX_EVENTOS_POR_DIA = 3;

/** Orden de la leyenda (mismos colores que el semáforo de la tabla). */
const LEYENDA_ESTATUS = ['VENCIDO', 'URGENTE', 'PROXIMO_VENCER', 'VIGENTE', 'CONTACTADO', 'RECOTIZADO'];

const ETIQUETA_LEYENDA = {
  VENCIDO: 'Vencido',
  URGENTE: 'Urgente',
  PROXIMO_VENCER: 'Próximo',
  VIGENTE: 'Vigente',
  CONTACTADO: 'Contactado',
  RECOTIZADO: 'Re-cotizado',
};

const SX_BOTON_NAV = {
  textTransform: 'none',
  fontWeight: 700,
  fontSize: '12px',
  borderRadius: '8px',
  minWidth: 0,
  px: 1.25,
  whiteSpace: 'nowrap',
};

const SX_BOTON_DETALLE = {
  textTransform: 'none',
  fontWeight: 700,
  fontSize: '12px',
  borderRadius: '8px',
  whiteSpace: 'nowrap',
};

const SIN_RECORDATORIOS = [];

function fechaHoyDesdeIso(fechaHoyIso) {
  return parsearFechaLocal(fechaHoyIso) || new Date();
}

/** Id del campo "filtrar por cliente" (lo usa el <label> oculto para lectores de pantalla). */
const ID_FILTRO_CLIENTE = 'calendario-filtro-cliente';

/**
 * Vista mensual del Seguimiento de Monitoreo con 3 tipos de evento: vencimientos de Radar
 * (y ciclos proyectados), próximas fechas de contacto y recordatorios.
 * Recibe los mismos seguimientos filtrados que la tabla (y, si hay cliente elegido, solo los de
 * ese cliente, igual que los recordatorios); las acciones reutilizan los manejadores de
 * SeguimientoCrm.jsx.
 *
 * - `clienteSeleccionado`: `null` = todos los clientes; un cliente = calendario exclusivo de él.
 *   El estado vive en SeguimientoCrm.jsx; aquí solo se elige o se limpia (`onClienteChange`).
 * - `mesVisible` (`{ anio, mes }`) y `onMesVisibleChange`: el mes lo controla SeguimientoCrm.jsx,
 *   que pide los recordatorios de los 42 días visibles.
 */
export default function CrmCalendarioPanel({
  seguimientos = [],
  recordatorios = SIN_RECORDATORIOS,
  errorRecordatorios,
  loading = false,
  fechaHoyIso,
  estatusConfig,
  clienteSeleccionado,
  onClienteChange,
  mesVisible,
  onMesVisibleChange,
  onContacto,
  onRecotizar,
  onRenovar,
  onEditar,
  onNuevoEnFecha,
  onEditarRecordatorio,
  onCompletarRecordatorio,
  onEliminarRecordatorio,
}) {
  const [proyectarCiclos, setProyectarCiclos] = useState(false);
  // El contenido se conserva al cerrar (solo cambia `open`) para que no desaparezca durante la animación
  const [diaAbierto, setDiaAbierto] = useState({ anchorEl: null, fechaIso: null });
  const [eventoDetalle, setEventoDetalle] = useState(null);
  const [detalleAbierto, setDetalleAbierto] = useState(false);
  const [recordatorioDetalle, setRecordatorioDetalle] = useState(null);
  const [detalleRecordatorioAbierto, setDetalleRecordatorioAbierto] = useState(false);

  const hoy = useMemo(() => fechaHoyDesdeIso(fechaHoyIso), [fechaHoyIso]);
  const anioVisible = mesVisible?.anio ?? hoy.getFullYear();
  const mesVisibleNumero = mesVisible?.mes ?? hoy.getMonth();

  const celdas = useMemo(
    () => construirCuadriculaMes(anioVisible, mesVisibleNumero, hoy),
    [anioVisible, mesVisibleNumero, hoy],
  );

  const eventosPorDia = useMemo(
    () =>
      generarEventosCalendario(seguimientos, anioVisible, mesVisibleNumero, proyectarCiclos, {
        hoy,
        recordatorios,
      }),
    [seguimientos, recordatorios, anioVisible, mesVisibleNumero, proyectarCiclos, hoy],
  );

  const resumen = useMemo(
    () => resumirMesCalendario(eventosPorDia, anioVisible, mesVisibleNumero),
    [eventosPorDia, anioVisible, mesVisibleNumero],
  );

  const coloresEstatus = (estatusRaw) => {
    const clave = String(estatusRaw || 'VIGENTE').toUpperCase();
    return estatusConfig[clave] || estatusConfig.VIGENTE;
  };

  const irAMes = (delta) => onMesVisibleChange?.(desplazarMes(anioVisible, mesVisibleNumero, delta));
  const irAHoy = () => onMesVisibleChange?.({ anio: hoy.getFullYear(), mes: hoy.getMonth() });

  const cerrarDia = () => setDiaAbierto((prev) => ({ ...prev, anchorEl: null }));

  const abrirDetalle = (evento) => {
    cerrarDia();
    if (evento.tipo === 'RECORDATORIO') {
      setRecordatorioDetalle(evento.recordatorio);
      setDetalleRecordatorioAbierto(true);
      return;
    }
    setEventoDetalle(evento);
    setDetalleAbierto(true);
  };

  const cerrarDetalle = () => setDetalleAbierto(false);
  const cerrarDetalleRecordatorio = () => setDetalleRecordatorioAbierto(false);

  const ejecutarAccion = (accion) => {
    const seg = eventoDetalle?.seguimiento;
    setDetalleAbierto(false);
    if (seg) accion(seg);
  };

  const ejecutarAccionRecordatorio = (accion) => {
    setDetalleRecordatorioAbierto(false);
    if (recordatorioDetalle) accion?.(recordatorioDetalle);
  };

  // 2) Próxima fecha de contacto: todo el día, color propio
  const renderPillContacto = (evento) => {
    const seg = evento.seguimiento;
    const cliente = seg.cliente?.razonSocial || 'Sin cliente';
    const norma = (seg.norma || seg.modelo?.norma || '').trim();
    const servicio = limpiarNombreServicio(seg.nombreServicio, norma) || 'Servicio analítico';
    const tooltip = (
      <div className="crm-cal-tooltip">
        <strong>{cliente}</strong>
        <span>{servicio}</span>
        <span>Próximo contacto · {formatearFecha(evento.fechaIso)}</span>
      </div>
    );
    return (
      <Tooltip key={evento.uid} title={tooltip} arrow placement="top" enterDelay={350}>
        <button
          type="button"
          className="crm-cal-pill tipo-contacto"
          onClick={() => abrirDetalle(evento)}
          aria-label={`Próximo contacto, ${cliente}, ${servicio}`}
        >
          <span className="crm-cal-pill-linea">
            <span className="crm-cal-pill-badge tipo">Próximo contacto</span>
          </span>
          <span className="crm-cal-pill-cliente">{cliente}</span>
        </button>
      </Tooltip>
    );
  };

  // 3) Recordatorio: color propio; completado = atenuado y tachado con la etiqueta "Completado"
  const renderPillRecordatorio = (evento) => {
    const rec = evento.recordatorio;
    const cliente = rec.cliente?.razonSocial || '';
    const tooltip = (
      <div className="crm-cal-tooltip">
        <strong>{rec.titulo}</strong>
        {cliente && <span>{cliente}</span>}
        <span>
          Recordatorio · {evento.hora} h · {describirAvisoRecordatorio(rec.minutosAntesAviso)}
        </span>
        {rec.completado && <span>Completado</span>}
      </div>
    );
    return (
      <Tooltip key={evento.uid} title={tooltip} arrow placement="top" enterDelay={350}>
        <button
          type="button"
          className={`crm-cal-pill tipo-recordatorio${rec.completado ? ' completado' : ''}`}
          onClick={() => abrirDetalle(evento)}
          aria-label={`Recordatorio ${evento.hora} h, ${rec.titulo}${rec.completado ? ', completado' : ''}`}
        >
          <span className="crm-cal-pill-linea">
            <span className="crm-cal-pill-hora">{evento.hora}</span>
            <span className="crm-cal-pill-badge tipo">{rec.completado ? 'Completado' : 'Recordatorio'}</span>
          </span>
          <span className="crm-cal-pill-cliente crm-cal-pill-titulo">{rec.titulo}</span>
        </button>
      </Tooltip>
    );
  };

  const renderPill = (evento) => {
    if (evento.tipo === 'CONTACTO') return renderPillContacto(evento);
    if (evento.tipo === 'RECORDATORIO') return renderPillRecordatorio(evento);
    return renderPillVencimiento(evento);
  };

  // 1) Vencimiento de Radar (color del semáforo de estatus)
  const renderPillVencimiento = (evento) => {
    const seg = evento.seguimiento;
    const colores = coloresEstatus(seg.estatusCrm);
    const cliente = seg.cliente?.razonSocial || 'Sin cliente';
    const norma = (seg.norma || seg.modelo?.norma || '').trim();
    const matriz = (seg.matriz || seg.modelo?.matriz || '').toUpperCase();
    const servicio = limpiarNombreServicio(seg.nombreServicio, norma) || 'Servicio analítico';
    const periodicidad = abreviarPeriodicidad(seg.periodicidad, seg.diasPeriodicidad);
    const pausado = String(seg.estatusCrm || '').toUpperCase() === 'PAUSADO';

    const tooltip = (
      <div className="crm-cal-tooltip">
        <strong>{cliente}</strong>
        <span>{servicio}</span>
        <span>Norma: {norma || 'Sin norma'}</span>
        <span>Matriz: {matriz || '—'}</span>
        <span>
          {(seg.periodicidad || '').toUpperCase()} · cada {seg.diasPeriodicidad || '—'} días
        </span>
        <span>
          {evento.esProyeccion ? `Proyectado · ciclo ${evento.numeroCiclo}` : 'Vencimiento actual'} ·{' '}
          {evento.hora} h
        </span>
      </div>
    );

    return (
      <Tooltip key={evento.uid} title={tooltip} arrow placement="top" enterDelay={350}>
        <button
          type="button"
          className={`crm-cal-pill${evento.esProyeccion ? ' proyectado' : ''}${pausado ? ' pausado' : ''}`}
          style={{
            backgroundColor: evento.esProyeccion ? '#ffffff' : colores.bg,
            color: colores.color,
            borderColor: colores.border,
          }}
          onClick={() => abrirDetalle(evento)}
          aria-label={`${evento.esProyeccion ? 'Ciclo proyectado' : 'Vencimiento'} ${evento.hora} h, ${cliente}, ${servicio}`}
        >
          <span className="crm-cal-pill-linea">
            <span className="crm-cal-pill-hora">{evento.hora}</span>
            <span className="crm-cal-pill-badge">{periodicidad}</span>
            {evento.esProyeccion && <span className="crm-cal-pill-badge proyectado">Proyectado</span>}
          </span>
          <span className="crm-cal-pill-cliente">{cliente}</span>
        </button>
      </Tooltip>
    );
  };

  const eventosDiaAbierto = diaAbierto.fechaIso ? eventosPorDia.get(diaAbierto.fechaIso) || [] : [];
  const segDetalle = eventoDetalle?.seguimiento || null;
  const normaDetalle = segDetalle ? (segDetalle.norma || segDetalle.modelo?.norma || '').trim() : '';

  const clienteFiltro = clienteSeleccionado ?? null;
  const totalCliente = seguimientos.length;

  return (
    <div className="crm-cal">
      {/* Instancia: todos los clientes (sin selección) o calendario exclusivo de un cliente */}
      <div className="crm-cal-filtro-cliente">
        <div className="crm-cal-filtro-cliente-campo">
          <label htmlFor={ID_FILTRO_CLIENTE} className="crm-sr-only">
            Filtrar calendario por cliente
          </label>
          <AutocompleteClienteServidor
            id={ID_FILTRO_CLIENTE}
            value={clienteFiltro}
            onChange={(nuevo) => onClienteChange?.(nuevo)}
            label=""
            placeholder="Todos los clientes (filtrar por cliente...)"
          />
        </div>

        {clienteFiltro && (
          <div className="crm-cal-banner-cliente" role="status">
            <span className="crm-cal-banner-cliente-texto">
              Mostrando calendario exclusivo de: <strong>{etiquetaClienteCalendario(clienteFiltro)}</strong>{' '}
              {loading
                ? '(cargando…)'
                : `(${totalCliente} seguimiento${totalCliente === 1 ? '' : 's'})`}
              {!loading && totalCliente === 0 && (
                <span className="crm-cal-banner-cliente-aviso">
                  {' '}
                  · No tiene seguimientos con los filtros actuales.
                </span>
              )}
            </span>
            <Button
              size="small"
              variant="outlined"
              onClick={() => onClienteChange?.(null)}
              sx={{
                ...SX_BOTON_DETALLE,
                flexShrink: 0,
                backgroundColor: '#ffffff',
                color: '#3730a3',
                borderColor: '#a5b4fc',
                '&:hover': { backgroundColor: '#eef2ff', borderColor: '#6366f1' },
              }}
            >
              Ver todos los clientes
            </Button>
          </div>
        )}
      </div>

      {errorRecordatorios && (
        <Alert severity="warning" sx={{ py: 0, fontSize: '12px', borderRadius: '8px' }}>
          {errorRecordatorios}
        </Alert>
      )}

      {/* Controles: navegación, proyección y leyenda */}
      <div className="crm-cal-controles">
        <div className="crm-cal-nav">
          <Button size="small" variant="outlined" onClick={() => irAMes(-1)} sx={SX_BOTON_NAV}>
            ◀ Mes Anterior
          </Button>
          <Button size="small" variant="outlined" onClick={irAHoy} sx={SX_BOTON_NAV}>
            Hoy
          </Button>
          <Button size="small" variant="outlined" onClick={() => irAMes(1)} sx={SX_BOTON_NAV}>
            Mes Siguiente ▶
          </Button>
          <h3 className="crm-cal-titulo" aria-live="polite">
            {tituloMesCalendario(anioVisible, mesVisibleNumero)}
          </h3>
          <span className="crm-cal-resumen">
            {loading ? (
              <>
                <CircularProgress size={12} sx={{ mr: 0.75, verticalAlign: 'middle' }} />
                Cargando…
              </>
            ) : (
              `${resumen.vencimientos} vencimiento${resumen.vencimientos === 1 ? '' : 's'}${
                proyectarCiclos ? ` · ${resumen.proyectados} proyectado${resumen.proyectados === 1 ? '' : 's'}` : ''
              }`
            )}
          </span>
        </div>

        <FormControlLabel
          control={
            <Switch
              size="small"
              checked={proyectarCiclos}
              onChange={(e) => setProyectarCiclos(e.target.checked)}
            />
          }
          label="Proyectar próximos ciclos (periodicidad)"
          slotProps={{ typography: { sx: { fontSize: '12.5px', fontWeight: 600, color: '#334155' } } }}
          sx={{ mr: 0 }}
        />
      </div>

      <div className="crm-cal-leyenda" aria-label="Leyenda de colores">
        {LEYENDA_ESTATUS.map((clave) => {
          const colores = coloresEstatus(clave);
          return (
            <span key={clave} className="crm-cal-leyenda-item">
              <span
                className="crm-cal-leyenda-muestra"
                style={{ backgroundColor: colores.bg, borderColor: colores.border }}
              />
              {ETIQUETA_LEYENDA[clave]}
            </span>
          );
        })}
        <span className="crm-cal-leyenda-item">
          <span className="crm-cal-leyenda-muestra proyectado" />
          Ciclo proyectado
        </span>
        <span className="crm-cal-leyenda-item">
          <span className="crm-cal-leyenda-muestra tipo-contacto" />
          Próximo contacto
        </span>
        <span className="crm-cal-leyenda-item">
          <span className="crm-cal-leyenda-muestra tipo-recordatorio" />
          Recordatorio
        </span>
      </div>

      {/* Cuadrícula: 7 columnas (Lun–Dom) × 6 semanas */}
      <div className="crm-cal-grid">
        {ENCABEZADOS_SEMANA.map((dia) => (
          <div key={dia} className="crm-cal-encabezado">
            {dia}
          </div>
        ))}

        {celdas.map((celda) => {
          const eventos = eventosPorDia.get(celda.fechaIso) || [];
          const visibles = eventos.slice(0, MAX_EVENTOS_POR_DIA);
          const resto = eventos.length - visibles.length;
          const fechaLegible = formatearFecha(celda.fechaIso);

          return (
            <div
              key={celda.fechaIso}
              className={`crm-cal-celda${celda.esMesActual ? '' : ' fuera-de-mes'}${celda.esHoy ? ' hoy' : ''}`}
            >
              <div className="crm-cal-celda-cabecera">
                <span className="crm-cal-dia">{celda.diaNumero}</span>
                {eventos.length > 0 && (
                  <button
                    type="button"
                    className="crm-cal-agregar"
                    onClick={() => onNuevoEnFecha(celda.fechaIso)}
                    aria-label={`Nuevo seguimiento con vencimiento el ${fechaLegible}`}
                    title="Nuevo seguimiento este día"
                  >
                    +
                  </button>
                )}
              </div>

              {eventos.length === 0 ? (
                <button
                  type="button"
                  className="crm-cal-dia-libre"
                  onClick={() => onNuevoEnFecha(celda.fechaIso)}
                  aria-label={`Nuevo seguimiento con vencimiento el ${fechaLegible}`}
                  title="Nuevo seguimiento este día"
                >
                  <span aria-hidden="true">+</span>
                </button>
              ) : (
                <div className="crm-cal-eventos">
                  {visibles.map(renderPill)}
                  {resto > 0 && (
                    <button
                      type="button"
                      className="crm-cal-mas"
                      onClick={(e) => setDiaAbierto({ anchorEl: e.currentTarget, fechaIso: celda.fechaIso })}
                      aria-label={`Ver los ${eventos.length} eventos del ${fechaLegible}`}
                    >
                      +{resto} más
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* "+N más": todos los eventos del día */}
      <Popover
        open={Boolean(diaAbierto.anchorEl)}
        anchorEl={diaAbierto.anchorEl}
        onClose={cerrarDia}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        transformOrigin={{ vertical: 'top', horizontal: 'left' }}
        slotProps={{ paper: { sx: { borderRadius: '12px', p: 1.5, width: 280, maxHeight: 420 } } }}
      >
        {diaAbierto.fechaIso && (
          <div className="crm-cal-popover">
            <div className="crm-cal-popover-titulo">{describirDiaLargo(diaAbierto.fechaIso)}</div>
            <div className="crm-cal-eventos">{eventosDiaAbierto.map(renderPill)}</div>
            <Button
              size="small"
              onClick={() => {
                const fecha = diaAbierto.fechaIso;
                cerrarDia();
                onNuevoEnFecha(fecha);
              }}
              sx={{ ...SX_BOTON_DETALLE, mt: 1, alignSelf: 'flex-start' }}
            >
              + Nuevo seguimiento este día
            </Button>
          </div>
        )}
      </Popover>

      {/* Detalle rápido del evento */}
      <Dialog
        open={detalleAbierto}
        onClose={cerrarDetalle}
        maxWidth="sm"
        fullWidth
        slotProps={{ paper: { sx: { borderRadius: '14px' } } }}
      >
        {segDetalle && (
          <>
            <DialogTitle sx={{ fontWeight: 800, color: '#0f2a4a', fontSize: '16px', pb: 1 }}>
              {segDetalle.cliente?.razonSocial || 'Sin cliente'}
              <div className="crm-cal-detalle-chips">
                {(() => {
                  const clave = String(segDetalle.estatusCrm || 'VIGENTE').toUpperCase();
                  const colores = coloresEstatus(clave);
                  return (
                    <span
                      className="crm-cal-chip"
                      style={{ backgroundColor: colores.bg, color: colores.color, borderColor: colores.border }}
                    >
                      {colores.label || clave}
                    </span>
                  );
                })()}
                {eventoDetalle.tipo === 'CONTACTO' && (
                  <span className="crm-cal-chip tipo-contacto">
                    Próximo contacto · {formatearFecha(eventoDetalle.fechaIso)}
                  </span>
                )}
                {eventoDetalle.esProyeccion && (
                  <span className="crm-cal-chip proyectado">Proyectado · ciclo {eventoDetalle.numeroCiclo}</span>
                )}
                {segDetalle.cliente?.claveCliente && (
                  <span className="crm-cal-chip neutro">{segDetalle.cliente.claveCliente}</span>
                )}
              </div>
            </DialogTitle>
            <DialogContent dividers>
              <dl className="crm-cal-detalle">
                <dt>Servicio</dt>
                <dd>{limpiarNombreServicio(segDetalle.nombreServicio, normaDetalle) || '—'}</dd>

                <dt>Norma</dt>
                <dd>{normaDetalle || 'Sin norma'}</dd>

                <dt>Matriz</dt>
                <dd>{(segDetalle.matriz || segDetalle.modelo?.matriz || '—').toUpperCase()}</dd>

                <dt>Periodicidad</dt>
                <dd>
                  {(segDetalle.periodicidad || '—').toUpperCase()} · cada {segDetalle.diasPeriodicidad || '—'} días
                </dd>

                {eventoDetalle.tipo === 'CONTACTO' && (
                  <>
                    <dt>Próximo contacto</dt>
                    <dd>{formatearFecha(eventoDetalle.fechaIso)}</dd>
                  </>
                )}

                {eventoDetalle.esProyeccion ? (
                  <>
                    <dt>Ciclo proyectado</dt>
                    <dd>
                      {formatearFecha(eventoDetalle.fechaIso)} · {formatearHoraVencimiento(eventoDetalle.hora)}
                    </dd>
                    <dt>Vencimiento actual</dt>
                    <dd>
                      {formatearFecha(segDetalle.fechaVencimiento)} ·{' '}
                      {formatearHoraVencimiento(segDetalle.horaVencimiento)}
                    </dd>
                  </>
                ) : (
                  <>
                    <dt>Vencimiento</dt>
                    <dd>
                      {formatearFecha(segDetalle.fechaVencimiento)} ·{' '}
                      {formatearHoraVencimiento(segDetalle.horaVencimiento)}
                    </dd>
                  </>
                )}

                <dt>Último servicio</dt>
                <dd>{formatearFecha(segDetalle.fechaUltimoServicio)}</dd>

                <dt>Ejecutiva</dt>
                <dd>{nombreCompletoUsuario(segDetalle.ejecutiva)}</dd>

                <dt>Notas</dt>
                <dd className="crm-cal-detalle-notas">{segDetalle.notasComerciales || 'Sin notas comerciales.'}</dd>
              </dl>
            </DialogContent>
            <DialogActions sx={{ px: 3, py: 1.5, gap: 1, flexWrap: 'wrap' }}>
              <Button size="small" variant="outlined" onClick={() => ejecutarAccion(onContacto)} sx={SX_BOTON_DETALLE}>
                Registrar Contacto
              </Button>
              <Button
                size="small"
                variant="contained"
                onClick={() => ejecutarAccion(onRecotizar)}
                sx={{
                  ...SX_BOTON_DETALLE,
                  backgroundColor: '#0284c7',
                  boxShadow: 'none',
                  '&:hover': { backgroundColor: '#0369a1', boxShadow: 'none' },
                }}
              >
                Re-cotizar
              </Button>
              <Button
                size="small"
                variant="outlined"
                color="success"
                onClick={() => ejecutarAccion(onRenovar)}
                sx={SX_BOTON_DETALLE}
              >
                Renovar Ciclo
              </Button>
              <Button size="small" variant="outlined" onClick={() => ejecutarAccion(onEditar)} sx={SX_BOTON_DETALLE}>
                Editar
              </Button>
              <span style={{ flex: 1 }} />
              <Button size="small" onClick={cerrarDetalle} sx={{ ...SX_BOTON_DETALLE, color: '#64748b' }}>
                Cerrar
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>

      {/* Detalle del recordatorio: Editar, Marcar como completado, Eliminar */}
      <Dialog
        open={detalleRecordatorioAbierto}
        onClose={cerrarDetalleRecordatorio}
        maxWidth="sm"
        fullWidth
        slotProps={{ paper: { sx: { borderRadius: '14px' } } }}
      >
        {recordatorioDetalle && (
          <>
            <DialogTitle sx={{ fontWeight: 800, color: '#0f2a4a', fontSize: '16px', pb: 1 }}>
              <span className={recordatorioDetalle.completado ? 'crm-cal-titulo-completado' : undefined}>
                {recordatorioDetalle.titulo}
              </span>
              <div className="crm-cal-detalle-chips">
                <span className="crm-cal-chip tipo-recordatorio">Recordatorio</span>
                {recordatorioDetalle.completado && <span className="crm-cal-chip completado">Completado</span>}
                {recordatorioDetalle.cliente?.claveCliente && (
                  <span className="crm-cal-chip neutro">{recordatorioDetalle.cliente.claveCliente}</span>
                )}
              </div>
            </DialogTitle>
            <DialogContent dividers>
              <dl className="crm-cal-detalle">
                <dt>Fecha</dt>
                <dd>
                  {formatearFecha(recordatorioDetalle.fecha)} · {formatearHoraVencimiento(recordatorioDetalle.hora)}
                </dd>

                <dt>Aviso</dt>
                <dd>{describirAvisoRecordatorio(recordatorioDetalle.minutosAntesAviso)}</dd>

                <dt>Cliente</dt>
                <dd>{recordatorioDetalle.cliente?.razonSocial || 'Sin cliente'}</dd>

                <dt>Descripción</dt>
                <dd className="crm-cal-detalle-notas">{recordatorioDetalle.descripcion || 'Sin descripción.'}</dd>
              </dl>
            </DialogContent>
            <DialogActions sx={{ px: 3, py: 1.5, gap: 1, flexWrap: 'wrap' }}>
              <Button
                size="small"
                variant="outlined"
                onClick={() => ejecutarAccionRecordatorio(onEditarRecordatorio)}
                sx={SX_BOTON_DETALLE}
              >
                Editar
              </Button>
              {!recordatorioDetalle.completado && (
                <Button
                  size="small"
                  variant="outlined"
                  color="success"
                  onClick={() => ejecutarAccionRecordatorio(onCompletarRecordatorio)}
                  sx={SX_BOTON_DETALLE}
                >
                  Marcar como completado
                </Button>
              )}
              <Button
                size="small"
                variant="outlined"
                color="error"
                onClick={() => ejecutarAccionRecordatorio(onEliminarRecordatorio)}
                sx={SX_BOTON_DETALLE}
              >
                Eliminar
              </Button>
              <span style={{ flex: 1 }} />
              <Button size="small" onClick={cerrarDetalleRecordatorio} sx={{ ...SX_BOTON_DETALLE, color: '#64748b' }}>
                Cerrar
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>
    </div>
  );
}
