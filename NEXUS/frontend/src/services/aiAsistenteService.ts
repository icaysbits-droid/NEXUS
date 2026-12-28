import { API_BASE_URL } from './api';
import { getActiveSession } from './auth';
import { solicitarApi } from './paginacionService';
import { manejarErrorHttp, notificarSesionExpirada } from './sesionService';

export const API_ASISTENTE_URL = `${API_BASE_URL}/crm/asistente`;

/** Historial de la Guía Técnica (valor por defecto del backend). */
export const MODULO_GUIA_TECNICA = 'GUIA_TECNICA';
/** Historial del asistente flotante Toñito, disponible en todas las pantallas comerciales. */
export const MODULO_TONITO_GLOBAL = 'TONITO_GLOBAL';

export type ModuloAsistenteAi = typeof MODULO_GUIA_TECNICA | typeof MODULO_TONITO_GLOBAL;

/** Mismo límite que valida el backend (`GuiaTecnicaAiRequest.pregunta`). */
export const LARGO_MAXIMO_PREGUNTA_ASISTENTE = 1500;
export const MAX_BYTES_ARCHIVO_ASISTENTE = 10 * 1024 * 1024;
export const ACCEPT_ARCHIVO_ASISTENTE = '.pdf,image/png,image/jpeg,image/webp';

export interface EstadoAsistenteAi {
  disponible: boolean;
  modelo: string;
  ubicacion?: string;
}

export interface ConsultaGuiaTecnicaPayload {
  pregunta: string;
  matriz?: string;
  /** Pantalla de NEXUS donde está la usuaria (ej. 'clientes', 'cotizaciones', 'crm'). */
  pantallaActual?: string;
  /** Historial donde se guarda la conversación; sin valor el backend usa 'GUIA_TECNICA'. */
  modulo?: ModuloAsistenteAi;
}

export interface ConsultaConArchivoPayload {
  archivo: File;
  pregunta?: string;
  matriz?: string;
  pantallaActual?: string;
  modulo?: ModuloAsistenteAi;
}

export interface RespuestaGuiaTecnicaAi {
  respuesta: string;
  modelo: string;
}

export type RolMensajeAsistenteAi = 'USUARIO' | 'ASISTENTE';

/** Mensaje guardado en el historial (`GET /api/crm/asistente/historial`). */
export interface MensajeAsistenteAi {
  id: string;
  rol: RolMensajeAsistenteAi;
  mensaje: string;
  modelo?: string | null;
  createdAt?: string;
}

/** Respuesta de "Nueva conversación" (`DELETE /api/crm/asistente/historial`). */
export interface ResultadoLimpiarHistorialAi {
  modulo: ModuloAsistenteAi;
  mensajesArchivados: number;
}

const MENSAJE_HISTORIAL_NO_DISPONIBLE = 'El historial del asistente aún no está disponible en el servidor.';

const urlHistorial = (modulo: ModuloAsistenteAi): string =>
  `${API_ASISTENTE_URL}/historial?modulo=${encodeURIComponent(modulo)}`;

/** Entorno donde se muestra Toñito: define qué pantalla corresponde a cada clave de `activeTab`. */
export type EntornoTonito = 'EJECUTIVA' | 'JEFA_VENTAS';

const SUGERENCIA_GENERAL_TONITO = '¿Qué pasa si en aguas el muestreo es compuesto 24h?';

/** Pantallas que son las mismas en ambos entornos (Radar de clientes / Seguimiento de Monitoreo, Formatos, Supervisión). */
const SUGERENCIAS_TONITO_COMPARTIDAS: Readonly<Record<string, string>> = {
  crm: '¿Cómo registro un contacto o renuevo un ciclo?',
  formatos: '¿Cómo cargo una cotización en Google Sheets?',
  supervision: '¿Cómo reviso una cotización?',
};

/**
 * Solo en el entorno de la Ejecutiva: para la Jefa de Ventas `clientes` es Cartera Global y
 * `cotizaciones` es Autorizar Cotizaciones, y no tiene Generar SS.
 */
const SUGERENCIAS_TONITO_EJECUTIVA: Readonly<Record<string, string>> = {
  clientes: '¿Cómo doy de alta un cliente o subo su CSF?',
  cotizaciones: '¿Cómo envío una cotización por correo o WhatsApp?',
  'generar-ss': '¿Cómo genero una Solicitud de Servicio?',
};

/** Sugerencias rápidas de Toñito: la de la pantalla actual (si hay) y la general de aguas. */
export function sugerenciasTonito(
  pantallaActual?: string | null,
  entorno: EntornoTonito = 'EJECUTIVA',
): string[] {
  const dePantalla = pantallaActual
    ? (SUGERENCIAS_TONITO_COMPARTIDAS[pantallaActual] ??
      (entorno === 'EJECUTIVA' ? SUGERENCIAS_TONITO_EJECUTIVA[pantallaActual] : undefined))
    : undefined;
  return dePantalla ? [dePantalla, SUGERENCIA_GENERAL_TONITO] : [SUGERENCIA_GENERAL_TONITO];
}

export const aiAsistenteService = {
  getEstado: async (signal?: AbortSignal): Promise<EstadoAsistenteAi> => {
    const data = await solicitarApi<EstadoAsistenteAi>(`${API_ASISTENTE_URL}/estado`, {
      signal,
      mensajeError: 'No se pudo consultar el estado del asistente IA',
    });
    return data ?? { disponible: false, modelo: '' };
  },

  consultarGuiaTecnica: async (
    payload: ConsultaGuiaTecnicaPayload,
  ): Promise<RespuestaGuiaTecnicaAi> => {
    const pantallaActual = payload.pantallaActual?.trim();
    const data = await solicitarApi<RespuestaGuiaTecnicaAi>(`${API_ASISTENTE_URL}/guia-tecnica`, {
      method: 'POST',
      body: {
        pregunta: payload.pregunta.trim(),
        ...(payload.matriz && payload.matriz !== 'TODAS' ? { matriz: payload.matriz } : {}),
        ...(pantallaActual ? { pantallaActual } : {}),
        ...(payload.modulo ? { modulo: payload.modulo } : {}),
      },
      mensajeError: 'No se pudo obtener respuesta del asistente IA',
    });
    if (!data?.respuesta) {
      throw new Error('El asistente IA no devolvió respuesta.');
    }
    return data;
  },

  consultarConArchivo: async (
    payload: ConsultaConArchivoPayload,
  ): Promise<RespuestaGuiaTecnicaAi> => {
    const token = getActiveSession()?.token;
    if (!token) {
      notificarSesionExpirada();
      throw new Error('Tu sesión ha expirado. Inicia sesión de nuevo.');
    }
    const formData = new FormData();
    formData.append('file', payload.archivo, payload.archivo.name);
    if (payload.pregunta?.trim()) formData.append('pregunta', payload.pregunta.trim());
    if (payload.matriz && payload.matriz !== 'TODAS') formData.append('matriz', payload.matriz);
    if (payload.pantallaActual?.trim()) formData.append('pantallaActual', payload.pantallaActual.trim());
    if (payload.modulo) formData.append('modulo', payload.modulo);

    const res = await fetch(`${API_ASISTENTE_URL}/guia-tecnica-archivo`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: formData,
    });
    if (!res.ok) {
      await manejarErrorHttp(res, 'No se pudo analizar el archivo con el asistente IA');
    }
    const data = (await res.json()) as RespuestaGuiaTecnicaAi;
    if (!data?.respuesta) {
      throw new Error('El asistente IA no devolvió respuesta.');
    }
    return data;
  },

  /** Mensajes activos de la usuaria autenticada en el módulo, del más antiguo al más reciente. */
  getHistorial: async (
    modulo: ModuloAsistenteAi = MODULO_GUIA_TECNICA,
    signal?: AbortSignal,
  ): Promise<MensajeAsistenteAi[]> => {
    const data = await solicitarApi<MensajeAsistenteAi[]>(urlHistorial(modulo), {
      signal,
      mensajeError: 'No se pudo cargar el historial del asistente',
      mensaje404: MENSAJE_HISTORIAL_NO_DISPONIBLE,
    });
    return Array.isArray(data) ? data : [];
  },

  /** "Nueva conversación": el backend archiva los mensajes (activo = false) sin borrarlos. */
  limpiarHistorial: async (
    modulo: ModuloAsistenteAi = MODULO_GUIA_TECNICA,
  ): Promise<ResultadoLimpiarHistorialAi> => {
    const data = await solicitarApi<ResultadoLimpiarHistorialAi>(urlHistorial(modulo), {
      method: 'DELETE',
      mensajeError: 'No se pudo iniciar una nueva conversación',
      mensaje404: MENSAJE_HISTORIAL_NO_DISPONIBLE,
    });
    return data ?? { modulo, mensajesArchivados: 0 };
  },
};

export default aiAsistenteService;
