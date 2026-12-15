import { API_BASE_URL, API_WHATSAPP_URL } from './api';
import { getActiveSession } from './auth';
import { HttpError, manejarErrorHttp } from './sesionService';

export interface WhatsAppUsuarioAsignado {
  id: number | string;
  nombre: string;
  apellido?: string;
  email?: string;
  role?: string;
  roles?: string;
}

export interface WhatsAppCanal {
  id: string | number;
  aliasLinea: string;
  numeroTelefono: string;
  phoneNumberId?: string | null;
  wabaId?: string | null;
  usuarioAsignado?: WhatsAppUsuarioAsignado | null;
  estatusMeta?: 'CONECTADA' | 'ERROR' | 'DESCONECTADA' | string;
  esLineaDefault?: boolean;
  activa?: boolean;
  createdAt?: string;
}

export interface NuevoCanalPayload {
  aliasLinea: string;
  numeroTelefono: string;
  phoneNumberId?: string | null;
  wabaId?: string | null;
  esLineaDefault?: boolean;
}

/**
 * Edición técnica de una línea (PUT /api/whatsapp/canales/{id}, solo TI).
 * Mismos campos que el alta; un phoneNumberId vacío conserva el actual y un wabaId vacío lo borra.
 */
export type ActualizarCanalPayload = NuevoCanalPayload;

export interface WhatsAppMensajeRequest {
  telefonoDestino: string;
  tipo?: 'template' | 'text' | 'document';
  mensaje?: string;
  nombrePlantilla?: string;
  idiomaPlantilla?: string;
  parametros?: string[];
  documentoUrl?: string;
  nombreDocumento?: string;
}

export interface WhatsAppEnvioResponse {
  success?: boolean;
  mensaje?: string;
  error?: string;
  message?: string;
  messageId?: string;
  [key: string]: any;
}

export interface EnviarPlantillaParams {
  telefonoDestino: string;
  nombrePlantilla?: string;
  idiomaPlantilla?: string;
  parametros?: string[];
}

export interface EnviarDocumentoParams {
  telefonoDestino: string;
  documentoUrl: string;
  nombreDocumento: string;
  mensaje?: string;
}

export interface EnviarCotizacionParams {
  telefonoDestino: string;
  clienteNombre?: string;
  folioCotizacion?: string;
  montoTotal?: string;
  ejecutivaNombre?: string;
  nombrePlantilla?: string;
  idiomaPlantilla?: string;
}

const obtenerTokenSesion = (): string | null => {
  const session = getActiveSession();
  return session?.token || localStorage.getItem('nexus_token') || localStorage.getItem('jwt_token');
};

const getHeaders = (): Record<string, string> => {
  const token = obtenerTokenSesion();
  return {
    'Content-Type': 'application/json',
    Authorization: token ? `Bearer ${token}` : '',
  };
};

/**
 * El backend devuelve los rechazos de Meta como "Error devuelto por Meta Cloud API: {json}".
 * Deja solo la explicación legible de Meta (detalle y código) para mostrarla al usuario.
 */
export function resumirErrorWhatsApp(mensaje: string): string {
  const inicio = mensaje.indexOf('{');
  if (inicio < 0) return mensaje;
  try {
    const json = JSON.parse(mensaje.slice(inicio)) as {
      error?: { message?: string; code?: number | string; error_data?: { details?: string } };
    };
    const detalle = json.error?.error_data?.details || json.error?.message;
    if (!detalle) return mensaje;
    const prefijo = mensaje.slice(0, inicio).replace(/[\s:]+$/, '');
    const codigo = json.error?.code ? ` (#${json.error.code})` : '';
    return `${prefijo}: ${detalle}${codigo}`;
  } catch {
    return mensaje;
  }
}

/**
 * Antiguo caché local de canales (con líneas simuladas). Ya no se usa: los canales
 * siempre vienen del backend. Se borra para que nadie vea datos de ejemplo.
 */
const CANALES_CACHE_ANTIGUO = 'nexus_whatsapp_canales_cache';

const purgarCacheCanalesAntiguo = (): void => {
  try {
    localStorage.removeItem(CANALES_CACHE_ANTIGUO);
  } catch {
    // Sin acceso a localStorage: no hay nada que limpiar.
  }
};

/** Normaliza el payload de alta/edición: IDs de Meta vacíos viajan como null. */
const limpiarPayloadCanal = (payload: NuevoCanalPayload): NuevoCanalPayload => ({
  ...payload,
  aliasLinea: payload.aliasLinea.trim(),
  numeroTelefono: payload.numeroTelefono.trim(),
  phoneNumberId: payload.phoneNumberId?.trim() || null,
  wabaId: payload.wabaId?.trim() || null,
  esLineaDefault: Boolean(payload.esLineaDefault)
});

/** Petición JSON a /api/whatsapp/canales…; ante error lanza HttpError con el mensaje real del servidor. */
async function solicitarCanales<T>(ruta: string, init: RequestInit, mensajeError: string): Promise<T> {
  const res = await fetch(`${API_BASE_URL}/whatsapp/canales${ruta}`, {
    ...init,
    headers: getHeaders(),
  });
  if (!res.ok) {
    await manejarErrorHttp(res, mensajeError);
  }
  return (await res.json()) as T;
}

/**
 * Servicio centralizado para el módulo de WhatsApp Oficial (Meta Cloud API).
 */
export const whatsappService = {
  // Despacho de cotización a WhatsApp del cliente con el PDF en el header de la plantilla.
  // multipart/form-data: sin 'Content-Type' manual para que el navegador ponga el boundary.
  enviarCotizacion: async (
    cotizacionId: string | number,
    pdfBlob: Blob,
    filename?: string
  ): Promise<WhatsAppEnvioResponse> => {
    if (!(pdfBlob instanceof Blob) || pdfBlob.size === 0) {
      throw new Error('Es obligatorio adjuntar el PDF de la cotización para enviarlo por WhatsApp.');
    }

    const formData = new FormData();
    formData.append('pdf', pdfBlob, filename || `Cotizacion_${cotizacionId}_ICAYS.pdf`);

    const token = obtenerTokenSesion();
    const res = await fetch(
      `${API_BASE_URL}/cotizaciones/${encodeURIComponent(String(cotizacionId))}/enviar-whatsapp`,
      {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: formData,
      }
    );

    if (!res.ok) {
      try {
        await manejarErrorHttp(res, 'Error al enviar la cotización por WhatsApp.');
      } catch (err) {
        if (err instanceof HttpError && err.status !== 401) {
          throw new HttpError(resumirErrorWhatsApp(err.message), err.status, err.code);
        }
        throw err;
      }
    }
    return (await res.json()) as WhatsAppEnvioResponse;
  },

  // Listar canales activos (Jefa de Ventas: consulta de estatus; TI)
  getCanales: async (): Promise<WhatsAppCanal[]> => {
    purgarCacheCanalesAntiguo();
    const data = await solicitarCanales<WhatsAppCanal[]>('', { method: 'GET' }, 'No se pudieron consultar las líneas de WhatsApp.');
    return Array.isArray(data) ? data : [];
  },

  // Listar todas las líneas, activas e inactivas (panel de TI, para poder reactivarlas)
  getTodosLosCanales: async (): Promise<WhatsAppCanal[]> => {
    purgarCacheCanalesAntiguo();
    const data = await solicitarCanales<WhatsAppCanal[]>('/todos', { method: 'GET' }, 'No se pudieron consultar las líneas de WhatsApp.');
    return Array.isArray(data) ? data : [];
  },

  // Reasignar una línea a otra ejecutiva (o dejarla libre con null)
  reasignarCanal: async (
    canalId: string | number,
    nuevoUsuarioId: number | string | null
  ): Promise<WhatsAppCanal> =>
    solicitarCanales<WhatsAppCanal>(
      `/${encodeURIComponent(String(canalId))}/reasignar`,
      { method: 'PUT', body: JSON.stringify({ nuevoUsuarioId }) },
      'Error al reasignar la línea de WhatsApp.'
    ),

  // Alta de una línea corporativa (solo TI)
  crearCanal: async (payload: NuevoCanalPayload): Promise<WhatsAppCanal> =>
    solicitarCanales<WhatsAppCanal>(
      '',
      { method: 'POST', body: JSON.stringify(limpiarPayloadCanal(payload)) },
      'Error al registrar la línea de WhatsApp.'
    ),

  // Edición técnica de una línea existente (solo TI): alias, número, IDs de Meta y línea default
  actualizarCanal: async (canalId: string | number, payload: ActualizarCanalPayload): Promise<WhatsAppCanal> =>
    solicitarCanales<WhatsAppCanal>(
      `/${encodeURIComponent(String(canalId))}`,
      { method: 'PUT', body: JSON.stringify(limpiarPayloadCanal(payload)) },
      'Error al actualizar la línea de WhatsApp.'
    ),

  // Activar / desactivar una línea (solo TI)
  toggleActiva: async (canalId: string | number): Promise<WhatsAppCanal> =>
    solicitarCanales<WhatsAppCanal>(
      `/${encodeURIComponent(String(canalId))}/toggle-activa`,
      { method: 'PATCH' },
      'Error al cambiar el estado de la línea de WhatsApp.'
    )
};

// =============================================================================
// COMPATIBILIDAD CON FUNCIONES PREVIAS
// =============================================================================

/**
 * Envía un mensaje a través de WhatsApp Cloud API (Meta) usando el backend.
 * POST /api/whatsapp/enviar
 */
export const enviarMensajeWhatsApp = async (
  whatsAppRequest: WhatsAppMensajeRequest
): Promise<WhatsAppEnvioResponse> => {
  const response = await fetch(`${API_WHATSAPP_URL}/enviar`, {
    method: 'POST',
    headers: getHeaders(),
    body: JSON.stringify(whatsAppRequest)
  });

  if (!response.ok) {
    let errorMsg = `Error al enviar mensaje por WhatsApp (${response.status})`;
    try {
      const errJson = await response.json();
      errorMsg = errJson.mensaje || errJson.error || errJson.message || errorMsg;
    } catch {}
    throw new Error(errorMsg);
  }

  return await response.json();
};

export const enviarPlantillaWhatsApp = async ({
  telefonoDestino,
  nombrePlantilla = 'notificacion_cotizacion',
  idiomaPlantilla = 'es_MX',
  parametros = []
}: EnviarPlantillaParams): Promise<WhatsAppEnvioResponse> => {
  return enviarMensajeWhatsApp({
    telefonoDestino,
    tipo: 'template',
    nombrePlantilla,
    idiomaPlantilla,
    parametros
  });
};

export const enviarTextoWhatsApp = async (
  telefonoDestino: string,
  mensaje: string
): Promise<WhatsAppEnvioResponse> => {
  return enviarMensajeWhatsApp({
    telefonoDestino,
    tipo: 'text',
    mensaje
  });
};

export const enviarDocumentoWhatsApp = async ({
  telefonoDestino,
  documentoUrl,
  nombreDocumento,
  mensaje = ''
}: EnviarDocumentoParams): Promise<WhatsAppEnvioResponse> => {
  return enviarMensajeWhatsApp({
    telefonoDestino,
    tipo: 'document',
    documentoUrl,
    nombreDocumento,
    mensaje
  });
};

export const enviarCotizacionWhatsApp = async ({
  telefonoDestino,
  clienteNombre = '',
  folioCotizacion = '',
  montoTotal = '',
  ejecutivaNombre = '',
  nombrePlantilla = 'notificacion_cotizacion',
  idiomaPlantilla = 'es_MX'
}: EnviarCotizacionParams): Promise<WhatsAppEnvioResponse> => {
  const esPruebaHelloWorld = nombrePlantilla === 'hello_world';

  return enviarPlantillaWhatsApp({
    telefonoDestino,
    nombrePlantilla,
    idiomaPlantilla,
    parametros: esPruebaHelloWorld
      ? []
      : [
          String(clienteNombre || '').trim() || 'Cliente',
          String(folioCotizacion || '').trim() || 'N/A',
          String(montoTotal || '').trim() || '$0.00 MXN',
          String(ejecutivaNombre || '').trim() || 'Ejecutiva Comercial'
        ]
  });
};

export default whatsappService;
