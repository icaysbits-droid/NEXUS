import { API_BASE_URL } from './api';
import { solicitarApi } from './paginacionService';

// ---------------------------------------------------------------------------
// Conexión de la cuenta @icays.mx con Google Calendar (OAuth2 lo resuelve el backend).
// Contrato: prompts/backend-google-calendar-recordatorios.md
// ---------------------------------------------------------------------------

export const API_GOOGLE_CALENDAR_URL = `${API_BASE_URL}/crm/google-calendar`;

/** Respuesta de `GET /api/crm/google-calendar/estado`. */
export interface GoogleCalendarEstado {
  conectado: boolean;
  /** Cuenta @icays.mx conectada; `null` si no hay conexión. */
  email: string | null;
  /** `yyyy-MM-ddTHH:mm:ss` (hora de México) de la última conexión. */
  conectadoEn: string | null;
}

/** Respuesta de `GET /api/crm/google-calendar/auth-url`. */
export interface GoogleCalendarAuthUrlResponse {
  url: string;
}

/** Resultado que deja el callback de OAuth2 en la URL de NEXUS. */
export interface ResultadoCallbackGoogle {
  estado: 'conectado' | 'error';
  /** Explicación corta del backend cuando `estado = 'error'`. */
  motivo: string | null;
}

/** Parámetros con los que el backend regresa a NEXUS: `?googleCalendar=conectado|error&motivo=...`. */
export const PARAM_CALLBACK_GOOGLE = 'googleCalendar';
export const PARAM_MOTIVO_GOOGLE = 'motivo';

/** Solo se redirige al flujo OAuth2 de Google (evita redirecciones abiertas). */
const HOST_OAUTH_GOOGLE = 'accounts.google.com';
const MAX_LARGO_MOTIVO = 200;

const MENSAJE_NO_DISPONIBLE = 'Google Calendar aún no está disponible en el servidor.';

function normalizarEstado(raw: Partial<GoogleCalendarEstado> | null): GoogleCalendarEstado {
  const email = typeof raw?.email === 'string' && raw.email.trim() ? raw.email.trim() : null;
  return {
    conectado: raw?.conectado === true,
    email,
    conectadoEn: typeof raw?.conectadoEn === 'string' ? raw.conectadoEn : null,
  };
}

/** `GET /api/crm/google-calendar/estado`. */
export async function getEstadoGoogleCalendar(signal?: AbortSignal): Promise<GoogleCalendarEstado> {
  const data = await solicitarApi<Partial<GoogleCalendarEstado>>(`${API_GOOGLE_CALENDAR_URL}/estado`, {
    signal,
    mensajeError: 'No se pudo consultar la conexión con Google Calendar',
    mensaje404: MENSAJE_NO_DISPONIBLE,
  });
  return normalizarEstado(data);
}

/**
 * `GET /api/crm/google-calendar/auth-url`. Devuelve la URL de autorización solo si es
 * `https://accounts.google.com/...`; cualquier otra se rechaza.
 */
export async function getUrlAutorizacionGoogle(): Promise<string> {
  const data = await solicitarApi<GoogleCalendarAuthUrlResponse>(`${API_GOOGLE_CALENDAR_URL}/auth-url`, {
    mensajeError: 'No se pudo iniciar la conexión con Google Calendar',
    mensaje404: MENSAJE_NO_DISPONIBLE,
  });
  const url = typeof data?.url === 'string' ? data.url.trim() : '';
  let destino: URL;
  try {
    destino = new URL(url);
  } catch {
    throw new Error('El servidor no devolvió una dirección válida para conectar Google Calendar.');
  }
  if (destino.protocol !== 'https:' || destino.hostname !== HOST_OAUTH_GOOGLE) {
    throw new Error('El servidor devolvió una dirección de conexión que no pertenece a Google.');
  }
  return destino.toString();
}

/** `DELETE /api/crm/google-calendar/desconectar`. */
export async function desconectarGoogleCalendar(): Promise<void> {
  await solicitarApi<unknown>(`${API_GOOGLE_CALENDAR_URL}/desconectar`, {
    method: 'DELETE',
    mensajeError: 'No se pudo desconectar Google Calendar',
    mensaje404: MENSAJE_NO_DISPONIBLE,
  });
}

/** Lee `?googleCalendar=conectado|error&motivo=...`; `null` si la URL no trae resultado de OAuth2. */
export function leerResultadoCallbackGoogle(search: string = window.location.search): ResultadoCallbackGoogle | null {
  const params = new URLSearchParams(search);
  const valor = (params.get(PARAM_CALLBACK_GOOGLE) || '').trim().toLowerCase();
  if (valor !== 'conectado' && valor !== 'error') return null;
  const motivo = (params.get(PARAM_MOTIVO_GOOGLE) || '').trim().slice(0, MAX_LARGO_MOTIVO);
  return { estado: valor, motivo: motivo || null };
}

/** `true` si la app abre de regreso del OAuth2 (se usa para abrir directo Radar de clientes). */
export function hayResultadoCallbackGoogle(): boolean {
  return leerResultadoCallbackGoogle() !== null;
}

/** Quita `googleCalendar` y `motivo` de la URL sin recargar (conserva lo demás y el `#`). */
export function limpiarResultadoCallbackGoogle(): void {
  const url = new URL(window.location.href);
  if (!url.searchParams.has(PARAM_CALLBACK_GOOGLE) && !url.searchParams.has(PARAM_MOTIVO_GOOGLE)) return;
  url.searchParams.delete(PARAM_CALLBACK_GOOGLE);
  url.searchParams.delete(PARAM_MOTIVO_GOOGLE);
  window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
}

/** Texto del aviso que se muestra al volver del OAuth2. */
export function mensajeResultadoCallbackGoogle(resultado: ResultadoCallbackGoogle): string {
  if (resultado.estado === 'conectado') return 'Google Calendar conectado correctamente.';
  return resultado.motivo
    ? `No se pudo conectar Google Calendar: ${resultado.motivo}`
    : 'No se pudo conectar Google Calendar. Inténtalo de nuevo.';
}

export const googleCalendarService = {
  getEstado: getEstadoGoogleCalendar,
  getUrlAutorizacion: getUrlAutorizacionGoogle,
  desconectar: desconectarGoogleCalendar,
};

export default googleCalendarService;
