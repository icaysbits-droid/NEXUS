import { useBusquedaDiferida } from '../../services/paginacionService';

/**
 * Caja de búsqueda para tablas paginadas en el servidor. Guarda el texto localmente y
 * entrega el criterio con debounce de 300 ms (`onBuscar`), así escribir no repinta la tabla.
 */
export default function CampoBusquedaServidor({
  onBuscar,
  placeholder = 'Buscar...',
  ariaLabel = 'Buscar',
  title,
  className = 'core-search-input',
  style,
}) {
  const { texto, onChange } = useBusquedaDiferida(onBuscar);
  return (
    <input
      type="text"
      value={texto}
      onChange={onChange}
      placeholder={placeholder}
      aria-label={ariaLabel}
      title={title}
      className={className}
      style={style}
    />
  );
}
