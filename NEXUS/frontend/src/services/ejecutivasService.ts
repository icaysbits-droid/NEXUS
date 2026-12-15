import { API_AUTH_URL } from './api';
import { getActiveSession } from './auth';
import { manejarErrorHttp } from './sesionService';

export interface CreateEjecutivaRequest {
  nombre: string;
  apellido: string;
  email: string;
  password: string;
  telefonoContacto?: string | null;
  tituloCargo?: string | null;
  firmaAutografaUrl?: string | null;
}

export interface EjecutivaCreadaResponse {
  id: number;
  nombre: string;
  apellido?: string;
  email: string;
  telefonoContacto?: string | null;
  tituloCargo?: string | null;
  activo?: boolean;
  tieneFirmaRegistrada: boolean;
  rol?: {
    id?: number;
    nombre?: string;
  } | null;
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
 * Da de alta una Ejecutiva de Ventas (Jefa de Ventas / Admin / Super Admin).
 * El backend fija el rol EJECUTIVA y el área VENTAS; nunca usar /api/auth/register desde Ventas.
 * POST /api/auth/ejecutivas
 */
export async function createEjecutiva(
  payload: CreateEjecutivaRequest
): Promise<EjecutivaCreadaResponse> {
  const res = await fetch(`${API_AUTH_URL}/ejecutivas`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(payload)
  });

  if (!res.ok) {
    await manejarErrorHttp(res, `Error al registrar la ejecutiva (${res.status})`);
  }

  return (await res.json()) as EjecutivaCreadaResponse;
}
