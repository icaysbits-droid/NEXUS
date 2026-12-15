import { API_COTIZACION_URL } from './api';
import { getActiveSession } from './auth';
import { HttpError, manejarErrorHttp } from './sesionService';
import type { ReporteTrazabilidad, ReporteTrazabilidadParams } from '../types/firmas';

export class ReporteApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ReporteApiError';
    this.status = status;
  }
}

const getAuthHeaders = (): Record<string, string> => {
  const session = getActiveSession();
  const token =
    session?.token ||
    localStorage.getItem('nexus_token') ||
    localStorage.getItem('jwt_token');

  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {})
  };
};

/**
 * GET /api/cotizaciones/reportes/trazabilidad?desde&hasta&ejecutivaId&estatus
 * Exclusivo Jefa de Ventas / Admin / Super Admin.
 */
export async function obtenerReporteTrazabilidad(
  params?: ReporteTrazabilidadParams
): Promise<ReporteTrazabilidad> {
  const query = new URLSearchParams();
  if (params?.desde && params.desde.trim()) {
    query.set('desde', params.desde.trim());
  }
  if (params?.hasta && params.hasta.trim()) {
    query.set('hasta', params.hasta.trim());
  }
  if (params?.ejecutivaId !== undefined && params.ejecutivaId !== null && String(params.ejecutivaId).trim()) {
    query.set('ejecutivaId', String(params.ejecutivaId).trim());
  }
  if (params?.estatus && params.estatus.trim()) {
    query.set('estatus', params.estatus.trim());
  }

  const qs = query.toString();
  const url = `${API_COTIZACION_URL}/reportes/trazabilidad${qs ? `?${qs}` : ''}`;

  const res = await fetch(url, {
    method: 'GET',
    headers: getAuthHeaders(),
    cache: 'no-store'
  });

  if (!res.ok) {
    const fallback =
      res.status === 403
        ? 'Solo Jefa de Ventas / Administración pueden generar reportes con firmas.'
        : `Error al consultar reporte de trazabilidad (${res.status})`;
    try {
      await manejarErrorHttp(res, fallback);
    } catch (err) {
      const status = err instanceof HttpError ? err.status : res.status;
      const message =
        status === 403
          ? 'Solo Jefa de Ventas / Administración pueden generar reportes con firmas.'
          : err instanceof Error
            ? err.message
            : fallback;
      throw new ReporteApiError(message, status);
    }
  }

  return (await res.json()) as ReporteTrazabilidad;
}
