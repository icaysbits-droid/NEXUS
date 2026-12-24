import { useEffect, useMemo, useState } from 'react';
import type { SyntheticEvent } from 'react';
import type { AutocompleteInputChangeReason } from '@mui/material/Autocomplete';
import { API_BASE_URL } from './api';
import { esCancelacion, solicitarApi, useDebounce } from './paginacionService';
import { listarCotizacionesPaginado } from './cotizacionesPaginadoService';
import { formatearFecha } from './fechaService';
import { formatMoneyMXN } from '../utils/cotizacionVef04';
import type { CotizacionRecord } from '../types/cotizacion';

// ---------------------------------------------------------------------------
// Formatos con Google Sheets embebido (`/api/crm/google-sheets`).
// Usa la cuenta @icays.mx conectada en Radar de clientes (OAuth2 lo resuelve el backend).
// Por ahora solo está habilitado el formato VEF-04.
// ---------------------------------------------------------------------------

export const API_GOOGLE_SHEETS_URL = `${API_BASE_URL}/crm/google-sheets`;

/** COLABORATIVO = una hoja para todo el equipo; INDIVIDUAL = la hoja propia de quien entra. */
export type AlcanceFormatoSheet = 'COLABORATIVO' | 'INDIVIDUAL';

/** Configuración de un formato en un alcance. */
export interface ConfiguracionFormatoSheet {
  alcance: AlcanceFormatoSheet;
  vinculado: boolean;
  spreadsheetId: string | null;
  /** `https://docs.google.com/spreadsheets/d/{id}/edit` (abrir en pestaña de Google Sheets). */
  spreadsheetUrl: string | null;
  /** `https://docs.google.com/spreadsheets/d/{id}/edit?rm=minimal` (editor embebido). */
  embedEditUrl: string | null;
  hojaNombre: string;
}

/** Elemento de `GET /api/crm/google-sheets/formatos`. */
export interface FormatoSheetItem {
  codigo: string;
  nombre: string;
  descripcion: string | null;
  colaborativo: ConfiguracionFormatoSheet;
  individual: ConfiguracionFormatoSheet;
}

/** Respuesta de crear / vincular: la configuración del alcance afectado. */
export interface ResultadoFormatoSheet extends ConfiguracionFormatoSheet {
  codigo: string;
  /**
   * Solo al crear: `true`/`false` si se pudo compartir la hoja COLABORATIVA con el dominio @icays.mx;
   * `null` si no aplica (INDIVIDUAL o vincular).
   */
  compartidoConDominio: boolean | null;
  /** Texto del servidor cuando Google Workspace no permitió compartir con el dominio; `null` si no hay. */
  advertencia: string | null;
}

/** Cuerpo de `PUT /api/crm/google-sheets/formatos/{codigo}/vincular`. */
export interface VincularFormatoSheetPayload {
  alcance: AlcanceFormatoSheet;
  /** URL de Google Sheets (`.../spreadsheets/d/{id}/...`) o el ID directo. */
  spreadsheetUrlOId: string;
  /** Opcional: si no se manda, el backend usa "Datos". */
  hojaNombre?: string | null;
}

/** Formatos que se muestran por ahora. */
export const FORMATOS_SHEETS_HABILITADOS: ReadonlyArray<string> = ['VEF-04'];

export const ETIQUETAS_FORMATO_SHEET: Readonly<Record<string, string>> = {
  'VEF-04': 'VEF-04 — Formato de Cotización',
};

export const ETIQUETAS_ALCANCE_SHEET: Readonly<Record<AlcanceFormatoSheet, string>> = {
  COLABORATIVO: 'Colaborativo (Equipo)',
  INDIVIDUAL: 'Individual (Mi hoja)',
};

export const ALCANCE_SHEET_DEFAULT: AlcanceFormatoSheet = 'COLABORATIVO';

/** Aviso para quien no puede crear ni reemplazar la hoja COLABORATIVA (Ejecutivas). */
export const MENSAJE_COLABORATIVO_SIN_PERMISO =
  'La hoja colaborativa aún no está vinculada. Solo la Jefa de Ventas o Administración pueden vincularla.';

const MENSAJE_NO_DISPONIBLE = 'Formatos aún no está disponible en el servidor.';
const HOJA_NOMBRE_DEFAULT = 'Datos';

/** Solo se embeben / abren hojas de Google Sheets (evita cargar otra URL en el iframe). */
const PREFIJO_URL_GOOGLE_SHEETS = 'https://docs.google.com/spreadsheets/d/';
const PATRON_URL_SHEETS = /\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/;
const PATRON_ID_SHEETS = /^[a-zA-Z0-9_-]+$/;
const LARGO_MAXIMO_SPREADSHEET_ID = 255;

function urlGoogleSheetsSegura(valor: unknown): string | null {
  if (typeof valor !== 'string') return null;
  const url = valor.trim();
  return url.startsWith(PREFIJO_URL_GOOGLE_SHEETS) ? url : null;
}

function normalizarConfiguracion(
  raw: Partial<ConfiguracionFormatoSheet> | null | undefined,
  alcance: AlcanceFormatoSheet,
): ConfiguracionFormatoSheet {
  const spreadsheetId = typeof raw?.spreadsheetId === 'string' && raw.spreadsheetId.trim() ? raw.spreadsheetId.trim() : null;
  const spreadsheetUrl = urlGoogleSheetsSegura(raw?.spreadsheetUrl);
  const embedEditUrl = urlGoogleSheetsSegura(raw?.embedEditUrl);
  return {
    alcance,
    vinculado: raw?.vinculado === true && spreadsheetId !== null && embedEditUrl !== null,
    spreadsheetId,
    spreadsheetUrl,
    embedEditUrl,
    hojaNombre: typeof raw?.hojaNombre === 'string' && raw.hojaNombre.trim() ? raw.hojaNombre.trim() : HOJA_NOMBRE_DEFAULT,
  };
}

function normalizarFormato(raw: Partial<FormatoSheetItem>): FormatoSheetItem {
  return {
    codigo: String(raw.codigo ?? '').trim(),
    nombre: String(raw.nombre ?? '').trim(),
    descripcion: typeof raw.descripcion === 'string' && raw.descripcion.trim() ? raw.descripcion.trim() : null,
    colaborativo: normalizarConfiguracion(raw.colaborativo, 'COLABORATIVO'),
    individual: normalizarConfiguracion(raw.individual, 'INDIVIDUAL'),
  };
}

function normalizarResultado(raw: Partial<ResultadoFormatoSheet> | null, codigo: string, alcance: AlcanceFormatoSheet): ResultadoFormatoSheet {
  return {
    codigo: typeof raw?.codigo === 'string' && raw.codigo.trim() ? raw.codigo.trim() : codigo,
    ...normalizarConfiguracion(raw, alcance),
    compartidoConDominio: typeof raw?.compartidoConDominio === 'boolean' ? raw.compartidoConDominio : null,
    advertencia: typeof raw?.advertencia === 'string' && raw.advertencia.trim() ? raw.advertencia.trim() : null,
  };
}

/** `GET /api/crm/google-sheets/formatos` (solo los formatos habilitados). */
export async function listarFormatosSheets(signal?: AbortSignal): Promise<FormatoSheetItem[]> {
  const data = await solicitarApi<Partial<FormatoSheetItem>[]>(`${API_GOOGLE_SHEETS_URL}/formatos`, {
    signal,
    mensajeError: 'No se pudieron cargar los formatos',
    mensaje404: MENSAJE_NO_DISPONIBLE,
  });
  return (Array.isArray(data) ? data : [])
    .map(normalizarFormato)
    .filter((f) => FORMATOS_SHEETS_HABILITADOS.includes(f.codigo));
}

/** `POST /api/crm/google-sheets/formatos/{codigo}/crear?alcance=...`. */
export async function crearSheetFormato(codigo: string, alcance: AlcanceFormatoSheet): Promise<ResultadoFormatoSheet> {
  const query = new URLSearchParams({ alcance }).toString();
  const data = await solicitarApi<Partial<ResultadoFormatoSheet>>(
    `${API_GOOGLE_SHEETS_URL}/formatos/${encodeURIComponent(codigo)}/crear?${query}`,
    {
      method: 'POST',
      mensajeError: 'No se pudo crear el Google Sheet',
      mensaje404: MENSAJE_NO_DISPONIBLE,
    },
  );
  return normalizarResultado(data, codigo, alcance);
}

/** `PUT /api/crm/google-sheets/formatos/{codigo}/vincular`. */
export async function vincularSheetFormato(codigo: string, payload: VincularFormatoSheetPayload): Promise<ResultadoFormatoSheet> {
  const data = await solicitarApi<Partial<ResultadoFormatoSheet>>(
    `${API_GOOGLE_SHEETS_URL}/formatos/${encodeURIComponent(codigo)}/vincular`,
    {
      method: 'PUT',
      body: {
        alcance: payload.alcance,
        spreadsheetUrlOId: payload.spreadsheetUrlOId.trim(),
        ...(payload.hojaNombre ? { hojaNombre: payload.hojaNombre.trim() } : {}),
      },
      mensajeError: 'No se pudo vincular el Google Sheet',
      mensaje404: MENSAJE_NO_DISPONIBLE,
    },
  );
  return normalizarResultado(data, codigo, payload.alcance);
}

/**
 * `POST /api/crm/google-sheets/formatos/{codigo}/aplicar-plantilla?alcance=...`.
 * Reemplaza el contenido de la primera pestaña de la hoja vinculada por la plantilla visual.
 */
export async function aplicarPlantillaFormato(codigo: string, alcance: AlcanceFormatoSheet): Promise<ResultadoFormatoSheet> {
  const query = new URLSearchParams({ alcance }).toString();
  const data = await solicitarApi<Partial<ResultadoFormatoSheet>>(
    `${API_GOOGLE_SHEETS_URL}/formatos/${encodeURIComponent(codigo)}/aplicar-plantilla?${query}`,
    {
      method: 'POST',
      mensajeError: 'No se pudo aplicar la plantilla',
      mensaje404: MENSAJE_NO_DISPONIBLE,
    },
  );
  return normalizarResultado(data, codigo, alcance);
}

/** Resultado de `cargarCotizacionEnSheet`: `ok = false` trae el mensaje del servidor para mostrarlo tal cual. */
export interface ResultadoCargaCotizacionSheet {
  ok: boolean;
  mensaje?: string;
}

/**
 * `POST /api/crm/google-sheets/formatos/{codigo}/cargar-cotizacion` con `{ alcance, cotizacionId }`.
 * Limpia la plantilla de la hoja vinculada y la rellena con la cotización. No lanza errores de negocio:
 * los devuelve como `{ ok: false, mensaje }` (un 401 igual dispara la sesión expirada, F9).
 */
export async function cargarCotizacionEnSheet(
  codigo: string,
  alcance: AlcanceFormatoSheet,
  cotizacionId: string,
): Promise<ResultadoCargaCotizacionSheet> {
  try {
    await solicitarApi<unknown>(`${API_GOOGLE_SHEETS_URL}/formatos/${encodeURIComponent(codigo)}/cargar-cotizacion`, {
      method: 'POST',
      body: { alcance, cotizacionId },
      mensajeError: 'No se pudo cargar la cotización en Google Sheets',
      mensaje404: MENSAJE_NO_DISPONIBLE,
    });
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      mensaje: err instanceof Error && err.message ? err.message : 'No se pudo cargar la cotización en Google Sheets.',
    };
  }
}

// ---------------------------------------------------------------------------
// Selección de cotización para "Cargar cotización" (búsqueda en el servidor)
// ---------------------------------------------------------------------------

const TAMANO_BUSQUEDA_COTIZACIONES = 25;

/** Props que el hook entrega al `Autocomplete` de cotizaciones. */
export interface BusquedaCotizacionesSheetProps {
  options: CotizacionRecord[];
  loading: boolean;
  loadingText: string;
  noOptionsText: string;
  onOpen: () => void;
  onInputChange: (event: SyntheticEvent | null, valor: string, motivo: AutocompleteInputChangeReason) => void;
}

/**
 * Búsqueda de cotizaciones para el `Autocomplete` del diálogo "Cargar cotización", con el mismo
 * patrón que Cliente (F18): al abrir con el campo vacío trae las 25 más recientes; al escribir consulta
 * `listarCotizacionesPaginado({criterio, page: 0, size: 25})` (folio, cliente o modelo; cualquier
 * estatus) con debounce de 300 ms; solo cuenta la última respuesta. El backend ya limita la lista a lo
 * que el usuario puede ver.
 */
export function useBusquedaCotizacionesSheet(valor: CotizacionRecord | null): BusquedaCotizacionesSheetProps {
  const [texto, setTexto] = useState('');
  const [aperturas, setAperturas] = useState(0);
  const criterio = useDebounce(texto.trim());
  const [resultado, setResultado] = useState<{
    clave: string | null;
    opciones: CotizacionRecord[];
    error: string | null;
  }>({ clave: null, opciones: [], error: null });

  useEffect(() => {
    if (aperturas === 0) return undefined;
    const controller = new AbortController();
    let vigente = true;
    listarCotizacionesPaginado({ criterio, page: 0, size: TAMANO_BUSQUEDA_COTIZACIONES, signal: controller.signal })
      .then((pagina) => {
        if (vigente) setResultado({ clave: criterio, opciones: pagina.content, error: null });
      })
      .catch((err: unknown) => {
        if (!vigente || esCancelacion(err)) return;
        const mensaje = err instanceof Error && err.message ? err.message : 'Error al consultar cotizaciones';
        setResultado({ clave: criterio, opciones: [], error: mensaje });
      });
    return () => {
      vigente = false;
      controller.abort();
    };
  }, [aperturas, criterio]);

  const activo = aperturas > 0;
  const loading = activo && (texto.trim() !== criterio || resultado.clave !== criterio);

  const options = useMemo(() => {
    const base = loading ? [] : resultado.opciones;
    if (!valor || base.length === 0) return base;
    if (base.some((o) => String(o.id) === String(valor.id))) return base;
    return [valor, ...base];
  }, [loading, resultado.opciones, valor]);

  const noOptionsText = resultado.error
    ? `No se pudo buscar cotizaciones: ${resultado.error}`
    : criterio
      ? 'No se encontraron cotizaciones'
      : 'No hay cotizaciones registradas';

  return {
    options,
    loading,
    loadingText: 'Buscando cotizaciones...',
    noOptionsText,
    onOpen: () => setAperturas((n) => n + 1),
    onInputChange: (_event, valorTexto, motivo) => {
      setTexto(motivo === 'input' ? valorTexto : '');
    },
  };
}

/** Primera línea de la opción: "COT-0007 · Razón social". */
export function etiquetaCotizacionSheet(cotizacion: CotizacionRecord): string {
  const folio = cotizacion.folio?.trim() || 'Sin folio';
  const razonSocial = cotizacion.cliente?.razonSocial || cotizacion.cliente?.razon_social || '';
  return razonSocial ? `${folio} · ${razonSocial}` : folio;
}

/** Segunda línea de la opción: "22/12/2026 · $3,045.00 · APROBADA". */
export function detalleCotizacionSheet(cotizacion: CotizacionRecord): string {
  return [
    formatearFecha(cotizacion.fechaEmision, undefined, ''),
    formatMoneyMXN(cotizacion.montoTotal),
    cotizacion.estatus?.trim().toUpperCase() || '',
  ]
    .filter(Boolean)
    .join(' · ');
}

/** Texto del formato en el selector (p. ej. "VEF-04 — Formato de Cotización"). */
export function etiquetaFormatoSheet(formato: Pick<FormatoSheetItem, 'codigo' | 'nombre'>): string {
  return ETIQUETAS_FORMATO_SHEET[formato.codigo] ?? (formato.nombre ? `${formato.codigo} — ${formato.nombre}` : formato.codigo);
}

/** Configuración del formato para el alcance elegido. */
export function configuracionDeAlcance(formato: FormatoSheetItem, alcance: AlcanceFormatoSheet): ConfiguracionFormatoSheet {
  return alcance === 'INDIVIDUAL' ? formato.individual : formato.colaborativo;
}

/** Mismo criterio que el backend: URL con `/spreadsheets/d/{id}` o ID directo. Devuelve el error o `null`. */
export function validarUrlOIdSheet(valor: string): string | null {
  const limpio = valor.trim();
  if (!limpio) return 'Captura la URL o el ID de la hoja de Google Sheets.';
  const id = PATRON_URL_SHEETS.exec(limpio)?.[1] ?? (PATRON_ID_SHEETS.test(limpio) ? limpio : null);
  if (!id || id.length > LARGO_MAXIMO_SPREADSHEET_ID) return 'La URL o el ID de Google Sheets no es válido.';
  return null;
}

export const googleSheetsService = {
  listarFormatos: listarFormatosSheets,
  crearSheet: crearSheetFormato,
  vincularSheet: vincularSheetFormato,
  aplicarPlantilla: aplicarPlantillaFormato,
  cargarCotizacion: cargarCotizacionEnSheet,
};

export default googleSheetsService;
