import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import Alert from '@mui/material/Alert';
import Autocomplete from '@mui/material/Autocomplete';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Drawer from '@mui/material/Drawer';
import FormControlLabel from '@mui/material/FormControlLabel';
import IconButton from '@mui/material/IconButton';
import MenuItem from '@mui/material/MenuItem';
import SvgIcon from '@mui/material/SvgIcon';
import Switch from '@mui/material/Switch';
import TextField from '@mui/material/TextField';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Tooltip from '@mui/material/Tooltip';
import FormatoDisenoHoja from './FormatoDisenoHoja';
import { esCancelacion, useConsultaServidor } from '../../services/paginacionService';
import { SLOT_PROPS_AUTOCOMPLETE_CATALOGO } from '../../services/catalogoBusquedaService';
import {
  detalleCotizacionSheet,
  etiquetaCotizacionSheet,
  useBusquedaCotizacionesSheet,
} from '../../services/googleSheetsService';
import { gmailService } from '../../services/gmailService';
import {
  CAMPOS_DATOS_CLIENTE_DEFAULT,
  CAMPOS_ENCABEZADO_DEFAULT,
  COLUMNAS_PARTIDAS_DEFAULT,
  CONCEPTOS_TOTALES_DEFAULT,
  ETIQUETAS_BLOQUE_FORMATO,
  ETIQUETAS_TAMANO_HOJA,
  FILAS_PARTIDAS_DEFAULT,
  FIRMANTES_DEFAULT,
  FUENTES_FORMATO,
  LIMITES_BORDE,
  LIMITES_FILAS_TABLA,
  LIMITES_PADDING,
  LIMITES_TAMANO_FUENTE,
  MARGEN_MAXIMO_MM,
  NIVELES_ZOOM_LIENZO,
  TIPOS_BLOQUE_FORMATO,
  VARIABLES_FORMATO,
  bloqueTieneTexto,
  bloqueTieneTitulo,
  crearBloqueFormato,
  crearFormatoDiseno,
  datosEnBlancoFormato,
  datosFormatoDeCotizacion,
  datosMuestraFormato,
  dictaminarRevisionFormato,
  dimensionesHojaMm,
  duplicarBloqueFormato,
  esquemaFormatoVacio,
  estiloDeBloque,
  etiquetaPlantillaFormato,
  etiquetaZoom,
  formatearFechaHoraFormato,
  guardarNuevaRevisionFormato,
  listarFormatosDiseno,
  listarRevisionesFormato,
  mmAPx,
  moverBloqueFormato,
  normalizarEsquemaFormato,
  nombreArchivoPdfFormato,
  obtenerFormatoDiseno,
  parsearEsquemaFormato,
  pilaFuenteFormato,
  serializarEsquemaFormato,
  siguienteNivelZoom,
  validarCorreoDestino,
  zoomAjustadoAlAncho,
} from '../../services/formatoDisenoService';
import {
  MAX_PDF_FORMATO_BYTES,
  descargarPdfFormato,
  generarPdfFormatoDiseno,
} from '../../services/formatoDisenoPdfService';
import '../../css/FormatoCanvaEditor.css';

const SX_BOTON = {
  textTransform: 'none',
  fontWeight: 700,
  fontSize: '12px',
  borderRadius: '8px',
  whiteSpace: 'nowrap',
};

const SX_TITULO_DIALOGO = { fontWeight: 800, color: '#082548', fontSize: '18px' };

function mensajeDe(err, porDefecto) {
  return err instanceof Error && err.message ? err.message : porDefecto;
}

function IconoSubir(props) {
  return (
    <SvgIcon {...props}>
      <path d="M4 12l1.41 1.41L11 7.83V20h2V7.83l5.58 5.59L20 12l-8-8-8 8z" />
    </SvgIcon>
  );
}

function IconoBajar(props) {
  return (
    <SvgIcon {...props}>
      <path d="M20 12l-1.41-1.41L13 16.17V4h-2v12.17l-5.58-5.59L4 12l8 8 8-8z" />
    </SvgIcon>
  );
}

function IconoDuplicar(props) {
  return (
    <SvgIcon {...props}>
      <path d="M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z" />
    </SvgIcon>
  );
}

function IconoEliminar(props) {
  return (
    <SvgIcon {...props}>
      <path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z" />
    </SvgIcon>
  );
}

function IconoAlejar(props) {
  return (
    <SvgIcon {...props}>
      <path d="M15.5 14h-.79l-.28-.27C15.41 12.59 16 11.11 16 9.5 16 5.91 13.09 3 9.5 3S3 5.91 3 9.5 5.91 16 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14zM7 9h5v1H7z" />
    </SvgIcon>
  );
}

function IconoAcercar(props) {
  return (
    <SvgIcon {...props}>
      <path d="M15.5 14h-.79l-.28-.27C15.41 12.59 16 11.11 16 9.5 16 5.91 13.09 3 9.5 3S3 5.91 3 9.5 5.91 16 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14zm2.5-4h-2v2H9v-2H7V9h2V7h1v2h2v1z" />
    </SvgIcon>
  );
}

function IconoArrastrar(props) {
  return (
    <SvgIcon {...props}>
      <path d="M11 18c0 1.1-.9 2-2 2s-2-.9-2-2 .9-2 2-2 2 .9 2 2zm-2-8c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0-6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm6 4c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z" />
    </SvgIcon>
  );
}

// ---------------------------------------------------------------------------
// Campos del panel de propiedades
// ---------------------------------------------------------------------------

/** Número con tope: deja escribir libremente y al salir del campo ajusta al rango. */
function CampoNumero({ label, valor, min, max, paso = 1, entero = false, onCambio, disabled = false }) {
  const [texto, setTexto] = useState(String(valor));
  const [valorPrevio, setValorPrevio] = useState(valor);
  if (valor !== valorPrevio) {
    setValorPrevio(valor);
    if (Number.parseFloat(texto) !== valor) setTexto(String(valor));
  }

  const ajustar = (n) => {
    const acotado = Math.min(max, Math.max(min, n));
    return entero ? Math.round(acotado) : acotado;
  };

  return (
    <TextField
      type="number"
      size="small"
      label={label}
      value={texto}
      disabled={disabled}
      fullWidth
      onChange={(e) => {
        setTexto(e.target.value);
        const n = Number.parseFloat(e.target.value);
        if (Number.isFinite(n) && n >= min && n <= max && ajustar(n) !== valor) onCambio(ajustar(n));
      }}
      onBlur={() => {
        const n = Number.parseFloat(texto);
        const final = Number.isFinite(n) ? ajustar(n) : valor;
        setTexto(String(final));
        if (final !== valor) onCambio(final);
      }}
      slotProps={{ htmlInput: { min, max, step: paso } }}
    />
  );
}

/** Lista editable "uno por renglón" (campos, columnas, conceptos, firmantes). */
function CampoLista({ label, valores, onCambio }) {
  const [texto, setTexto] = useState(() => valores.join('\n'));
  return (
    <TextField
      label={label}
      multiline
      minRows={3}
      maxRows={10}
      size="small"
      fullWidth
      value={texto}
      helperText="Uno por renglón"
      onChange={(e) => {
        setTexto(e.target.value);
        onCambio(
          e.target.value
            .split('\n')
            .map((linea) => linea.trim())
            .filter(Boolean),
        );
      }}
    />
  );
}

/** Color `#rrggbb`; con `textoVacio` se puede dejar sin color ("Quitar"). */
function CampoColor({ label, valor, onCambio, textoVacio, disabled = false }) {
  return (
    <div className="fd-campo-color">
      <span className="fd-campo-color-etiqueta">{label}</span>
      <div className="fd-campo-color-fila">
        <input
          type="color"
          value={valor || '#ffffff'}
          onChange={(e) => onCambio(e.target.value)}
          aria-label={label}
          disabled={disabled}
        />
        <span className="fd-campo-color-valor">{valor || textoVacio}</span>
        {textoVacio && valor && (
          <Button size="small" onClick={() => onCambio('')} disabled={disabled} sx={{ ...SX_BOTON, minWidth: 0 }}>
            Quitar
          </Button>
        )}
      </div>
    </div>
  );
}

function PanelPropiedadesBloque({ bloque, onCambiar, onCambiarEstilo, onSeleccionTexto }) {
  const estilo = estiloDeBloque(bloque);
  const esSeparador = bloque.tipo === 'SEPARADOR';
  const registrar = (campo) => (e) => onSeleccionTexto(campo, e.target);

  return (
    <div className="fd-props">
      <h3 className="fd-panel-titulo">Propiedades · {ETIQUETAS_BLOQUE_FORMATO[bloque.tipo]}</h3>

      {bloqueTieneTitulo(bloque.tipo) && (
        <TextField
          label="Título"
          size="small"
          fullWidth
          value={bloque.titulo ?? ''}
          onChange={(e) => {
            onCambiar({ titulo: e.target.value });
            onSeleccionTexto('titulo', e.target);
          }}
          onSelect={registrar('titulo')}
          onFocus={registrar('titulo')}
        />
      )}

      {bloqueTieneTexto(bloque.tipo) && (
        <TextField
          label="Texto"
          size="small"
          fullWidth
          multiline
          minRows={4}
          maxRows={14}
          value={bloque.texto ?? ''}
          onChange={(e) => {
            onCambiar({ texto: e.target.value });
            onSeleccionTexto('texto', e.target);
          }}
          onSelect={registrar('texto')}
          onFocus={registrar('texto')}
        />
      )}

      {bloque.tipo === 'ENCABEZADO' && (
        <>
          <TextField
            label="Clave SGC"
            size="small"
            fullWidth
            value={bloque.claveSgc ?? ''}
            onChange={(e) => onCambiar({ claveSgc: e.target.value })}
          />
          <CampoLista
            label="Campos"
            valores={bloque.campos ?? [...CAMPOS_ENCABEZADO_DEFAULT]}
            onCambio={(campos) => onCambiar({ campos })}
          />
          <FormControlLabel
            control={
              <Switch
                size="small"
                checked={bloque.mostrarLogo !== false}
                onChange={(e) => onCambiar({ mostrarLogo: e.target.checked })}
              />
            }
            label="Mostrar logo oficial"
            slotProps={{ typography: { fontSize: '13px' } }}
          />
          <FormControlLabel
            control={
              <Switch
                size="small"
                checked={bloque.mostrarSello !== false}
                onChange={(e) => onCambiar({ mostrarSello: e.target.checked })}
              />
            }
            label="Mostrar sello confidencial"
            slotProps={{ typography: { fontSize: '13px' } }}
          />
        </>
      )}

      {bloque.tipo === 'DATOS_CLIENTE' && (
        <CampoLista
          label="Campos"
          valores={bloque.campos ?? [...CAMPOS_DATOS_CLIENTE_DEFAULT]}
          onCambio={(campos) => onCambiar({ campos })}
        />
      )}

      {bloque.tipo === 'TABLA_PARTIDAS' && (
        <>
          <CampoLista
            label="Columnas"
            valores={bloque.columnas ?? [...COLUMNAS_PARTIDAS_DEFAULT]}
            onCambio={(columnas) => onCambiar({ columnas })}
          />
          <CampoNumero
            label="Filas"
            valor={bloque.filas ?? FILAS_PARTIDAS_DEFAULT}
            min={LIMITES_FILAS_TABLA.min}
            max={LIMITES_FILAS_TABLA.max}
            entero
            onCambio={(filas) => onCambiar({ filas })}
          />
        </>
      )}

      {bloque.tipo === 'TOTALES' && (
        <CampoLista
          label="Conceptos"
          valores={bloque.conceptos ?? [...CONCEPTOS_TOTALES_DEFAULT]}
          onCambio={(conceptos) => onCambiar({ conceptos })}
        />
      )}

      {bloque.tipo === 'FIRMAS' && (
        <CampoLista
          label="Firmantes"
          valores={bloque.firmantes ?? [...FIRMANTES_DEFAULT]}
          onCambio={(firmantes) => onCambiar({ firmantes })}
        />
      )}

      <div className="fd-props-subtitulo">Estilo del bloque</div>

      {!esSeparador && (
        <>
          <CampoNumero
            label="Tamaño de fuente (px)"
            valor={estilo.tamanoFuente}
            min={LIMITES_TAMANO_FUENTE.min}
            max={LIMITES_TAMANO_FUENTE.max}
            entero
            onCambio={(tamanoFuente) => onCambiarEstilo({ tamanoFuente })}
          />
          <div>
            <span className="fd-campo-color-etiqueta">Alineación</span>
            <ToggleButtonGroup
              size="small"
              exclusive
              fullWidth
              value={estilo.alineacion}
              onChange={(_, alineacion) => alineacion && onCambiarEstilo({ alineacion })}
              aria-label="Alineación"
              className="formatos-modo-toggle"
            >
              <ToggleButton value="left">Izquierda</ToggleButton>
              <ToggleButton value="center">Centro</ToggleButton>
              <ToggleButton value="right">Derecha</ToggleButton>
            </ToggleButtonGroup>
          </div>
        </>
      )}

      <CampoColor
        label="Color de fondo"
        valor={estilo.colorFondo}
        textoVacio="Sin fondo"
        onCambio={(colorFondo) => onCambiarEstilo({ colorFondo })}
      />
      {!esSeparador && (
        <CampoColor
          label="Color de texto"
          valor={estilo.colorTexto}
          textoVacio="Color del formato"
          onCambio={(colorTexto) => onCambiarEstilo({ colorTexto })}
        />
      )}

      <div className="fd-props-grid">
        <CampoNumero
          label={esSeparador ? 'Grosor de línea (px)' : 'Borde (px)'}
          valor={estilo.bordeAncho}
          min={LIMITES_BORDE.min}
          max={LIMITES_BORDE.max}
          entero
          onCambio={(bordeAncho) => onCambiarEstilo({ bordeAncho })}
        />
        <CampoNumero
          label="Relleno (px)"
          valor={estilo.padding}
          min={LIMITES_PADDING.min}
          max={LIMITES_PADDING.max}
          entero
          onCambio={(padding) => onCambiarEstilo({ padding })}
        />
      </div>
      <CampoColor
        label={esSeparador ? 'Color de línea' : 'Color del borde'}
        valor={estilo.bordeColor}
        textoVacio={esSeparador ? 'Color secundario' : undefined}
        onCambio={(bordeColor) => onCambiarEstilo({ bordeColor })}
      />
    </div>
  );
}

function PanelEstiloGlobal({ pagina, onCambiar }) {
  const cambiarMargen = (lado, valor) => onCambiar({ margenesMm: { ...pagina.margenesMm, [lado]: valor } });
  const cambiarColor = (clave, valor) => onCambiar({ colores: { ...pagina.colores, [clave]: valor } });

  return (
    <div className="fd-props">
      <h3 className="fd-panel-titulo">Estilo del formato</h3>
      <TextField
        select
        size="small"
        label="Tamaño de hoja"
        value={pagina.tamano}
        onChange={(e) => onCambiar({ tamano: e.target.value })}
        fullWidth
      >
        {Object.entries(ETIQUETAS_TAMANO_HOJA).map(([valor, etiqueta]) => (
          <MenuItem key={valor} value={valor}>
            {etiqueta}
          </MenuItem>
        ))}
      </TextField>
      <CampoColor label="Color primario" valor={pagina.colores.primario} onCambio={(v) => cambiarColor('primario', v)} />
      <CampoColor
        label="Color secundario"
        valor={pagina.colores.secundario}
        onCambio={(v) => cambiarColor('secundario', v)}
      />
      <TextField
        select
        size="small"
        label="Tipografía"
        value={pagina.fuente}
        onChange={(e) => onCambiar({ fuente: e.target.value })}
        fullWidth
      >
        {FUENTES_FORMATO.map((fuente) => (
          <MenuItem key={fuente} value={fuente} sx={{ fontFamily: pilaFuenteFormato(fuente) }}>
            {fuente}
          </MenuItem>
        ))}
      </TextField>
      <span className="fd-campo-color-etiqueta">Márgenes (mm)</span>
      <div className="fd-props-grid">
        <CampoNumero
          label="Superior"
          valor={pagina.margenesMm.superior}
          min={0}
          max={MARGEN_MAXIMO_MM}
          paso={0.5}
          onCambio={(v) => cambiarMargen('superior', v)}
        />
        <CampoNumero
          label="Inferior"
          valor={pagina.margenesMm.inferior}
          min={0}
          max={MARGEN_MAXIMO_MM}
          paso={0.5}
          onCambio={(v) => cambiarMargen('inferior', v)}
        />
        <CampoNumero
          label="Izquierdo"
          valor={pagina.margenesMm.izquierdo}
          min={0}
          max={MARGEN_MAXIMO_MM}
          paso={0.5}
          onCambio={(v) => cambiarMargen('izquierdo', v)}
        />
        <CampoNumero
          label="Derecho"
          valor={pagina.margenesMm.derecho}
          min={0}
          max={MARGEN_MAXIMO_MM}
          paso={0.5}
          onCambio={(v) => cambiarMargen('derecho', v)}
        />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Diálogos
// ---------------------------------------------------------------------------

/** "Guardar nueva Rev.": motivo del cambio obligatorio; un formato nuevo pide además código y nombre. */
function DialogoGuardarRevision({ esNuevo, onCerrar, onGuardar }) {
  const [codigo, setCodigo] = useState('');
  const [nombre, setNombre] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [motivo, setMotivo] = useState('');
  const [errores, setErrores] = useState({});
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);

  const cerrar = () => {
    if (!guardando) onCerrar();
  };

  const handleGuardar = async (event) => {
    event.preventDefault();
    const nuevos = {};
    if (esNuevo && !codigo.trim()) nuevos.codigo = 'Indica el código del formato.';
    if (esNuevo && codigo.trim().length > 40) nuevos.codigo = 'El código no puede pasar de 40 caracteres.';
    if (esNuevo && !nombre.trim()) nuevos.nombre = 'Indica el nombre del formato.';
    if (!motivo.trim()) nuevos.motivo = 'Indica el motivo del cambio.';
    setErrores(nuevos);
    if (Object.keys(nuevos).length > 0) return;

    setError('');
    setGuardando(true);
    try {
      await onGuardar({ codigo, nombre, descripcion, motivoCambio: motivo });
    } catch (err) {
      setError(mensajeDe(err, 'No se pudo guardar la revisión.'));
      setGuardando(false);
    }
  };

  return (
    <Dialog open onClose={cerrar} maxWidth="sm" fullWidth>
      <form onSubmit={handleGuardar} noValidate>
        <DialogTitle sx={SX_TITULO_DIALOGO}>{esNuevo ? 'Guardar formato nuevo' : 'Guardar nueva Rev.'}</DialogTitle>
        <DialogContent>
          <p className="fd-dialogo-texto">
            {esNuevo
              ? 'El formato se crea como Rev. 1 en BORRADOR.'
              : 'Los cambios se guardan como una nueva Rev. en BORRADOR.'}
          </p>
          {esNuevo && (
            <>
              <TextField
                autoFocus
                fullWidth
                size="small"
                margin="dense"
                label="Código"
                value={codigo}
                onChange={(e) => setCodigo(e.target.value)}
                error={Boolean(errores.codigo)}
                helperText={errores.codigo || ' '}
                disabled={guardando}
                slotProps={{ htmlInput: { maxLength: 40 } }}
              />
              <TextField
                fullWidth
                size="small"
                margin="dense"
                label="Nombre"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                error={Boolean(errores.nombre)}
                helperText={errores.nombre || ' '}
                disabled={guardando}
                slotProps={{ htmlInput: { maxLength: 150 } }}
              />
              <TextField
                fullWidth
                size="small"
                margin="dense"
                label="Descripción"
                value={descripcion}
                onChange={(e) => setDescripcion(e.target.value)}
                multiline
                minRows={2}
                disabled={guardando}
              />
            </>
          )}
          <TextField
            autoFocus={!esNuevo}
            fullWidth
            size="small"
            margin="dense"
            label="Motivo del cambio"
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            error={Boolean(errores.motivo)}
            helperText={errores.motivo || ' '}
            multiline
            minRows={2}
            required
            disabled={guardando}
          />
          {error && (
            <Alert severity="error" sx={{ mt: 1 }}>
              {error}
            </Alert>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={cerrar} disabled={guardando} sx={{ ...SX_BOTON, color: '#64748b' }}>
            Cancelar
          </Button>
          <Button type="submit" variant="contained" disabled={guardando} sx={SX_BOTON}>
            {guardando ? 'Guardando…' : 'Guardar'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

/** "Enviar por correo": genera el PDF en memoria y lo manda con Gmail ligado a la cotización. */
function DialogoEnviarCorreo({ cotizacion, nombreArchivo, onCerrar, onEnviar }) {
  const [destinatario, setDestinatario] = useState('');
  const [asunto, setAsunto] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [errorDestinatario, setErrorDestinatario] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  const cerrar = () => {
    if (!enviando) onCerrar();
  };

  const handleEnviar = async (event) => {
    event.preventDefault();
    const errorCorreo = validarCorreoDestino(destinatario);
    setErrorDestinatario(errorCorreo ?? '');
    if (errorCorreo) return;
    setError('');
    setEnviando(true);
    try {
      await onEnviar({ destinatario, asunto, mensaje });
    } catch (err) {
      setError(mensajeDe(err, 'No se pudo enviar el correo.'));
      setEnviando(false);
    }
  };

  return (
    <Dialog open onClose={cerrar} maxWidth="sm" fullWidth>
      <form onSubmit={handleEnviar} noValidate>
        <DialogTitle sx={SX_TITULO_DIALOGO}>Enviar por correo</DialogTitle>
        <DialogContent>
          <p className="fd-dialogo-texto">
            Cotización <strong>{etiquetaCotizacionSheet(cotizacion)}</strong> · Adjunto: {nombreArchivo}
          </p>
          <TextField
            autoFocus
            fullWidth
            size="small"
            margin="dense"
            type="email"
            label="Destinatario"
            value={destinatario}
            onChange={(e) => {
              setDestinatario(e.target.value);
              if (errorDestinatario) setErrorDestinatario('');
            }}
            error={Boolean(errorDestinatario)}
            helperText={errorDestinatario || ' '}
            required
            disabled={enviando}
          />
          <TextField
            fullWidth
            size="small"
            margin="dense"
            label="Asunto"
            value={asunto}
            onChange={(e) => setAsunto(e.target.value)}
            helperText="Si lo dejas vacío se usa el asunto predeterminado."
            disabled={enviando}
          />
          <TextField
            fullWidth
            size="small"
            margin="dense"
            label="Mensaje"
            value={mensaje}
            onChange={(e) => setMensaje(e.target.value)}
            helperText="Si lo dejas vacío se usa el mensaje predeterminado."
            multiline
            minRows={3}
            disabled={enviando}
          />
          {error && (
            <Alert severity="error" sx={{ mt: 1 }}>
              {error}
            </Alert>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={cerrar} disabled={enviando} sx={{ ...SX_BOTON, color: '#64748b' }}>
            Cancelar
          </Button>
          <Button type="submit" variant="contained" disabled={enviando} sx={SX_BOTON}>
            {enviando ? 'Enviando…' : 'Enviar'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

/** Aprobar / Rechazar la Rev. vigente; al rechazar el comentario es obligatorio. */
function DialogoDictamen({ dictamen, revision, plantillaId, onCerrar, onDictaminada }) {
  const [comentario, setComentario] = useState('');
  const [errorComentario, setErrorComentario] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  const esRechazo = dictamen === 'RECHAZADO';

  const cerrar = () => {
    if (!enviando) onCerrar();
  };

  const handleConfirmar = async (event) => {
    event.preventDefault();
    if (esRechazo && !comentario.trim()) {
      setErrorComentario('Indica en el comentario el motivo del rechazo de la revisión.');
      return;
    }
    setError('');
    setEnviando(true);
    try {
      const resultado = await dictaminarRevisionFormato(plantillaId, revision.id, {
        estatusRevision: dictamen,
        comentarioRevision: comentario,
      });
      onDictaminada(resultado);
    } catch (err) {
      setError(mensajeDe(err, 'No se pudo dictaminar la revisión.'));
      setEnviando(false);
    }
  };

  return (
    <Dialog open onClose={cerrar} maxWidth="xs" fullWidth>
      <form onSubmit={handleConfirmar} noValidate>
        <DialogTitle sx={SX_TITULO_DIALOGO}>
          {esRechazo ? 'Rechazar' : 'Aprobar'} Rev. {revision.numeroRevision}
        </DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            fullWidth
            size="small"
            margin="dense"
            label="Comentario"
            value={comentario}
            onChange={(e) => {
              setComentario(e.target.value);
              if (errorComentario) setErrorComentario('');
            }}
            error={Boolean(errorComentario)}
            helperText={errorComentario || (esRechazo ? 'Obligatorio al rechazar.' : 'Opcional.')}
            multiline
            minRows={3}
            required={esRechazo}
            disabled={enviando}
          />
          {error && (
            <Alert severity="error" sx={{ mt: 1 }}>
              {error}
            </Alert>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={cerrar} disabled={enviando} sx={{ ...SX_BOTON, color: '#64748b' }}>
            Cancelar
          </Button>
          <Button
            type="submit"
            variant="contained"
            color={esRechazo ? 'error' : 'success'}
            disabled={enviando}
            sx={SX_BOTON}
          >
            {enviando ? 'Guardando…' : esRechazo ? 'Rechazar' : 'Aprobar'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

function EstatusChip({ estatus }) {
  return <span className={`fd-estatus fd-estatus--${estatus}`}>{estatus}</span>;
}

/**
 * Historial de revisiones: quién elaboró, quién revisó y el dictamen. Aprobar / Rechazar solo aparece
 * para Jefa de Ventas / Admin en la Rev. vigente sin dictamen; nadie dictamina una Rev. que elaboró.
 */
function HistorialRevisionesDrawer({ abierto, plantilla, usuarioId, puedeDictaminar, onCerrar, onDictaminada }) {
  const plantillaId = plantilla?.id ?? null;
  const revisiones = useConsultaServidor(
    (signal) => listarRevisionesFormato(plantillaId, signal),
    `revisiones-formato-${plantillaId}`,
    'No se pudo cargar el historial de revisiones',
    abierto && plantillaId !== null,
  );
  const [dictamen, setDictamen] = useState(null);

  const lista = revisiones.data ?? [];

  const handleDictaminada = (resultado) => {
    setDictamen(null);
    revisiones.recargar();
    onDictaminada(resultado);
  };

  return (
    <Drawer anchor="right" open={abierto} onClose={onCerrar}>
      <div className="fd-historial">
        <div className="fd-historial-cabecera">
          <h3>Historial de revisiones</h3>
          {plantilla && <span className="fd-historial-plantilla">{etiquetaPlantillaFormato(plantilla)}</span>}
        </div>

        {revisiones.error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {revisiones.error}
          </Alert>
        )}

        {revisiones.loading && lista.length === 0 ? (
          <div className="fd-historial-cargando">
            <CircularProgress size={26} />
          </div>
        ) : lista.length === 0 && !revisiones.error ? (
          <p className="fd-dialogo-texto">Sin revisiones registradas.</p>
        ) : (
          <ul className="fd-rev-lista">
            {lista.map((rev) => {
              const vigente = rev.numeroRevision === plantilla?.revisionActual;
              const dictaminable = puedeDictaminar && vigente && rev.estatusRevision === 'BORRADOR';
              const propia = usuarioId !== null && rev.elaboradoPorId === usuarioId;
              return (
                <li key={rev.id} className={vigente ? 'fd-rev fd-rev--vigente' : 'fd-rev'}>
                  <div className="fd-rev-cabecera">
                    <strong>Rev. {rev.numeroRevision}</strong>
                    <EstatusChip estatus={rev.estatusRevision} />
                    {vigente && <span className="fd-rev-vigente">Vigente</span>}
                  </div>
                  {rev.motivoCambio && <p className="fd-rev-motivo">{rev.motivoCambio}</p>}
                  <dl className="fd-rev-datos">
                    <dt>Elaboró</dt>
                    <dd>
                      {rev.elaboradoPorNombre || '—'}
                      {rev.createdAt && ` · ${formatearFechaHoraFormato(rev.createdAt)}`}
                    </dd>
                    <dt>Revisó</dt>
                    <dd>
                      {rev.revisadoPorNombre
                        ? `${rev.revisadoPorNombre}${rev.revisadoEn ? ` · ${formatearFechaHoraFormato(rev.revisadoEn)}` : ''}`
                        : 'Pendiente'}
                    </dd>
                    {rev.comentarioRevision && (
                      <>
                        <dt>Comentario</dt>
                        <dd>{rev.comentarioRevision}</dd>
                      </>
                    )}
                  </dl>
                  {dictaminable &&
                    (propia ? (
                      <p className="fd-rev-aviso">No puedes dictaminar una revisión que tú elaboraste.</p>
                    ) : (
                      <div className="fd-rev-acciones">
                        <Button
                          size="small"
                          variant="contained"
                          color="success"
                          onClick={() => setDictamen({ tipo: 'APROBADO', revision: rev })}
                          sx={SX_BOTON}
                        >
                          Aprobar
                        </Button>
                        <Button
                          size="small"
                          variant="outlined"
                          color="error"
                          onClick={() => setDictamen({ tipo: 'RECHAZADO', revision: rev })}
                          sx={SX_BOTON}
                        >
                          Rechazar
                        </Button>
                      </div>
                    ))}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {dictamen && plantillaId && (
        <DialogoDictamen
          dictamen={dictamen.tipo}
          revision={dictamen.revision}
          plantillaId={plantillaId}
          onCerrar={() => setDictamen(null)}
          onDictaminada={handleDictaminada}
        />
      )}
    </Drawer>
  );
}

// ---------------------------------------------------------------------------
// Diseñador
// ---------------------------------------------------------------------------

/**
 * Diseñador Visual de Formatos (constructor por bloques en hoja Carta o A4).
 * - Barra superior: plantilla / "Nuevo formato", Rev. y estatus, Editar diseño | Vista previa con datos,
 *   "Historial Rev.", "Guardar nueva Rev." (motivo obligatorio), "Exportar PDF" y "Enviar por correo".
 * - Izquierda: bloques para agregar y variables (`{{cliente}}`, `{{folio}}`…) para insertar o copiar.
 * - Centro: la hoja, con zoom (niveles fijos o "Ajustar al ancho" para pantallas chicas). Cada bloque
 *   se selecciona con clic, se sube/baja, se arrastra (drag & drop HTML5), se duplica o se elimina.
 * - "Exportar PDF" en "Editar diseño" saca el formato en blanco (sin `{{...}}`) para llenarlo a mano;
 *   en "Vista previa con datos" lo saca con los datos de muestra o de la cotización elegida.
 * - Derecha: propiedades del bloque seleccionado y estilo global del formato.
 * Los cambios viven en memoria hasta "Guardar nueva Rev.". `puedeDictaminar` (Jefa de Ventas / Admin)
 * habilita Aprobar / Rechazar en el historial; el backend vuelve a validar rol y candado propio.
 */
export default function FormatoCanvaEditor({ user, puedeDictaminar = false }) {
  const plantillas = useConsultaServidor(
    listarFormatosDiseno,
    'formatos-diseno',
    'No se pudieron cargar las plantillas de formatos',
  );
  const lista = useMemo(() => plantillas.data ?? [], [plantillas.data]);

  const [plantillaId, setPlantillaId] = useState(null);
  const [esNuevo, setEsNuevo] = useState(false);
  const [detalle, setDetalle] = useState(null);
  const [errorDetalle, setErrorDetalle] = useState(null);
  const [versionDetalle, setVersionDetalle] = useState(0);
  // Al recargar el detalle tras guardar o dictaminar se conservan los cambios que aún no se guardan
  const conservarEsquemaRef = useRef(false);

  const [esquema, setEsquema] = useState(esquemaFormatoVacio);
  const [esquemaBase, setEsquemaBase] = useState(() => serializarEsquemaFormato(esquemaFormatoVacio()));
  const [modo, setModo] = useState('EDITAR');
  const [seleccionadoId, setSeleccionadoId] = useState(null);
  const [cotizacionVista, setCotizacionVista] = useState(null);
  const busquedaCotizaciones = useBusquedaCotizacionesSheet(cotizacionVista);

  const [mensaje, setMensaje] = useState(null);
  const [accionPendiente, setAccionPendiente] = useState(null);
  const [dialogoGuardar, setDialogoGuardar] = useState(false);
  const [historialAbierto, setHistorialAbierto] = useState(false);
  const [dialogoCorreo, setDialogoCorreo] = useState(false);
  const [exportando, setExportando] = useState(false);
  const [arrastre, setArrastre] = useState(null);
  const [avisoVariable, setAvisoVariable] = useState('');
  const ultimoCampoTexto = useRef(null);
  const desplazarABloque = useRef(null);

  // Zoom del lienzo: el marco toma el tamaño escalado de la hoja para que el scroll sea correcto
  const [zoomElegido, setZoomElegido] = useState(1);
  const [anchoLienzo, setAnchoLienzo] = useState(0);
  const [altoHoja, setAltoHoja] = useState(0);
  const lienzoRef = useRef(null);
  const escalaRef = useRef(null);

  useLayoutEffect(() => {
    const lienzo = lienzoRef.current;
    const interior = escalaRef.current;
    if (!lienzo || !interior) return undefined;
    const medir = () => {
      const estilo = window.getComputedStyle(lienzo);
      const relleno = (Number.parseFloat(estilo.paddingLeft) || 0) + (Number.parseFloat(estilo.paddingRight) || 0);
      setAnchoLienzo(Math.max(0, lienzo.clientWidth - relleno));
      setAltoHoja(interior.offsetHeight);
    };
    medir();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observador = new ResizeObserver(medir);
    observador.observe(lienzo);
    observador.observe(interior);
    return () => observador.disconnect();
  }, []);

  // Sin plantillas (o sin servidor) se diseña un formato nuevo
  const modoNuevo = esNuevo || (!plantillas.loading && lista.length === 0);
  const idActivo = modoNuevo ? null : (plantillaId ?? lista[0]?.id ?? null);
  const detalleActual = detalle && detalle.id === idActivo ? detalle : null;
  const errorDetalleActual = errorDetalle && errorDetalle.id === idActivo ? errorDetalle.mensaje : '';
  const cargandoDetalle = idActivo !== null && !detalleActual && !errorDetalleActual;

  useEffect(() => {
    if (!idActivo) return undefined;
    const controller = new AbortController();
    let vigente = true;
    const conservar = conservarEsquemaRef.current;
    conservarEsquemaRef.current = false;
    obtenerFormatoDiseno(idActivo, controller.signal)
      .then((plantilla) => {
        if (!vigente) return;
        const cargado = parsearEsquemaFormato(plantilla.esquemaJson);
        setDetalle(plantilla);
        setErrorDetalle(null);
        setEsquemaBase(serializarEsquemaFormato(cargado));
        if (!conservar) {
          setEsquema(cargado);
          setSeleccionadoId(null);
        }
      })
      .catch((err) => {
        if (!vigente || esCancelacion(err)) return;
        setErrorDetalle({ id: idActivo, mensaje: mensajeDe(err, 'No se pudo cargar la plantilla.') });
      });
    return () => {
      vigente = false;
      controller.abort();
    };
  }, [idActivo, versionDetalle]);

  useEffect(() => {
    const id = desplazarABloque.current;
    if (!id) return;
    desplazarABloque.current = null;
    document.querySelector(`[data-bloque-id="${id}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [esquema.bloques]);

  const esquemaNormalizado = useMemo(() => normalizarEsquemaFormato(esquema), [esquema]);
  const sucio = useMemo(() => serializarEsquemaFormato(esquemaNormalizado) !== esquemaBase, [esquemaNormalizado, esquemaBase]);
  const datosVista = useMemo(
    () => (modo === 'VISTA' ? (cotizacionVista ? datosFormatoDeCotizacion(cotizacionVista) : datosMuestraFormato()) : null),
    [modo, cotizacionVista],
  );

  const bloques = esquema.bloques;
  const bloqueSeleccionado = modo === 'EDITAR' ? (bloques.find((b) => b.id === seleccionadoId) ?? null) : null;
  const codigoActual = detalleActual?.codigo ?? '';
  const usuarioId = user?.id !== undefined && user?.id !== null ? String(user.id) : null;
  const bloqueado = cargandoDetalle;
  const folioVista = modo === 'VISTA' ? cotizacionVista?.folio : null;
  const nombreArchivo = nombreArchivoPdfFormato(
    modoNuevo ? null : codigoActual,
    modoNuevo ? null : (detalleActual?.revisionActual ?? null),
    folioVista,
  );
  const tituloPdf = modoNuevo
    ? 'Formato nuevo'
    : `${codigoActual}${detalleActual ? ` Rev. ${detalleActual.revisionActual}` : ''}`;
  const puedeEnviar = modo === 'VISTA' && cotizacionVista !== null && bloques.length > 0 && !exportando;
  const anchoHojaPx = mmAPx(dimensionesHojaMm(esquema.pagina).ancho);
  const zoom = zoomElegido === 'AJUSTAR' ? zoomAjustadoAlAncho(anchoLienzo, anchoHojaPx) : zoomElegido;
  const zoomMenor = siguienteNivelZoom(zoom, -1);
  const zoomMayor = siguienteNivelZoom(zoom, 1);

  // ------------------------------------------------------------------ navegación

  const pedirDescartar = (accion) => {
    if (sucio) setAccionPendiente(() => accion);
    else accion();
  };

  const seleccionarPlantilla = (id) => {
    if (!id || id === idActivo) return;
    setEsNuevo(false);
    setPlantillaId(id);
    setMensaje(null);
    setSeleccionadoId(null);
  };

  const iniciarNuevo = () => {
    const vacio = esquemaFormatoVacio();
    setEsNuevo(true);
    setEsquema(vacio);
    setEsquemaBase(serializarEsquemaFormato(vacio));
    setSeleccionadoId(null);
    setMensaje(null);
  };

  const cambiarModo = (valor) => {
    if (!valor) return;
    setModo(valor);
    setArrastre(null);
  };

  // ------------------------------------------------------------------ bloques

  const actualizarBloques = (fn) => setEsquema((prev) => ({ ...prev, bloques: fn(prev.bloques) }));

  const actualizarBloque = (id, cambios) =>
    actualizarBloques((lista) => lista.map((b) => (b.id === id ? { ...b, ...cambios } : b)));

  const actualizarEstiloBloque = (id, cambios) =>
    actualizarBloques((lista) => lista.map((b) => (b.id === id ? { ...b, estilo: { ...(b.estilo ?? {}), ...cambios } } : b)));

  const actualizarPagina = (cambios) => setEsquema((prev) => ({ ...prev, pagina: { ...prev.pagina, ...cambios } }));

  const agregarBloque = (tipo) => {
    const nuevo = crearBloqueFormato(tipo, { claveSgc: codigoActual });
    desplazarABloque.current = nuevo.id;
    actualizarBloques((lista) => [...lista, nuevo]);
    setSeleccionadoId(nuevo.id);
  };

  const moverBloque = (id, direccion) =>
    actualizarBloques((lista) => {
      const i = lista.findIndex((b) => b.id === id);
      return moverBloqueFormato(lista, i, direccion < 0 ? i - 1 : i + 2);
    });

  const duplicarBloque = (id) => {
    const original = bloques.find((b) => b.id === id);
    if (!original) return;
    const copia = duplicarBloqueFormato(original);
    desplazarABloque.current = copia.id;
    actualizarBloques((lista) => {
      const i = lista.findIndex((b) => b.id === id);
      return [...lista.slice(0, i + 1), copia, ...lista.slice(i + 1)];
    });
    setSeleccionadoId(copia.id);
  };

  const eliminarBloque = (id) => {
    actualizarBloques((lista) => lista.filter((b) => b.id !== id));
    if (seleccionadoId === id) setSeleccionadoId(null);
  };

  // ------------------------------------------------------------------ drag & drop (HTML5)

  const handleDragStart = (event, id) => {
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', id);
    setArrastre({ id, destino: null });
  };

  const handleDragOver = (event, indice) => {
    if (!arrastre) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    const caja = event.currentTarget.getBoundingClientRect();
    const destino = event.clientY < caja.top + caja.height / 2 ? indice : indice + 1;
    if (arrastre.destino !== destino) setArrastre({ ...arrastre, destino });
  };

  const handleDrop = (event) => {
    event.preventDefault();
    if (arrastre && arrastre.destino !== null) {
      const { id, destino } = arrastre;
      actualizarBloques((lista) =>
        moverBloqueFormato(
          lista,
          lista.findIndex((b) => b.id === id),
          destino,
        ),
      );
    }
    setArrastre(null);
  };

  // ------------------------------------------------------------------ variables

  const registrarSeleccionTexto = (campo, elemento) => {
    if (!bloqueSeleccionado) return;
    const largo = elemento.value?.length ?? 0;
    ultimoCampoTexto.current = {
      bloqueId: bloqueSeleccionado.id,
      campo,
      inicio: elemento.selectionStart ?? largo,
      fin: elemento.selectionEnd ?? largo,
    };
  };

  const usarVariable = async (token) => {
    const bloque = bloqueSeleccionado;
    if (bloque) {
      const ultimo = ultimoCampoTexto.current?.bloqueId === bloque.id ? ultimoCampoTexto.current : null;
      const campo = ultimo ? ultimo.campo : bloqueTieneTexto(bloque.tipo) ? 'texto' : null;
      if (campo) {
        const actual = bloque[campo] ?? '';
        const inicio = ultimo?.campo === campo ? Math.min(ultimo.inicio, actual.length) : actual.length;
        const fin = ultimo?.campo === campo ? Math.min(Math.max(ultimo.fin, inicio), actual.length) : actual.length;
        actualizarBloque(bloque.id, { [campo]: `${actual.slice(0, inicio)}${token}${actual.slice(fin)}` });
        ultimoCampoTexto.current = { bloqueId: bloque.id, campo, inicio: inicio + token.length, fin: inicio + token.length };
        setAvisoVariable(`${token} insertada en ${campo === 'texto' ? 'el texto' : 'el título'} del bloque.`);
        return;
      }
    }
    try {
      await navigator.clipboard.writeText(token);
      setAvisoVariable(`${token} copiada al portapapeles.`);
    } catch {
      setAvisoVariable(`No se pudo copiar ${token}; escríbela tal cual en el texto.`);
    }
  };

  // ------------------------------------------------------------------ guardar / dictaminar

  const handleGuardar = async ({ codigo, nombre, descripcion, motivoCambio }) => {
    if (modoNuevo) {
      const creada = await crearFormatoDiseno({ codigo, nombre, descripcion, motivoCambio, esquema: esquemaNormalizado });
      conservarEsquemaRef.current = true;
      setDetalle(creada);
      setEsquemaBase(serializarEsquemaFormato(parsearEsquemaFormato(creada.esquemaJson)));
      setEsNuevo(false);
      setPlantillaId(creada.id);
      setMensaje({
        tipo: 'success',
        texto: `Formato ${creada.codigo} guardado como Rev. ${creada.revisionActual} (BORRADOR).`,
      });
    } else if (detalleActual) {
      const guardada = await guardarNuevaRevisionFormato(detalleActual.id, {
        codigo: detalleActual.codigo,
        motivoCambio,
        esquema: esquemaNormalizado,
      });
      setDetalle(guardada);
      setEsquemaBase(serializarEsquemaFormato(parsearEsquemaFormato(guardada.esquemaJson)));
      setMensaje({ tipo: 'success', texto: `Rev. ${guardada.revisionActual} guardada en BORRADOR.` });
    }
    plantillas.recargar();
    setDialogoGuardar(false);
  };

  const handleDictaminada = (revision) => {
    conservarEsquemaRef.current = sucio;
    setVersionDetalle((v) => v + 1);
    plantillas.recargar();
    setMensaje({
      tipo: 'success',
      texto:
        revision.estatusRevision === 'APROBADO'
          ? `Rev. ${revision.numeroRevision} aprobada.`
          : `Rev. ${revision.numeroRevision} rechazada.`,
    });
  };

  // ------------------------------------------------------------------ PDF y correo

  // En "Editar diseño" el PDF sale en blanco (sin `{{...}}`) para llenarlo a mano
  const generarPdf = () =>
    generarPdfFormatoDiseno(esquemaNormalizado, datosVista ?? datosEnBlancoFormato(), nombreArchivo, { titulo: tituloPdf });

  const handleExportarPdf = async () => {
    setExportando(true);
    setMensaje(null);
    try {
      descargarPdfFormato(await generarPdf());
    } catch (err) {
      setMensaje({ tipo: 'error', texto: mensajeDe(err, 'No se pudo generar el PDF.') });
    } finally {
      setExportando(false);
    }
  };

  const handleEnviarCorreo = async ({ destinatario, asunto, mensaje: cuerpo }) => {
    const pdf = await generarPdf();
    if (pdf.blob.size > MAX_PDF_FORMATO_BYTES) {
      throw new Error('El PDF excede el tamaño máximo permitido para el correo (10 MB).');
    }
    const resultado = await gmailService.enviarCotizacion(String(cotizacionVista.id), pdf.blob, pdf.filename, {
      destinatario,
      asunto,
      mensaje: cuerpo,
    });
    setDialogoCorreo(false);
    setMensaje({
      tipo: 'success',
      texto: resultado?.mensaje || `Formato enviado por correo a ${resultado?.destinatario || destinatario.trim()}.`,
    });
  };

  // ------------------------------------------------------------------ render

  const indiceArrastrado = arrastre ? bloques.findIndex((b) => b.id === arrastre.id) : -1;
  const destinoUtil =
    arrastre && arrastre.destino !== null && arrastre.destino !== indiceArrastrado && arrastre.destino !== indiceArrastrado + 1
      ? arrastre.destino
      : null;

  const renderBloqueEditable = (bloque, contenido) => {
    const indice = bloques.indexOf(bloque);
    const seleccionado = bloque.id === seleccionadoId;
    const clases = ['fd-envoltura'];
    if (seleccionado) clases.push('fd-envoltura--seleccionado');
    if (arrastre?.id === bloque.id) clases.push('fd-envoltura--arrastrando');
    if (destinoUtil === indice) clases.push('fd-envoltura--soltar-antes');
    if (destinoUtil === bloques.length && indice === bloques.length - 1) clases.push('fd-envoltura--soltar-despues');
    const etiqueta = ETIQUETAS_BLOQUE_FORMATO[bloque.tipo];

    return (
      <div
        data-bloque-id={bloque.id}
        className={clases.join(' ')}
        draggable={!bloqueado}
        onDragStart={(e) => handleDragStart(e, bloque.id)}
        onDragOver={(e) => handleDragOver(e, indice)}
        onDrop={handleDrop}
        onDragEnd={() => setArrastre(null)}
        onClick={(e) => {
          e.stopPropagation();
          setSeleccionadoId(bloque.id);
        }}
        title={seleccionado ? undefined : `${etiqueta}: clic para seleccionar, arrastra para reordenar`}
      >
        {seleccionado && (
          <div className="fd-bloque-barra" onClick={(e) => e.stopPropagation()}>
            <IconoArrastrar sx={{ fontSize: 16 }} aria-hidden="true" />
            <span className="fd-bloque-barra-nombre">{etiqueta}</span>
            <Tooltip title="Subir">
              <span>
                <IconButton size="small" aria-label="Subir bloque" onClick={() => moverBloque(bloque.id, -1)} disabled={indice === 0}>
                  <IconoSubir sx={{ fontSize: 16 }} />
                </IconButton>
              </span>
            </Tooltip>
            <Tooltip title="Bajar">
              <span>
                <IconButton
                  size="small"
                  aria-label="Bajar bloque"
                  onClick={() => moverBloque(bloque.id, 1)}
                  disabled={indice === bloques.length - 1}
                >
                  <IconoBajar sx={{ fontSize: 16 }} />
                </IconButton>
              </span>
            </Tooltip>
            <Tooltip title="Duplicar">
              <IconButton size="small" aria-label="Duplicar bloque" onClick={() => duplicarBloque(bloque.id)}>
                <IconoDuplicar sx={{ fontSize: 16 }} />
              </IconButton>
            </Tooltip>
            <Tooltip title="Eliminar">
              <IconButton size="small" aria-label="Eliminar bloque" onClick={() => eliminarBloque(bloque.id)}>
                <IconoEliminar sx={{ fontSize: 16 }} />
              </IconButton>
            </Tooltip>
          </div>
        )}
        {contenido}
      </div>
    );
  };

  // Recién creada, la plantilla aún no viene en la lista hasta que termina de recargarse
  const opcionesPlantilla =
    detalleActual && !lista.some((p) => p.id === detalleActual.id) ? [...lista, detalleActual] : lista;
  const estatusBadge = modoNuevo ? 'NUEVO' : (detalleActual?.estatus ?? null);
  const textoBadge = modoNuevo ? 'Nuevo · Sin guardar' : detalleActual ? `Rev. ${detalleActual.revisionActual}` : 'Rev. —';

  return (
    <div className="fd-editor">
      <div className="fd-barra">
        <div className="fd-barra-grupo">
          <TextField
            select
            size="small"
            label="Plantilla"
            value={modoNuevo ? '' : (idActivo ?? '')}
            onChange={(e) => pedirDescartar(() => seleccionarPlantilla(e.target.value))}
            className="fd-selector-plantilla"
            disabled={opcionesPlantilla.length === 0}
          >
            {opcionesPlantilla.map((p) => (
              <MenuItem key={p.id} value={p.id}>
                {etiquetaPlantillaFormato(p)}
              </MenuItem>
            ))}
          </TextField>
          <Button size="small" variant="outlined" onClick={() => pedirDescartar(iniciarNuevo)} sx={SX_BOTON}>
            Nuevo formato
          </Button>
          <span className="fd-badge-rev">
            {textoBadge}
            {estatusBadge && estatusBadge !== 'NUEVO' && <EstatusChip estatus={estatusBadge} />}
          </span>
          {sucio && <span className="fd-cambios-sin-guardar">Cambios sin guardar</span>}
        </div>

        <ToggleButtonGroup
          size="small"
          exclusive
          value={modo}
          onChange={(_, valor) => cambiarModo(valor)}
          aria-label="Modo del diseñador"
          className="formatos-modo-toggle"
        >
          <ToggleButton value="EDITAR">Editar diseño</ToggleButton>
          <ToggleButton value="VISTA">Vista previa con datos</ToggleButton>
        </ToggleButtonGroup>

        <div className="fd-barra-acciones">
          <Button
            size="small"
            variant="outlined"
            onClick={() => setHistorialAbierto(true)}
            disabled={modoNuevo || !detalleActual}
            sx={SX_BOTON}
          >
            Historial Rev.
          </Button>
          <Button
            size="small"
            variant="contained"
            onClick={() => setDialogoGuardar(true)}
            disabled={bloqueado || (!modoNuevo && (!sucio || !detalleActual))}
            sx={SX_BOTON}
          >
            Guardar nueva Rev.
          </Button>
          <Button
            size="small"
            variant="outlined"
            onClick={handleExportarPdf}
            disabled={exportando || bloqueado || bloques.length === 0}
            sx={SX_BOTON}
          >
            {exportando ? 'Generando PDF…' : 'Exportar PDF'}
          </Button>
          <Tooltip
            title={puedeEnviar ? '' : 'Elige una cotización en "Vista previa con datos" para enviar el PDF por correo.'}
          >
            <span>
              <Button
                size="small"
                variant="outlined"
                onClick={() => setDialogoCorreo(true)}
                disabled={!puedeEnviar}
                sx={SX_BOTON}
              >
                Enviar por correo
              </Button>
            </span>
          </Tooltip>
        </div>
      </div>

      {plantillas.error && (
        <Alert severity="warning" className="fd-alerta">
          {plantillas.error}
        </Alert>
      )}
      {errorDetalleActual && (
        <Alert severity="error" className="fd-alerta">
          {errorDetalleActual}
        </Alert>
      )}
      {mensaje && (
        <Alert severity={mensaje.tipo} className="fd-alerta" onClose={() => setMensaje(null)}>
          {mensaje.texto}
        </Alert>
      )}

      <div className="fd-estudio">
        <aside className="fd-panel" aria-label="Bloques y variables">
          <h3 className="fd-panel-titulo">Bloques</h3>
          <div className="fd-paleta">
            {TIPOS_BLOQUE_FORMATO.map((tipo) => (
              <Button
                key={tipo}
                size="small"
                variant="outlined"
                onClick={() => agregarBloque(tipo)}
                disabled={modo !== 'EDITAR' || bloqueado}
                sx={{ ...SX_BOTON, justifyContent: 'flex-start' }}
              >
                {ETIQUETAS_BLOQUE_FORMATO[tipo]}
              </Button>
            ))}
          </div>

          <h3 className="fd-panel-titulo">Variables</h3>
          <p className="fd-panel-ayuda">
            Clic para insertarla en el texto del bloque seleccionado; si no hay texto donde insertarla, se copia.
          </p>
          <div className="fd-variables">
            {VARIABLES_FORMATO.map((variable) => (
              <Tooltip key={variable.clave} title={variable.etiqueta}>
                <Chip
                  label={variable.token}
                  size="small"
                  variant="outlined"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => usarVariable(variable.token)}
                  className="fd-variable"
                />
              </Tooltip>
            ))}
          </div>
          {avisoVariable && (
            <div className="fd-aviso-variable" role="status">
              {avisoVariable}
            </div>
          )}
        </aside>

        <section className="fd-lienzo-columna" aria-label="Lienzo del formato">
          {modo === 'VISTA' && (
            <div className="fd-vista-datos">
              <Autocomplete
                {...busquedaCotizaciones}
                value={cotizacionVista}
                onChange={(_event, nueva) => setCotizacionVista(nueva ?? null)}
                filterOptions={(x) => x}
                getOptionLabel={etiquetaCotizacionSheet}
                getOptionKey={(option) => String(option.id)}
                isOptionEqualToValue={(a, b) => String(a.id) === String(b.id)}
                renderOption={(props, option) => {
                  const { key, ...liProps } = props;
                  const etiqueta = etiquetaCotizacionSheet(option);
                  const detalleOpcion = detalleCotizacionSheet(option);
                  return (
                    <li key={key} {...liProps}>
                      <div className="opcion-catalogo">
                        <div className="opcion-catalogo-linea1" title={etiqueta}>
                          <strong>{etiqueta}</strong>
                        </div>
                        <div className="opcion-catalogo-linea2" title={detalleOpcion}>
                          {detalleOpcion}
                        </div>
                      </div>
                    </li>
                  );
                }}
                autoHighlight
                size="small"
                className="fd-vista-selector"
                slotProps={SLOT_PROPS_AUTOCOMPLETE_CATALOGO}
                renderInput={(params) => (
                  <TextField {...params} label="Cotización" placeholder="Busca por folio, cliente o modelo" />
                )}
              />
              <span className="fd-vista-origen">
                {cotizacionVista
                  ? `Vista previa con los datos de ${cotizacionVista.folio || 'la cotización elegida'}.`
                  : 'Vista previa con datos de muestra. Elige una cotización para probar con datos reales.'}
              </span>
            </div>
          )}

          <div className="fd-zoom" role="group" aria-label="Zoom del lienzo">
            <Tooltip title="Alejar">
              <span>
                <IconButton
                  size="small"
                  aria-label="Alejar"
                  onClick={() => zoomMenor !== null && setZoomElegido(zoomMenor)}
                  disabled={zoomMenor === null}
                >
                  <IconoAlejar sx={{ fontSize: 20 }} />
                </IconButton>
              </span>
            </Tooltip>
            <TextField
              select
              size="small"
              label="Zoom"
              value={zoomElegido}
              onChange={(e) => setZoomElegido(e.target.value === 'AJUSTAR' ? 'AJUSTAR' : Number(e.target.value))}
              className="fd-zoom-selector"
              slotProps={{
                select: {
                  renderValue: (valor) =>
                    valor === 'AJUSTAR' ? `Ajustar al ancho (${etiquetaZoom(zoom)})` : etiquetaZoom(Number(valor)),
                },
              }}
            >
              <MenuItem value="AJUSTAR">Ajustar al ancho</MenuItem>
              {NIVELES_ZOOM_LIENZO.map((nivel) => (
                <MenuItem key={nivel} value={nivel}>
                  {etiquetaZoom(nivel)}
                </MenuItem>
              ))}
            </TextField>
            <Tooltip title="Acercar">
              <span>
                <IconButton
                  size="small"
                  aria-label="Acercar"
                  onClick={() => zoomMayor !== null && setZoomElegido(zoomMayor)}
                  disabled={zoomMayor === null}
                >
                  <IconoAcercar sx={{ fontSize: 20 }} />
                </IconButton>
              </span>
            </Tooltip>
          </div>

          <div className="fd-lienzo" ref={lienzoRef} onClick={() => setSeleccionadoId(null)}>
            {cargandoDetalle && (
              <div className="fd-lienzo-cargando">
                <CircularProgress size={30} />
              </div>
            )}
            <div
              className="fd-zoom-marco"
              style={{ width: `${anchoHojaPx * zoom}px`, height: altoHoja > 0 ? `${altoHoja * zoom}px` : undefined }}
            >
              <div
                className="fd-zoom-escala"
                ref={escalaRef}
                style={{ width: `${anchoHojaPx}px`, transform: zoom !== 1 ? `scale(${zoom})` : undefined }}
              >
                <FormatoDisenoHoja
                  esquema={esquema}
                  datos={datosVista}
                  modo={modo === 'EDITAR' ? 'edicion' : 'vista'}
                  renderBloque={modo === 'EDITAR' ? renderBloqueEditable : undefined}
                  onClickFondo={() => setSeleccionadoId(null)}
                />
              </div>
            </div>
            {bloques.length === 0 && !cargandoDetalle && (
              <div className="fd-lienzo-vacio">Agrega bloques desde el panel izquierdo para diseñar el formato.</div>
            )}
          </div>
        </section>

        <aside className="fd-panel" aria-label="Propiedades">
          {modo !== 'EDITAR' ? (
            <p className="fd-panel-ayuda">Cambia a «Editar diseño» para modificar los bloques y el estilo del formato.</p>
          ) : (
            <>
              {bloqueSeleccionado ? (
                <PanelPropiedadesBloque
                  key={bloqueSeleccionado.id}
                  bloque={bloqueSeleccionado}
                  onCambiar={(cambios) => actualizarBloque(bloqueSeleccionado.id, cambios)}
                  onCambiarEstilo={(cambios) => actualizarEstiloBloque(bloqueSeleccionado.id, cambios)}
                  onSeleccionTexto={registrarSeleccionTexto}
                />
              ) : (
                <p className="fd-panel-ayuda">Selecciona un bloque del lienzo para editar sus propiedades.</p>
              )}
              <div className="fd-props-separador" />
              <PanelEstiloGlobal pagina={esquema.pagina} onCambiar={actualizarPagina} />
            </>
          )}
        </aside>
      </div>

      <HistorialRevisionesDrawer
        abierto={historialAbierto}
        plantilla={detalleActual}
        usuarioId={usuarioId}
        puedeDictaminar={puedeDictaminar}
        onCerrar={() => setHistorialAbierto(false)}
        onDictaminada={handleDictaminada}
      />

      {dialogoGuardar && (
        <DialogoGuardarRevision esNuevo={modoNuevo} onCerrar={() => setDialogoGuardar(false)} onGuardar={handleGuardar} />
      )}

      {dialogoCorreo && cotizacionVista && (
        <DialogoEnviarCorreo
          cotizacion={cotizacionVista}
          nombreArchivo={nombreArchivo}
          onCerrar={() => setDialogoCorreo(false)}
          onEnviar={handleEnviarCorreo}
        />
      )}

      <Dialog open={accionPendiente !== null} onClose={() => setAccionPendiente(null)} maxWidth="xs" fullWidth>
        <DialogTitle sx={SX_TITULO_DIALOGO}>¿Descartar los cambios sin guardar?</DialogTitle>
        <DialogContent>
          <p className="fd-dialogo-texto">Los cambios del diseño que no guardaste como nueva Rev. se perderán.</p>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setAccionPendiente(null)} sx={{ ...SX_BOTON, color: '#64748b' }}>
            Cancelar
          </Button>
          <Button
            variant="contained"
            color="error"
            onClick={() => {
              const accion = accionPendiente;
              setAccionPendiente(null);
              accion?.();
            }}
            sx={SX_BOTON}
          >
            Descartar cambios
          </Button>
        </DialogActions>
      </Dialog>
    </div>
  );
}
