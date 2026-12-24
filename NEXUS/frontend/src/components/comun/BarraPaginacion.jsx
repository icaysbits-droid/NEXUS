import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import { TAMANOS_PAGINA, describirRangoPagina } from '../../services/paginacionService';

const estiloBotonPagina = {
  textTransform: 'none',
  fontWeight: 600,
  borderRadius: '8px',
  borderColor: '#cbd5e1',
  color: '#334155',
  minWidth: '92px',
};

/**
 * Barra de paginación en el servidor: selector "Mostrar 25/50/100", rango visible y
 * Anterior / Siguiente. `page` es base 0 (como `Page<T>` de Spring); en pantalla se muestra base 1.
 */
export default function BarraPaginacion({
  page,
  size,
  totalElements,
  totalPages,
  onPageChange,
  onSizeChange,
  tamanos = TAMANOS_PAGINA,
  loading = false,
  sustantivo = 'registros',
}) {
  const paginas = Math.max(1, totalPages || 0);
  const actual = Math.min(page, paginas - 1);
  const rango = describirRangoPagina(actual, size, totalElements);

  return (
    <div className="core-historial-paginacion">
      <div className="core-historial-paginacion-info">
        <label className="core-historial-paginacion-label">
          Mostrar
          <select
            value={size}
            onChange={(e) => onSizeChange(Number(e.target.value))}
            className="core-select-filter"
            aria-label={`${sustantivo} por página`}
          >
            {tamanos.map((tamano) => (
              <option key={tamano} value={tamano}>
                {tamano}
              </option>
            ))}
          </select>
        </label>
        <span aria-live="polite">
          {totalElements > 0 ? `${rango} ${sustantivo}` : `Sin ${sustantivo} para mostrar`}
        </span>
        {loading && <CircularProgress size={14} thickness={5} aria-label="Consultando" />}
      </div>

      <div className="core-historial-paginacion-nav">
        <Button
          variant="outlined"
          size="small"
          onClick={() => onPageChange(actual - 1)}
          disabled={actual <= 0 || loading}
          sx={estiloBotonPagina}
        >
          Anterior
        </Button>
        <span className="core-historial-paginacion-pagina">
          Página {actual + 1} de {paginas}
        </span>
        <Button
          variant="outlined"
          size="small"
          onClick={() => onPageChange(actual + 1)}
          disabled={actual >= paginas - 1 || loading}
          sx={estiloBotonPagina}
        >
          Siguiente
        </Button>
      </div>
    </div>
  );
}
