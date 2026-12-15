import type { Worksheet } from 'exceljs';
import { formatearFecha, obtenerFechaHoyIsoLocal } from './fechaService';

/**
 * Bitácora de Auditoría (Core Control / TI).
 *
 * ISO/IEC 17025 e ISO/IEC 27001: la bitácora es inmutable (append-only).
 * Este servicio solo LEE, filtra y exporta registros; nunca los modifica ni los elimina.
 */

/** Registro tal como lo entrega `GET /api/core/audit-logs` (`AuditLog` del backend). */
export interface AuditLogEntry {
  id: string;
  /** `yyyy-MM-dd HH:mm:ss`, hora local de México (`@JsonFormat` del backend). */
  timestamp: string;
  usuario: string | null;
  rol: string | null;
  accion: string;
  modulo: string;
  detalle: string;
  /** INFO, SUCCESS, WARN (o WARNING), ERROR (o CRITICAL). */
  nivel: string;
  ipOrigen: string | null;
  dispositivo: string | null;
  sistemaOperativo: string | null;
  navegador: string | null;
}

export interface AuditExportMetadata {
  exportadoPor: string;
  rangoFechas: string;
  moduloFiltro: string;
  nivelFiltro: string;
  /** Texto de búsqueda libre aplicado en pantalla (opcional). */
  busqueda?: string;
}

export type PeriodoBitacora = 'ULTIMOS_7' | 'ULTIMOS_30' | 'HOY' | 'TODO' | 'PERSONALIZADO';

export interface FiltroPeriodoBitacora {
  periodo: PeriodoBitacora;
  /** `YYYY-MM-DD` (input type="date"). Solo aplica con `PERSONALIZADO`. */
  desde?: string;
  /** `YYYY-MM-DD` (input type="date"). Solo aplica con `PERSONALIZADO`. */
  hasta?: string;
}

export interface RangoBitacora {
  inicio: Date | null;
  fin: Date | null;
}

export type NivelNormalizado = 'ERROR' | 'WARN' | 'SUCCESS' | 'INFO' | string;

export const OPCIONES_PERIODO_BITACORA: ReadonlyArray<{ value: PeriodoBitacora; label: string }> = [
  { value: 'ULTIMOS_7', label: 'Últimos 7 días' },
  { value: 'ULTIMOS_30', label: 'Últimos 30 días' },
  { value: 'HOY', label: 'Hoy' },
  { value: 'TODO', label: 'Todo el histórico' },
  { value: 'PERSONALIZADO', label: 'Rango personalizado' },
];

export const PERIODO_BITACORA_DEFAULT: PeriodoBitacora = 'ULTIMOS_7';

const ETIQUETAS_MODULO: Record<string, string> = {
  AUTENTICACION: 'Autenticación / Sesiones',
  CLIENTES: 'Expediente de Clientes',
  COTIZACIONES: 'Cotizaciones',
  COMUNICACION: 'Comunicación (WhatsApp)',
  USUARIOS: 'Usuarios',
  SEGURIDAD: 'Seguridad y Errores',
  CONFIGURACION: 'Configuración Global',
};

const ETIQUETAS_NIVEL: Record<string, string> = {
  INFO: 'Información (INFO)',
  SUCCESS: 'Éxito (SUCCESS)',
  WARN: 'Advertencia (WARN)',
  ERROR: 'Alerta / Error (ERROR)',
};

/** Orden de presentación de severidades (de mayor a menor gravedad). */
const ORDEN_NIVELES: NivelNormalizado[] = ['ERROR', 'WARN', 'SUCCESS', 'INFO'];

const COLUMNAS_BITACORA = [
  'ID',
  'Timestamp',
  'Usuario',
  'Rol',
  'Acción',
  'Módulo',
  'Detalle',
  'Nivel',
  'IP Origen',
  'Dispositivo',
  'Sistema Operativo',
  'Navegador',
] as const;

const ANCHOS_BITACORA = [38, 20, 26, 16, 28, 18, 52, 11, 16, 14, 18, 20];
const COLUMNA_DETALLE = 7;
const COLUMNA_NIVEL = 8;

const REGEX_TIMESTAMP = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/;
const REGEX_FECHA_INPUT = /^(\d{4})-(\d{2})-(\d{2})$/;
const REGEX_INYECCION_FORMULA = /^[=+\-@\t\r]/;

/* ------------------------------------------------------------------ */
/* Normalización y sanitización                                        */
/* ------------------------------------------------------------------ */

/**
 * Yauaa no distingue Windows 10 de Windows 11 por el User-Agent (ambos envían "NT 10.0")
 * y en algunos navegadores reporta "Windows NT ??". Se muestra como "Windows (10/11)".
 */
export function normalizarSistemaOperativo(so?: string | null): string {
  const texto = String(so ?? '').trim();
  if (!texto) return '';
  if (/^windows(\s+nt)?\s+(\?+|10(\.0)?)$/i.test(texto)) {
    return 'Windows (10/11)';
  }
  return texto;
}

/**
 * Neutraliza la inyección de fórmulas (CSV/Formula Injection, OWASP): si la celda inicia
 * con `=`, `+`, `-`, `@`, tabulador o retorno de carro, se antepone un apóstrofo.
 */
export function sanitizarCeldaExcel(value: unknown): string {
  const texto = value === null || value === undefined ? '' : String(value);
  return REGEX_INYECCION_FORMULA.test(texto) ? `'${texto}` : texto;
}

export function normalizarNivel(nivel?: string | null): NivelNormalizado {
  const n = String(nivel ?? '').trim().toUpperCase();
  if (n === 'WARNING') return 'WARN';
  if (n === 'CRITICAL') return 'ERROR';
  return n || 'INFO';
}

export function etiquetaModulo(modulo?: string | null): string {
  const clave = String(modulo ?? '').trim().toUpperCase();
  return ETIQUETAS_MODULO[clave] ?? (clave || 'Sin módulo');
}

export function etiquetaNivel(nivel?: string | null): string {
  const clave = normalizarNivel(nivel);
  return ETIQUETAS_NIVEL[clave] ?? clave;
}

/** Código corto legible del evento (`LOG-XXXXXXXX`); el UUID completo va en la exportación. */
export function codigoEventoAuditoria(id?: string | null): string {
  const raw = String(id ?? '');
  return raw ? `LOG-${raw.replace(/-/g, '').slice(0, 8).toUpperCase()}` : 'LOG-—';
}

/* ------------------------------------------------------------------ */
/* Fechas y periodos                                                   */
/* ------------------------------------------------------------------ */

/** Parsea `yyyy-MM-dd HH:mm:ss` como hora local (sin desfase UTC). */
export function parsearTimestampAuditoria(timestamp?: string | null): Date | null {
  const texto = String(timestamp ?? '').trim();
  const m = REGEX_TIMESTAMP.exec(texto);
  if (!m) return null;
  const fecha = new Date(
    Number(m[1]),
    Number(m[2]) - 1,
    Number(m[3]),
    Number(m[4]),
    Number(m[5]),
    Number(m[6] ?? 0),
  );
  return Number.isNaN(fecha.getTime()) ? null : fecha;
}

function inicioDelDia(fecha: Date): Date {
  return new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate(), 0, 0, 0, 0);
}

function finDelDia(fecha: Date): Date {
  return new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate(), 23, 59, 59, 999);
}

function parsearFechaInput(valor?: string): Date | null {
  const m = REGEX_FECHA_INPUT.exec(String(valor ?? '').trim());
  if (!m) return null;
  const fecha = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isNaN(fecha.getTime()) ? null : fecha;
}

export function calcularRangoBitacora(
  filtro: FiltroPeriodoBitacora,
  ahora: Date = new Date(),
): RangoBitacora {
  const hoy = inicioDelDia(ahora);
  switch (filtro.periodo) {
    case 'HOY':
      return { inicio: hoy, fin: null };
    case 'ULTIMOS_7':
      return { inicio: new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - 6), fin: null };
    case 'ULTIMOS_30':
      return { inicio: new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - 29), fin: null };
    case 'PERSONALIZADO': {
      const desde = parsearFechaInput(filtro.desde);
      const hasta = parsearFechaInput(filtro.hasta);
      return {
        inicio: desde ? inicioDelDia(desde) : null,
        fin: hasta ? finDelDia(hasta) : null,
      };
    }
    case 'TODO':
    default:
      return { inicio: null, fin: null };
  }
}

export function rangoBitacoraInvertido(filtro: FiltroPeriodoBitacora): boolean {
  if (filtro.periodo !== 'PERSONALIZADO') return false;
  const desde = parsearFechaInput(filtro.desde);
  const hasta = parsearFechaInput(filtro.hasta);
  return Boolean(desde && hasta && desde.getTime() > hasta.getTime());
}

export function registroEnRango(log: AuditLogEntry, rango: RangoBitacora): boolean {
  if (!rango.inicio && !rango.fin) return true;
  const fecha = parsearTimestampAuditoria(log.timestamp);
  // Un registro sin fecha legible solo aparece en "Todo el histórico".
  if (!fecha) return false;
  if (rango.inicio && fecha.getTime() < rango.inicio.getTime()) return false;
  if (rango.fin && fecha.getTime() > rango.fin.getTime()) return false;
  return true;
}

/** Texto del rango para pantalla y para el Resumen Ejecutivo del Excel. */
export function describirRangoBitacora(
  filtro: FiltroPeriodoBitacora,
  ahora: Date = new Date(),
): string {
  const { inicio, fin } = calcularRangoBitacora(filtro, ahora);
  const etiqueta =
    OPCIONES_PERIODO_BITACORA.find((o) => o.value === filtro.periodo)?.label ?? 'Periodo';
  if (filtro.periodo === 'TODO') return etiqueta;
  const desdeTxt = inicio ? formatearFecha(inicio) : 'el primer registro';
  const hastaTxt = fin ? formatearFecha(fin) : `${formatearFecha(ahora)} (hoy)`;
  if (filtro.periodo === 'HOY') return `${etiqueta} (${formatearFecha(ahora)})`;
  return `${etiqueta}: del ${desdeTxt} al ${hastaTxt}`;
}

/* ------------------------------------------------------------------ */
/* Filtros combinados (pantalla = exportación)                         */
/* ------------------------------------------------------------------ */

export interface FiltrosBitacora extends FiltroPeriodoBitacora {
  busqueda: string;
  modulo: string;
  nivel: string;
}

export function filtrarBitacora(
  logs: AuditLogEntry[],
  filtros: FiltrosBitacora,
  ahora: Date = new Date(),
): AuditLogEntry[] {
  const q = filtros.busqueda.toLowerCase().trim();
  const rango = calcularRangoBitacora(filtros, ahora);

  return logs.filter((log) => {
    if (!registroEnRango(log, rango)) return false;
    if (filtros.modulo !== 'TODOS' && log.modulo !== filtros.modulo) return false;
    if (filtros.nivel !== 'TODOS' && normalizarNivel(log.nivel) !== filtros.nivel) return false;
    if (!q) return true;

    return [
      log.id,
      log.usuario,
      log.rol,
      log.accion,
      log.detalle,
      log.ipOrigen,
      log.dispositivo,
      log.sistemaOperativo,
      normalizarSistemaOperativo(log.sistemaOperativo),
      log.navegador,
    ].some((campo) => String(campo ?? '').toLowerCase().includes(q));
  });
}

/** Módulos presentes en los datos (más los conocidos), para el selector de filtro. */
export function modulosDisponibles(logs: AuditLogEntry[]): Array<{ value: string; label: string }> {
  const claves = new Set<string>(Object.keys(ETIQUETAS_MODULO));
  logs.forEach((log) => {
    if (log.modulo) claves.add(log.modulo);
  });
  return Array.from(claves)
    .map((value) => ({ value, label: etiquetaModulo(value) }))
    .sort((a, b) => a.label.localeCompare(b.label, 'es'));
}

/* ------------------------------------------------------------------ */
/* Paginación (solo pantalla; la exportación usa todos los filtrados)  */
/* ------------------------------------------------------------------ */

export const TAMANOS_PAGINA_BITACORA: ReadonlyArray<number> = [25, 50, 100, 500];
export const TAMANO_PAGINA_BITACORA_DEFAULT = 25;

export interface PaginaBitacora<T> {
  elementos: T[];
  paginaActual: number;
  totalPaginas: number;
  /** Posición (1-based) del primer elemento mostrado; 0 si no hay elementos. */
  inicio: number;
  /** Posición (1-based) del último elemento mostrado; 0 si no hay elementos. */
  fin: number;
  total: number;
}

/**
 * Recorta la lista a la página pedida. Si la página quedó fuera de rango (por ejemplo,
 * tras recargar con menos registros), se ajusta a la última página válida.
 */
export function paginarBitacora<T>(items: T[], pagina: number, tamano: number): PaginaBitacora<T> {
  const tamanoSeguro = Math.max(1, Math.floor(tamano) || TAMANO_PAGINA_BITACORA_DEFAULT);
  const total = items.length;
  const totalPaginas = Math.max(1, Math.ceil(total / tamanoSeguro));
  const paginaActual = Math.min(Math.max(1, Math.floor(pagina) || 1), totalPaginas);
  const desde = (paginaActual - 1) * tamanoSeguro;
  const elementos = items.slice(desde, desde + tamanoSeguro);
  return {
    elementos,
    paginaActual,
    totalPaginas,
    inicio: total === 0 ? 0 : desde + 1,
    fin: desde + elementos.length,
    total,
  };
}

/* ------------------------------------------------------------------ */
/* Exportación                                                         */
/* ------------------------------------------------------------------ */

function descargarBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function nombreArchivoAuditoria(extension: 'xlsx' | 'csv'): string {
  return `ICAYS_NEXUS_Auditoria_${obtenerFechaHoyIsoLocal()}.${extension}`;
}

function fechaHoraGeneracion(ahora: Date): string {
  return ahora.toLocaleString('es-MX', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

/**
 * ExcelJS convierte `Date` a número de serie usando UTC. Para que Excel muestre la misma
 * hora de pared que registró el backend (hora de México), se arma la fecha en UTC.
 */
function timestampParaExcel(timestamp: string): Date | string {
  const m = REGEX_TIMESTAMP.exec(String(timestamp ?? '').trim());
  if (!m) return sanitizarCeldaExcel(timestamp);
  return new Date(
    Date.UTC(
      Number(m[1]),
      Number(m[2]) - 1,
      Number(m[3]),
      Number(m[4]),
      Number(m[5]),
      Number(m[6] ?? 0),
    ),
  );
}

function filaExportable(log: AuditLogEntry): string[] {
  return [
    log.id,
    log.timestamp,
    log.usuario || 'Anónimo / Sistema',
    log.rol || 'INVITADO',
    log.accion,
    log.modulo,
    log.detalle,
    normalizarNivel(log.nivel),
    log.ipOrigen || '',
    log.dispositivo || '',
    normalizarSistemaOperativo(log.sistemaOperativo),
    log.navegador || '',
  ].map(sanitizarCeldaExcel);
}

interface EstiloNivel {
  fill: string;
  font: string;
  bold: boolean;
}

const ESTILOS_NIVEL: Record<string, EstiloNivel> = {
  ERROR: { fill: 'FFFEE2E2', font: 'FFB91C1C', bold: true },
  WARN: { fill: 'FFFEF3C7', font: 'FF92400E', bold: true },
  SUCCESS: { fill: 'FFDCFCE7', font: 'FF166534', bold: false },
  INFO: { fill: 'FFE0F2FE', font: 'FF0369A1', bold: false },
};

const COLOR_ENCABEZADO = 'FF0C4A6E';
const COLOR_CEBRA = 'FFF8FAFC';
const COLOR_BORDE = 'FFE2E8F0';

function contarPor<T extends string>(
  logs: AuditLogEntry[],
  clave: (log: AuditLogEntry) => T,
): Map<T, number> {
  const conteo = new Map<T, number>();
  logs.forEach((log) => {
    const k = clave(log);
    conteo.set(k, (conteo.get(k) ?? 0) + 1);
  });
  return conteo;
}

function porcentaje(valor: number, total: number): number {
  return total > 0 ? valor / total : 0;
}

function agregarTablaConteo(
  ws: Worksheet,
  titulo: string,
  encabezados: [string, string, string],
  filas: Array<[string, number]>,
  total: number,
): void {
  ws.addRow([]);
  const filaTitulo = ws.addRow([titulo]);
  filaTitulo.font = { bold: true, size: 12, color: { argb: COLOR_ENCABEZADO } };

  const filaEnc = ws.addRow(encabezados);
  filaEnc.eachCell((cell) => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLOR_ENCABEZADO } };
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    cell.alignment = { vertical: 'middle' };
  });

  filas.forEach(([etiqueta, valor], i) => {
    const fila = ws.addRow([sanitizarCeldaExcel(etiqueta), valor, porcentaje(valor, total)]);
    fila.getCell(3).numFmt = '0.0%';
    if (i % 2 === 1) {
      fila.eachCell((cell) => {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLOR_CEBRA } };
      });
    }
  });
}

/**
 * Reporte oficial de auditoría en `.xlsx` con dos hojas: "Resumen Ejecutivo" y
 * "Bitácora Detallada". Exporta exactamente los registros recibidos (ya filtrados en pantalla).
 */
export async function exportarBitacoraExcel(
  logs: AuditLogEntry[],
  meta: AuditExportMetadata,
): Promise<void> {
  const ExcelJSModule = await import('exceljs');
  const ExcelJS = ExcelJSModule.default || ExcelJSModule;
  const ahora = new Date();

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'ICAYS NEXUS';
  workbook.lastModifiedBy = sanitizarCeldaExcel(meta.exportadoPor);
  workbook.created = ahora;
  workbook.title = 'Reporte Oficial de Auditoría (ISO/IEC 17025)';

  /* ---------------- Hoja 1: Resumen Ejecutivo ---------------- */
  const wsResumen = workbook.addWorksheet('Resumen Ejecutivo', {
    views: [{ showGridLines: false }],
  });
  wsResumen.columns = [{ width: 38 }, { width: 46 }, { width: 14 }];

  wsResumen.mergeCells('A1:C1');
  const titulo = wsResumen.getCell('A1');
  titulo.value = 'ICAYS NEXUS — Reporte Oficial de Auditoría (ISO/IEC 17025)';
  titulo.font = { bold: true, size: 15, color: { argb: COLOR_ENCABEZADO } };
  wsResumen.getRow(1).height = 24;

  wsResumen.mergeCells('A2:C2');
  const subtitulo = wsResumen.getCell('A2');
  subtitulo.value =
    'Bitácora inmutable (append-only). Este archivo es una copia de consulta; el registro original permanece en el sistema.';
  subtitulo.font = { italic: true, size: 10, color: { argb: 'FF64748B' } };

  wsResumen.addRow([]);
  const metadatos: Array<[string, string | number]> = [
    ['Fecha y hora de generación', fechaHoraGeneracion(ahora)],
    ['Exportado por', meta.exportadoPor],
    ['Rango de fechas', meta.rangoFechas],
    ['Filtro de módulo', meta.moduloFiltro],
    ['Filtro de severidad', meta.nivelFiltro],
  ];
  if (meta.busqueda && meta.busqueda.trim()) {
    metadatos.push(['Búsqueda de texto', meta.busqueda.trim()]);
  }
  metadatos.push(['Total de eventos exportados', logs.length]);

  metadatos.forEach(([etiqueta, valor]) => {
    const fila = wsResumen.addRow([
      etiqueta,
      typeof valor === 'number' ? valor : sanitizarCeldaExcel(valor),
    ]);
    fila.getCell(1).font = { bold: true, color: { argb: 'FF334155' } };
    fila.getCell(2).alignment = { horizontal: 'left', wrapText: true };
    fila.eachCell((cell) => {
      cell.border = { bottom: { style: 'thin', color: { argb: COLOR_BORDE } } };
    });
  });

  const total = logs.length;
  const porNivel = contarPor(logs, (log) => normalizarNivel(log.nivel));
  const nivelesOrdenados = [
    ...ORDEN_NIVELES,
    ...Array.from(porNivel.keys()).filter((n) => !ORDEN_NIVELES.includes(n)),
  ];
  agregarTablaConteo(
    wsResumen,
    'Eventos por severidad',
    ['Severidad', 'Eventos', '% del total'],
    nivelesOrdenados.map((nivel) => [etiquetaNivel(nivel), porNivel.get(nivel) ?? 0]),
    total,
  );

  const porModulo = contarPor(logs, (log) => String(log.modulo || 'SIN_MODULO'));
  agregarTablaConteo(
    wsResumen,
    'Eventos por módulo',
    ['Módulo', 'Eventos', '% del total'],
    Array.from(porModulo.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([modulo, n]) => [`${etiquetaModulo(modulo)} (${modulo})`, n]),
    total,
  );

  /* ---------------- Hoja 2: Bitácora Detallada ---------------- */
  const ws = workbook.addWorksheet('Bitácora Detallada', {
    views: [{ state: 'frozen', ySplit: 1 }],
  });
  ws.columns = COLUMNAS_BITACORA.map((header, i) => ({
    header,
    width: ANCHOS_BITACORA[i] ?? 18,
  }));

  const encabezado = ws.getRow(1);
  encabezado.height = 22;
  encabezado.eachCell((cell) => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLOR_ENCABEZADO } };
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    cell.alignment = { vertical: 'middle', horizontal: 'left' };
  });
  ws.autoFilter = 'A1:L1';

  logs.forEach((log, i) => {
    const valores: Array<string | Date> = filaExportable(log);
    valores[1] = timestampParaExcel(log.timestamp);
    const fila = ws.addRow(valores);

    fila.eachCell({ includeEmpty: true }, (cell, colNumber) => {
      cell.alignment = {
        vertical: 'top',
        wrapText: colNumber === COLUMNA_DETALLE,
      };
      if (i % 2 === 1) {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLOR_CEBRA } };
      }
    });

    const celdaFecha = fila.getCell(2);
    if (celdaFecha.value instanceof Date) {
      celdaFecha.numFmt = 'yyyy-mm-dd hh:mm:ss';
    }

    const estilo = ESTILOS_NIVEL[normalizarNivel(log.nivel)];
    if (estilo) {
      const celdaNivel = fila.getCell(COLUMNA_NIVEL);
      celdaNivel.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: estilo.fill } };
      celdaNivel.font = { bold: estilo.bold, color: { argb: estilo.font } };
      celdaNivel.alignment = { vertical: 'top', horizontal: 'center' };
    }
  });

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  descargarBlob(blob, nombreArchivoAuditoria('xlsx'));
}

/** Marca de orden de bytes UTF-8 (U+FEFF), escrita como escape para que sea visible en el código. */
const BOM_UTF8 = String.fromCharCode(0xfeff);

/** Comillas RFC 4180; el contenido ya viene sanitizado por `filaExportable`. */
function celdaCsv(texto: string): string {
  return `"${texto.replace(/"/g, '""')}"`;
}

/**
 * CSV con BOM UTF-8 (U+FEFF) para que Excel respete acentos y "ñ".
 * Exporta exactamente los registros recibidos (ya filtrados en pantalla).
 */
export function exportarBitacoraCsvUtf8(logs: AuditLogEntry[]): void {
  const lineas = [
    COLUMNAS_BITACORA.map(celdaCsv).join(','),
    ...logs.map((log) => filaExportable(log).map(celdaCsv).join(',')),
  ];
  const blob = new Blob([BOM_UTF8, lineas.join('\r\n'), '\r\n'], {
    type: 'text/csv;charset=utf-8',
  });
  descargarBlob(blob, nombreArchivoAuditoria('csv'));
}

/** Nombre y correo de quien exporta, para el Resumen Ejecutivo. */
export function describirUsuarioExportador(
  user?: { nombre?: string | null; apellido?: string | null; email?: string | null } | null,
): string {
  const nombre = [user?.nombre, user?.apellido].filter(Boolean).join(' ').trim();
  const email = String(user?.email ?? '').trim();
  if (nombre && email) return `${nombre} (${email})`;
  return nombre || email || 'Usuario no identificado';
}
