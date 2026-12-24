import { API_COTIZACION_URL } from './api';
import type { CotizacionRecord } from '../types/cotizacion';
import type { PageResponse } from '../types/paginacion';
import { consultarJson, construirQuery, normalizarPagina, TAMANO_PAGINA_DEFAULT } from './paginacionService';

/**
 * Cotizaciones paginadas y buscadas en PostgreSQL.
 * `GET /api/cotizaciones?page=0&size=25&criterio=&estatus=` (folio, cliente o modelo; más recientes primero)
 * y `GET /api/cotizaciones/kpis` (COUNT + SUM con GROUP BY por estatus).
 * El backend limita el resultado a la ejecutiva cuando no tiene acceso global.
 */

export interface ListarCotizacionesParams {
  criterio?: string;
  estatus?: string;
  page?: number;
  size?: number;
  signal?: AbortSignal;
}

export interface CotizacionesKpis {
  total: number;
  pendientes: number;
  aprobadas: number;
  rechazadas: number;
  borradores: number;
  vencidas: number;
  /** Suma de `montoTotal` de todas las cotizaciones (MXN). */
  montoTotal: number;
  /** Suma de `montoTotal` de las cotizaciones APROBADAS (MXN). */
  montoAprobado: number;
}

export const KPIS_COTIZACIONES_VACIOS: CotizacionesKpis = {
  total: 0,
  pendientes: 0,
  aprobadas: 0,
  rechazadas: 0,
  borradores: 0,
  vencidas: 0,
  montoTotal: 0,
  montoAprobado: 0,
};

export async function listarCotizacionesPaginado({
  criterio = '',
  estatus = 'TODOS',
  page = 0,
  size = TAMANO_PAGINA_DEFAULT,
  signal,
}: ListarCotizacionesParams = {}): Promise<PageResponse<CotizacionRecord>> {
  const qs = construirQuery({ page, size, criterio, estatus });
  const raw = await consultarJson<unknown>(
    `${API_COTIZACION_URL}${qs}`,
    'Error al consultar cotizaciones',
    signal,
  );
  return normalizarPagina<CotizacionRecord>(raw, page, size);
}

/** Los montos llegan como `BigDecimal` (número o texto en el JSON). */
function aNumero(valor: unknown): number {
  const n = typeof valor === 'number' ? valor : Number.parseFloat(String(valor ?? ''));
  return Number.isFinite(n) ? n : 0;
}

export async function getCotizacionesKpis(signal?: AbortSignal): Promise<CotizacionesKpis> {
  const raw = await consultarJson<Partial<Record<keyof CotizacionesKpis, unknown>>>(
    `${API_COTIZACION_URL}/kpis`,
    'Error al consultar los indicadores de cotizaciones',
    signal,
  );
  return {
    total: aNumero(raw?.total),
    pendientes: aNumero(raw?.pendientes),
    aprobadas: aNumero(raw?.aprobadas),
    rechazadas: aNumero(raw?.rechazadas),
    borradores: aNumero(raw?.borradores),
    vencidas: aNumero(raw?.vencidas),
    montoTotal: aNumero(raw?.montoTotal),
    montoAprobado: aNumero(raw?.montoAprobado),
  };
}
