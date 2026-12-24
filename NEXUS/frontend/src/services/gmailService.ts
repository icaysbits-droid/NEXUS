import { API_BASE_URL } from './api';
import { getActiveSession } from './auth';
import { manejarErrorHttp, notificarSesionExpirada } from './sesionService';

export const API_GMAIL_URL = `${API_BASE_URL}/crm/gmail`;

export interface EnviarCorreoResultado {
  ok: boolean;
  messageId?: string;
  destinatario?: string;
  mensaje?: string;
}

export interface EnviarCotizacionCorreoOpciones {
  destinatario?: string;
  asunto?: string;
  mensaje?: string;
}

export interface EnviarSeguimientoCorreoPayload {
  seguimientoId: string;
  destinatario?: string;
  asunto: string;
  mensaje: string;
}

function getTokenOrThrow(): string {
  const session = getActiveSession();
  const token = session?.token;
  if (!token) {
    notificarSesionExpirada();
    throw new Error('Tu sesión ha expirado. Inicia sesión de nuevo.');
  }
  return token;
}

export const gmailService = {
  enviarCotizacion: async (
    cotizacionId: string,
    pdfBlob: Blob,
    filename: string,
    opciones: EnviarCotizacionCorreoOpciones = {},
  ): Promise<EnviarCorreoResultado> => {
    const token = getTokenOrThrow();
    const formData = new FormData();
    formData.append('cotizacionId', String(cotizacionId));
    formData.append('file', pdfBlob, filename);
    if (opciones.destinatario?.trim()) {
      formData.append('destinatario', opciones.destinatario.trim());
    }
    if (opciones.asunto?.trim()) {
      formData.append('asunto', opciones.asunto.trim());
    }
    if (opciones.mensaje?.trim()) {
      formData.append('mensaje', opciones.mensaje.trim());
    }

    const res = await fetch(`${API_GMAIL_URL}/enviar-cotizacion`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body: formData,
    });

    if (!res.ok) {
      await manejarErrorHttp(res, 'No se pudo enviar la cotización por correo');
    }
    return (await res.json()) as EnviarCorreoResultado;
  },

  enviarSeguimiento: async (
    payload: EnviarSeguimientoCorreoPayload,
  ): Promise<EnviarCorreoResultado> => {
    const token = getTokenOrThrow();
    const res = await fetch(`${API_GMAIL_URL}/enviar-seguimiento`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        seguimientoId: payload.seguimientoId,
        destinatario: payload.destinatario?.trim() || null,
        asunto: payload.asunto.trim(),
        mensaje: payload.mensaje.trim(),
      }),
    });

    if (!res.ok) {
      await manejarErrorHttp(res, 'No se pudo enviar el aviso por correo');
    }
    return (await res.json()) as EnviarCorreoResultado;
  },
};

export default gmailService;
