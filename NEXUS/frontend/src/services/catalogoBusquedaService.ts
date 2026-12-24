import { createFilterOptions } from '@mui/material/Autocomplete';
import type { FilterOptionsState } from '@mui/material/useAutocomplete';
import type { ClienteCatalogoItem, ModeloCatalogoItem } from '../types/cotizacion';

/**
 * Búsqueda en catálogos grandes (clientes y modelos) para los `Autocomplete` de
 * Cotización y Seguimiento de Monitoreo. Aquí vive toda la lógica; los templates
 * solo pintan.
 */

export type ClienteOption = ClienteCatalogoItem;
export type ModeloOption = ModeloCatalogoItem;

/** Máximo de coincidencias que se pintan en el menú, aunque el catálogo tenga miles. */
export const LIMITE_OPCIONES_AUTOCOMPLETE = 40;

export const TEXTO_SIN_CLIENTES = 'No se encontraron clientes con ese criterio';
export const TEXTO_SIN_MODELOS = 'No se encontraron modelos con ese criterio';

/** Estilo del menú desplegable: nunca tapa todo el Drawer o el modal. */
export const SLOT_PROPS_AUTOCOMPLETE_CATALOGO = {
  paper: {
    sx: {
      borderRadius: '10px',
      boxShadow: '0 10px 30px rgba(15,23,42,0.14)',
      maxHeight: 320,
    },
  },
  listbox: { style: { maxHeight: 300 } },
};

/** Minúsculas, sin acentos ni diéresis (ñ → n) y con espacios colapsados. */
export const normalizarTextoBusqueda = (texto: unknown): string =>
  String(texto ?? '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

const unirCampos = (campos: unknown[]): string =>
  normalizarTextoBusqueda(
    campos
      .map((campo) => (campo == null ? '' : String(campo).trim()))
      .filter(Boolean)
      .join(' '),
  );

/** Cache por objeto: el texto buscable se arma una sola vez por opción, no en cada tecla. */
const crearStringifyConCache = <T extends object>(armar: (opcion: T) => string) => {
  const cache = new WeakMap<T, string>();
  return (opcion: T): string => {
    const guardado = cache.get(opcion);
    if (guardado !== undefined) return guardado;
    const texto = armar(opcion);
    cache.set(opcion, texto);
    return texto;
  };
};

// ---------------------------------------------------------------------------
// Clientes
// ---------------------------------------------------------------------------

export const obtenerClaveCliente = (cliente: ClienteOption): string =>
  cliente.claveCliente || cliente.clave_cliente || '';

export const obtenerRazonSocialCliente = (cliente: ClienteOption): string =>
  cliente.razonSocial || cliente.razon_social || '';

/** Misma regla que la detección automática del Drawer (`estatus === 'UNICO'`). */
export const esClienteUnicoCatalogo = (cliente: ClienteOption | null | undefined): boolean =>
  cliente?.estatus === 'UNICO';

export const etiquetaClienteCatalogo = (cliente: ClienteOption): string =>
  `${obtenerClaveCliente(cliente) || 'CLI'} — ${obtenerRazonSocialCliente(cliente) || cliente.rfc || ''}`;

export const textoBusquedaCliente = crearStringifyConCache<ClienteOption>((cliente) =>
  unirCampos([
    obtenerClaveCliente(cliente),
    obtenerRazonSocialCliente(cliente),
    cliente.rfc,
    cliente.telefono,
    cliente.telefonoContacto,
    cliente.correo,
    cliente.email,
  ]),
);

export const filtrarClientesCatalogo: (
  opciones: ClienteOption[],
  estado: FilterOptionsState<ClienteOption>,
) => ClienteOption[] = createFilterOptions<ClienteOption>({
  limit: LIMITE_OPCIONES_AUTOCOMPLETE,
  stringify: textoBusquedaCliente,
  trim: true,
});

// ---------------------------------------------------------------------------
// Modelos del catálogo
// ---------------------------------------------------------------------------

export const obtenerFolioModelo = (modelo: ModeloOption): string =>
  modelo.folioModelo || modelo.folio_modelo || 'MOD';

export const etiquetaModeloCatalogo = (modelo: ModeloOption): string => {
  const partes = [obtenerFolioModelo(modelo)];
  if (modelo.matriz) partes.push(`[${modelo.matriz}]`);
  const detalle = modelo.norma || modelo.descripcion;
  if (detalle) partes.push(detalle);
  return partes.join(' · ');
};

export const textoBusquedaModelo = crearStringifyConCache<ModeloOption>((modelo) =>
  unirCampos([
    obtenerFolioModelo(modelo),
    modelo.matriz,
    modelo.norma,
    modelo.modalidad,
    modelo.descripcion,
  ]),
);

export const filtrarModelosCatalogo: (
  opciones: ModeloOption[],
  estado: FilterOptionsState<ModeloOption>,
) => ModeloOption[] = createFilterOptions<ModeloOption>({
  limit: LIMITE_OPCIONES_AUTOCOMPLETE,
  stringify: textoBusquedaModelo,
  trim: true,
});

/** Clase de color de `.matriz-badge` (Cotizaciones.css); las matrices sin color usan el neutro. */
export const claseMatrizBadge = (matriz: string | undefined): string =>
  normalizarTextoBusqueda(matriz).replace(/[^a-z]/g, '');

// ---------------------------------------------------------------------------
// Comparación (valor controlado)
// ---------------------------------------------------------------------------

export const mismaOpcionCatalogo = (
  opcion: { id: string | number },
  valor: { id: string | number },
): boolean => String(opcion.id) === String(valor.id);

export const claveOpcionCatalogo = (opcion: { id: string | number }): string => String(opcion.id);
