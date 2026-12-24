import { API_BASE_URL } from './api';
import { getActiveSession } from './auth';
import { parsearFechaLocal } from './fechaService';
import { manejarErrorHttp, notificarSesionExpirada } from './sesionService';
import { normalizarPagina } from './paginacionService';
import type { PageResponse } from '../types/paginacion';

export const API_CRM_URL = `${API_BASE_URL}/crm`;

export type PeriodicidadCrm =
  | 'MENSUAL'
  | 'BIMESTRAL'
  | 'TRIMESTRAL'
  | 'SEMESTRAL'
  | 'ANUAL'
  | 'PERSONALIZADA';

export type EstatusCrm =
  | 'VIGENTE'
  | 'PROXIMO_VENCER'
  | 'URGENTE'
  | 'VENCIDO'
  | 'CONTACTADO'
  | 'RECOTIZADO'
  | 'PAUSADO';

export type TipoContactoCrm = 'LLAMADA' | 'WHATSAPP' | 'CORREO' | 'VISITA';

export type ResultadoContactoCrm =
  | 'CONTACTADO'
  | 'SIN_RESPUESTA'
  | 'SOLICITA_COTIZACION'
  | 'REPROGRAMADO';

export type NivelAlertaCrm = 'PROXIMO' | 'URGENTE' | 'VENCIDO';

export interface CrmClienteResumen {
  id: string;
  claveCliente?: string;
  razonSocial?: string;
  rfc?: string;
  telefono?: string;
  correo?: string;
}

export interface CrmUsuarioResumen {
  id: number;
  nombre: string;
  apellido?: string;
  email?: string;
  role?: string;
}

export interface CrmModeloResumen {
  id: string;
  folioModelo?: string;
  matriz?: string;
  norma?: string;
  modalidad?: string;
  descripcion?: string;
  precioBase?: number | string;
}

export interface CrmCotizacionResumen {
  id: string;
  folio?: string;
  estatus?: string;
  montoTotal?: number | string;
  fechaEmision?: string;
}

export interface SeguimientoRemuestreo {
  id: string;
  cliente?: CrmClienteResumen | null;
  ejecutiva?: CrmUsuarioResumen | null;
  modelo?: CrmModeloResumen | null;
  cotizacionOrigen?: CrmCotizacionResumen | null;
  nombreServicio: string;
  matriz?: string | null;
  norma?: string | null;
  periodicidad: PeriodicidadCrm | string;
  diasPeriodicidad: number;
  fechaUltimoServicio: string;
  fechaVencimiento: string;
  /** "HH:mm" (hora de México). Junto con la fecha define el momento exacto del vencimiento. */
  horaVencimiento?: string | null;
  diasAnticipacion: number;
  estatusCrm: EstatusCrm | string;
  ultimoHitoNotificado?: number | null;
  notasComerciales?: string | null;
  /**
   * `yyyy-MM-dd`: próxima fecha de contacto de la última interacción registrada (`CrmInteraccion`).
   * La envía el backend en cada seguimiento de `/api/crm/seguimientos`; `null` si no hay.
   */
  proximaFechaContacto?: string | null;
  activo?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface CrmKpis {
  total: number;
  vigentes: number;
  proximos: number;
  urgentes: number;
  vencidos: number;
  contactados: number;
  recotizados: number;
  /** Lo envía el backend con los KPIs calculados en PostgreSQL (GROUP BY). */
  pausados?: number;
}

/**
 * Respuesta de `GET /api/crm/seguimientos`. Con `page` y `size` llega paginada
 * (`page`, `size`, `totalElements`, `totalPages`); sin ellos trae la lista completa.
 * Los `kpis` son globales de la cartera (no dependen de la búsqueda ni de la página).
 */
export interface SeguimientoListadoResponse {
  seguimientos: SeguimientoRemuestreo[];
  kpis: CrmKpis;
  page?: number;
  size?: number;
  totalElements?: number;
  totalPages?: number;
}

/**
 * Convierte la respuesta paginada de `listarSeguimientos({page, size})` a `PageResponse`.
 * Si el backend no paginó (respuesta sin `page`), se pagina en memoria para no romper la tabla.
 */
export function paginaDesdeListadoSeguimientos(
  data: SeguimientoListadoResponse,
  page: number,
  size: number,
): PageResponse<SeguimientoRemuestreo> {
  if (typeof data.page !== 'number') {
    return normalizarPagina<SeguimientoRemuestreo>(data.seguimientos, page, size);
  }
  return normalizarPagina<SeguimientoRemuestreo>(
    {
      content: data.seguimientos,
      totalElements: data.totalElements,
      totalPages: data.totalPages,
      number: data.page,
      size: data.size ?? size,
    },
    page,
    size,
  );
}

export interface SeguimientoRemuestreoPayload {
  clienteId: string;
  ejecutivaId?: number | null;
  modeloId?: string | null;
  cotizacionOrigenId?: string | null;
  nombreServicio: string;
  matriz?: string | null;
  norma?: string | null;
  periodicidad: PeriodicidadCrm;
  diasPeriodicidad?: number | null;
  fechaUltimoServicio: string;
  fechaVencimiento?: string | null;
  /** "HH:mm". Al crear, vacío = 09:00; al editar, null o vacío conserva la hora actual. */
  horaVencimiento?: string | null;
  diasAnticipacion?: number | null;
  estatusCrm?: EstatusCrm;
  notasComerciales?: string | null;
}

export interface CrmInteraccion {
  id: string;
  seguimiento?: SeguimientoRemuestreo | null;
  ejecutiva?: CrmUsuarioResumen | null;
  tipoContacto: TipoContactoCrm | string;
  resultado: ResultadoContactoCrm | string;
  comentario: string;
  proximaFechaContacto?: string | null;
  createdAt: string;
}

export interface CrmInteraccionPayload {
  tipoContacto: TipoContactoCrm;
  resultado: ResultadoContactoCrm;
  comentario: string;
  proximaFechaContacto?: string | null;
}

export interface CrmNotificacion {
  id: string;
  usuarioDestino?: CrmUsuarioResumen | null;
  seguimiento?: SeguimientoRemuestreo | null;
  canalAlerta?: string;
  nivelAlerta: NivelAlertaCrm | string;
  titulo: string;
  mensaje: string;
  leida: boolean;
  fechaLectura?: string | null;
  fechaEnvio: string;
}

export interface CrmNotificacionesResponse {
  notificaciones: CrmNotificacion[];
  totalNoLeidas: number;
}

export interface ListarSeguimientosParams {
  criterio?: string;
  estatus?: string;
  matriz?: string;
  /** Página base 0. Sin `page`/`size` el backend devuelve todos (lo usa la vista Calendario). */
  page?: number;
  /** Máximo 100 en el backend. */
  size?: number;
  signal?: AbortSignal;
}

export const DIAS_POR_PERIODICIDAD: Record<PeriodicidadCrm, number> = {
  MENSUAL: 30,
  BIMESTRAL: 60,
  TRIMESTRAL: 90,
  SEMESTRAL: 180,
  ANUAL: 365,
  PERSONALIZADA: 30,
};

export function calcularFechaVencimientoEstimada(
  fechaUltimoServicio: string,
  periodicidad: PeriodicidadCrm,
  diasPersonalizados?: number | null,
): string {
  const base = parsearFechaLocal(fechaUltimoServicio);
  if (!base) return '';
  const dias =
    periodicidad === 'PERSONALIZADA'
      ? Math.max(1, Number(diasPersonalizados) || 30)
      : DIAS_POR_PERIODICIDAD[periodicidad] || 365;
  const vencimiento = new Date(base.getFullYear(), base.getMonth(), base.getDate() + dias);
  const y = vencimiento.getFullYear();
  const m = String(vencimiento.getMonth() + 1).padStart(2, '0');
  const d = String(vencimiento.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function calcularDiasRestantes(fechaVencimiento?: string | null): number | null {
  const venc = parsearFechaLocal(fechaVencimiento);
  if (!venc) return null;
  const hoy = new Date();
  const hoyLocal = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
  const diffMs = venc.getTime() - hoyLocal.getTime();
  return Math.round(diffMs / (1000 * 60 * 60 * 24));
}

// ---------------------------------------------------------------------------
// Hora de vencimiento y semáforo (misma regla que CrmAlertaSchedulerService.evaluar
// del backend; ver ADR-003 y R15)
// ---------------------------------------------------------------------------

export const HORA_VENCIMIENTO_DEFAULT = '09:00';

const HORA_VALIDA = /^([01]\d|2[0-3]):([0-5]\d)(:[0-5]\d)?$/;

/** "09:00:00" → "09:00"; vacío o inválido → "09:00". */
export function normalizarHoraVencimiento(valor?: string | null): string {
  const texto = (valor || '').trim();
  const match = HORA_VALIDA.exec(texto);
  return match ? `${match[1]}:${match[2]}` : HORA_VENCIMIENTO_DEFAULT;
}

/** "09:00" → "09:00 h". */
export function formatearHoraVencimiento(valor?: string | null): string {
  return `${normalizarHoraVencimiento(valor)} h`;
}

/** "2 h 15 min", "45 min" o "menos de 1 min". */
export function formatearTiempoRestante(minutos: number): string {
  if (minutos < 1) return 'menos de 1 min';
  const horas = Math.floor(minutos / 60);
  const resto = minutos % 60;
  if (horas === 0) return `${resto} min`;
  return resto === 0 ? `${horas} h` : `${horas} h ${resto} min`;
}

export type NivelVencimientoCrm = 'VIGENTE' | 'PROXIMO' | 'URGENTE' | 'HOY' | 'VENCIDO';

export interface DescripcionVencimiento {
  /** Días naturales entre hoy y la fecha de vencimiento (negativo si ya pasó). */
  dias: number;
  /** Fecha + hora exacta del vencimiento (hora local). */
  momento: Date;
  /** "HH:mm" normalizada. */
  hora: string;
  /** Vence hoy y aún no llega la hora. */
  venceHoy: boolean;
  /** La hora de vencimiento ya llegó o pasó. */
  vencido: boolean;
  /** Minutos que faltan; solo cuando vence hoy. */
  minutosRestantes: number | null;
  /** Texto del badge: "365 días", "Vence hoy", "Venció hoy", "Vencido hace 3 d". */
  etiqueta: string;
  /** Línea secundaria: "faltan 2 h 15 min" (vence hoy), "a las 09:00 h" (venció hoy), "mañana a las 07:30 h". */
  detalle: string | null;
  nivel: NivelVencimientoCrm;
}

/**
 * Describe el vencimiento (fecha + hora) respecto a `ahora`, con los mismos cortes que el
 * semáforo del backend: hora alcanzada = vencido; hoy antes de la hora = "vence hoy";
 * ≤ 15 días = urgente; ≤ días de anticipación (30) = próximo; resto vigente.
 */
export function describirVencimiento(
  fechaVencimiento?: string | null,
  horaVencimiento?: string | null,
  diasAnticipacion?: number | null,
  ahora: Date = new Date(),
): DescripcionVencimiento | null {
  const fecha = parsearFechaLocal(fechaVencimiento);
  if (!fecha) return null;

  const hora = normalizarHoraVencimiento(horaVencimiento);
  const [hh, mm] = hora.split(':').map(Number);
  const momento = new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate(), hh, mm, 0, 0);
  const hoyLocal = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
  const dias = Math.round((fecha.getTime() - hoyLocal.getTime()) / (1000 * 60 * 60 * 24));
  const anticipacion = diasAnticipacion && diasAnticipacion > 0 ? diasAnticipacion : 30;
  const aLas = `a las ${hora} h`;

  if (momento.getTime() <= ahora.getTime()) {
    return {
      dias,
      momento,
      hora,
      venceHoy: false,
      vencido: true,
      minutosRestantes: null,
      etiqueta: dias === 0 ? 'Venció hoy' : `Vencido hace ${Math.abs(dias)} d`,
      detalle: dias === 0 ? aLas : null,
      nivel: 'VENCIDO',
    };
  }

  if (dias <= 0) {
    const minutosRestantes = Math.floor((momento.getTime() - ahora.getTime()) / 60000);
    return {
      dias,
      momento,
      hora,
      venceHoy: true,
      vencido: false,
      minutosRestantes,
      etiqueta: 'Vence hoy',
      detalle: `faltan ${formatearTiempoRestante(minutosRestantes)}`,
      nivel: 'HOY',
    };
  }

  const nivel: NivelVencimientoCrm =
    dias <= 15 ? 'URGENTE' : dias <= anticipacion ? 'PROXIMO' : 'VIGENTE';
  return {
    dias,
    momento,
    hora,
    venceHoy: false,
    vencido: false,
    minutosRestantes: null,
    etiqueta: dias === 1 ? '1 día' : `${dias} días`,
    detalle: dias === 1 ? `mañana ${aLas}` : null,
    nivel,
  };
}

const SEPARADORES_SERVICIO = /^[\s·•|/,;:–—-]+|[\s·•|/,;:–—-]+$/g;

/**
 * Nombre del servicio sin la norma repetida, para mostrar Servicio y Norma en columnas
 * separadas: "Análisis fisicoquímico - NOM-001-SEMARNAT-2021" → "Análisis fisicoquímico".
 * Si al quitar la norma no queda texto, devuelve el nombre original.
 */
export function limpiarNombreServicio(nombreServicio?: string | null, norma?: string | null): string {
  const nombre = (nombreServicio || '').trim();
  const normaTexto = (norma || '').trim();
  if (!nombre) return '';
  if (!normaTexto || !nombre.toLowerCase().includes(normaTexto.toLowerCase())) return nombre;

  const escapada = normaTexto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const sinNorma = nombre
    // "(NOM-001)" completo primero, para no dejar paréntesis sueltos; luego la norma sola
    .replace(new RegExp(`\\(\\s*${escapada}\\s*\\)`, 'gi'), ' ')
    .replace(new RegExp(escapada, 'gi'), ' ')
    // "Servicio ·  · Muestreo" → "Servicio · Muestreo"
    .replace(/\s*([·•|,;–—-])\s*(?:[·•|,;–—-]\s*)+/g, ' $1 ')
    .replace(/\s{2,}/g, ' ')
    .replace(SEPARADORES_SERVICIO, '')
    .trim();
  return sinNorma || nombre;
}

const getActiveToken = (): string | null => {
  const session = getActiveSession();
  return (
    session?.token ||
    localStorage.getItem('nexus_token') ||
    localStorage.getItem('jwt_token') ||
    null
  );
};

const getAuthHeaders = (): Record<string, string> => {
  const token = getActiveToken();
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

export const crmService = {
  /**
   * GET /api/crm/seguimientos?criterio=&estatus=&matriz=&page=&size=
   * La tabla pide páginas; el Calendario pide sin `page`/`size` para no perder eventos del mes.
   */
  listarSeguimientos: async (
    params?: ListarSeguimientosParams,
  ): Promise<SeguimientoListadoResponse> => {
    const query = new URLSearchParams();
    if (params?.criterio && params.criterio.trim()) {
      query.set('criterio', params.criterio.trim());
    }
    if (params?.estatus && params.estatus.trim() && params.estatus !== 'TODOS') {
      query.set('estatus', params.estatus.trim());
    }
    if (params?.matriz && params.matriz.trim() && params.matriz !== 'TODAS') {
      query.set('matriz', params.matriz.trim());
    }
    const page = params?.page;
    const size = params?.size;
    if (typeof page === 'number' && Number.isFinite(page) && typeof size === 'number' && Number.isFinite(size)) {
      query.set('page', String(Math.max(0, Math.floor(page))));
      query.set('size', String(Math.max(1, Math.floor(size))));
    }

    const qs = query.toString();
    const url = `${API_CRM_URL}/seguimientos${qs ? `?${qs}` : ''}`;
    const res = await fetch(url, {
      method: 'GET',
      headers: getAuthHeaders(),
      signal: params?.signal,
    });

    if (!res.ok) {
      await manejarErrorHttp(res, `Error al consultar los seguimientos de monitoreo (${res.status})`);
    }

    const data = (await res.json()) as SeguimientoListadoResponse;
    const seguimientos = Array.isArray(data?.seguimientos) ? data.seguimientos : [];
    return {
      ...data,
      seguimientos,
      totalElements: typeof data?.totalElements === 'number' ? data.totalElements : seguimientos.length,
      totalPages: typeof data?.totalPages === 'number' ? data.totalPages : seguimientos.length > 0 ? 1 : 0,
    };
  },

  /**
   * POST /api/crm/seguimientos
   */
  crearSeguimiento: async (
    payload: SeguimientoRemuestreoPayload,
  ): Promise<SeguimientoRemuestreo> => {
    const res = await fetch(`${API_CRM_URL}/seguimientos`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      await manejarErrorHttp(res, `Error al crear el seguimiento de monitoreo (${res.status})`);
    }

    return (await res.json()) as SeguimientoRemuestreo;
  },

  /**
   * PUT /api/crm/seguimientos/{id}
   */
  actualizarSeguimiento: async (
    id: string,
    payload: SeguimientoRemuestreoPayload,
  ): Promise<SeguimientoRemuestreo> => {
    const res = await fetch(`${API_CRM_URL}/seguimientos/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      await manejarErrorHttp(res, `Error al actualizar el seguimiento de monitoreo (${res.status})`);
    }

    return (await res.json()) as SeguimientoRemuestreo;
  },

  /**
   * PATCH /api/crm/seguimientos/{id}/renovar
   */
  renovarCiclo: async (
    id: string,
    fechaUltimoServicio: string,
  ): Promise<SeguimientoRemuestreo> => {
    const res = await fetch(`${API_CRM_URL}/seguimientos/${encodeURIComponent(id)}/renovar`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify({ fechaUltimoServicio }),
    });

    if (!res.ok) {
      await manejarErrorHttp(res, `Error al renovar ciclo de re-muestreo (${res.status})`);
    }

    return (await res.json()) as SeguimientoRemuestreo;
  },

  /**
   * PATCH /api/crm/seguimientos/{id}/vincular-cotizacion
   */
  vincularCotizacion: async (
    id: string,
    cotizacionId: string,
  ): Promise<SeguimientoRemuestreo> => {
    const res = await fetch(
      `${API_CRM_URL}/seguimientos/${encodeURIComponent(id)}/vincular-cotizacion`,
      {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify({ cotizacionId }),
      },
    );

    if (!res.ok) {
      await manejarErrorHttp(res, `Error al vincular cotización al seguimiento (${res.status})`);
    }

    return (await res.json()) as SeguimientoRemuestreo;
  },

  /**
   * POST /api/crm/seguimientos/evaluar-alertas
   */
  evaluarAlertasManualmente: async (): Promise<Record<string, unknown>> => {
    const res = await fetch(`${API_CRM_URL}/seguimientos/evaluar-alertas`, {
      method: 'POST',
      headers: getAuthHeaders(),
    });

    if (!res.ok) {
      await manejarErrorHttp(res, `Error al evaluar las alertas de monitoreo (${res.status})`);
    }

    return (await res.json()) as Record<string, unknown>;
  },

  /**
   * GET /api/crm/seguimientos/{id}/interacciones
   */
  listarInteracciones: async (seguimientoId: string): Promise<CrmInteraccion[]> => {
    const res = await fetch(
      `${API_CRM_URL}/seguimientos/${encodeURIComponent(seguimientoId)}/interacciones`,
      {
        method: 'GET',
        headers: getAuthHeaders(),
      },
    );

    if (!res.ok) {
      await manejarErrorHttp(res, `Error al consultar bitácora de interacciones (${res.status})`);
    }

    return (await res.json()) as CrmInteraccion[];
  },

  /**
   * POST /api/crm/seguimientos/{id}/interacciones
   */
  registrarInteraccion: async (
    seguimientoId: string,
    payload: CrmInteraccionPayload,
  ): Promise<CrmInteraccion> => {
    const res = await fetch(
      `${API_CRM_URL}/seguimientos/${encodeURIComponent(seguimientoId)}/interacciones`,
      {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(payload),
      },
    );

    if (!res.ok) {
      await manejarErrorHttp(res, `Error al registrar interacción (${res.status})`);
    }

    return (await res.json()) as CrmInteraccion;
  },

  /**
   * GET /api/crm/notificaciones?soloNoLeidas=
   */
  listarNotificaciones: async (soloNoLeidas = true): Promise<CrmNotificacionesResponse> => {
    const res = await fetch(
      `${API_CRM_URL}/notificaciones?soloNoLeidas=${soloNoLeidas ? 'true' : 'false'}`,
      {
        method: 'GET',
        headers: getAuthHeaders(),
      },
    );

    if (!res.ok) {
      await manejarErrorHttp(res, `Error al consultar las alertas de monitoreo (${res.status})`);
    }

    return (await res.json()) as CrmNotificacionesResponse;
  },

  /**
   * PATCH /api/crm/notificaciones/{id}/leer
   */
  marcarNotificacionLeida: async (id: string): Promise<CrmNotificacion> => {
    const res = await fetch(`${API_CRM_URL}/notificaciones/${encodeURIComponent(id)}/leer`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
    });

    if (!res.ok) {
      await manejarErrorHttp(res, `Error al marcar notificación como leída (${res.status})`);
    }

    return (await res.json()) as CrmNotificacion;
  },

  /**
   * PATCH /api/crm/notificaciones/leer-todas
   */
  marcarTodasLeidas: async (): Promise<Record<string, unknown>> => {
    const res = await fetch(`${API_CRM_URL}/notificaciones/leer-todas`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
    });

    if (!res.ok) {
      await manejarErrorHttp(res, `Error al marcar todas las notificaciones como leídas (${res.status})`);
    }

    return (await res.json()) as Record<string, unknown>;
  },

  /**
   * GET /api/crm/notificaciones/stream (SSE con Authorization Bearer y reconexión controlada)
   */
  conectarStreamNotificaciones: (
    onNuevaNotificacion: (notificacion: CrmNotificacion) => void,
  ): (() => void) => {
    let cerrado = false;
    let controller: AbortController | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let backoffMs = 3000;

    const limpiarTimer = () => {
      if (reconnectTimer !== null) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
    };

    const programarReconexion = () => {
      if (cerrado) return;
      limpiarTimer();
      const espera = backoffMs;
      backoffMs = Math.min(backoffMs * 2, 30000);
      reconnectTimer = setTimeout(() => {
        if (!cerrado) {
          void iniciar();
        }
      }, espera);
    };

    const procesarBloqueSse = (bloque: string) => {
      const lineas = bloque.split(/\r?\n/);
      let eventName = 'message';
      const dataLines: string[] = [];

      for (const linea of lineas) {
        if (!linea || linea.startsWith(':')) continue;
        if (linea.startsWith('event:')) {
          eventName = linea.slice(6).trim();
        } else if (linea.startsWith('data:')) {
          dataLines.push(linea.slice(5).trim());
        }
      }

      if (dataLines.length === 0) return;
      if (eventName === 'connected') return;

      const rawData = dataLines.join('\n');
      try {
        const parsed = JSON.parse(rawData) as CrmNotificacion;
        if (parsed && parsed.id && parsed.titulo) {
          onNuevaNotificacion(parsed);
        }
      } catch {
        // Ignorar eventos heartbeat o payloads no JSON
      }
    };

    const iniciar = async () => {
      if (cerrado) return;
      const token = getActiveToken();
      if (!token) return;

      controller = new AbortController();
      try {
        const res = await fetch(`${API_CRM_URL}/notificaciones/stream`, {
          method: 'GET',
          headers: {
            Accept: 'text/event-stream',
            Authorization: `Bearer ${token}`,
          },
          signal: controller.signal,
          cache: 'no-store',
        });

        if (res.status === 401) {
          notificarSesionExpirada();
          return;
        }

        if (!res.ok || !res.body) {
          programarReconexion();
          return;
        }

        backoffMs = 3000;
        const reader = res.body.getReader();
        const decoder = new TextDecoder('utf-8');
        let buffer = '';

        while (!cerrado) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const partes = buffer.split(/\r?\n\r?\n/);
          buffer = partes.pop() ?? '';

          for (const bloque of partes) {
            if (bloque.trim()) {
              procesarBloqueSse(bloque);
            }
          }
        }

        if (!cerrado) {
          programarReconexion();
        }
      } catch (err) {
        if (cerrado) return;
        if (err instanceof DOMException && err.name === 'AbortError') return;
        programarReconexion();
      }
    };

    void iniciar();

    return () => {
      cerrado = true;
      limpiarTimer();
      if (controller) {
        controller.abort();
        controller = null;
      }
    };
  },
};

export default crmService;
