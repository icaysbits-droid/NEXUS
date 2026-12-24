import { useEffect, useRef, useState } from 'react';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import SvgIcon from '@mui/material/SvgIcon';
import Tooltip from '@mui/material/Tooltip';
import { useConsultaServidor } from '../../services/paginacionService';
import {
  desconectarGoogleCalendar,
  getEstadoGoogleCalendar,
  getUrlAutorizacionGoogle,
  leerResultadoCallbackGoogle,
  limpiarResultadoCallbackGoogle,
  mensajeResultadoCallbackGoogle,
} from '../../services/googleCalendarService';

function CalendarioGoogleIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 16 }}>
      <path d="M19 4h-1V2h-2v2H8V2H6v2H5c-1.11 0-1.99.9-1.99 2L3 20a2 2 0 0 0 2 2h14c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 16H5V10h14v10zM9 14H7v-2h2v2zm4 0h-2v-2h2v2zm4 0h-2v-2h2v2zm-8 4H7v-2h2v2zm4 0h-2v-2h2v2zm4 0h-2v-2h2v2z" />
    </SvgIcon>
  );
}

const SX_BOTON = {
  textTransform: 'none',
  fontWeight: 700,
  fontSize: '12px',
  borderRadius: '8px',
  whiteSpace: 'nowrap',
};

/**
 * Indicador compacto de Google Calendar (junto al selector Tabla | Calendario de Radar de clientes).
 * - Sin conexión: "Conectar Google Calendar" → pide la URL de OAuth2 al backend y redirige.
 * - Conectado: badge con el correo @icays.mx y "Desconectar".
 * - Al volver del OAuth2 (`?googleCalendar=conectado|error`) avisa con `onAviso(severidad, mensaje)`
 *   y limpia el parámetro de la URL.
 */
export default function GoogleCalendarConexion({ onAviso }) {
  const consulta = useConsultaServidor(
    getEstadoGoogleCalendar,
    'google-calendar-estado',
    'No se pudo consultar la conexión con Google Calendar',
  );
  const { recargar } = consulta;
  // 'CONECTANDO' | 'DESCONECTANDO' | null
  const [accion, setAccion] = useState(null);
  // Se lee una sola vez, al montar, antes de limpiar la URL
  const [resultadoCallback] = useState(() => leerResultadoCallbackGoogle());

  const onAvisoRef = useRef(onAviso);
  useEffect(() => {
    onAvisoRef.current = onAviso;
  });

  useEffect(() => {
    if (!resultadoCallback) return;
    limpiarResultadoCallbackGoogle();
    onAvisoRef.current?.(
      resultadoCallback.estado === 'conectado' ? 'success' : 'error',
      mensajeResultadoCallbackGoogle(resultadoCallback),
    );
  }, [resultadoCallback]);

  const conectar = async () => {
    setAccion('CONECTANDO');
    try {
      const url = await getUrlAutorizacionGoogle();
      // Se queda en "Conectando…" mientras el navegador va a Google
      window.location.assign(url);
    } catch (err) {
      setAccion(null);
      onAviso?.('error', err instanceof Error ? err.message : 'No se pudo iniciar la conexión con Google Calendar.');
    }
  };

  const desconectar = async () => {
    setAccion('DESCONECTANDO');
    try {
      await desconectarGoogleCalendar();
      onAviso?.('success', 'Google Calendar desconectado.');
      recargar();
    } catch (err) {
      onAviso?.('error', err instanceof Error ? err.message : 'No se pudo desconectar Google Calendar.');
    } finally {
      setAccion(null);
    }
  };

  const estado = consulta.data;

  if (!estado) {
    if (consulta.error) {
      return (
        <Tooltip title={consulta.error} arrow>
          <span className="crm-gcal crm-gcal--no-disponible" tabIndex={0}>
            <CalendarioGoogleIcon />
            Google Calendar no disponible
          </span>
        </Tooltip>
      );
    }
    return (
      <span className="crm-gcal crm-gcal--cargando" aria-live="polite">
        <CircularProgress size={12} />
        Google Calendar…
      </span>
    );
  }

  if (!estado.conectado) {
    return (
      <Button
        size="small"
        variant="outlined"
        startIcon={accion === 'CONECTANDO' ? <CircularProgress size={14} /> : <CalendarioGoogleIcon />}
        onClick={() => void conectar()}
        disabled={accion !== null}
        sx={SX_BOTON}
      >
        {accion === 'CONECTANDO' ? 'Conectando…' : 'Conectar Google Calendar'}
      </Button>
    );
  }

  return (
    <div className="crm-gcal-grupo" role="group" aria-label="Google Calendar">
      <span className="crm-gcal crm-gcal--conectado" title="Cuenta de Google Calendar conectada">
        <span className="crm-gcal-punto" aria-hidden="true" />
        Google Calendar · <strong>{estado.email || 'cuenta conectada'}</strong>
      </span>
      <Button
        size="small"
        variant="text"
        onClick={() => void desconectar()}
        disabled={accion !== null}
        sx={{ ...SX_BOTON, color: '#b91c1c', minWidth: 0, px: 1 }}
      >
        {accion === 'DESCONECTANDO' ? 'Desconectando…' : 'Desconectar'}
      </Button>
    </div>
  );
}
