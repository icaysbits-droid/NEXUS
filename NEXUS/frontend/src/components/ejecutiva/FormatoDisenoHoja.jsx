import { Fragment, useCallback, useLayoutEffect, useRef, useState } from 'react';
import logoIcaysOficial from '../../assets/iconos/icays_logo_oficial.png';
import selloConfidencialIcays from '../../assets/iconos/icays_documento_confidencial.png';
import {
  CAMPOS_DATOS_CLIENTE_DEFAULT,
  CAMPOS_ENCABEZADO_DEFAULT,
  COLUMNAS_PARTIDAS_DEFAULT,
  CONCEPTOS_TOTALES_DEFAULT,
  FILAS_PARTIDAS_DEFAULT,
  FIRMANTES_DEFAULT,
  altoUtilHojaPx,
  dimensionesHojaMm,
  estiloDeBloque,
  medirSegmentosPaginaFormato,
  mmAPx,
  nombreDeFirmante,
  origenDeCampo,
  pilaFuenteFormato,
  sustituirVariablesFormato,
  valorDeCampo,
  valoresPartida,
} from '../../services/formatoDisenoService';
import '../../css/FormatoCanvaEditor.css';

const JUSTIFICAR = { left: 'flex-start', center: 'center', right: 'flex-end' };
const COLOR_BORDE_DEFAULT = '#94a3b8';

function estiloContenedor(bloque, estilo, colores) {
  if (bloque.tipo === 'SEPARADOR') {
    return { padding: `${estilo.padding}px 0`, backgroundColor: estilo.colorFondo || undefined };
  }
  return {
    fontSize: `${estilo.tamanoFuente}px`,
    textAlign: estilo.alineacion,
    backgroundColor: estilo.colorFondo || undefined,
    color: estilo.colorTexto || colores.texto,
    border: estilo.bordeAncho > 0 ? `${estilo.bordeAncho}px solid ${estilo.bordeColor || COLOR_BORDE_DEFAULT}` : undefined,
    padding: `${estilo.padding}px`,
  };
}

function TituloSeccion({ texto, colores, estilo }) {
  if (!texto) return null;
  return (
    <div
      className="fd-seccion-titulo"
      style={{ color: estilo.colorTexto || colores.primario, borderBottomColor: colores.secundario }}
    >
      {texto}
    </div>
  );
}

function BloqueEncabezado({ bloque, colores, estilo, datos, sustituir }) {
  const campos = bloque.campos ?? CAMPOS_ENCABEZADO_DEFAULT;
  const claveSgc = bloque.claveSgc?.trim() ?? '';
  const titulo = sustituir(bloque.titulo);
  const mostrarLogo = bloque.mostrarLogo !== false;
  const mostrarSello = bloque.mostrarSello !== false;
  const hayTabla = claveSgc !== '' || campos.length > 0;

  return (
    <div className="fd-encabezado" style={{ borderBottomColor: colores.primario }}>
      <div className="fd-encabezado-marca" style={{ justifyContent: JUSTIFICAR[estilo.alineacion] }}>
        {mostrarLogo && <img src={logoIcaysOficial} alt="ICAYS Logo Oficial" className="fd-encabezado-logo" />}
        {titulo && (
          <div
            className="fd-encabezado-titulo"
            style={{ color: estilo.colorTexto || colores.primario, fontSize: `${Math.round(estilo.tamanoFuente * 1.45)}px` }}
          >
            {titulo}
          </div>
        )}
      </div>
      {(mostrarSello || hayTabla) && (
        <div className="fd-encabezado-sgc">
          {mostrarSello && (
            <img src={selloConfidencialIcays} alt="ICAYS Documento Confidencial" className="fd-encabezado-sello" />
          )}
          {hayTabla && (
            <table className="fd-tabla fd-tabla-sgc">
              <tbody>
                {claveSgc && (
                  <tr>
                    <td className="fd-celda-etiqueta">Clave SGC</td>
                    <td className="fd-celda-valor">{claveSgc}</td>
                  </tr>
                )}
                {campos.map((campo, i) => (
                  <tr key={`${campo}-${i}`}>
                    <td className="fd-celda-etiqueta">{campo}</td>
                    <td className="fd-celda-valor">{valorDeCampo(campo, datos)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}

function BloqueDatosCliente({ bloque, colores, estilo, datos, sustituir }) {
  const campos = bloque.campos ?? CAMPOS_DATOS_CLIENTE_DEFAULT;
  return (
    <>
      <TituloSeccion texto={sustituir(bloque.titulo)} colores={colores} estilo={estilo} />
      {campos.length > 0 && (
        <div className="fd-campos">
          {campos.map((campo, i) => (
            <div key={`${campo}-${i}`} className="fd-campo">
              <span className="fd-campo-etiqueta">{campo}</span>
              <span className="fd-campo-valor">{valorDeCampo(campo, datos)}</span>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

function claseColumnaPartida(indice) {
  if (indice === 2) return 'fd-celda-centro';
  if (indice === 3 || indice === 4) return 'fd-celda-monto';
  return undefined;
}

function BloqueTablaPartidas({ bloque, colores, estilo, datos, sustituir }) {
  const columnas = bloque.columnas ?? COLUMNAS_PARTIDAS_DEFAULT;
  const filas = bloque.filas ?? FILAS_PARTIDAS_DEFAULT;
  return (
    <>
      <TituloSeccion texto={sustituir(bloque.titulo)} colores={colores} estilo={estilo} />
      {columnas.length > 0 && (
        <table className="fd-tabla fd-tabla-partidas">
          <thead>
            <tr>
              {columnas.map((columna, i) => (
                <th key={`${columna}-${i}`} style={{ backgroundColor: colores.secundario }}>
                  {columna}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: filas }, (_, fila) => (
              <tr key={fila}>
                {valoresPartida(datos?.partidas[fila], columnas.length).map((valor, i) => (
                  <td key={i} className={claseColumnaPartida(i)}>
                    {valor}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}

function BloqueTotales({ bloque, colores, estilo, datos, sustituir }) {
  const conceptos = bloque.conceptos ?? CONCEPTOS_TOTALES_DEFAULT;
  return (
    <>
      <TituloSeccion texto={sustituir(bloque.titulo)} colores={colores} estilo={estilo} />
      {conceptos.length > 0 && (
        <div className="fd-totales" style={{ justifyContent: JUSTIFICAR[estilo.alineacion] }}>
          <table className="fd-tabla fd-tabla-totales">
            <tbody>
              {conceptos.map((concepto, i) => {
                const origen = origenDeCampo(concepto);
                const esTotal = origen.tipo === 'VARIABLE' && origen.clave === 'total';
                return (
                  <tr
                    key={`${concepto}-${i}`}
                    className={esTotal ? 'fd-total-final' : undefined}
                    style={esTotal ? { backgroundColor: colores.primario, color: '#ffffff' } : undefined}
                  >
                    <td className="fd-celda-etiqueta">{concepto}</td>
                    <td className="fd-celda-monto">{valorDeCampo(concepto, datos)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

function BloqueTexto({ bloque, colores, estilo, datos, sustituir, modo }) {
  const titulo = sustituir(bloque.titulo);
  const texto = sustituir(bloque.texto);
  const esNotas = bloque.tipo === 'NOTAS';
  // Notas: el texto del diseño y, debajo, las notas de la cotización cargada (si tiene)
  const notasCotizacion = esNotas ? (datos?.notas ?? []) : [];
  return (
    <>
      {esNotas ? (
        <TituloSeccion texto={titulo} colores={colores} estilo={estilo} />
      ) : (
        titulo && <div className="fd-texto-titulo">{titulo}</div>
      )}
      {texto ? (
        <div className={esNotas && notasCotizacion.length === 0 ? 'fd-texto fd-texto-notas' : 'fd-texto'}>{texto}</div>
      ) : (
        modo === 'edicion' && <div className="fd-vacio">Sin texto</div>
      )}
      {notasCotizacion.length > 0 && (
        <ul className="fd-notas-lista">
          {notasCotizacion.map((nota, i) => (
            <li key={i}>{nota}</li>
          ))}
        </ul>
      )}
    </>
  );
}

function BloqueFirmas({ bloque, colores, estilo, datos, sustituir }) {
  const firmantes = bloque.firmantes ?? FIRMANTES_DEFAULT;
  return (
    <>
      <TituloSeccion texto={sustituir(bloque.titulo)} colores={colores} estilo={estilo} />
      {firmantes.length > 0 && (
        <div className="fd-firmas" style={{ justifyContent: JUSTIFICAR[estilo.alineacion] }}>
          {firmantes.map((firmante, i) => {
            const nombre = nombreDeFirmante(firmante, datos);
            return (
              <div key={`${firmante}-${i}`} className="fd-firma">
                <div className="fd-firma-espacio" />
                <div className="fd-firma-linea" style={{ borderTopColor: colores.primario }} />
                {nombre && <div className="fd-firma-nombre">{nombre}</div>}
                <div className="fd-firma-rol">{firmante}</div>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}

function BloqueSeparador({ colores, estilo }) {
  return (
    <div
      className="fd-separador"
      style={{ borderTop: `${estilo.bordeAncho}px solid ${estilo.bordeColor || colores.secundario}` }}
    />
  );
}

/**
 * Un bloque del formato ya pintado. `datos = null` deja las variables como `{{token}}` ("Editar diseño");
 * los datos en blanco (`origen: 'BLANCO'`) no dejan ningún `{{...}}`.
 * Los textos se pintan como texto de React (escapados); las firmas solo llevan nombre, nunca imagen (F2).
 */
export function BloqueFormatoVista({ bloque, pagina, datos, modo }) {
  const colores = pagina.colores;
  const estilo = estiloDeBloque(bloque);
  const sustituir = (texto) => sustituirVariablesFormato(texto, datos);
  const props = { bloque, colores, estilo, datos, sustituir, modo };

  let contenido;
  switch (bloque.tipo) {
    case 'ENCABEZADO':
      contenido = <BloqueEncabezado {...props} />;
      break;
    case 'DATOS_CLIENTE':
      contenido = <BloqueDatosCliente {...props} />;
      break;
    case 'TABLA_PARTIDAS':
      contenido = <BloqueTablaPartidas {...props} />;
      break;
    case 'TOTALES':
      contenido = <BloqueTotales {...props} />;
      break;
    case 'FIRMAS':
      contenido = <BloqueFirmas {...props} />;
      break;
    case 'SEPARADOR':
      contenido = <BloqueSeparador {...props} />;
      break;
    case 'TEXTO':
    case 'NOTAS':
    default:
      contenido = <BloqueTexto {...props} />;
      break;
  }

  return (
    <div className={`fd-bloque fd-bloque--${bloque.tipo.toLowerCase()}`} style={estiloContenedor(bloque, estilo, colores)}>
      {contenido}
    </div>
  );
}

function mismasPosiciones(a, b) {
  return a.length === b.length && a.every((valor, i) => valor === b[i]);
}

/**
 * Hoja del formato (Carta o A4) con sus márgenes, tipografía y bloques.
 * - `modo`: 'edicion' (lienzo del diseñador), 'vista' (vista previa con datos) o 'impresion' (PDF, sin guías).
 * - `renderBloque(bloque, contenido)`: el diseñador envuelve cada bloque con su selección y controles.
 * - En pantalla, si el contenido no cabe en una hoja, se marca dónde empieza cada hoja: es el mismo
 *   cálculo del PDF (`medirSegmentosPaginaFormato`), que pasa completo a la hoja siguiente el bloque que
 *   no cabe y repite los márgenes en cada hoja.
 */
export default function FormatoDisenoHoja({ esquema, datos, modo = 'impresion', renderBloque, onClickFondo }) {
  const { pagina } = esquema;
  const datosHoja = datos ?? null;
  const { ancho, alto } = dimensionesHojaMm(pagina);
  const m = pagina.margenesMm;
  const contenidoRef = useRef(null);
  // Inicio (px dentro del contenido) de la hoja 2, 3…
  const [iniciosHoja, setIniciosHoja] = useState([]);
  const enPantalla = modo !== 'impresion';
  const altoUtil = altoUtilHojaPx(pagina);

  const medirSaltos = useCallback(() => {
    const nodo = contenidoRef.current;
    if (!nodo) return;
    const inicios = medirSegmentosPaginaFormato(nodo, altoUtil)
      .slice(1)
      .map((segmento) => Math.round(segmento.inicio * 10) / 10);
    setIniciosHoja((prev) => (mismasPosiciones(prev, inicios) ? prev : inicios));
  }, [altoUtil]);

  // Tras cada render (bloques movidos, textos, datos de la vista previa) se recalculan los saltos
  useLayoutEffect(() => {
    if (enPantalla) medirSaltos();
  });

  // Cambios de alto que no vienen de un render (logo o sello que terminan de cargar, fuentes)
  useLayoutEffect(() => {
    const nodo = contenidoRef.current;
    if (!enPantalla || !nodo || typeof ResizeObserver === 'undefined') return undefined;
    const observador = new ResizeObserver(() => medirSaltos());
    observador.observe(nodo);
    return () => observador.disconnect();
  }, [enPantalla, medirSaltos]);

  const paginas = enPantalla ? iniciosHoja.length + 1 : 1;
  const margenSuperiorPx = mmAPx(m.superior);

  return (
    <div
      className={`fd-hoja fd-hoja--${modo}`}
      style={{
        width: `${mmAPx(ancho)}px`,
        minHeight: `${mmAPx(alto) * paginas}px`,
        padding: `${margenSuperiorPx}px ${mmAPx(m.derecho)}px ${mmAPx(m.inferior)}px ${mmAPx(m.izquierdo)}px`,
        fontFamily: pilaFuenteFormato(pagina.fuente),
        color: pagina.colores.texto,
      }}
      onClick={onClickFondo}
    >
      <div className="fd-hoja-contenido" ref={contenidoRef}>
        {esquema.bloques.map((bloque) => {
          const contenido = <BloqueFormatoVista bloque={bloque} pagina={pagina} datos={datosHoja} modo={modo} />;
          return <Fragment key={bloque.id}>{renderBloque ? renderBloque(bloque, contenido) : contenido}</Fragment>;
        })}
      </div>
      {enPantalla &&
        iniciosHoja.map((inicio, i) => (
          <div key={i} className="fd-salto-pagina" style={{ top: `${margenSuperiorPx + inicio}px` }} aria-hidden="true">
            <span>Página {i + 2}</span>
          </div>
        ))}
    </div>
  );
}
