import { useState } from 'react';
import Drawer from '@mui/material/Drawer';
import IconButton from '@mui/material/IconButton';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import MenuItem from '@mui/material/MenuItem';
import Alert from '@mui/material/Alert';
import SvgIcon from '@mui/material/SvgIcon';
import CircularProgress from '@mui/material/CircularProgress';
import CanvasFirmaPad from './CanvasFirmaPad';
import { createEjecutiva } from '../../services/ejecutivasService';
import { prepararImagenFirma } from '../../services/firmaService';
import { whatsappService } from '../../services/whatsappService';
import '../../css/ClienteDrawer.css';

function CloseIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 20 }}>
      <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" />
    </SvgIcon>
  );
}

function PersonIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 18 }}>
      <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
    </SvgIcon>
  );
}

function LockIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 18 }}>
      <path d="M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z" />
    </SvgIcon>
  );
}

function ChatIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 18 }}>
      <path d="M20 2H4c-1.1 0-1.99.9-1.99 2L2 22l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zM6 9h12v2H6V9zm8 5H6v-2h8v2zm4-6H6V6h12v2z" />
    </SvgIcon>
  );
}

function SignatureIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 18 }}>
      <path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04c.39-.39.39-1.02 0-1.41l-2.34-2.34c-.39-.39-1.02-.39-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z" />
    </SvgIcon>
  );
}

const INITIAL_FORM = {
  nombre: '',
  apellido: '',
  email: '',
  password: '',
  telefonoContacto: '',
  canalWhatsAppId: '',
  firmaAutografaUrl: ''
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const formatNombre = (u) => `${u?.nombre || ''} ${u?.apellido || ''}`.trim() || u?.email || '';

/**
 * Panel lateral para dar de alta una Ejecutiva de Ventas desde el panel de la Jefa de Ventas.
 * El backend asigna siempre el perfil EJECUTIVA (POST /api/auth/ejecutivas).
 *
 * Props:
 * - open: controla la visibilidad del drawer.
 * - onClose: cierra el drawer sin registrar.
 * - canales: líneas oficiales de WhatsApp disponibles para asignar.
 * - onRegistrada({ ejecutiva, aviso }): se llama al registrar; `aviso` trae un mensaje si algo quedó pendiente.
 */
export default function AltaDrawer({ open, onClose, canales = [], onRegistrada }) {
  const [form, setForm] = useState(INITIAL_FORM);
  const [metodoFirma, setMetodoFirma] = useState('dibujar'); // 'dibujar' | 'subir'
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState(null);

  const actualizar = (campo) => (e) => {
    setForm((prev) => ({ ...prev, [campo]: e.target.value }));
    setError(null);
  };

  const reiniciar = () => {
    setForm(INITIAL_FORM);
    setMetodoFirma('dibujar');
    setError(null);
  };

  const cerrar = () => {
    if (guardando) return;
    reiniciar();
    onClose();
  };

  const handleArchivoFirma = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const base64 = await prepararImagenFirma(file);
      setForm((prev) => ({ ...prev, firmaAutografaUrl: base64 }));
      setError(null);
    } catch (err) {
      setError(err.message);
    }
  };

  const validar = () => {
    if (!form.nombre.trim() || !form.apellido.trim()) {
      return 'El nombre y el apellido son obligatorios.';
    }
    if (!EMAIL_REGEX.test(form.email.trim())) {
      return 'Captura un correo electrónico válido.';
    }
    if (form.password.length < 8) {
      return 'La contraseña temporal debe tener al menos 8 caracteres.';
    }
    const telefono = form.telefonoContacto.replace(/\s+/g, '');
    if (telefono && !/^\d{10}$/.test(telefono)) {
      return 'El teléfono de contacto debe tener 10 dígitos.';
    }
    return null;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errorValidacion = validar();
    if (errorValidacion) {
      setError(errorValidacion);
      return;
    }

    setGuardando(true);
    setError(null);
    try {
      const emailNormalizado = form.email.trim().toLowerCase();
      const telefono = form.telefonoContacto.replace(/\s+/g, '');
      const firmaPreparada = form.firmaAutografaUrl
        ? await prepararImagenFirma(form.firmaAutografaUrl)
        : null;

      const nuevaEjecutiva = await createEjecutiva({
        nombre: form.nombre.trim(),
        apellido: form.apellido.trim(),
        email: emailNormalizado,
        password: form.password,
        telefonoContacto: telefono || null,
        tituloCargo: 'Ejecutiva de Ventas',
        firmaAutografaUrl: firmaPreparada
      });

      let aviso = null;
      if (form.canalWhatsAppId && nuevaEjecutiva?.id) {
        try {
          await whatsappService.reasignarCanal(form.canalWhatsAppId, nuevaEjecutiva.id);
        } catch (waErr) {
          aviso = `La cuenta se creó, pero no se pudo asignar la línea de WhatsApp: ${waErr.message}`;
        }
      }

      reiniciar();
      onRegistrada?.({ ejecutiva: nuevaEjecutiva, aviso });
    } catch (err) {
      setError(err.message || 'No se pudo registrar a la ejecutiva.');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Drawer anchor="right" open={open} onClose={cerrar} classes={{ paper: 'drawer-paper' }}>
      {/* 1. ENCABEZADO FIJO */}
      <header className="drawer-header">
        <div>
          <h2 className="drawer-title">Alta de Ejecutiva de Ventas</h2>
          <p className="drawer-subtitle">
            Crea la cuenta de acceso, asigna su línea de WhatsApp y registra su firma autógrafa
          </p>
        </div>
        <IconButton
          size="small"
          onClick={cerrar}
          disabled={guardando}
          className="drawer-close-btn"
          title="Cerrar panel"
        >
          <CloseIcon />
        </IconButton>
      </header>

      {/* 2. FORMULARIO CON SCROLL */}
      <form onSubmit={handleSubmit} className="drawer-body" noValidate>
        {error && (
          <Alert severity="error" sx={{ borderRadius: '8px', fontSize: '12.5px' }}>
            {error}
          </Alert>
        )}

        {/* SECCIÓN 1: DATOS DE LA EJECUTIVA */}
        <section className="form-section">
          <div className="section-header">
            <span className="section-icon"><PersonIcon /></span>
            <h3 className="section-title">1. Datos de la Ejecutiva</h3>
          </div>

          <div className="form-row">
            <TextField
              label="Nombre(s) *"
              placeholder="Ej. Carmen"
              value={form.nombre}
              onChange={actualizar('nombre')}
              disabled={guardando}
              size="small"
              className="drawer-textfield"
            />
            <TextField
              label="Apellido(s) *"
              placeholder="Ej. Morales"
              value={form.apellido}
              onChange={actualizar('apellido')}
              disabled={guardando}
              size="small"
              className="drawer-textfield"
            />
          </div>

          <div className="form-row full-width">
            <TextField
              label="Teléfono de contacto comercial (10 dígitos)"
              placeholder="Ej. 4421234567"
              value={form.telefonoContacto}
              onChange={actualizar('telefonoContacto')}
              disabled={guardando}
              size="small"
              className="drawer-textfield"
              helperText="Para contacto y seguimiento con clientes. Puede ser su WhatsApp Business del celular; no se desvincula ni se usa para enviar cotizaciones."
              slotProps={{ htmlInput: { inputMode: 'numeric', maxLength: 14 } }}
            />
          </div>
        </section>

        {/* SECCIÓN 2: ACCESO AL SISTEMA */}
        <section className="form-section">
          <div className="section-header">
            <span className="section-icon"><LockIcon /></span>
            <h3 className="section-title">2. Acceso al Sistema</h3>
          </div>

          <div className="form-row full-width">
            <TextField
              label="Correo electrónico corporativo *"
              type="email"
              placeholder="carmen.morales@icays.com"
              value={form.email}
              onChange={actualizar('email')}
              disabled={guardando}
              size="small"
              autoComplete="off"
              className="drawer-textfield"
            />
          </div>
          <div className="form-row full-width">
            <TextField
              label="Contraseña temporal *"
              type="password"
              value={form.password}
              onChange={actualizar('password')}
              disabled={guardando}
              size="small"
              autoComplete="new-password"
              helperText="Mínimo 8 caracteres. Compártela con la ejecutiva por un medio seguro."
              className="drawer-textfield"
            />
          </div>
          <div style={{ fontSize: '11.5px', color: '#64748b' }}>
            La cuenta se crea activa y con perfil <strong>Ejecutiva de Ventas</strong>.
          </div>
        </section>

        {/* SECCIÓN 3: LÍNEA DE WHATSAPP */}
        <section className="form-section">
          <div className="section-header">
            <span className="section-icon"><ChatIcon /></span>
            <h3 className="section-title">3. Línea Oficial de WhatsApp</h3>
          </div>
          <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '-4px' }}>
            Opcional. Si no le asignas una línea, sus cotizaciones se envían con PDF desde la
            <strong> Línea Institucional</strong> que configura TI.
          </div>

          <TextField
            select
            label="Línea corporativa (opcional)"
            value={form.canalWhatsAppId}
            onChange={actualizar('canalWhatsAppId')}
            disabled={guardando}
            size="small"
            fullWidth
            className="drawer-textfield"
          >
            <MenuItem value="">
              <em>Sin asignar (asignar más tarde)</em>
            </MenuItem>
            {canales.map((c) => (
              <MenuItem key={c.id} value={String(c.id)}>
                {c.aliasLinea} — {c.numeroTelefono}
                {c.esLineaDefault ? ' (Default)' : ''}
                {c.usuarioAsignado ? ` · actualmente de ${formatNombre(c.usuarioAsignado)}` : ''}
              </MenuItem>
            ))}
          </TextField>
          {(() => {
            const canal = canales.find((c) => String(c.id) === form.canalWhatsAppId);
            return canal?.usuarioAsignado ? (
              <Alert severity="warning" sx={{ borderRadius: '8px', fontSize: '12px', py: 0 }}>
                Esta línea se le quitará a {formatNombre(canal.usuarioAsignado)} y pasará a la nueva ejecutiva.
              </Alert>
            ) : null;
          })()}
        </section>

        {/* SECCIÓN 4: FIRMA AUTÓGRAFA */}
        <section className="form-section">
          <div className="section-header" style={{ justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span className="section-icon"><SignatureIcon /></span>
              <h3 className="section-title">4. Firma Autógrafa (Firma 1)</h3>
            </div>
            {!form.firmaAutografaUrl && (
              <div style={{ display: 'flex', gap: '4px' }}>
                {[
                  { key: 'dibujar', label: 'Dibujar' },
                  { key: 'subir', label: 'Subir imagen' }
                ].map((op) => (
                  <Button
                    key={op.key}
                    size="small"
                    variant={metodoFirma === op.key ? 'contained' : 'outlined'}
                    onClick={() => setMetodoFirma(op.key)}
                    disabled={guardando}
                    sx={{
                      textTransform: 'none',
                      fontSize: '11px',
                      padding: '2px 8px',
                      borderRadius: '6px',
                      boxShadow: 'none',
                      backgroundColor: metodoFirma === op.key ? '#0033a0' : 'transparent'
                    }}
                  >
                    {op.label}
                  </Button>
                ))}
              </div>
            )}
          </div>

          <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '-4px' }}>
            Se estampa en los PDF de las cotizaciones que elabore. Es opcional: también puedes capturarla
            después con la acción <strong>Firma</strong>.
          </div>

          {form.firmaAutografaUrl ? (
            <div
              style={{
                backgroundColor: '#f0fdf4',
                border: '1px solid #bbf7d0',
                borderRadius: '8px',
                padding: '10px 12px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '12px'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div
                  style={{
                    backgroundColor: '#ffffff',
                    border: '1px solid #e2e8f0',
                    borderRadius: '6px',
                    padding: '6px 10px'
                  }}
                >
                  <img
                    src={form.firmaAutografaUrl}
                    alt="Firma autógrafa capturada"
                    style={{ maxHeight: '50px', maxWidth: '140px', objectFit: 'contain', display: 'block' }}
                  />
                </div>
                <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#166534' }}>
                  Firma lista para registrar
                </div>
              </div>
              <Button
                size="small"
                color="error"
                disabled={guardando}
                onClick={() => setForm((prev) => ({ ...prev, firmaAutografaUrl: '' }))}
                sx={{ textTransform: 'none', fontSize: '11.5px' }}
              >
                Rehacer
              </Button>
            </div>
          ) : metodoFirma === 'dibujar' ? (
            <CanvasFirmaPad
              onFirmaCapturada={(base64) => setForm((prev) => ({ ...prev, firmaAutografaUrl: base64 }))}
              onLimpiar={() => setForm((prev) => ({ ...prev, firmaAutografaUrl: '' }))}
            />
          ) : (
            <div
              style={{
                border: '2px dashed #cbd5e1',
                borderRadius: '8px',
                padding: '18px',
                textAlign: 'center',
                backgroundColor: '#ffffff'
              }}
            >
              <input
                type="file"
                accept="image/png, image/jpeg"
                id="alta-drawer-firma-input"
                style={{ display: 'none' }}
                onChange={handleArchivoFirma}
              />
              <label htmlFor="alta-drawer-firma-input">
                <Button
                  variant="outlined"
                  component="span"
                  size="small"
                  disabled={guardando}
                  startIcon={<SignatureIcon />}
                  sx={{ textTransform: 'none', fontWeight: 600 }}
                >
                  Examinar imagen de firma (PNG / JPG)
                </Button>
              </label>
              <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '6px' }}>
                Se recomienda una imagen con fondo blanco o transparente
              </div>
            </div>
          )}
        </section>

        {/* 3. PIE FIJO CON ACCIONES */}
        <footer className="drawer-footer">
          <Button
            type="button"
            variant="outlined"
            onClick={cerrar}
            disabled={guardando}
            className="btn-drawer-cancel"
          >
            Cancelar
          </Button>
          <Button
            type="submit"
            variant="contained"
            disabled={guardando}
            startIcon={guardando ? <CircularProgress size={14} sx={{ color: '#ffffff' }} /> : null}
            className="btn-drawer-submit"
          >
            {guardando ? 'Registrando...' : 'Registrar Ejecutiva'}
          </Button>
        </footer>
      </form>
    </Drawer>
  );
}
