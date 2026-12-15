import { useState } from 'react';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import Button from '@mui/material/Button';
import Alert from '@mui/material/Alert';
import SvgIcon from '@mui/material/SvgIcon';
import CanvasFirmaPad from '../jefa-ventas/CanvasFirmaPad';
import {
  actualizarFirmaUsuario,
  actualizarTieneFirmaEnSesion,
  prepararImagenFirma
} from '../../services/firmaService';

function SignatureIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 16 }}>
      <path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04c.39-.39.39-1.02 0-1.41l-2.34-2.34c-.39-.39-1.02-.39-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z" />
    </SvgIcon>
  );
}

/**
 * Diálogo reutilizable para que el usuario autenticado (ej. Jefa de Ventas - Firma 2)
 * registre o reemplace su propia firma autógrafa.
 * Regla D1: nunca muestra la imagen guardada en BD; únicamente el estado booleano.
 */
export default function MiFirmaDialog({
  open,
  onClose,
  user,
  onFirmaActualizada
}) {
  const [metodo, setMetodo] = useState('dibujar'); // 'dibujar' | 'subir'
  const [tempFirmaUrl, setTempFirmaUrl] = useState('');
  const [confirmandoReemplazo, setConfirmandoReemplazo] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState(null);

  const tieneFirma = user?.tieneFirmaRegistrada === true;
  const firmaDesconocida = user?.tieneFirmaRegistrada === undefined || user?.tieneFirmaRegistrada === null;
  const nombreCompleto = `${user?.nombre || ''} ${user?.apellido || ''}`.trim() || user?.email || 'Usuario';

  const cerrar = () => {
    if (guardando) return;
    setTempFirmaUrl('');
    setConfirmandoReemplazo(false);
    setError(null);
    setMetodo('dibujar');
    onClose?.();
  };

  const handleArchivo = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError(null);
    try {
      const dataUrl = await prepararImagenFirma(file);
      setTempFirmaUrl(dataUrl);
    } catch (err) {
      setError(err.message || 'No se pudo procesar la imagen seleccionada.');
    }
  };

  const handleGuardar = async () => {
    if (!user?.id) {
      setError('No se identificó tu usuario activo en la sesión. Cierra sesión y vuelve a ingresar.');
      return;
    }
    if (!tempFirmaUrl) {
      setError('Por favor dibuja o sube tu firma antes de guardar.');
      return;
    }

    if (tieneFirma && !confirmandoReemplazo) {
      setConfirmandoReemplazo(true);
      return;
    }

    setGuardando(true);
    setError(null);
    try {
      const dataUrlPreparada = await prepararImagenFirma(tempFirmaUrl);
      const res = await actualizarFirmaUsuario(Number(user.id), dataUrlPreparada);
      const registrada = Boolean(res.tieneFirmaRegistrada);
      actualizarTieneFirmaEnSesion(registrada);
      onFirmaActualizada?.(registrada);
      setTempFirmaUrl('');
      setConfirmandoReemplazo(false);
      onClose?.();
    } catch (err) {
      setError(err.message || 'No se pudo guardar tu firma autógrafa.');
      setConfirmandoReemplazo(false);
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={cerrar}
      maxWidth="sm"
      fullWidth
      slotProps={{
        paper: { sx: { borderRadius: '14px', p: 0.5 } }
      }}
    >
      <DialogTitle sx={{ fontWeight: 800, color: '#0f172a', fontSize: '17px' }}>
        Mi Firma Autógrafa
      </DialogTitle>
      <DialogContent dividers>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div
            style={{
              backgroundColor: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: '8px',
              padding: '10px 14px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '10px',
              flexWrap: 'wrap'
            }}
          >
            <div>
              <div style={{ fontSize: '14px', fontWeight: 800, color: '#0f172a' }}>
                {nombreCompleto}
              </div>
              <div style={{ fontSize: '12px', color: '#64748b' }}>
                {user?.email || ''}
              </div>
            </div>
            <span
              style={{
                fontSize: '11px',
                fontWeight: 700,
                padding: '4px 10px',
                borderRadius: '999px',
                backgroundColor: tieneFirma ? '#dcfce7' : firmaDesconocida ? '#f1f5f9' : '#fef3c7',
                color: tieneFirma ? '#166534' : firmaDesconocida ? '#475569' : '#b45309',
                border: tieneFirma
                  ? '1px solid #86efac'
                  : firmaDesconocida
                    ? '1px solid #cbd5e1'
                    : '1px solid #fcd34d'
              }}
            >
              {tieneFirma
                ? 'Firma registrada en el servidor'
                : firmaDesconocida
                  ? 'Estado de firma no verificado'
                  : 'Sin firma registrada'}
            </span>
          </div>

          <div style={{ fontSize: '12px', color: '#475569', lineHeight: 1.45 }}>
            Esta firma se estampa únicamente en los documentos oficiales autorizados por ti (PDF VEF-04 y reportes de trazabilidad). Por seguridad, la imagen almacenada no se muestra en esta ventana.
          </div>

          {error && (
            <Alert severity="error" sx={{ borderRadius: '8px', fontSize: '12.5px' }}>
              {error}
            </Alert>
          )}

          {confirmandoReemplazo && (
            <Alert severity="warning" sx={{ borderRadius: '8px', fontSize: '12.5px' }}>
              Ya tienes una firma registrada. Al confirmar, se reemplazará en la base de datos para los próximos documentos oficiales.
            </Alert>
          )}

          {tempFirmaUrl ? (
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '6px' }}>
                Vista previa de la firma capturada (pendiente de guardar):
              </label>
              <div
                style={{
                  border: '1px solid #bae6fd',
                  backgroundColor: '#f0f9ff',
                  borderRadius: '8px',
                  padding: '16px',
                  textAlign: 'center'
                }}
              >
                <img
                  src={tempFirmaUrl}
                  alt="Vista previa de mi nueva firma"
                  style={{ maxHeight: '80px', maxWidth: '220px', objectFit: 'contain', margin: '0 auto', display: 'block' }}
                />
              </div>
              <div style={{ marginTop: '8px', textAlign: 'right' }}>
                <Button
                  size="small"
                  color="error"
                  disabled={guardando}
                  onClick={() => {
                    setTempFirmaUrl('');
                    setConfirmandoReemplazo(false);
                    setError(null);
                  }}
                  sx={{ textTransform: 'none', fontSize: '11.5px' }}
                >
                  Descartar y capturar de nuevo
                </Button>
              </div>
            </div>
          ) : (
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                <label style={{ fontSize: '12.5px', fontWeight: 700, color: '#334155' }}>
                  {tieneFirma ? 'Capturar firma de reemplazo:' : 'Registrar mi firma autógrafa:'}
                </label>
                <div style={{ display: 'flex', gap: '4px' }}>
                  <Button
                    size="small"
                    variant={metodo === 'dibujar' ? 'contained' : 'outlined'}
                    onClick={() => setMetodo('dibujar')}
                    sx={{ fontSize: '11px', textTransform: 'none', padding: '2px 8px' }}
                  >
                    Dibujar
                  </Button>
                  <Button
                    size="small"
                    variant={metodo === 'subir' ? 'contained' : 'outlined'}
                    onClick={() => setMetodo('subir')}
                    sx={{ fontSize: '11px', textTransform: 'none', padding: '2px 8px' }}
                  >
                    Subir Archivo
                  </Button>
                </div>
              </div>

              {metodo === 'dibujar' ? (
                <CanvasFirmaPad
                  onFirmaCapturada={(base64) => {
                    setTempFirmaUrl(base64);
                    setError(null);
                  }}
                  onLimpiar={() => {
                    setTempFirmaUrl('');
                    setConfirmandoReemplazo(false);
                  }}
                />
              ) : (
                <div
                  style={{
                    border: '2px dashed #cbd5e1',
                    borderRadius: '8px',
                    padding: '20px',
                    textAlign: 'center',
                    backgroundColor: '#ffffff'
                  }}
                >
                  <input
                    type="file"
                    accept="image/png, image/jpeg"
                    id="mi-firma-archivo-input"
                    style={{ display: 'none' }}
                    onChange={handleArchivo}
                  />
                  <label htmlFor="mi-firma-archivo-input">
                    <Button
                      variant="outlined"
                      component="span"
                      size="small"
                      startIcon={<SignatureIcon />}
                      sx={{ textTransform: 'none', fontWeight: 600, color: '#0284c7' }}
                    >
                      Examinar Imagen de Firma (PNG / JPEG)
                    </Button>
                  </label>
                </div>
              )}
            </div>
          )}
        </div>
      </DialogContent>
      <DialogActions sx={{ px: 2.5, py: 1.5 }}>
        <Button
          onClick={cerrar}
          disabled={guardando}
          sx={{ textTransform: 'none', color: '#64748b', fontWeight: 600 }}
        >
          Cancelar
        </Button>
        {tempFirmaUrl && (
          <Button
            variant="contained"
            disabled={guardando}
            onClick={handleGuardar}
            sx={{
              backgroundColor: confirmandoReemplazo ? '#d97706' : '#0284c7',
              textTransform: 'none',
              fontWeight: 700,
              borderRadius: '8px',
              '&:hover': { backgroundColor: confirmandoReemplazo ? '#b45309' : '#0369a1' }
            }}
          >
            {guardando
              ? 'Guardando...'
              : confirmandoReemplazo
                ? 'Confirmar Reemplazo'
                : tieneFirma
                  ? 'Reemplazar Mi Firma'
                  : 'Guardar Mi Firma'}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
