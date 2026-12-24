import { lazy, useState } from 'react';
import Alert from '@mui/material/Alert';
import Autocomplete from '@mui/material/Autocomplete';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import MenuItem from '@mui/material/MenuItem';
import SvgIcon from '@mui/material/SvgIcon';
import TextField from '@mui/material/TextField';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import EjecutivaNav from './EjecutivaNav';
import CargaDiferida from '../comun/CargaDiferida';
import { useConsultaServidor } from '../../services/paginacionService';
import { getEstadoGoogleCalendar } from '../../services/googleCalendarService';
import { SLOT_PROPS_AUTOCOMPLETE_CATALOGO } from '../../services/catalogoBusquedaService';
import {
  ALCANCE_SHEET_DEFAULT,
  ETIQUETAS_ALCANCE_SHEET,
  MENSAJE_COLABORATIVO_SIN_PERMISO,
  aplicarPlantillaFormato,
  cargarCotizacionEnSheet,
  configuracionDeAlcance,
  crearSheetFormato,
  detalleCotizacionSheet,
  etiquetaCotizacionSheet,
  etiquetaFormatoSheet,
  listarFormatosSheets,
  useBusquedaCotizacionesSheet,
  validarUrlOIdSheet,
  vincularSheetFormato,
} from '../../services/googleSheetsService';
import '../../css/FormatosSheets.css';

/** Formato que tiene plantilla visual y carga de cotizaciones en Google Sheets. */
const CODIGO_PLANTILLA_VEF04 = 'VEF-04';

// El diseñador se descarga solo al abrir "Diseñador Visual" (F19)
const FormatoCanvaEditor = lazy(() => import('./FormatoCanvaEditor'));

function HojaCalculoIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 20 }}>
      <rect x="3" y="3" width="18" height="18" rx="2" fill="none" stroke="currentColor" strokeWidth="2" />
      <line x1="3" y1="9" x2="21" y2="9" stroke="currentColor" strokeWidth="2" />
      <line x1="3" y1="15" x2="21" y2="15" stroke="currentColor" strokeWidth="2" />
      <line x1="9" y1="9" x2="9" y2="21" stroke="currentColor" strokeWidth="2" />
    </SvgIcon>
  );
}

const SX_BOTON = {
  textTransform: 'none',
  fontWeight: 700,
  fontSize: '13px',
  borderRadius: '8px',
};

const SX_BOTON_BARRA = {
  ...SX_BOTON,
  fontSize: '12px',
  whiteSpace: 'nowrap',
};

function mensajeDe(err, porDefecto) {
  return err instanceof Error && err.message ? err.message : porDefecto;
}

/**
 * Diálogo "Cargar cotización": busca en el servidor, avisa que se reemplaza el contenido y vuelca la
 * cotización elegida en la plantilla. El estado vive aquí, así que se reinicia cada vez que se abre.
 */
function DialogoCargarCotizacion({ codigo, alcance, onCerrar, onCargada }) {
  const [cotizacion, setCotizacion] = useState(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');
  const busqueda = useBusquedaCotizacionesSheet(cotizacion);

  const cerrar = () => {
    if (!cargando) onCerrar();
  };

  const handleCargar = async (event) => {
    event.preventDefault();
    if (!cotizacion) return;
    setError('');
    setCargando(true);
    const resultado = await cargarCotizacionEnSheet(codigo, alcance, String(cotizacion.id));
    setCargando(false);
    if (resultado.ok) {
      onCargada(cotizacion);
    } else {
      setError(resultado.mensaje || 'No se pudo cargar la cotización en Google Sheets.');
    }
  };

  return (
    <Dialog open onClose={cerrar} maxWidth="sm" fullWidth>
      <form onSubmit={handleCargar} noValidate>
        <DialogTitle sx={{ fontWeight: 800, color: '#082548', fontSize: '18px' }}>Cargar cotización</DialogTitle>
        <DialogContent>
          <Alert severity="warning" sx={{ mb: 2 }}>
            Se reemplazará el contenido actual de la hoja con los datos de la cotización.
          </Alert>
          <Autocomplete
            {...busqueda}
            value={cotizacion}
            onChange={(_event, nueva) => {
              setCotizacion(nueva ?? null);
              if (error) setError('');
            }}
            filterOptions={(x) => x}
            getOptionLabel={etiquetaCotizacionSheet}
            getOptionKey={(option) => String(option.id)}
            isOptionEqualToValue={(a, b) => String(a.id) === String(b.id)}
            renderOption={(props, option) => {
              const { key, ...liProps } = props;
              const etiqueta = etiquetaCotizacionSheet(option);
              const detalle = detalleCotizacionSheet(option);
              return (
                <li key={key} {...liProps}>
                  <div className="opcion-catalogo">
                    <div className="opcion-catalogo-linea1" title={etiqueta}>
                      <strong>{etiqueta}</strong>
                    </div>
                    <div className="opcion-catalogo-linea2" title={detalle}>
                      {detalle}
                    </div>
                  </div>
                </li>
              );
            }}
            autoHighlight
            fullWidth
            size="small"
            disabled={cargando}
            slotProps={SLOT_PROPS_AUTOCOMPLETE_CATALOGO}
            renderInput={(params) => (
              <TextField
                {...params}
                autoFocus
                margin="dense"
                label="Cotización"
                placeholder="Busca por folio, cliente o modelo"
              />
            )}
          />
          {error && (
            <Alert severity="error" sx={{ mt: 2 }}>
              {error}
            </Alert>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={cerrar} disabled={cargando} sx={{ ...SX_BOTON, color: '#64748b' }}>
            Cancelar
          </Button>
          <Button type="submit" variant="contained" disabled={cargando || !cotizacion} sx={SX_BOTON}>
            {cargando ? 'Cargando…' : 'Cargar'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

/**
 * Formatos con Google Sheets embebido (por ahora solo VEF-04).
 * - Modo Colaborativo (Equipo): una hoja para todas. Modo Individual (Mi hoja): la hoja propia.
 * - Con hoja vinculada: editor embebido + "Cambiar hoja (pegar URL)" y "Abrir en pestaña de Google Sheets".
 * - Sin hoja: "Crear Google Sheet nuevo" y "Vincular Google Sheet existente".
 * - Sin cuenta @icays.mx conectada: aviso para conectarla en Radar de clientes; crear, vincular y
 *   cambiar hoja quedan deshabilitados (la hoja embebida usa la sesión de Google del navegador).
 * - Crear o reemplazar la hoja COLABORATIVA es solo de Jefa de Ventas / Administración
 *   (`puedeGestionarColaborativo`); la Ejecutiva la ve y edita, y maneja libremente su hoja Individual.
 * - Si Google Workspace no dejó compartir la hoja COLABORATIVA con @icays.mx, se muestra la advertencia del servidor.
 * - VEF-04 con hoja vinculada: "Aplicar plantilla VEF-04" (siempre con confirmación, porque reemplaza la
 *   primera pestaña) y "Cargar cotización"; ambos con el mismo permiso que cambiar hoja (`puedeGestionar`)
 *   y al terminar recargan el editor embebido.
 * - Selector "Google Sheets | Diseñador Visual": el Diseñador Visual (`FormatoCanvaEditor`) lo abren
 *   Ejecutivas y Jefa de Ventas; aprobar / rechazar revisiones queda para `puedeGestionarColaborativo`
 *   (Jefa de Ventas / Administración). Una vez abierto se mantiene montado, para no perder el diseño
 *   sin guardar al volver a Google Sheets.
 */
export default function FormatosSheets({
  user,
  onLogout,
  activeTab,
  setActiveTab,
  embedded = false,
  puedeGestionarColaborativo = false,
}) {
  const formatos = useConsultaServidor(listarFormatosSheets, 'formatos-sheets', 'No se pudieron cargar los formatos');
  const estadoGoogle = useConsultaServidor(
    getEstadoGoogleCalendar,
    'google-calendar-estado',
    'No se pudo consultar la conexión con Google Calendar',
  );

  // 'SHEETS' | 'DISENADOR'
  const [vista, setVista] = useState('SHEETS');
  const [disenadorAbierto, setDisenadorAbierto] = useState(false);
  const [codigoSeleccionado, setCodigoSeleccionado] = useState(null);
  const [alcance, setAlcance] = useState(ALCANCE_SHEET_DEFAULT);
  const [creando, setCreando] = useState(false);
  const [errorAccion, setErrorAccion] = useState('');
  // Advertencia del servidor al crear la hoja COLABORATIVA sin poder compartirla con el dominio
  const [advertencia, setAdvertencia] = useState('');
  // 'VINCULAR' | 'CAMBIAR' | null
  const [dialogo, setDialogo] = useState(null);
  const [urlOId, setUrlOId] = useState('');
  const [errorUrl, setErrorUrl] = useState('');
  const [vinculando, setVinculando] = useState(false);
  // Plantilla VEF-04: confirmación antes de reemplazar la primera pestaña
  const [confirmarPlantilla, setConfirmarPlantilla] = useState(false);
  const [aplicandoPlantilla, setAplicandoPlantilla] = useState(false);
  const [errorPlantilla, setErrorPlantilla] = useState('');
  const [dialogoCarga, setDialogoCarga] = useState(false);
  // Confirmación verde tras cargar una cotización
  const [exito, setExito] = useState('');
  // Cambia para volver a montar el iframe y ver los cambios hechos desde el servidor
  const [versionVisor, setVersionVisor] = useState(0);

  const lista = formatos.data ?? [];
  const formato = lista.find((f) => f.codigo === codigoSeleccionado) ?? lista[0] ?? null;
  const config = formato ? configuracionDeAlcance(formato, alcance) : null;
  const etiquetaFormato = formato ? etiquetaFormatoSheet(formato) : '';
  const etiquetaAlcance = ETIQUETAS_ALCANCE_SHEET[alcance];

  const sinCuenta = estadoGoogle.data?.conectado === false;
  // Crear, vincular y cambiar hoja requieren la cuenta conectada y que no haya otra operación en curso
  const accionesBloqueadas =
    sinCuenta || estadoGoogle.loading || formatos.loading || creando || vinculando || aplicandoPlantilla;
  // La Ejecutiva no crea ni reemplaza la hoja COLABORATIVA (el servidor respondería 403)
  const puedeGestionar = alcance === 'INDIVIDUAL' || puedeGestionarColaborativo;
  const tienePlantillaVef04 = formato?.codigo === CODIGO_PLANTILLA_VEF04;

  const cambiarVista = (valor) => {
    if (!valor) return;
    setVista(valor);
    if (valor === 'DISENADOR') setDisenadorAbierto(true);
  };

  const cambiarFormato = (codigo) => {
    setCodigoSeleccionado(codigo);
    setErrorAccion('');
    setAdvertencia('');
    setExito('');
  };

  const cambiarAlcance = (valor) => {
    if (!valor) return;
    setAlcance(valor);
    setErrorAccion('');
    setAdvertencia('');
    setExito('');
  };

  const abrirConfirmarPlantilla = () => {
    setErrorPlantilla('');
    setConfirmarPlantilla(true);
  };

  const cerrarConfirmarPlantilla = () => {
    if (!aplicandoPlantilla) setConfirmarPlantilla(false);
  };

  const handleAplicarPlantilla = async () => {
    if (!formato) return;
    setErrorPlantilla('');
    setAplicandoPlantilla(true);
    try {
      await aplicarPlantillaFormato(formato.codigo, alcance);
      setConfirmarPlantilla(false);
      setErrorAccion('');
      setExito('');
      setVersionVisor((v) => v + 1);
    } catch (err) {
      setErrorPlantilla(mensajeDe(err, 'No se pudo aplicar la plantilla.'));
    } finally {
      setAplicandoPlantilla(false);
    }
  };

  const abrirDialogoCarga = () => {
    setExito('');
    setDialogoCarga(true);
  };

  const handleCotizacionCargada = (cotizacion) => {
    setDialogoCarga(false);
    setErrorAccion('');
    const folio = cotizacion.folio?.trim();
    setExito(folio ? `Cotización ${folio} cargada en Google Sheets.` : 'Cotización cargada en Google Sheets.');
    setVersionVisor((v) => v + 1);
  };

  const handleCrear = async () => {
    if (!formato) return;
    setErrorAccion('');
    setAdvertencia('');
    setCreando(true);
    try {
      const resultado = await crearSheetFormato(formato.codigo, alcance);
      if (resultado.advertencia) setAdvertencia(resultado.advertencia);
      formatos.recargar();
    } catch (err) {
      setErrorAccion(mensajeDe(err, 'No se pudo crear el Google Sheet.'));
    } finally {
      setCreando(false);
    }
  };

  const abrirDialogo = (tipo) => {
    setUrlOId('');
    setErrorUrl('');
    setDialogo(tipo);
  };

  const cerrarDialogo = () => {
    if (!vinculando) setDialogo(null);
  };

  const handleVincular = async (event) => {
    event.preventDefault();
    if (!formato) return;
    const error = validarUrlOIdSheet(urlOId);
    if (error) {
      setErrorUrl(error);
      return;
    }
    setErrorUrl('');
    setVinculando(true);
    try {
      await vincularSheetFormato(formato.codigo, { alcance, spreadsheetUrlOId: urlOId });
      setDialogo(null);
      setErrorAccion('');
      formatos.recargar();
    } catch (err) {
      setErrorUrl(mensajeDe(err, 'No se pudo vincular el Google Sheet.'));
    } finally {
      setVinculando(false);
    }
  };

  const contenido = (
    <div className="cotizaciones-container formatos-sheets">
      <header className="cotizaciones-header">
        <div className="cotizaciones-titulo">
          <div className="formatos-sheets-titulo">
            <span className="formatos-sheets-titulo-icono">
              <HojaCalculoIcon />
            </span>
            <h2>Formatos</h2>
            <ToggleButtonGroup
              size="small"
              exclusive
              value={vista}
              onChange={(_, valor) => cambiarVista(valor)}
              aria-label="Vista de Formatos"
              className="formatos-modo-toggle formatos-vista-toggle"
            >
              <ToggleButton value="SHEETS">Google Sheets</ToggleButton>
              <ToggleButton value="DISENADOR">Diseñador Visual</ToggleButton>
            </ToggleButtonGroup>
          </div>
        </div>

        {vista === 'SHEETS' && formato && (
          <div className="formatos-sheets-controles">
            <TextField
              select
              size="small"
              label="Formato"
              value={formato.codigo}
              onChange={(e) => cambiarFormato(e.target.value)}
              className="formatos-sheets-selector"
            >
              {lista.map((f) => (
                <MenuItem key={f.codigo} value={f.codigo}>
                  {etiquetaFormatoSheet(f)}
                </MenuItem>
              ))}
            </TextField>

            <ToggleButtonGroup
              size="small"
              exclusive
              value={alcance}
              onChange={(_, valor) => cambiarAlcance(valor)}
              aria-label="Modo del formato"
              className="formatos-modo-toggle"
            >
              <ToggleButton value="COLABORATIVO">{ETIQUETAS_ALCANCE_SHEET.COLABORATIVO}</ToggleButton>
              <ToggleButton value="INDIVIDUAL">{ETIQUETAS_ALCANCE_SHEET.INDIVIDUAL}</ToggleButton>
            </ToggleButtonGroup>
          </div>
        )}
      </header>

      {vista === 'SHEETS' && (
        <>
          {sinCuenta && (
            <Alert severity="warning" className="formatos-sheets-alerta">
              Tu cuenta @icays.mx no está conectada. Conéctala en <strong>Radar de clientes</strong> para crear o vincular
              Google Sheets.
            </Alert>
          )}

          {estadoGoogle.error && !estadoGoogle.data && (
            <Alert severity="warning" className="formatos-sheets-alerta">
              {estadoGoogle.error}
            </Alert>
          )}

          {errorAccion && (
            <Alert severity="error" className="formatos-sheets-alerta" onClose={() => setErrorAccion('')}>
              {errorAccion}
            </Alert>
          )}

          {advertencia && (
            <Alert severity="warning" className="formatos-sheets-alerta" onClose={() => setAdvertencia('')}>
              {advertencia}
            </Alert>
          )}

          {exito && (
            <Alert severity="success" className="formatos-sheets-alerta" onClose={() => setExito('')}>
              {exito}
            </Alert>
          )}

          {formatos.data === null ? (
            formatos.error ? (
              <Alert severity="error" className="formatos-sheets-alerta">
                {formatos.error}
              </Alert>
            ) : (
              <div className="formatos-sheets-cargando">
                <CircularProgress size={28} />
              </div>
            )
          ) : !formato ? (
            <Alert severity="info" className="formatos-sheets-alerta">
              No hay formatos disponibles.
            </Alert>
          ) : config.vinculado ? (
            <section className="formatos-sheets-visor">
              <div className="formatos-sheets-barra">
                {puedeGestionar && (
                  <Button
                    size="small"
                    variant="outlined"
                    onClick={() => abrirDialogo('CAMBIAR')}
                    disabled={accionesBloqueadas}
                    sx={SX_BOTON_BARRA}
                  >
                    Cambiar hoja (pegar URL)
                  </Button>
                )}
                {puedeGestionar && tienePlantillaVef04 && (
                  <>
                    <Button
                      size="small"
                      variant="outlined"
                      onClick={abrirConfirmarPlantilla}
                      disabled={accionesBloqueadas}
                      sx={SX_BOTON_BARRA}
                    >
                      Aplicar plantilla VEF-04
                    </Button>
                    <Button
                      size="small"
                      variant="outlined"
                      onClick={abrirDialogoCarga}
                      disabled={accionesBloqueadas}
                      sx={SX_BOTON_BARRA}
                    >
                      Cargar cotización
                    </Button>
                  </>
                )}
                {config.spreadsheetUrl && (
                  <Button
                    size="small"
                    variant="text"
                    component="a"
                    href={config.spreadsheetUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    sx={SX_BOTON_BARRA}
                  >
                    Abrir en pestaña de Google Sheets
                  </Button>
                )}
              </div>
              <iframe
                key={`${config.spreadsheetId}-${versionVisor}`}
                className="formatos-sheets-iframe"
                src={config.embedEditUrl}
                title={`${etiquetaFormato} · ${etiquetaAlcance}`}
              />
            </section>
          ) : (
            <section className="formatos-sheets-vacio">
              {!puedeGestionar ? (
                <p>{MENSAJE_COLABORATIVO_SIN_PERMISO}</p>
              ) : (
                <>
                  <p>
                    {etiquetaFormato} · {etiquetaAlcance}: aún no tiene un Google Sheet vinculado.
                  </p>
                  <div className="formatos-sheets-vacio-acciones">
                    <Button variant="contained" onClick={handleCrear} disabled={accionesBloqueadas} sx={SX_BOTON}>
                      {creando ? 'Creando…' : 'Crear Google Sheet nuevo'}
                    </Button>
                    <Button
                      variant="outlined"
                      onClick={() => abrirDialogo('VINCULAR')}
                      disabled={accionesBloqueadas}
                      sx={SX_BOTON}
                    >
                      Vincular Google Sheet existente
                    </Button>
                  </div>
                </>
              )}
            </section>
          )}
        </>
      )}

      {disenadorAbierto && (
        <div className="formatos-disenador" hidden={vista !== 'DISENADOR'}>
          <CargaDiferida resetKey="formatos-disenador">
            <FormatoCanvaEditor user={user} puedeDictaminar={puedeGestionarColaborativo} />
          </CargaDiferida>
        </div>
      )}

      <Dialog open={dialogo !== null} onClose={cerrarDialogo} maxWidth="sm" fullWidth>
        <form onSubmit={handleVincular} noValidate>
          <DialogTitle sx={{ fontWeight: 800, color: '#082548', fontSize: '18px' }}>
            {dialogo === 'CAMBIAR' ? 'Cambiar hoja (pegar URL)' : 'Vincular Google Sheet existente'}
          </DialogTitle>
          <DialogContent>
            <TextField
              autoFocus
              fullWidth
              size="small"
              margin="dense"
              label="URL o ID de Google Sheets"
              value={urlOId}
              onChange={(e) => {
                setUrlOId(e.target.value);
                if (errorUrl) setErrorUrl('');
              }}
              error={Boolean(errorUrl)}
              helperText={errorUrl || ' '}
              disabled={vinculando}
            />
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={cerrarDialogo} disabled={vinculando} sx={{ ...SX_BOTON, color: '#64748b' }}>
              Cancelar
            </Button>
            <Button type="submit" variant="contained" disabled={vinculando} sx={SX_BOTON}>
              {vinculando ? 'Vinculando…' : 'Vincular'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      <Dialog open={confirmarPlantilla} onClose={cerrarConfirmarPlantilla} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 800, color: '#082548', fontSize: '18px' }}>¿Aplicar plantilla VEF-04?</DialogTitle>
        <DialogContent>
          <p style={{ margin: 0, fontSize: '14px', color: '#334155' }}>
            Se reemplazará el contenido actual de la primera pestaña de la hoja.
          </p>
          {errorPlantilla && (
            <Alert severity="error" sx={{ mt: 2 }}>
              {errorPlantilla}
            </Alert>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={cerrarConfirmarPlantilla} disabled={aplicandoPlantilla} sx={{ ...SX_BOTON, color: '#64748b' }}>
            Cancelar
          </Button>
          <Button variant="contained" onClick={handleAplicarPlantilla} disabled={aplicandoPlantilla} sx={SX_BOTON}>
            {aplicandoPlantilla ? 'Aplicando…' : 'Aplicar plantilla'}
          </Button>
        </DialogActions>
      </Dialog>

      {dialogoCarga && formato && (
        <DialogoCargarCotizacion
          codigo={formato.codigo}
          alcance={alcance}
          onCerrar={() => setDialogoCarga(false)}
          onCargada={handleCotizacionCargada}
        />
      )}
    </div>
  );

  if (embedded) {
    return contenido;
  }

  return (
    <div className="ejecutiva-layout">
      <EjecutivaNav activeTab={activeTab} setActiveTab={setActiveTab} user={user} onLogout={onLogout} />
      <main className="ejecutiva-main">{contenido}</main>
    </div>
  );
}
