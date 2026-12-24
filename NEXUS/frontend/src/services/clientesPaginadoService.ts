import { useEffect, useMemo, useState } from 'react';
import type { FocusEvent, KeyboardEvent, SyntheticEvent } from 'react';
import type { AutocompleteInputChangeReason } from '@mui/material/Autocomplete';
import { API_CLIENTES_URL } from './api';
import type { ClienteCatalogoItem } from '../types/cotizacion';
import type { PageResponse } from '../types/paginacion';
import { TEXTO_SIN_CLIENTES } from './catalogoBusquedaService';
import type { ClienteOption } from './catalogoBusquedaService';
import {
  consultarJson,
  construirQuery,
  esCancelacion,
  normalizarPagina,
  TAMANO_PAGINA_DEFAULT,
  useDebounce,
} from './paginacionService';

/**
 * Clientes paginados y buscados en PostgreSQL.
 * `GET /api/clientes/buscar?criterio=&estatus=&page=0&size=25` (clave, razón social, RFC o CURP;
 * ordenado por razón social) y `GET /api/clientes/kpis` (conteos con GROUP BY).
 * El backend ya limita la cartera a la ejecutiva cuando no tiene acceso global.
 */

/** Estatus con filtro en el servidor. `TODOS` no se envía. */
export type EstatusClienteFiltro = 'TODOS' | 'ACTIVO' | 'SEGUIMIENTO' | 'UNICO';

export const OPCIONES_ESTATUS_CLIENTE: ReadonlyArray<{ value: EstatusClienteFiltro; label: string }> = [
  { value: 'TODOS', label: 'Todos los estatus' },
  { value: 'ACTIVO', label: 'Activos' },
  { value: 'SEGUIMIENTO', label: 'En seguimiento' },
  { value: 'UNICO', label: 'Únicos' },
];

export interface BuscarClientesParams {
  criterio?: string;
  estatus?: string;
  page?: number;
  size?: number;
  signal?: AbortSignal;
}

export interface ClientesKpis {
  total: number;
  activos: number;
  seguimiento: number;
  unicos: number;
}

export const KPIS_CLIENTES_VACIOS: ClientesKpis = { total: 0, activos: 0, seguimiento: 0, unicos: 0 };

/** Tamaño de cada consulta del Autocomplete de clientes. */
export const TAMANO_BUSQUEDA_AUTOCOMPLETE = 25;

export async function buscarClientesPaginado({
  criterio = '',
  estatus = 'TODOS',
  page = 0,
  size = TAMANO_PAGINA_DEFAULT,
  signal,
}: BuscarClientesParams = {}): Promise<PageResponse<ClienteCatalogoItem>> {
  const qs = construirQuery({ criterio, estatus, page, size });
  const raw = await consultarJson<unknown>(
    `${API_CLIENTES_URL}/buscar${qs}`,
    'Error al consultar clientes',
    signal,
  );
  return normalizarPagina<ClienteCatalogoItem>(raw, page, size);
}

function aNumero(valor: unknown): number {
  const n = typeof valor === 'number' ? valor : Number(valor);
  return Number.isFinite(n) ? n : 0;
}

export async function getClientesKpis(signal?: AbortSignal): Promise<ClientesKpis> {
  const raw = await consultarJson<Partial<Record<keyof ClientesKpis, unknown>>>(
    `${API_CLIENTES_URL}/kpis`,
    'Error al consultar los indicadores de clientes',
    signal,
  );
  return {
    total: aNumero(raw?.total),
    activos: aNumero(raw?.activos),
    seguimiento: aNumero(raw?.seguimiento),
    unicos: aNumero(raw?.unicos),
  };
}

/* ------------------------------------------------------------------ */
/* Autocomplete de clientes con búsqueda en el servidor                */
/* ------------------------------------------------------------------ */

/** Props de `components/comun/AutocompleteClienteServidor.jsx`. */
export interface AutocompleteClienteServidorProps {
  id?: string;
  /** Cliente elegido (objeto completo); `null` si no hay. */
  value?: ClienteOption | null;
  onChange?: (cliente: ClienteOption | null) => void;
  label?: string;
  placeholder?: string;
  name?: string;
  required?: boolean;
  className?: string;
  variant?: 'outlined' | 'standard' | 'filled';
  autoFocus?: boolean;
  openOnFocus?: boolean;
  disableClearable?: boolean;
  onBlur?: (event: FocusEvent<HTMLDivElement>) => void;
  onKeyDown?: (event: KeyboardEvent<HTMLDivElement>) => void;
}

/**
 * Props que se esparcen sobre `<Autocomplete>` para buscar clientes en el servidor.
 * El componente agrega `filterOptions={(x) => x}`: PostgreSQL ya filtró los resultados.
 */
export interface BusquedaClientesServidorProps {
  options: ClienteOption[];
  loading: boolean;
  loadingText: string;
  noOptionsText: string;
  onOpen: () => void;
  onInputChange: (event: SyntheticEvent | null, valor: string, motivo: AutocompleteInputChangeReason) => void;
}

/**
 * Búsqueda de clientes para el `Autocomplete` (Cliente del Catálogo).
 * - Al abrir el menú con el campo vacío trae los primeros 25 clientes.
 * - Al escribir consulta `buscarClientesPaginado({criterio, page: 0, size: 25})` con debounce de 300 ms.
 * - Solo se usa la respuesta de la última búsqueda (las anteriores se cancelan).
 * - El cliente seleccionado se mantiene en `options` para que MUI lo reconozca como valor válido.
 */
export function useBusquedaClientesServidor(
  valor: ClienteOption | null,
  tamano: number = TAMANO_BUSQUEDA_AUTOCOMPLETE,
): BusquedaClientesServidorProps {
  const [texto, setTexto] = useState('');
  const [aperturas, setAperturas] = useState(0);
  const criterio = useDebounce(texto.trim());
  const [resultado, setResultado] = useState<{
    clave: string | null;
    opciones: ClienteOption[];
    error: string | null;
  }>({ clave: null, opciones: [], error: null });

  useEffect(() => {
    if (aperturas === 0) return undefined;
    const controller = new AbortController();
    let vigente = true;
    buscarClientesPaginado({ criterio, page: 0, size: tamano, signal: controller.signal })
      .then((pagina) => {
        if (vigente) setResultado({ clave: criterio, opciones: pagina.content, error: null });
      })
      .catch((err: unknown) => {
        if (!vigente || esCancelacion(err)) return;
        const mensaje = err instanceof Error && err.message ? err.message : 'Error al consultar clientes';
        setResultado({ clave: criterio, opciones: [], error: mensaje });
      });
    return () => {
      vigente = false;
      controller.abort();
    };
  }, [aperturas, criterio, tamano]);

  const activo = aperturas > 0;
  const loading = activo && (texto.trim() !== criterio || resultado.clave !== criterio);

  const options = useMemo(() => {
    // Mientras llega la búsqueda nueva no se muestran resultados viejos: MUI pinta "Buscando...".
    const base = loading ? [] : resultado.opciones;
    if (!valor || base.length === 0) return base;
    if (base.some((o) => String(o.id) === String(valor.id))) return base;
    return [valor, ...base];
  }, [loading, resultado.opciones, valor]);

  const noOptionsText = resultado.error
    ? `No se pudo buscar clientes: ${resultado.error}`
    : criterio
      ? TEXTO_SIN_CLIENTES
      : 'No hay clientes registrados';

  return {
    options,
    loading,
    loadingText: 'Buscando clientes...',
    noOptionsText,
    onOpen: () => setAperturas((n) => n + 1),
    onInputChange: (_event, valorTexto, motivo) => {
      // Solo lo que escribe el usuario es criterio; al elegir, limpiar o salir se vuelve al listado inicial.
      setTexto(motivo === 'input' ? valorTexto : '');
    },
  };
}
