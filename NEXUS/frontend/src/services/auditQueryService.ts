import { API_CORE_URL } from './api';
import type { PageResponse } from '../types/paginacion';
import { calcularRangoBitacora } from './auditExportService';
import type { AuditLogEntry, FiltroPeriodoBitacora } from './auditExportService';
import { consultarJson, construirQuery, normalizarPagina } from './paginacionService';

/**
 * Consulta de la Bitácora de Auditoría paginada y filtrada en PostgreSQL (solo SUPER_ADMIN).
 * `GET /api/core/audit-logs?page=0&size=25&criterio=&modulo=&nivel=&desde=YYYY-MM-DD&hasta=YYYY-MM-DD`,
 * del evento más reciente al más antiguo. Solo LEE: la bitácora es inmutable (F15).
 */

/** Tope de registros por página que acepta el backend; también es el tamaño de cada lote de exportación. */
export const TAMANO_MAXIMO_PAGINA_BITACORA = 500;

/** Freno de seguridad para la exportación completa (500 × 2 000 = 1 000 000 de registros). */
const MAX_LOTES_EXPORTACION = 2000;

export interface FiltrosServidorBitacora {
  /** Usuario, acción, detalle o IP (búsqueda en el servidor). */
  criterio?: string;
  modulo?: string;
  nivel?: string;
  /** `YYYY-MM-DD` inclusivo (desde las 00:00). */
  desde?: string;
  /** `YYYY-MM-DD` inclusivo (hasta las 23:59:59). */
  hasta?: string;
}

export interface AuditLogsPaginadoParams extends FiltrosServidorBitacora {
  page?: number;
  size?: number;
  signal?: AbortSignal;
}

function fechaIsoLocal(fecha: Date): string {
  const y = fecha.getFullYear();
  const m = String(fecha.getMonth() + 1).padStart(2, '0');
  const d = String(fecha.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Traduce el periodo de pantalla (Hoy, Últimos 7/30 días, Rango personalizado, Todo)
 * a los parámetros `desde`/`hasta` del servidor, con fechas armadas en hora local.
 */
export function rangoServidorBitacora(
  filtro: FiltroPeriodoBitacora,
  ahora: Date = new Date(),
): Pick<FiltrosServidorBitacora, 'desde' | 'hasta'> {
  const { inicio, fin } = calcularRangoBitacora(filtro, ahora);
  return {
    desde: inicio ? fechaIsoLocal(inicio) : '',
    hasta: fin ? fechaIsoLocal(fin) : '',
  };
}

export async function getAuditLogsPaginado({
  page = 0,
  size = 25,
  criterio,
  modulo,
  nivel,
  desde,
  hasta,
  signal,
}: AuditLogsPaginadoParams = {}): Promise<PageResponse<AuditLogEntry>> {
  const tamano = Math.min(Math.max(1, size), TAMANO_MAXIMO_PAGINA_BITACORA);
  const qs = construirQuery({ page, size: tamano, criterio, modulo, nivel, desde, hasta });
  const raw = await consultarJson<unknown>(
    `${API_CORE_URL}/audit-logs${qs}`,
    'Error al obtener la bitácora de auditoría',
    signal,
  );
  return normalizarPagina<AuditLogEntry>(raw, page, tamano);
}

export interface ProgresoExportacionBitacora {
  descargados: number;
  total: number;
}

/**
 * Descarga TODOS los registros que cumplen los filtros, en lotes de 500, para Excel/CSV.
 * Lo exportado es exactamente lo filtrado en pantalla, nunca solo la página visible (F15).
 * Si entran eventos nuevos mientras se descarga, el corrimiento de páginas se compensa
 * descartando ids repetidos.
 */
export async function obtenerBitacoraFiltradaCompleta(
  filtros: FiltrosServidorBitacora,
  opciones: { signal?: AbortSignal; onProgreso?: (progreso: ProgresoExportacionBitacora) => void } = {},
): Promise<AuditLogEntry[]> {
  const vistos = new Set<string>();
  const registros: AuditLogEntry[] = [];

  for (let page = 0; page < MAX_LOTES_EXPORTACION; page += 1) {
    const lote = await getAuditLogsPaginado({
      ...filtros,
      page,
      size: TAMANO_MAXIMO_PAGINA_BITACORA,
      signal: opciones.signal,
    });

    lote.content.forEach((log) => {
      const clave = String(log.id ?? '');
      if (clave && vistos.has(clave)) return;
      if (clave) vistos.add(clave);
      registros.push(log);
    });

    opciones.onProgreso?.({ descargados: registros.length, total: lote.totalElements });

    if (lote.content.length === 0 || lote.last === true || page + 1 >= lote.totalPages) break;
  }

  return registros;
}
