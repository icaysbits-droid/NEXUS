import { useCallback, useEffect, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import type { PageResponse, ValorQuery } from '../types/paginacion';
import { manejarErrorHttp } from './sesionService';

/**
 * Paginación, búsqueda y KPIs calculados en el servidor (PostgreSQL).
 *
 * Las pantallas ya no descargan listas completas: piden una página (`?page=0&size=25`)
 * con el filtro aplicado en la base de datos. Aquí vive la lógica común: query string,
 * normalización de `Page<T>`, debounce y los hooks que controlan página, tamaño y carga.
 */

export const TAMANOS_PAGINA: ReadonlyArray<number> = [25, 50, 100];
export const TAMANO_PAGINA_DEFAULT = 25;
export const DEBOUNCE_BUSQUEDA_MS = 300;

/** Valores de filtro que significan "sin filtro" y no viajan al servidor. */
const VALORES_SIN_FILTRO = new Set(['', 'TODOS', 'TODAS']);

/**
 * Arma `?a=1&b=x` omitiendo vacíos, `null`, `undefined`, `TODOS` y `TODAS`.
 * Los textos se recortan. Devuelve cadena vacía si no queda ningún parámetro.
 */
export function construirQuery(params: Record<string, ValorQuery>): string {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([clave, valor]) => {
    if (valor === null || valor === undefined) return;
    if (typeof valor === 'number') {
      if (Number.isFinite(valor)) query.set(clave, String(valor));
      return;
    }
    const texto = String(valor).trim();
    if (VALORES_SIN_FILTRO.has(texto.toUpperCase())) return;
    query.set(clave, texto);
  });
  const qs = query.toString();
  return qs ? `?${qs}` : '';
}

export function paginaVacia<T>(size: number = TAMANO_PAGINA_DEFAULT): PageResponse<T> {
  return { content: [], totalElements: 0, totalPages: 0, number: 0, size, first: true, last: true };
}

function aEntero(valor: unknown, porDefecto: number): number {
  const n = typeof valor === 'number' ? valor : Number(valor);
  return Number.isFinite(n) ? Math.max(0, Math.floor(n)) : porDefecto;
}

function esObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null;
}

/**
 * Convierte la respuesta del backend a `PageResponse<T>`. Acepta:
 * - `Page<T>` serializado directo (modo DIRECT de Spring Boot): `{content, totalElements, totalPages, number, size}`.
 * - `PagedModel` (modo VIA_DTO): `{content, page: {size, number, totalElements, totalPages}}`.
 * - Un arreglo plano (backend sin paginación): se pagina en memoria para no romper la pantalla.
 */
export function normalizarPagina<T>(raw: unknown, page: number, size: number): PageResponse<T> {
  const tamano = Math.max(1, size);

  if (Array.isArray(raw)) {
    const total = raw.length;
    const totalPages = Math.ceil(total / tamano);
    const actual = Math.min(page, Math.max(0, totalPages - 1));
    return {
      content: raw.slice(actual * tamano, actual * tamano + tamano) as T[],
      totalElements: total,
      totalPages,
      number: actual,
      size: tamano,
      first: actual === 0,
      last: actual >= totalPages - 1,
    };
  }

  if (!esObjeto(raw) || !Array.isArray(raw.content)) {
    return paginaVacia<T>(tamano);
  }

  const meta = esObjeto(raw.page) ? raw.page : raw;
  const content = raw.content as T[];
  const totalElements = aEntero(meta.totalElements, content.length);
  const sizeResp = aEntero(meta.size, tamano) || tamano;
  const totalPages = aEntero(meta.totalPages, Math.ceil(totalElements / sizeResp));
  const number = aEntero(meta.number, page);

  return {
    content,
    totalElements,
    totalPages,
    number,
    size: sizeResp,
    first: typeof raw.first === 'boolean' ? raw.first : number === 0,
    last: typeof raw.last === 'boolean' ? raw.last : number >= totalPages - 1,
  };
}

function headersAutenticados(): Record<string, string> {
  const token = localStorage.getItem('nexus_token') || localStorage.getItem('jwt_token');
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

/**
 * `GET` autenticado que devuelve el JSON. Los errores HTTP pasan por `manejarErrorHttp`
 * (401 = sesión expirada, F9). Un fallo de red se reporta con un mensaje legible.
 */
export async function consultarJson<T>(
  url: string,
  mensajeError: string,
  signal?: AbortSignal,
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, { method: 'GET', headers: headersAutenticados(), signal });
  } catch (err) {
    if (esCancelacion(err)) throw err;
    throw new Error('No se pudo conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.');
  }
  if (!res.ok) {
    await manejarErrorHttp(res, `${mensajeError} (${res.status})`);
  }
  return (await res.json()) as T;
}

export interface OpcionesSolicitudApi {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  signal?: AbortSignal;
  /** Mensaje si el servidor no explica el error (se le agrega el código HTTP). */
  mensajeError: string;
  /** Mensaje para un 404 (p. ej. el backend todavía no tiene el endpoint). */
  mensaje404?: string;
}

/**
 * Petición autenticada con cuerpo JSON opcional. Devuelve el JSON de la respuesta, o `null`
 * si viene vacía (204). Mismo manejo de errores que `consultarJson` (401 = sesión expirada, F9).
 */
export async function solicitarApi<T>(url: string, opciones: OpcionesSolicitudApi): Promise<T | null> {
  const { method = 'GET', body, signal, mensajeError, mensaje404 } = opciones;
  let res: Response;
  try {
    res = await fetch(url, {
      method,
      headers: headersAutenticados(),
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    });
  } catch (err) {
    if (esCancelacion(err)) throw err;
    throw new Error('No se pudo conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.');
  }
  if (res.status === 404 && mensaje404) {
    throw new Error(mensaje404);
  }
  if (!res.ok) {
    await manejarErrorHttp(res, `${mensajeError} (${res.status})`);
  }
  const texto = await res.text();
  return texto ? (JSON.parse(texto) as T) : null;
}

/** `true` si el error viene de cancelar la petición (`AbortController`). */
export function esCancelacion(err: unknown): boolean {
  return esObjeto(err) && err.name === 'AbortError';
}

function mensajeDeError(err: unknown, porDefecto: string): string {
  if (esObjeto(err) && typeof err.message === 'string' && err.message.trim()) return err.message;
  return porDefecto;
}

/** Texto "Mostrando 26–50 de 312" para la barra de paginación. */
export function describirRangoPagina(page: number, size: number, totalElements: number): string {
  if (totalElements <= 0) return 'Sin registros';
  const inicio = page * size + 1;
  const fin = Math.min(totalElements, inicio + size - 1);
  return `Mostrando ${inicio.toLocaleString('es-MX')}–${fin.toLocaleString('es-MX')} de ${totalElements.toLocaleString('es-MX')}`;
}

/* ------------------------------------------------------------------ */
/* Hooks                                                               */
/* ------------------------------------------------------------------ */

/** Devuelve `valor` cuando deja de cambiar durante `retrasoMs` (300 ms por defecto). */
export function useDebounce<T>(valor: T, retrasoMs: number = DEBOUNCE_BUSQUEDA_MS): T {
  const [diferido, setDiferido] = useState<T>(valor);
  useEffect(() => {
    const id = window.setTimeout(() => setDiferido(valor), retrasoMs);
    return () => window.clearTimeout(id);
  }, [valor, retrasoMs]);
  return diferido;
}

export interface BusquedaDiferida {
  /** Texto tal como lo escribe el usuario (valor del input). */
  texto: string;
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
}

/**
 * Caja de búsqueda con debounce: el texto vive en el componente que lo usa y `onBuscar`
 * recibe el criterio recortado 300 ms después de la última tecla. Así cada tecla solo
 * repinta la caja, no la tabla completa de la pantalla.
 */
export function useBusquedaDiferida(
  onBuscar: (criterio: string) => void,
  retrasoMs: number = DEBOUNCE_BUSQUEDA_MS,
): BusquedaDiferida {
  const [texto, setTexto] = useState('');
  const temporizador = useRef<number | undefined>(undefined);
  const onBuscarRef = useRef(onBuscar);
  useEffect(() => {
    onBuscarRef.current = onBuscar;
  });
  useEffect(() => () => window.clearTimeout(temporizador.current), []);

  const onChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const valor = event.target.value;
      setTexto(valor);
      window.clearTimeout(temporizador.current);
      temporizador.current = window.setTimeout(() => onBuscarRef.current(valor.trim()), retrasoMs);
    },
    [retrasoMs],
  );

  return { texto, onChange };
}

export type FiltrosServidor = Record<string, string>;

export interface CargaPaginaArgs<F extends FiltrosServidor> {
  page: number;
  size: number;
  filtros: F;
  signal: AbortSignal;
}

export interface OpcionesPaginacionServidor<T, F extends FiltrosServidor> {
  /** Pide una página al servidor. Debe respetar `signal`. */
  cargar: (args: CargaPaginaArgs<F>) => Promise<PageResponse<T>>;
  /** Filtros ya "debounceados". Al cambiar, la tabla regresa a la primera página. */
  filtros: F;
  tamanoInicial?: number;
  mensajeError?: string;
  /** `false` = no consulta (por ejemplo, la vista está oculta). Al volver a `true` se refresca. */
  habilitado?: boolean;
}

export interface PaginacionServidor<T> {
  items: T[];
  /** Página actual, base 0. */
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  /** Hay una petición en curso (los datos anteriores siguen visibles mientras tanto). */
  loading: boolean;
  /** Todavía no llega la primera respuesta. */
  cargandoInicial: boolean;
  error: string | null;
  setPage: (page: number) => void;
  /** Cambia el tamaño de página y regresa a la primera página. */
  setSize: (size: number) => void;
  /** Vuelve a pedir la página actual (después de crear, editar o eliminar). */
  recargar: () => void;
}

/** Arreglo vacío estable: evita referencias nuevas en cada render (dependencias de efectos). */
const SIN_ELEMENTOS: readonly never[] = Object.freeze([]);

interface ResultadoPagina<T> {
  clave: string | null;
  pagina: PageResponse<T> | null;
  error: string | null;
}

/**
 * Estado de una tabla paginada en el servidor: página, tamaño, carga y errores.
 * - Cambiar filtros o tamaño regresa a la página 0 sin disparar una petición intermedia.
 * - Solo se acepta la respuesta de la última petición (las anteriores se cancelan).
 * - Si la página queda fuera de rango (por ejemplo, tras eliminar el último registro),
 *   se ajusta a la última página válida.
 */
export function usePaginacionServidor<T, F extends FiltrosServidor>({
  cargar,
  filtros,
  tamanoInicial = TAMANO_PAGINA_DEFAULT,
  mensajeError = 'No se pudo consultar la información',
  habilitado = true,
}: OpcionesPaginacionServidor<T, F>): PaginacionServidor<T> {
  const filtrosClave = JSON.stringify(filtros);
  const [page, setPageState] = useState(0);
  const [size, setSizeState] = useState(tamanoInicial);
  const [recarga, setRecarga] = useState(0);
  const [filtrosPrevios, setFiltrosPrevios] = useState(filtrosClave);
  const [resultado, setResultado] = useState<ResultadoPagina<T>>({
    clave: null,
    pagina: null,
    error: null,
  });

  // Filtros nuevos: primera página (ajuste durante el render, sin petición intermedia).
  if (filtrosPrevios !== filtrosClave) {
    setFiltrosPrevios(filtrosClave);
    if (page !== 0) setPageState(0);
  }

  const cargarRef = useRef(cargar);
  useEffect(() => {
    cargarRef.current = cargar;
  });

  const solicitud = JSON.stringify([filtrosClave, page, size, recarga]);

  useEffect(() => {
    if (!habilitado) return undefined;
    const [claveFiltros, pagina, tamano] = JSON.parse(solicitud) as [string, number, number, number];
    const controller = new AbortController();
    let vigente = true;

    cargarRef
      .current({ page: pagina, size: tamano, filtros: JSON.parse(claveFiltros) as F, signal: controller.signal })
      .then((respuesta) => {
        if (vigente) setResultado({ clave: solicitud, pagina: respuesta, error: null });
      })
      .catch((err: unknown) => {
        if (!vigente || esCancelacion(err)) return;
        setResultado((prev) => ({
          clave: solicitud,
          pagina: prev.pagina,
          error: mensajeDeError(err, mensajeError),
        }));
      });

    return () => {
      vigente = false;
      controller.abort();
    };
  }, [solicitud, mensajeError, habilitado]);

  const pagina = resultado.pagina;
  const respuestaVigente = resultado.clave === solicitud;

  // Página fuera de rango tras recargar con menos registros.
  if (respuestaVigente && pagina && !resultado.error && pagina.totalPages > 0 && page > pagina.totalPages - 1) {
    setPageState(pagina.totalPages - 1);
  }

  const setPage = useCallback((nueva: number) => setPageState(Math.max(0, Math.floor(nueva) || 0)), []);
  const setSize = useCallback((nuevo: number) => {
    setSizeState(Math.max(1, Math.floor(nuevo) || TAMANO_PAGINA_DEFAULT));
    setPageState(0);
  }, []);
  const recargar = useCallback(() => setRecarga((n) => n + 1), []);

  return {
    items: pagina?.content ?? (SIN_ELEMENTOS as unknown as T[]),
    page,
    size,
    totalElements: pagina?.totalElements ?? 0,
    totalPages: pagina?.totalPages ?? 0,
    loading: habilitado && !respuestaVigente,
    cargandoInicial: habilitado && resultado.clave === null,
    error: resultado.error,
    setPage,
    setSize,
    recargar,
  };
}

export interface ConsultaServidor<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
  recargar: () => void;
}

/**
 * Consulta simple (por ejemplo, KPIs agregados con `GROUP BY` en PostgreSQL).
 * Se vuelve a pedir al cambiar `clave` o al llamar `recargar()`.
 */
export function useConsultaServidor<T>(
  cargar: (signal: AbortSignal) => Promise<T>,
  clave: string = '',
  mensajeError: string = 'No se pudo consultar la información',
  habilitado: boolean = true,
): ConsultaServidor<T> {
  const [recarga, setRecarga] = useState(0);
  const [resultado, setResultado] = useState<{ clave: string | null; data: T | null; error: string | null }>({
    clave: null,
    data: null,
    error: null,
  });

  const cargarRef = useRef(cargar);
  useEffect(() => {
    cargarRef.current = cargar;
  });

  const solicitud = JSON.stringify([clave, recarga]);

  useEffect(() => {
    if (!habilitado) return undefined;
    const controller = new AbortController();
    let vigente = true;
    cargarRef
      .current(controller.signal)
      .then((data) => {
        if (vigente) setResultado({ clave: solicitud, data, error: null });
      })
      .catch((err: unknown) => {
        if (!vigente || esCancelacion(err)) return;
        setResultado((prev) => ({ clave: solicitud, data: prev.data, error: mensajeDeError(err, mensajeError) }));
      });
    return () => {
      vigente = false;
      controller.abort();
    };
  }, [solicitud, mensajeError, habilitado]);

  const recargar = useCallback(() => setRecarga((n) => n + 1), []);

  return {
    data: resultado.data,
    loading: habilitado && resultado.clave !== solicitud,
    error: resultado.error,
    recargar,
  };
}
