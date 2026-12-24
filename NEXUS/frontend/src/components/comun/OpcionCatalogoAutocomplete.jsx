import {
  claseMatrizBadge,
  esClienteUnicoCatalogo,
  obtenerClaveCliente,
  obtenerFolioModelo,
  obtenerRazonSocialCliente,
} from '../../services/catalogoBusquedaService';
import { formatMoneyMXN } from '../../utils/cotizacionVef04';
import '../../css/AutocompleteCatalogo.css';

/**
 * Renglones de 2 líneas para los Autocomplete de catálogo (clientes y modelos).
 * `liProps` son las props que entrega `renderOption` sin la `key`.
 */
export function OpcionClienteCatalogo({ liProps, cliente }) {
  const clave = obtenerClaveCliente(cliente) || 'CLI';
  const razonSocial = obtenerRazonSocialCliente(cliente) || 'Sin razón social';
  const unico = esClienteUnicoCatalogo(cliente);

  return (
    <li {...liProps}>
      <div className="opcion-catalogo">
        <div className="opcion-catalogo-linea1">
          <span className="opcion-catalogo-clave">{clave}</span>
          {cliente.rfc && <span className="opcion-catalogo-rfc">{cliente.rfc}</span>}
          {unico && <span className="opcion-catalogo-unico">ÚNICO</span>}
        </div>
        <div className="opcion-catalogo-linea2" title={razonSocial}>
          {razonSocial}
        </div>
      </div>
    </li>
  );
}

export function OpcionModeloCatalogo({ liProps, modelo }) {
  const folio = obtenerFolioModelo(modelo);
  const detalle = [modelo.norma, modelo.modalidad || modelo.descripcion].filter(Boolean).join(' · ');
  const tieneDescripcionExtra = modelo.descripcion && modelo.descripcion !== modelo.modalidad;
  const tituloCompleto = [modelo.norma, modelo.modalidad, tieneDescripcionExtra ? modelo.descripcion : '']
    .filter(Boolean)
    .join(' · ');

  return (
    <li {...liProps}>
      <div className="opcion-catalogo">
        <div className="opcion-catalogo-linea1">
          <span className="opcion-catalogo-clave">{folio}</span>
          {modelo.matriz && (
            <span className={`opcion-catalogo-matriz matriz-badge ${claseMatrizBadge(modelo.matriz)}`}>
              {modelo.matriz}
            </span>
          )}
          <span className="opcion-catalogo-precio">{formatMoneyMXN(modelo.precioBase)}</span>
        </div>
        <div className="opcion-catalogo-linea2" title={tituloCompleto || detalle}>
          {detalle || 'Sin norma registrada'}
        </div>
      </div>
    </li>
  );
}
