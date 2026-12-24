import { Component, Suspense } from 'react';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';

const estiloCentrado = (pantallaCompleta) => ({
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '12px',
  width: '100%',
  minHeight: pantallaCompleta ? '100vh' : '320px',
  padding: '24px',
  boxSizing: 'border-box',
  textAlign: 'center',
});

/** Loader centrado y discreto mientras llega el código de una pantalla o pestaña. */
export function CargandoSeccion({ pantallaCompleta = false }) {
  return (
    <div role="status" aria-label="Cargando sección" style={estiloCentrado(pantallaCompleta)}>
      <CircularProgress size={34} thickness={4} sx={{ color: '#0f2a4a' }} />
    </div>
  );
}

/**
 * Si el código de la sección no se pudo descargar (red caída o versión nueva publicada
 * mientras la sesión seguía abierta), muestra un aviso con "Recargar" en lugar de dejar
 * la pantalla en blanco. `React.lazy` guarda el fallo, por eso se recarga la página.
 */
class LimiteErrorCarga extends Component {
  constructor(props) {
    super(props);
    this.state = { fallo: false, resetKey: props.resetKey };
  }

  static getDerivedStateFromError() {
    return { fallo: true };
  }

  // Al cambiar de pestaña se limpia el aviso y se intenta mostrar la nueva sección
  static getDerivedStateFromProps(props, state) {
    return props.resetKey !== state.resetKey ? { fallo: false, resetKey: props.resetKey } : null;
  }

  render() {
    if (!this.state.fallo) return this.props.children;
    return (
      <div role="alert" style={estiloCentrado(this.props.pantallaCompleta)}>
        <strong style={{ color: '#0f2a4a', fontSize: '15px' }}>No se pudo cargar esta sección.</strong>
        <span style={{ color: '#64748b', fontSize: '13px', maxWidth: '420px' }}>
          Revisa tu conexión o recarga la página para obtener la versión más reciente de NEXUS.
        </span>
        <Button variant="contained" size="small" onClick={() => window.location.reload()}>
          Recargar
        </Button>
      </div>
    );
  }
}

/**
 * Suspense + límite de error para componentes cargados con `React.lazy`.
 * `resetKey` (p. ej. la pestaña activa) limpia el aviso de error al navegar.
 */
export default function CargaDiferida({ children, pantallaCompleta = false, resetKey }) {
  return (
    <LimiteErrorCarga pantallaCompleta={pantallaCompleta} resetKey={resetKey}>
      <Suspense fallback={<CargandoSeccion pantallaCompleta={pantallaCompleta} />}>{children}</Suspense>
    </LimiteErrorCarga>
  );
}
