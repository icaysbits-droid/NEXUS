/**
 * Página de resultados tal como la entrega Spring Data (`Page<T>`) en los endpoints
 * paginados del backend (`?page=0&size=25`). `number` es la página actual, base 0.
 */
export interface PageResponse<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
  first?: boolean;
  last?: boolean;
}

/** Parámetros comunes de una consulta paginada en el servidor. */
export interface ConsultaPaginada {
  /** Página base 0. */
  page: number;
  size: number;
  /** Permite cancelar la petición cuando cambia el filtro o se desmonta la pantalla. */
  signal?: AbortSignal;
}

/** Valores aceptados al armar el query string de una consulta. */
export type ValorQuery = string | number | boolean | null | undefined;
