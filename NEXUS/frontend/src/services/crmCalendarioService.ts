import type { CrmUsuarioResumen, SeguimientoRemuestreo } from './crmService';
import { normalizarHoraVencimiento } from './crmService';
import { parsearFechaLocal } from './fechaService';
import type { CrmRecordatorio } from './recordatoriosService';

// ---------------------------------------------------------------------------
// Calendario mensual de vencimientos y periodicidad (Seguimiento de Monitoreo).
// Solo cálculo de fechas y armado de la cuadrícula; la vista vive en
// components/ejecutiva/CrmCalendarioPanel.jsx.
// Tres tipos de evento: vencimientos de Radar, próximas fechas de contacto y recordatorios.
// ---------------------------------------------------------------------------

export type TipoEventoCalendario = 'VENCIMIENTO' | 'CONTACTO' | 'RECORDATORIO';

interface EventoCalendarioBase {
  /** Único en el calendario: `${id}-${ciclo}`, `contacto-${id}` o `recordatorio-${id}`. */
  uid: string;
  /** Día del evento, `YYYY-MM-DD` (fecha local). */
  fechaIso: string;
}

/** 1) Vencimiento de Radar (actual o ciclo proyectado). */
export interface EventoVencimientoCrm extends EventoCalendarioBase {
  tipo: 'VENCIMIENTO';
  seguimiento: SeguimientoRemuestreo;
  /** `HH:mm`, 09:00 si el seguimiento no tiene hora. */
  hora: string;
  /** `false` = vencimiento real actual; `true` = ciclo futuro proyectado con la periodicidad. */
  esProyeccion: boolean;
  /** `0` = vencimiento actual; `1..N` = ciclos proyectados. */
  numeroCiclo: number;
}

/** 2) Próxima fecha de contacto (`proximaFechaContacto` de la última interacción). No tiene hora. */
export interface EventoContactoCrm extends EventoCalendarioBase {
  tipo: 'CONTACTO';
  seguimiento: SeguimientoRemuestreo;
  hora: null;
}

/** 3) Recordatorio. */
export interface EventoRecordatorioCrm extends EventoCalendarioBase {
  tipo: 'RECORDATORIO';
  recordatorio: CrmRecordatorio;
  /** `HH:mm`. */
  hora: string;
}

export type EventoCalendarioCrm = EventoVencimientoCrm | EventoContactoCrm | EventoRecordatorioCrm;

export interface CeldaCalendarioCrm {
  fechaIso: string;
  diaNumero: number;
  /** El día pertenece al mes consultado (los de relleno de semanas vecinas son `false`). */
  esMesActual: boolean;
  esHoy: boolean;
}

export interface OpcionesEventosCalendario {
  /** Referencia para "hoy" y para el tope de proyección (fin del año siguiente). */
  hoy?: Date;
  /** Máximo de ciclos proyectados por seguimiento. */
  maxCiclos?: number;
  /** Recordatorios a pintar (ya filtrados por cliente si aplica). */
  recordatorios?: CrmRecordatorio[];
}

export interface ResumenMesCalendario {
  vencimientos: number;
  proyectados: number;
}

/**
 * Cliente con el que se filtra el calendario.
 * `null` = Instancia 1 (todos los clientes); un cliente = Instancia 2 (solo sus fechas).
 */
export interface ClienteCalendarioCrm {
  id: string | number;
  claveCliente?: string | null;
  razonSocial?: string | null;
  rfc?: string | null;
}

/** Mes de la cuadrícula (`mes` en base 0). */
export interface MesCalendarioCrm {
  anio: number;
  mes: number;
}

/** Tope de seguridad: ciclos proyectados por seguimiento. */
export const MAX_CICLOS_PROYECTADOS = 24;

/** 6 semanas × 7 días: la cuadrícula siempre tiene el mismo alto. */
export const TOTAL_CELDAS_CALENDARIO = 42;

/** La semana inicia en lunes. */
export const ENCABEZADOS_SEMANA = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'] as const;

export const MESES_ES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
] as const;

const DIAS_SEMANA_LARGO = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'] as const;

/** Un seguimiento pausado no tiene ciclos futuros que proyectar. */
const ESTATUS_SIN_PROYECCION = new Set(['PAUSADO']);

const ABREVIATURAS_PERIODICIDAD: Record<string, string> = {
  MENSUAL: 'MENS',
  BIMESTRAL: 'BIM',
  TRIMESTRAL: 'TRIM',
  SEMESTRAL: 'SEM',
  ANUAL: 'ANUAL',
};

const pad2 = (n: number): string => String(n).padStart(2, '0');

/** Fecha local → `YYYY-MM-DD` (sin pasar por UTC). */
export function aFechaIsoLocal(fecha: Date): string {
  return `${fecha.getFullYear()}-${pad2(fecha.getMonth() + 1)}-${pad2(fecha.getDate())}`;
}

/** Suma días naturales construyendo la fecha por componentes (sin desfases por horario de verano). */
function sumarDias(fecha: Date, dias: number): Date {
  return new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate() + dias);
}

/** "Diciembre 2026". */
export function tituloMesCalendario(anio: number, mesZeroBased: number): string {
  return `${MESES_ES[mesZeroBased]} ${anio}`;
}

/** Mes anterior / siguiente: `desplazarMes(2026, 11, 1)` → `{ anio: 2027, mes: 0 }`. */
export function desplazarMes(anio: number, mesZeroBased: number, delta: number): { anio: number; mes: number } {
  const fecha = new Date(anio, mesZeroBased + delta, 1);
  return { anio: fecha.getFullYear(), mes: fecha.getMonth() };
}

/** Mes en que cae una fecha `YYYY-MM-DD` (para abrir el calendario ahí); `null` si no es válida. */
export function mesDeFechaCalendario(fecha?: string | null): MesCalendarioCrm | null {
  const valor = parsearFechaLocal(fecha);
  return valor ? { anio: valor.getFullYear(), mes: valor.getMonth() } : null;
}

/**
 * Seguimientos que se pintan en el calendario.
 * - Sin cliente: todos los recibidos (ya vienen filtrados por búsqueda, estatus y matriz).
 * - Con cliente: solo los de ese cliente (`String(s.cliente?.id) === String(cliente.id)`).
 * Devuelve el mismo arreglo cuando no hay cliente, para no invalidar memos.
 */
export function filtrarSeguimientosPorCliente(
  seguimientos: SeguimientoRemuestreo[],
  cliente?: ClienteCalendarioCrm | null,
): SeguimientoRemuestreo[] {
  if (cliente?.id == null || String(cliente.id) === '') return seguimientos;
  const idCliente = String(cliente.id);
  return seguimientos.filter((seg) => seg?.cliente?.id != null && String(seg.cliente.id) === idCliente);
}

/** Recordatorios del calendario: todos, o solo los del cliente elegido (los que no tienen cliente se ocultan). */
export function filtrarRecordatoriosPorCliente(
  recordatorios: CrmRecordatorio[],
  cliente?: ClienteCalendarioCrm | null,
): CrmRecordatorio[] {
  if (cliente?.id == null || String(cliente.id) === '') return recordatorios;
  const idCliente = String(cliente.id);
  return recordatorios.filter((rec) => rec?.cliente?.id != null && String(rec.cliente.id) === idCliente);
}

/** "CLI-0016 — Peña Ñandú Alimentos" (o solo la razón social / RFC si falta la clave). */
export function etiquetaClienteCalendario(cliente?: ClienteCalendarioCrm | null): string {
  if (!cliente) return 'Todos los clientes';
  const clave = (cliente.claveCliente || '').trim();
  const nombre = (cliente.razonSocial || '').trim() || (cliente.rfc || '').trim() || 'Cliente sin nombre';
  return clave ? `${clave} — ${nombre}` : nombre;
}

/** "martes 15 de diciembre de 2026". */
export function describirDiaLargo(fechaIso: string): string {
  const fecha = parsearFechaLocal(fechaIso);
  if (!fecha) return fechaIso;
  return `${DIAS_SEMANA_LARGO[fecha.getDay()]} ${fecha.getDate()} de ${MESES_ES[fecha.getMonth()].toLowerCase()} de ${fecha.getFullYear()}`;
}

/** Badge corto: ANUAL, SEM, TRIM, BIM, MENS o "45 d" para PERSONALIZADA. */
export function abreviarPeriodicidad(periodicidad?: string | null, diasPeriodicidad?: number | null): string {
  const clave = (periodicidad || '').trim().toUpperCase();
  if (ABREVIATURAS_PERIODICIDAD[clave]) return ABREVIATURAS_PERIODICIDAD[clave];
  const dias = Number(diasPeriodicidad);
  return Number.isFinite(dias) && dias > 0 ? `${dias} d` : clave || '—';
}

export function nombreCompletoUsuario(usuario?: CrmUsuarioResumen | null): string {
  if (!usuario) return '—';
  return `${usuario.nombre || ''} ${usuario.apellido || ''}`.trim() || usuario.email || '—';
}

/**
 * Celdas del mes (42 días, 6 semanas de lunes a domingo), incluyendo los días de relleno
 * del mes anterior y del siguiente.
 */
export function construirCuadriculaMes(
  anio: number,
  mesZeroBased: number,
  hoy: Date = new Date(),
): CeldaCalendarioCrm[] {
  const primero = new Date(anio, mesZeroBased, 1);
  const desfaseLunes = (primero.getDay() + 6) % 7; // lunes = 0 … domingo = 6
  const inicio = new Date(anio, mesZeroBased, 1 - desfaseLunes);
  const hoyIso = aFechaIsoLocal(hoy);

  return Array.from({ length: TOTAL_CELDAS_CALENDARIO }, (_, i) => {
    const dia = sumarDias(inicio, i);
    const fechaIso = aFechaIsoLocal(dia);
    return {
      fechaIso,
      diaNumero: dia.getDate(),
      esMesActual: dia.getMonth() === mesZeroBased && dia.getFullYear() === anio,
      esHoy: fechaIso === hoyIso,
    };
  });
}

/** Primer y último día (`YYYY-MM-DD`) de la cuadrícula de 42 días del mes: rango para pedir recordatorios. */
export function rangoCuadriculaMes(anio: number, mesZeroBased: number): { desde: string; hasta: string } {
  const celdas = construirCuadriculaMes(anio, mesZeroBased);
  return { desde: celdas[0].fechaIso, hasta: celdas[celdas.length - 1].fechaIso };
}

/** Orden dentro del día a la misma hora: contactos (sin hora) arriba, luego vencimientos, luego recordatorios. */
const ORDEN_TIPO_EVENTO: Record<TipoEventoCalendario, number> = {
  CONTACTO: 0,
  VENCIMIENTO: 1,
  RECORDATORIO: 2,
};

function nombreParaOrden(evento: EventoCalendarioCrm): string {
  return evento.tipo === 'RECORDATORIO'
    ? evento.recordatorio.titulo || ''
    : evento.seguimiento.cliente?.razonSocial || '';
}

/**
 * Eventos por día (`YYYY-MM-DD` → eventos ordenados por hora) para todas las celdas visibles
 * del mes consultado.
 * - Siempre incluye el vencimiento actual (`esProyeccion = false`).
 * - Con `proyectarCiclos`, suma `diasPeriodicidad` ciclo tras ciclo desde el vencimiento actual
 *   (`esProyeccion = true`) hasta cubrir la cuadrícula, con tope de `MAX_CICLOS_PROYECTADOS`
 *   y sin pasar del 31 de diciembre del año siguiente a hoy.
 * - Los seguimientos PAUSADO aparecen solo con su vencimiento actual (sin proyección).
 * - Cada seguimiento con `proximaFechaContacto` agrega un evento `CONTACTO` (sin hora).
 * - Cada recordatorio de `opciones.recordatorios` agrega un evento `RECORDATORIO`.
 */
export function generarEventosCalendario(
  seguimientos: SeguimientoRemuestreo[],
  anio: number,
  mesZeroBased: number,
  proyectarCiclos: boolean,
  opciones: OpcionesEventosCalendario = {},
): Map<string, EventoCalendarioCrm[]> {
  const hoy = opciones.hoy ?? new Date();
  const maxCiclos = opciones.maxCiclos ?? MAX_CICLOS_PROYECTADOS;
  const celdas = construirCuadriculaMes(anio, mesZeroBased, hoy);
  const desde = celdas[0].fechaIso;
  const hasta = celdas[celdas.length - 1].fechaIso;
  const topeProyeccion = `${hoy.getFullYear() + 1}-12-31`;
  const eventosPorDia = new Map<string, EventoCalendarioCrm[]>();

  const agregar = (evento: EventoCalendarioCrm) => {
    if (evento.fechaIso < desde || evento.fechaIso > hasta) return;
    const lista = eventosPorDia.get(evento.fechaIso);
    if (lista) lista.push(evento);
    else eventosPorDia.set(evento.fechaIso, [evento]);
  };

  for (const seguimiento of seguimientos) {
    if (!seguimiento || seguimiento.activo === false) continue;
    const vencimiento = parsearFechaLocal(seguimiento.fechaVencimiento);
    if (!vencimiento) continue;

    const hora = normalizarHoraVencimiento(seguimiento.horaVencimiento);
    agregar({
      tipo: 'VENCIMIENTO',
      uid: `${seguimiento.id}-0`,
      seguimiento,
      fechaIso: aFechaIsoLocal(vencimiento),
      hora,
      esProyeccion: false,
      numeroCiclo: 0,
    });

    const estatus = String(seguimiento.estatusCrm || '').toUpperCase();
    const dias = Number(seguimiento.diasPeriodicidad);
    if (!proyectarCiclos || ESTATUS_SIN_PROYECCION.has(estatus) || !Number.isFinite(dias) || dias <= 0) {
      continue;
    }

    for (let ciclo = 1; ciclo <= maxCiclos; ciclo += 1) {
      const fechaIso = aFechaIsoLocal(sumarDias(vencimiento, dias * ciclo));
      if (fechaIso > hasta || fechaIso > topeProyeccion) break;
      agregar({
        tipo: 'VENCIMIENTO',
        uid: `${seguimiento.id}-${ciclo}`,
        seguimiento,
        fechaIso,
        hora,
        esProyeccion: true,
        numeroCiclo: ciclo,
      });
    }
  }

  // 2) Próximas fechas de contacto
  for (const seguimiento of seguimientos) {
    if (!seguimiento || seguimiento.activo === false) continue;
    const contacto = parsearFechaLocal(seguimiento.proximaFechaContacto);
    if (!contacto) continue;
    agregar({
      tipo: 'CONTACTO',
      uid: `contacto-${seguimiento.id}`,
      seguimiento,
      fechaIso: aFechaIsoLocal(contacto),
      hora: null,
    });
  }

  // 3) Recordatorios
  for (const recordatorio of opciones.recordatorios ?? []) {
    const fecha = parsearFechaLocal(recordatorio?.fecha);
    if (!fecha) continue;
    agregar({
      tipo: 'RECORDATORIO',
      uid: `recordatorio-${recordatorio.id}`,
      recordatorio,
      fechaIso: aFechaIsoLocal(fecha),
      hora: normalizarHoraVencimiento(recordatorio.hora),
    });
  }

  for (const lista of eventosPorDia.values()) {
    lista.sort(
      (a, b) =>
        (a.hora ?? '').localeCompare(b.hora ?? '') ||
        ORDEN_TIPO_EVENTO[a.tipo] - ORDEN_TIPO_EVENTO[b.tipo] ||
        Number(a.tipo === 'VENCIMIENTO' && a.esProyeccion) - Number(b.tipo === 'VENCIMIENTO' && b.esProyeccion) ||
        nombreParaOrden(a).localeCompare(nombreParaOrden(b), 'es'),
    );
  }

  return eventosPorDia;
}

/** Vencimientos y ciclos proyectados del mes consultado (sin los días de relleno de semanas vecinas). */
export function resumirMesCalendario(
  eventosPorDia: Map<string, EventoCalendarioCrm[]>,
  anio: number,
  mesZeroBased: number,
): ResumenMesCalendario {
  const prefijo = `${anio}-${pad2(mesZeroBased + 1)}-`;
  const resumen: ResumenMesCalendario = { vencimientos: 0, proyectados: 0 };
  for (const [fechaIso, eventos] of eventosPorDia) {
    if (!fechaIso.startsWith(prefijo)) continue;
    for (const evento of eventos) {
      if (evento.tipo !== 'VENCIMIENTO') continue;
      if (evento.esProyeccion) resumen.proyectados += 1;
      else resumen.vencimientos += 1;
    }
  }
  return resumen;
}
