export const SESION_EXPIRADA_EVENT = 'nexus:sesion-expirada';
export const MENSAJE_SESION_EXPIRADA_DEFAULT =
  'Tu sesión ha expirado. Por favor, inicia sesión nuevamente.';

export interface SesionExpiradaDetail {
  mensaje: string;
}

export class HttpError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.code = code;
  }
}

/**
 * Emite el evento global de sesión expirada para limpiar credenciales y regresar al login.
 */
export function notificarSesionExpirada(mensaje?: string): void {
  if (typeof window === 'undefined') return;
  const detail: SesionExpiradaDetail = {
    mensaje: mensaje?.trim() || MENSAJE_SESION_EXPIRADA_DEFAULT,
  };
  window.dispatchEvent(new CustomEvent<SesionExpiradaDetail>(SESION_EXPIRADA_EVENT, { detail }));
}

/**
 * Extrae mensaje y código de error de una respuesta HTTP JSON o texto plano.
 */
export async function parsearRespuestaError(
  res: Response,
  fallbackMsg?: string,
): Promise<{ message: string; code?: string }> {
  let rawText = '';
  try {
    rawText = await res.text();
  } catch {
    rawText = '';
  }

  if (rawText) {
    try {
      const parsed = JSON.parse(rawText) as {
        error?: string;
        mensaje?: string;
        message?: string;
        code?: string;
      };
      const message =
        parsed.error || parsed.mensaje || parsed.message || fallbackMsg || `Error HTTP ${res.status}`;
      return { message, code: parsed.code };
    } catch {
      return { message: rawText || fallbackMsg || `Error HTTP ${res.status}` };
    }
  }

  return { message: fallbackMsg || `Error HTTP ${res.status}` };
}

/**
 * Maneja respuestas HTTP no exitosas distinguiendo 401 (sesión expirada) de 403 (permisos).
 */
export async function manejarErrorHttp(
  res: Response,
  fallbackMsg?: string,
  opciones?: { ignorarAuthLogin?: boolean },
): Promise<never> {
  const { message, code } = await parsearRespuestaError(res, fallbackMsg);

  if (res.status === 401 && !opciones?.ignorarAuthLogin) {
    const msgSesion =
      code === 'SESSION_EXPIRED' || !message ? MENSAJE_SESION_EXPIRADA_DEFAULT : message;
    notificarSesionExpirada(msgSesion);
    throw new HttpError(msgSesion, 401, code || 'SESSION_EXPIRED');
  }

  if (res.status === 403) {
    throw new HttpError(
      message || 'No cuentas con permisos suficientes para realizar esta acción.',
      403,
      code || 'FORBIDDEN',
    );
  }

  throw new HttpError(message, res.status, code);
}
