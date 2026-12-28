import { Fragment, useEffect, useId, useMemo, useRef, useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import IconButton from '@mui/material/IconButton';
import SvgIcon from '@mui/material/SvgIcon';
import TextField from '@mui/material/TextField';
import Tooltip from '@mui/material/Tooltip';
import {
  ACCEPT_ARCHIVO_ASISTENTE,
  LARGO_MAXIMO_PREGUNTA_ASISTENTE,
  MAX_BYTES_ARCHIVO_ASISTENTE,
  MODULO_TONITO_GLOBAL,
  aiAsistenteService,
  sugerenciasTonito
} from '../../services/aiAsistenteService';
import { esCancelacion } from '../../services/paginacionService';
import { parsearRespuestaAsistente } from '../../services/formatoRespuestaAsistente';

const SALUDO_TONITO =
  '¡Hola! Soy Toñito, tu asistente en ICAYS NEXUS. Estoy aquí para ayudarte a dar de alta un cliente, explicarte cómo funciona cualquier pantalla o resolver dudas sobre normas y análisis de aguas. ¿En qué te ayudo hoy?';

// Logo de asistente / chat IA (burbuja amigable con destello)
function IconoChat(props) {
  return (
    <SvgIcon {...props} viewBox="0 0 24 24">
      <path d="M12 3C6.48 3 2 6.92 2 11.75c0 2.35 1.08 4.48 2.84 6.04-.26 1.24-.88 2.4-1.72 3.21 1.65-.11 3.36-.66 4.71-1.52 1.3.34 2.7.52 4.17.52 5.52 0 10-3.92 10-8.75S17.52 3 12 3zm-3.25 9.75a1.15 1.15 0 1 1 0-2.3 1.15 1.15 0 0 1 0 2.3zm3.25 0a1.15 1.15 0 1 1 0-2.3 1.15 1.15 0 0 1 0 2.3zm3.25 0a1.15 1.15 0 1 1 0-2.3 1.15 1.15 0 0 1 0 2.3z" />
      <path d="M19.5 2.5l.65 1.55 1.55.65-1.55.65-.65 1.55-.65-1.55-1.55-.65 1.55-.65z" />
    </SvgIcon>
  );
}

// Icono Material: Cerrar
function IconoCerrar(props) {
  return (
    <SvgIcon {...props}>
      <path d="M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" />
    </SvgIcon>
  );
}

// Icono Material: Enviar
function IconoEnviar(props) {
  return (
    <SvgIcon {...props}>
      <path d="M2.01 21 23 12 2.01 3 2 10l15 2-15 2z" />
    </SvgIcon>
  );
}

// Icono Material: Adjuntar archivo (PDF / Imagen)
function IconoAdjuntar(props) {
  return (
    <SvgIcon {...props}>
      <path d="M16.5 6v11.5c0 2.21-1.79 4-4 4s-4-1.79-4-4V5a2.5 2.5 0 0 1 5 0v10.5c0 .55-.45 1-1 1s-1-.45-1-1V6H10v9.5a2.5 2.5 0 0 0 5 0V5c0-2.21-1.79-4-4-4S7 2.79 7 5v12.5c0 3.04 2.46 5.5 5.5 5.5s5.5-2.46 5.5-5.5V6h-1.5z" />
    </SvgIcon>
  );
}

const aMensajeVista = (m, indice) => ({
  id: m.id ?? `historial-${indice}`,
  rol: m.rol === 'ASISTENTE' ? 'ASISTENTE' : 'USUARIO',
  texto: m.mensaje ?? ''
});

const mensajeDeError = (err, porDefecto) => (err instanceof Error && err.message ? err.message : porDefecto);

/** Segmentos de un renglón: el texto va como nodo de React (escapado), las negritas en <strong>. */
function Segmentos({ segmentos }) {
  return segmentos.map((s, i) => (s.negrita ? <strong key={i}>{s.texto}</strong> : <Fragment key={i}>{s.texto}</Fragment>));
}

/** Respuesta del asistente con negritas, títulos y viñetas, sin dangerouslySetInnerHTML. */
function RespuestaFormateada({ texto }) {
  const bloques = useMemo(() => parsearRespuestaAsistente(texto), [texto]);
  return (
    <div className="tonito-md">
      {bloques.map((bloque, i) => {
        if (bloque.tipo === 'titulo') {
          return (
            <p key={i} className="tonito-md-titulo">
              <Segmentos segmentos={bloque.segmentos} />
            </p>
          );
        }
        if (bloque.tipo === 'lista') {
          const elementos = bloque.elementos.map((el, j) => (
            <li
              key={j}
              className={el.nivel === 1 ? 'tonito-md-anidado' : undefined}
              value={bloque.ordenada && el.nivel === 0 ? el.numero : undefined}
            >
              <Segmentos segmentos={el.segmentos} />
            </li>
          ));
          return bloque.ordenada ? (
            <ol key={i} className="tonito-md-lista" start={bloque.inicio}>
              {elementos}
            </ol>
          ) : (
            <ul key={i} className="tonito-md-lista">
              {elementos}
            </ul>
          );
        }
        return (
          <p key={i} className="tonito-md-parrafo">
            {bloque.lineas.map((linea, j) => (
              <Fragment key={j}>
                {j > 0 && <br />}
                <Segmentos segmentos={linea} />
              </Fragment>
            ))}
          </p>
        );
      })}
    </div>
  );
}

/**
 * Botón y chat flotante global de Toñito (asistente IA de ICAYS NEXUS).
 * - Historial persistente del módulo TONITO_GLOBAL: se carga al abrir el chat por primera vez
 *   y "Nueva conversación" lo archiva en el backend (no se borra).
 * - Cada pregunta viaja con la pantalla actual (`activeTab`) para que Toñito guíe sobre lo que se ve.
 * - Las respuestas del asistente se pintan con negritas, títulos y viñetas (`formatoRespuestaAsistente.ts`)
 *   como elementos de React; los mensajes de la usuaria van como texto plano.
 * - `entorno` ('EJECUTIVA' | 'JEFA_VENTAS') elige las sugerencias correctas para cada clave de `activeTab`.
 */
export default function TonitoAsistenteFlotante({ activeTab = '', user = null, entorno = 'EJECUTIVA' }) {
  const idUsuario = user?.id ?? user?.email ?? null;
  const idPanel = useId();

  const [abierto, setAbierto] = useState(false);
  const [mensajes, setMensajes] = useState([]);
  // Usuario cuyo historial ya se cargó (undefined = todavía no se carga)
  const [historialCargadoDe, setHistorialCargadoDe] = useState(undefined);
  const [cargandoHistorial, setCargandoHistorial] = useState(false);
  const [pregunta, setPregunta] = useState('');
  const [archivoAdjunto, setArchivoAdjunto] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const [limpiando, setLimpiando] = useState(false);
  const [error, setError] = useState('');

  const listaRef = useRef(null);
  const entradaRef = useRef(null);
  const archivoInputRef = useRef(null);
  const botonRef = useRef(null);
  const controladorHistorialRef = useRef(null);
  const contadorMensajesRef = useRef(0);

  const sugerencias = sugerenciasTonito(activeTab, entorno);
  const ocupado = enviando || limpiando || cargandoHistorial;

  // Si el componente se desmonta (p. ej. cierre de sesión) se cancela la carga del historial
  useEffect(() => () => controladorHistorialRef.current?.abort(), []);

  const cargarHistorial = async () => {
    controladorHistorialRef.current?.abort();
    const controlador = new AbortController();
    controladorHistorialRef.current = controlador;
    setCargandoHistorial(true);
    setError('');
    try {
      const lista = await aiAsistenteService.getHistorial(MODULO_TONITO_GLOBAL, controlador.signal);
      setMensajes(lista.map(aMensajeVista));
    } catch (err) {
      if (!esCancelacion(err)) {
        setError(mensajeDeError(err, 'No se pudo cargar el historial del asistente.'));
      }
    } finally {
      if (controladorHistorialRef.current === controlador) {
        controladorHistorialRef.current = null;
        setCargandoHistorial(false);
      }
    }
  };

  // Historial guardado: se pide al abrir el chat por primera vez (y de nuevo si cambia la usuaria)
  const abrir = () => {
    setAbierto(true);
    if (historialCargadoDe !== idUsuario) {
      setHistorialCargadoDe(idUsuario);
      void cargarHistorial();
    }
  };

  // Siempre a la vista el último mensaje
  useEffect(() => {
    const lista = listaRef.current;
    if (abierto && lista) lista.scrollTop = lista.scrollHeight;
  }, [abierto, mensajes, enviando]);

  // Al abrir, el cursor queda listo para escribir
  useEffect(() => {
    if (abierto) entradaRef.current?.focus();
  }, [abierto]);

  const cerrar = () => {
    setAbierto(false);
    botonRef.current?.focus();
  };

  const handleSeleccionarArchivo = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > MAX_BYTES_ARCHIVO_ASISTENTE) {
      setError('El archivo supera el límite permitido de 10 MB.');
      return;
    }
    setError('');
    setArchivoAdjunto(file);
    entradaRef.current?.focus();
  };

  const enviar = async (textoSugerido) => {
    const esSugerencia = typeof textoSugerido === 'string';
    const texto = (esSugerencia ? textoSugerido : pregunta).trim();
    const archivo = esSugerencia ? null : archivoAdjunto;
    if ((!texto && !archivo) || ocupado) return;

    const textoVisible = archivo
      ? `[Archivo: ${archivo.name}]${texto ? `\n${texto}` : '\nAnaliza este documento.'}`
      : texto;

    contadorMensajesRef.current += 1;
    const idLocal = `local-${contadorMensajesRef.current}`;
    setError('');
    setEnviando(true);
    if (!esSugerencia) {
      setPregunta('');
      setArchivoAdjunto(null);
    }
    setMensajes((prev) => [...prev, { id: idLocal, rol: 'USUARIO', texto: textoVisible }]);
    try {
      const res = archivo
        ? await aiAsistenteService.consultarConArchivo({
            archivo,
            pregunta: texto || undefined,
            pantallaActual: activeTab,
            modulo: MODULO_TONITO_GLOBAL
          })
        : await aiAsistenteService.consultarGuiaTecnica({
            pregunta: texto,
            pantallaActual: activeTab,
            modulo: MODULO_TONITO_GLOBAL
          });
      setMensajes((prev) => [...prev, { id: `${idLocal}-respuesta`, rol: 'ASISTENTE', texto: res.respuesta }]);
    } catch (err) {
      // El backend solo guarda la pregunta junto con su respuesta: si falla, se regresa al cuadro de texto
      setMensajes((prev) => prev.filter((m) => m.id !== idLocal));
      if (!esSugerencia) {
        setPregunta(texto);
        if (archivo) setArchivoAdjunto(archivo);
      }
      setError(mensajeDeError(err, 'No se pudo consultar al asistente IA.'));
    } finally {
      setEnviando(false);
    }
  };

  const nuevaConversacion = async () => {
    if (ocupado) return;
    setError('');
    setLimpiando(true);
    try {
      await aiAsistenteService.limpiarHistorial(MODULO_TONITO_GLOBAL);
      setMensajes([]);
    } catch (err) {
      setError(mensajeDeError(err, 'No se pudo iniciar una nueva conversación.'));
    } finally {
      setLimpiando(false);
    }
  };

  const handleKeyDownEntrada = (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void enviar();
    }
  };

  const handleKeyDownPanel = (e) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      cerrar();
    }
  };

  return (
    <>
      {abierto && (
        <section
          id={idPanel}
          className="tonito-panel"
          role="dialog"
          aria-modal="false"
          aria-label="Toñito"
          onKeyDown={handleKeyDownPanel}
        >
          <header className="tonito-encabezado">
            <span className="tonito-encabezado-icono" aria-hidden="true">
              <IconoChat fontSize="small" />
            </span>
            <div className="tonito-encabezado-textos">
              <strong className="tonito-encabezado-titulo">Toñito</strong>
              <span className="tonito-encabezado-subtitulo">Asistente</span>
            </div>
            <Button
              size="small"
              className="tonito-btn-nueva"
              onClick={() => void nuevaConversacion()}
              disabled={ocupado || mensajes.length === 0}
            >
              Limpiar
            </Button>
            <IconButton size="small" className="tonito-btn-cerrar" aria-label="Cerrar" onClick={cerrar}>
              <IconoCerrar fontSize="small" />
            </IconButton>
          </header>

          <div ref={listaRef} className="tonito-mensajes" aria-live="polite">
            {cargandoHistorial ? (
              <div className="tonito-estado">
                <CircularProgress size={16} />
                Cargando conversación…
              </div>
            ) : (
              <>
                {mensajes.length === 0 && (
                  <div className="tonito-burbuja tonito-burbuja-asistente">{SALUDO_TONITO}</div>
                )}
                {mensajes.map((m) => (
                  <div
                    key={m.id}
                    className={`tonito-burbuja ${m.rol === 'USUARIO' ? 'tonito-burbuja-usuario' : 'tonito-burbuja-asistente'}`}
                  >
                    {m.rol === 'ASISTENTE' ? <RespuestaFormateada texto={m.texto} /> : m.texto}
                  </div>
                ))}
                {enviando && (
                  <div className="tonito-estado">
                    <CircularProgress size={14} />
                    Consultando…
                  </div>
                )}
              </>
            )}
          </div>

          {error && (
            <Alert severity="error" className="tonito-error" onClose={() => setError('')}>
              {error}
            </Alert>
          )}

          <div className="tonito-sugerencias">
            {sugerencias.map((s) => (
              <button
                key={s}
                type="button"
                className="tonito-sugerencia"
                onClick={() => void enviar(s)}
                disabled={ocupado}
              >
                {s}
              </button>
            ))}
          </div>

          {archivoAdjunto && (
            <div className="tonito-adjunto-chip">
              <span className="tonito-adjunto-nombre" title={archivoAdjunto.name}>
                {archivoAdjunto.name}
              </span>
              <button
                type="button"
                className="tonito-adjunto-quitar"
                aria-label="Quitar archivo"
                onClick={() => setArchivoAdjunto(null)}
                disabled={ocupado}
              >
                ×
              </button>
            </div>
          )}

          <form
            className="tonito-entrada"
            onSubmit={(e) => {
              e.preventDefault();
              void enviar();
            }}
          >
            <input
              ref={archivoInputRef}
              type="file"
              accept={ACCEPT_ARCHIVO_ASISTENTE}
              style={{ display: 'none' }}
              onChange={handleSeleccionarArchivo}
            />
            <Tooltip title="Adjuntar PDF o imagen (máx. 10 MB)" arrow>
              <span>
                <IconButton
                  type="button"
                  size="small"
                  className="tonito-btn-adjuntar"
                  aria-label="Adjuntar PDF o imagen"
                  onClick={() => archivoInputRef.current?.click()}
                  disabled={ocupado}
                >
                  <IconoAdjuntar fontSize="small" />
                </IconButton>
              </span>
            </Tooltip>
            <TextField
              value={pregunta}
              onChange={(e) => setPregunta(e.target.value)}
              onKeyDown={handleKeyDownEntrada}
              placeholder={archivoAdjunto ? '¿Qué quieres saber del archivo?…' : 'Escribe tu pregunta…'}
              size="small"
              multiline
              maxRows={4}
              fullWidth
              disabled={limpiando}
              inputRef={entradaRef}
              slotProps={{
                htmlInput: { maxLength: LARGO_MAXIMO_PREGUNTA_ASISTENTE, 'aria-label': 'Pregunta para Toñito' }
              }}
            />
            <IconButton
              type="submit"
              className="tonito-btn-enviar"
              aria-label="Enviar"
              disabled={ocupado || (!pregunta.trim() && !archivoAdjunto)}
            >
              <IconoEnviar fontSize="small" />
            </IconButton>
          </form>
        </section>
      )}

      <Tooltip title="Pregúntale a Toñito" placement="left" arrow>
        <button
          ref={botonRef}
          type="button"
          className={`tonito-boton-flotante${abierto ? ' abierto' : ''}`}
          aria-label="Pregúntale a Toñito"
          aria-expanded={abierto}
          aria-controls={abierto ? idPanel : undefined}
          onClick={() => (abierto ? cerrar() : abrir())}
        >
          {abierto ? <IconoCerrar /> : <IconoChat />}
        </button>
      </Tooltip>
    </>
  );
}
