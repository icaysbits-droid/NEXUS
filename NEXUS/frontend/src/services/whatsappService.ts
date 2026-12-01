import { API_BASE_URL, API_WHATSAPP_URL } from './api';
import { getActiveSession } from './auth';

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

const getHeaders = (): Record<string, string> => {
  const session = getActiveSession();
  const token = session?.token;
  const fallbackToken = token || localStorage.getItem('nexus_token') || localStorage.getItem('jwt_token');
  return {
    'Content-Type': 'application/json',
    Authorization: fallbackToken ? `Bearer ${fallbackToken}` : '',
  };
};

/**
 * Almacenamiento local de respaldo para desarrollo / fallback
 */
const CANALES_STORAGE_KEY = 'nexus_whatsapp_canales_cache';

const getCanalesFallback = (): WhatsAppCanal[] => {
  try {
    const raw = localStorage.getItem(CANALES_STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return [
    {
      id: 'canal-def-1',
      aliasLinea: 'Línea Institucional - Ventas Central',
      numeroTelefono: '524421234567',
      phoneNumberId: '1500177026510477',
      wabaId: '109827364512398',
      usuarioAsignado: null,
      estatusMeta: 'CONECTADA',
      esLineaDefault: true,
      activa: true,
      createdAt: new Date().toISOString()
    },
    {
      id: 'canal-eje-2',
      aliasLinea: 'Línea Ventas 1 - Bajío',
      numeroTelefono: '524429876543',
      phoneNumberId: '1500177026510478',
      wabaId: '109827364512398',
      usuarioAsignado: {
        id: 2,
        nombre: 'Marisol',
        apellido: 'Herrera',
        email: 'marisol.herrera@icays.com',
        role: 'EJECUTIVA_VENTAS'
      },
      estatusMeta: 'CONECTADA',
      esLineaDefault: false,
      activa: true,
      createdAt: new Date().toISOString()
    }
  ];
};

const saveCanalesFallback = (canales: WhatsAppCanal[]): void => {
  try {
    localStorage.setItem(CANALES_STORAGE_KEY, JSON.stringify(canales));
  } catch {}
};

/**
 * Servicio centralizado para el módulo de WhatsApp Oficial (Meta Cloud API).
 */
export const whatsappService = {
  // Despacho de cotización a WhatsApp del cliente
  enviarCotizacion: async (cotizacionId: string | number): Promise<WhatsAppEnvioResponse> => {
    const res = await fetch(`${API_BASE_URL}/cotizaciones/${cotizacionId}/enviar-whatsapp`, {
      method: 'POST',
      headers: getHeaders(),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || err.error || err.mensaje || 'Error al enviar por WhatsApp.');
    }
    return await res.json();
  },

  // Listar canales corporativos
  getCanales: async (): Promise<WhatsAppCanal[]> => {
    try {
      const res = await fetch(`${API_BASE_URL}/whatsapp/canales`, {
        headers: getHeaders(),
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0) {
          saveCanalesFallback(data);
          return data;
        }
      }
    } catch (e: any) {
      console.warn('Fallback a almacenamiento local para canales de WhatsApp:', e?.message || e);
    }
    return getCanalesFallback();
  },

  // Reasignar una línea a otra ejecutiva
  reasignarCanal: async (
    canalId: string | number,
    nuevoUsuarioId: number | string | null
  ): Promise<WhatsAppCanal> => {
    try {
      const res = await fetch(`${API_BASE_URL}/whatsapp/canales/${canalId}/reasignar`, {
        method: 'PUT',
        headers: getHeaders(),
        body: JSON.stringify({ nuevoUsuarioId }),
      });
      if (res.ok) {
        return await res.json();
      }
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || err.error || 'Error al reasignar el canal en backend.');
    } catch (backendError: any) {
      console.warn('Backend no disponible para reasignar canal, actualizando localmente:', backendError?.message || backendError);
      const canales = getCanalesFallback();
      const idx = canales.findIndex((c) => String(c.id) === String(canalId));
      if (idx !== -1) {
        canales[idx].usuarioAsignado = nuevoUsuarioId
          ? { id: nuevoUsuarioId, nombre: 'Ejecutiva Reasignada', email: 'ejecutiva@icays.com', role: 'EJECUTIVA_VENTAS' }
          : null;
        saveCanalesFallback(canales);
        return canales[idx];
      }
      throw backendError;
    }
  },

  // Crear una nueva línea corporativa
  crearCanal: async (payload: NuevoCanalPayload): Promise<WhatsAppCanal> => {
    const cleanPayload = {
      ...payload,
      phoneNumberId: payload.phoneNumberId?.trim() || null,
      wabaId: payload.wabaId?.trim() || null
    };

    try {
      const res = await fetch(`${API_BASE_URL}/whatsapp/canales`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(cleanPayload),
      });
      if (res.ok) {
        return await res.json();
      }
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || err.error || 'Error al registrar la línea.');
    } catch (backendError: any) {
      console.warn('Backend no disponible para crear canal, guardando localmente:', backendError?.message || backendError);
      const nuevoCanal: WhatsAppCanal = {
        id: `canal-loc-${Date.now()}`,
        aliasLinea: payload.aliasLinea,
        numeroTelefono: payload.numeroTelefono,
        phoneNumberId: payload.phoneNumberId || null,
        wabaId: payload.wabaId || '',
        usuarioAsignado: null,
        estatusMeta: 'CONECTADA',
        esLineaDefault: Boolean(payload.esLineaDefault),
        activa: true,
        createdAt: new Date().toISOString()
      };
      const canales = [nuevoCanal, ...getCanalesFallback()];
      saveCanalesFallback(canales);
      return nuevoCanal;
    }
  },

  // Alternar activa / inactiva
  toggleActiva: async (canalId: string | number): Promise<WhatsAppCanal | null> => {
    try {
      const res = await fetch(`${API_BASE_URL}/whatsapp/canales/${canalId}/toggle-activa`, {
        method: 'PATCH',
        headers: getHeaders(),
      });
      if (res.ok) return await res.json();
    } catch {}
    const canales = getCanalesFallback();
    const idx = canales.findIndex((c) => String(c.id) === String(canalId));
    if (idx !== -1) {
      canales[idx].activa = !canales[idx].activa;
      saveCanalesFallback(canales);
      return canales[idx];
    }
    return null;
  }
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
