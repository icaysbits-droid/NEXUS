import { API_BASE_URL } from './api';
import { solicitarApi } from './paginacionService';
import type { CrmClienteResumen, CrmUsuarioResumen } from './crmService';
import { HORA_VENCIMIENTO_DEFAULT, normalizarHoraVencimiento } from './crmService';

// ---------------------------------------------------------------------------
// Recordatorios de Radar de clientes (`/api/crm/recordatorios`).
// Contrato: prompts/backend-google-calendar-recordatorios.md
// ---------------------------------------------------------------------------

export const API_RECORDATORIOS_URL = `${API_BASE_URL}/crm/recordatorios`;

const MENSAJE_NO_DISPONIBLE = 'Los recordatorios aún no están disponibles en el servidor.';

export interface CrmRecordatorio {
  id: string;
  titulo: string;
  descripcion: string | null;
  /** Cliente opcional. */
  cliente: CrmClienteResumen | null;
  /** `yyyy-MM-dd`. */
  fecha: string;
  /** `HH:mm`. */
  hora: string;
  minutosAntesAviso: number;
  completado: boolean;
  completadoEn: string | null;
  ejecutiva?: CrmUsuarioResumen | null;
  createdAt?: string;
  updatedAt?: string;
}

/** Cuerpo de `POST /api/crm/recordatorios` y `PUT /api/crm/recordatorios/{id}`. */
export interface CrearRecordatorioPayload {
  titulo: string;
  descripcion: string | null;
  clienteId: string | null;
  /** `yyyy-MM-dd`. */
  fecha: string;
  /** `HH:mm`. */
  hora: string;
  minutosAntesAviso: number;
}

export type ActualizarRecordatorioPayload = CrearRecordatorioPayload;

export interface ListarRecordatoriosParams {
  /** `yyyy-MM-dd` (incluido). */
  desde: string;
  /** `yyyy-MM-dd` (incluido). */
  hasta: string;
  signal?: AbortSignal;
}

/* ------------------------------------------------------------------ */
/* Aviso: cantidad + unidad (minutos, horas o días) ↔ minutos           */
/* ------------------------------------------------------------------ */

export type UnidadAviso = 'MINUTOS' | 'HORAS' | 'DIAS';

export const MINUTOS_POR_UNIDAD_AVISO: Record<UnidadAviso, number> = {
  MINUTOS: 1,
  HORAS: 60,
  DIAS: 1440,
};

export const OPCIONES_UNIDAD_AVISO: ReadonlyArray<{ value: UnidadAviso; label: string }> = [
  { value: 'MINUTOS', label: 'Minutos' },
  { value: 'HORAS', label: 'Horas' },
  { value: 'DIAS', label: 'Días' },
];

/** Límite de Google Calendar para un aviso: 4 semanas. */
export const MAX_MINUTOS_AVISO = 40320;

/** Por defecto: 1 hora antes. */
export const AVISO_DEFAULT: { cantidad: number; unidad: UnidadAviso } = { cantidad: 1, unidad: 'HORAS' };

export const LARGO_MAXIMO_TITULO_RECORDATORIO = 120;

/** `cantidad` en `unidad` → minutos (`NaN` si la cantidad no es un entero ≥ 0). */
export function componerAvisoMinutos(cantidad: number | string, unidad: UnidadAviso): number {
  const valor = Number(cantidad);
  if (!Number.isInteger(valor) || valor < 0) return Number.NaN;
  return valor * MINUTOS_POR_UNIDAD_AVISO[unidad];
}

/** Minutos → la unidad más grande exacta: 2880 → 2 días, 60 → 1 hora, 45 → 45 minutos. */
export function descomponerAvisoMinutos(minutos: number): { cantidad: number; unidad: UnidadAviso } {
  const total = Number.isFinite(minutos) && minutos > 0 ? Math.floor(minutos) : 0;
  if (total > 0 && total % MINUTOS_POR_UNIDAD_AVISO.DIAS === 0) {
    return { cantidad: total / MINUTOS_POR_UNIDAD_AVISO.DIAS, unidad: 'DIAS' };
  }
  if (total > 0 && total % MINUTOS_POR_UNIDAD_AVISO.HORAS === 0) {
    return { cantidad: total / MINUTOS_POR_UNIDAD_AVISO.HORAS, unidad: 'HORAS' };
  }
  return { cantidad: total, unidad: 'MINUTOS' };
}

/** "Al momento", "30 minutos antes", "1 hora antes", "2 días antes". */
export function describirAvisoRecordatorio(minutos: number): string {
  const { cantidad, unidad } = descomponerAvisoMinutos(minutos);
  if (cantidad === 0) return 'Al momento';
  const nombres: Record<UnidadAviso, [string, string]> = {
    MINUTOS: ['minuto', 'minutos'],
    HORAS: ['hora', 'horas'],
    DIAS: ['día', 'días'],
  };
  const [singular, plural] = nombres[unidad];
  return `${cantidad} ${cantidad === 1 ? singular : plural} antes`;
}

/* ------------------------------------------------------------------ */
/* Formulario                                                          */
/* ------------------------------------------------------------------ */

export interface FormRecordatorio {
  titulo: string;
  cliente: CrmClienteResumen | null;
  fecha: string;
  hora: string;
  avisoCantidad: number | string;
  avisoUnidad: UnidadAviso;
  descripcion: string;
}

/** Formulario vacío: fecha indicada, 09:00 h, aviso 1 hora antes. */
export function crearFormRecordatorio(fecha: string, cliente: CrmClienteResumen | null = null): FormRecordatorio {
  return {
    titulo: '',
    cliente,
    fecha,
    hora: HORA_VENCIMIENTO_DEFAULT,
    avisoCantidad: AVISO_DEFAULT.cantidad,
    avisoUnidad: AVISO_DEFAULT.unidad,
    descripcion: '',
  };
}

/** Formulario con los datos de un recordatorio guardado (para editar). */
export function formDesdeRecordatorio(recordatorio: CrmRecordatorio): FormRecordatorio {
  const aviso = descomponerAvisoMinutos(recordatorio.minutosAntesAviso);
  return {
    titulo: recordatorio.titulo,
    cliente: recordatorio.cliente,
    fecha: recordatorio.fecha,
    hora: recordatorio.hora,
    avisoCantidad: aviso.cantidad,
    avisoUnidad: aviso.unidad,
    descripcion: recordatorio.descripcion || '',
  };
}

/** Mensaje del primer error del formulario, o `null` si se puede guardar. */
export function validarFormRecordatorio(form: FormRecordatorio): string | null {
  const titulo = form.titulo.trim();
  if (!titulo) return 'Captura el título del recordatorio.';
  if (titulo.length > LARGO_MAXIMO_TITULO_RECORDATORIO) {
    return `El título no puede pasar de ${LARGO_MAXIMO_TITULO_RECORDATORIO} caracteres.`;
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(form.fecha)) return 'Indica la fecha del recordatorio.';
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(form.hora.trim())) return 'Indica la hora del recordatorio (HH:mm).';
  const minutos = componerAvisoMinutos(form.avisoCantidad, form.avisoUnidad);
  if (Number.isNaN(minutos)) return 'El aviso debe ser un número entero de 0 o más.';
  if (minutos > MAX_MINUTOS_AVISO) return 'El aviso no puede ser de más de 4 semanas (límite de Google Calendar).';
  return null;
}

/** Formulario → cuerpo para el backend (solo `clienteId`, nunca el objeto cliente). */
export function payloadDesdeFormRecordatorio(form: FormRecordatorio): CrearRecordatorioPayload {
  const descripcion = form.descripcion.trim();
  return {
    titulo: form.titulo.trim(),
    descripcion: descripcion || null,
    clienteId: form.cliente?.id != null ? String(form.cliente.id) : null,
    fecha: form.fecha,
    hora: normalizarHoraVencimiento(form.hora),
    minutosAntesAviso: componerAvisoMinutos(form.avisoCantidad, form.avisoUnidad),
  };
}

/* ------------------------------------------------------------------ */
/* API                                                                 */
/* ------------------------------------------------------------------ */

function normalizarRecordatorio(raw: Partial<CrmRecordatorio> & { id?: unknown }): CrmRecordatorio {
  const minutos = Number(raw.minutosAntesAviso);
  return {
    id: String(raw.id ?? ''),
    titulo: (raw.titulo || '').trim() || 'Recordatorio',
    descripcion: raw.descripcion ?? null,
    cliente: raw.cliente ?? null,
    fecha: raw.fecha || '',
    // LocalTime puede llegar como "09:00:00"
    hora: normalizarHoraVencimiento(raw.hora),
    minutosAntesAviso: Number.isFinite(minutos) && minutos >= 0 ? minutos : 0,
    completado: raw.completado === true,
    completadoEn: raw.completadoEn ?? null,
    ejecutiva: raw.ejecutiva ?? null,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  };
}

function idUrl(id: string): string {
  return `${API_RECORDATORIOS_URL}/${encodeURIComponent(id)}`;
}

export const recordatoriosService = {
  /** `GET /api/crm/recordatorios?desde&hasta` (los 42 días visibles del calendario). */
  listar: async ({ desde, hasta, signal }: ListarRecordatoriosParams): Promise<CrmRecordatorio[]> => {
    const query = new URLSearchParams({ desde, hasta });
    const data = await solicitarApi<unknown>(`${API_RECORDATORIOS_URL}?${query.toString()}`, {
      signal,
      mensajeError: 'No se pudieron cargar los recordatorios',
      mensaje404: MENSAJE_NO_DISPONIBLE,
    });
    const lista = Array.isArray(data)
      ? data
      : Array.isArray((data as { recordatorios?: unknown } | null)?.recordatorios)
        ? (data as { recordatorios: unknown[] }).recordatorios
        : [];
    return lista
      .filter((item): item is Partial<CrmRecordatorio> => typeof item === 'object' && item !== null)
      .map(normalizarRecordatorio);
  },

  /** `POST /api/crm/recordatorios`. */
  crear: async (payload: CrearRecordatorioPayload): Promise<CrmRecordatorio | null> => {
    const data = await solicitarApi<Partial<CrmRecordatorio>>(API_RECORDATORIOS_URL, {
      method: 'POST',
      body: payload,
      mensajeError: 'No se pudo registrar el recordatorio',
      // Sin id en la ruta, un 404 solo puede ser que el endpoint aún no existe
      mensaje404: MENSAJE_NO_DISPONIBLE,
    });
    return data ? normalizarRecordatorio(data) : null;
  },

  /** `PUT /api/crm/recordatorios/{id}`. */
  actualizar: async (id: string, payload: ActualizarRecordatorioPayload): Promise<CrmRecordatorio | null> => {
    const data = await solicitarApi<Partial<CrmRecordatorio>>(idUrl(id), {
      method: 'PUT',
      body: payload,
      mensajeError: 'No se pudo actualizar el recordatorio',
    });
    return data ? normalizarRecordatorio(data) : null;
  },

  /** `PATCH /api/crm/recordatorios/{id}/completar`. */
  completar: async (id: string): Promise<CrmRecordatorio | null> => {
    const data = await solicitarApi<Partial<CrmRecordatorio>>(`${idUrl(id)}/completar`, {
      method: 'PATCH',
      mensajeError: 'No se pudo marcar el recordatorio como completado',
    });
    return data ? normalizarRecordatorio(data) : null;
  },

  /** `DELETE /api/crm/recordatorios/{id}`. */
  eliminar: async (id: string): Promise<void> => {
    await solicitarApi<unknown>(idUrl(id), {
      method: 'DELETE',
      mensajeError: 'No se pudo eliminar el recordatorio',
    });
  },
};

export default recordatoriosService;
