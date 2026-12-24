import Autocomplete from '@mui/material/Autocomplete';
import TextField from '@mui/material/TextField';
import { OpcionClienteCatalogo } from './OpcionCatalogoAutocomplete';
import { useBusquedaClientesServidor } from '../../services/clientesPaginadoService';
import {
  claveOpcionCatalogo,
  etiquetaClienteCatalogo,
  mismaOpcionCatalogo,
  SLOT_PROPS_AUTOCOMPLETE_CATALOGO,
} from '../../services/catalogoBusquedaService';

/**
 * "Cliente del Catálogo" con búsqueda en PostgreSQL (`GET /api/clientes/buscar`, 25 por consulta,
 * debounce de 300 ms, spinner mientras busca). El texto que se escribe vive aquí dentro: cada tecla
 * solo repinta este campo, no el drawer, el modal ni la tabla que lo contiene.
 * `value` es el objeto del cliente elegido; `onChange(cliente | null)`.
 *
 * @param {import('../../services/clientesPaginadoService').AutocompleteClienteServidorProps} props
 */
export default function AutocompleteClienteServidor({
  id,
  value = null,
  onChange,
  label = 'Cliente',
  placeholder = 'Busca por clave, razón social, RFC o CURP',
  name,
  required = false,
  className,
  variant = 'outlined',
  autoFocus = false,
  openOnFocus = false,
  disableClearable = false,
  onBlur,
  onKeyDown,
}) {
  const busquedaClientes = useBusquedaClientesServidor(value);

  return (
    <Autocomplete
      id={id}
      {...busquedaClientes}
      value={value}
      onChange={(_event, nuevo) => onChange?.(nuevo ?? null)}
      onBlur={onBlur}
      filterOptions={(x) => x}
      getOptionLabel={etiquetaClienteCatalogo}
      getOptionKey={claveOpcionCatalogo}
      isOptionEqualToValue={mismaOpcionCatalogo}
      renderOption={(props, option) => {
        const { key, ...liProps } = props;
        return <OpcionClienteCatalogo key={key} liProps={liProps} cliente={option} />;
      }}
      openOnFocus={openOnFocus}
      disableClearable={disableClearable}
      autoHighlight
      fullWidth
      size="small"
      slotProps={SLOT_PROPS_AUTOCOMPLETE_CATALOGO}
      renderInput={(params) => (
        <TextField
          {...params}
          name={name}
          required={required}
          label={label}
          placeholder={placeholder}
          variant={variant}
          className={className}
          autoFocus={autoFocus}
          onKeyDown={onKeyDown}
        />
      )}
    />
  );
}
