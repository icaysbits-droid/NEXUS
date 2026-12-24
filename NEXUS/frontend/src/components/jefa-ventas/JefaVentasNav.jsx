import { useState } from 'react';
import IconButton from '@mui/material/IconButton';
import Button from '@mui/material/Button';
import SvgIcon from '@mui/material/SvgIcon';
import Tooltip from '@mui/material/Tooltip';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogActions from '@mui/material/DialogActions';
import Snackbar from '@mui/material/Snackbar';
import Alert from '@mui/material/Alert';
import nexusIcon from '../../assets/iconos/nexus_icon.png';
import MiFirmaDialog from '../comun/MiFirmaDialog';
import NavSupervisionDesplegable from '../comun/NavSupervisionDesplegable';
import CrmNotificacionesBell from '../ejecutiva/CrmNotificacionesBell';
import '../../css/EjecutivaDashboard.css';

function CrmCalendarIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 18 }}>
      <rect x="3" y="4" width="18" height="18" rx="2" fill="none" stroke="currentColor" strokeWidth="2" />
      <line x1="16" y1="2" x2="16" y2="6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <line x1="8" y1="2" x2="8" y2="6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <line x1="3" y1="10" x2="21" y2="10" stroke="currentColor" strokeWidth="2" />
      <circle cx="12" cy="15" r="1.5" fill="currentColor" />
    </SvgIcon>
  );
}

function DashboardIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 18 }}>
      <rect x="3" y="3" width="7" height="7" rx="1.5" fill="none" stroke="currentColor" strokeWidth="2" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" fill="none" stroke="currentColor" strokeWidth="2" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" fill="none" stroke="currentColor" strokeWidth="2" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" fill="none" stroke="currentColor" strokeWidth="2" />
    </SvgIcon>
  );
}

function ApprovalIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 18 }}>
      <path d="M9 12l2 2 4-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" fill="none" stroke="currentColor" strokeWidth="2" />
      <polyline points="14 2 14 8 20 8" fill="none" stroke="currentColor" strokeWidth="2" />
    </SvgIcon>
  );
}

function GlobalClientsIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 18 }}>
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" fill="none" stroke="currentColor" strokeWidth="2" />
      <circle cx="9" cy="7" r="4" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M23 21v-2a4 4 0 0 0-3-3.87" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" fill="none" stroke="currentColor" strokeWidth="2" />
    </SvgIcon>
  );
}

function ModelIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 18 }}>
      <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" fill="none" stroke="currentColor" strokeWidth="2" />
      <polyline points="3.27 6.96 12 12.01 20.73 6.96" fill="none" stroke="currentColor" strokeWidth="2" />
      <line x1="12" y1="22.08" x2="12" y2="12" stroke="currentColor" strokeWidth="2" />
    </SvgIcon>
  );
}

function SupervisionIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 18 }}>
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <polyline points="9 12 11 14 15 10" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </SvgIcon>
  );
}

function WhatsAppNavIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 18 }}>
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91C2.13 13.66 2.59 15.36 3.45 16.86L2.05 22L7.3 20.62C8.75 21.41 10.38 21.83 12.04 21.83C17.5 21.83 21.95 17.38 21.95 11.92C21.95 9.27 20.92 6.78 19.05 4.91C17.18 3.03 14.69 2 12.04 2M12.05 3.67C14.25 3.67 16.31 4.53 17.87 6.09C19.42 7.65 20.28 9.72 20.28 11.92C20.28 16.46 16.58 20.15 12.04 20.15C10.56 20.15 9.11 19.76 7.85 19L7.55 18.83L4.43 19.65L5.26 16.61L5.06 16.29C4.24 14.99 3.81 13.47 3.81 11.91C3.81 7.37 7.5 3.67 12.05 3.67M9.53 7.07C9.33 7.07 9.09 7.14 8.89 7.36C8.68 7.58 8.08 8.14 8.08 9.29C8.08 10.43 8.91 11.53 9.02 11.69C9.14 11.85 10.63 14.16 12.92 15.15C13.47 15.39 13.9 15.54 14.23 15.65C14.78 15.82 15.28 15.8 15.68 15.74C16.12 15.67 17.04 15.18 17.23 14.64C17.42 14.11 17.42 13.65 17.36 13.56C17.3 13.46 17.15 13.41 16.92 13.29C16.69 13.18 15.57 12.63 15.36 12.55C15.15 12.47 15 12.43 14.85 12.66C14.69 12.89 14.25 13.41 14.12 13.56C13.99 13.71 13.86 13.73 13.63 13.61C13.4 13.5 12.66 13.26 11.78 12.47C11.1 11.86 10.64 11.11 10.5 10.88C10.38 10.65 10.49 10.53 10.6 10.42C10.71 10.31 10.84 10.13 10.96 10C11.08 9.87 11.12 9.77 11.2 9.61C11.28 9.45 11.24 9.32 11.18 9.2C11.12 9.09 10.64 7.91 10.44 7.42C10.24 6.95 10.04 7.01 9.89 7C9.75 7 9.53 7.07 9.53 7.07Z" fill="currentColor"/>
    </SvgIcon>
  );
}

function TeamSalesIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 18 }}>
      <path d="M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z" />
    </SvgIcon>
  );
}

function LogoutIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 17 }}>
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" fill="none" stroke="currentColor" strokeWidth="2" />
      <polyline points="16 17 21 12 16 7" fill="none" stroke="currentColor" strokeWidth="2" />
      <line x1="21" y1="12" x2="9" y2="12" stroke="currentColor" strokeWidth="2" />
    </SvgIcon>
  );
}

function ChevronLeftIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 18 }}>
      <polyline points="15 18 9 12 15 6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </SvgIcon>
  );
}

function ChevronRightIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 18 }}>
      <polyline points="9 18 15 12 9 6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </SvgIcon>
  );
}

function SignatureNavIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 18 }}>
      <path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04c.39-.39.39-1.02 0-1.41l-2.34-2.34c-.39-.39-1.02-.39-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z" />
    </SvgIcon>
  );
}

/**
 * Barra lateral de navegación exclusiva para el perfil Jefa de Ventas.
 */
function InfoBookIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 18 }}>
      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20M4 19.5A2.5 2.5 0 0 0 6.5 22H20V2H6.5A2.5 2.5 0 0 0 4 4.5v15z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </SvgIcon>
  );
}

// Icono Formatos (Hoja de cálculo)
function FormatosIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 18 }}>
      <rect x="3" y="3" width="18" height="18" rx="2" fill="none" stroke="currentColor" strokeWidth="2" />
      <line x1="3" y1="9" x2="21" y2="9" stroke="currentColor" strokeWidth="2" />
      <line x1="3" y1="15" x2="21" y2="15" stroke="currentColor" strokeWidth="2" />
      <line x1="9" y1="9" x2="9" y2="21" stroke="currentColor" strokeWidth="2" />
    </SvgIcon>
  );
}

export default function JefaVentasNav({
  activeTab = 'resumen',
  setActiveTab,
  user,
  onLogout,
  onUserUpdated,
  pendientesCount = 0
}) {
  const [openLogoutDialog, setOpenLogoutDialog] = useState(false);
  const [openMiFirmaDialog, setOpenMiFirmaDialog] = useState(false);
  const [toastFirma, setToastFirma] = useState({ open: false, message: '' });
  const [collapsed, setCollapsed] = useState(
    () => localStorage.getItem('nexus_nav_collapsed') === 'true'
  );

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem('nexus_nav_collapsed', String(next));
      return next;
    });
  };

  const displayName = user?.nombre || 'Betsabe';
  const displayLastName = user?.apellido || 'Lopez';
  const initials = `${displayName.charAt(0)}${displayLastName.charAt(0)}`.toUpperCase();

  return (
    <>
      <aside className={`ejecutiva-sidebar ${collapsed ? 'collapsed' : ''}`}>
        <div className="sidebar-top">
          <div className="sidebar-brand">
            <div className="sidebar-brand-left">
              <img
                src={nexusIcon}
                alt="NEXUS"
                style={{
                  width: '32px',
                  height: '32px',
                  objectFit: 'contain',
                  flexShrink: 0,
                  display: 'block'
                }}
              />
              {!collapsed && (
                <div className="brand-text-box">
                  <span className="brand-title">ICAYS NEXUS</span>
                  <span className="brand-badge">JEFA DE VENTAS</span>
                </div>
              )}
            </div>
            <Tooltip title={collapsed ? 'Expandir menú' : 'Minimizar menú'} placement="right" arrow>
              <IconButton
                size="small"
                className="sidebar-toggle-btn"
                onClick={toggleCollapsed}
                aria-label={collapsed ? 'Expandir menú' : 'Minimizar menú'}
              >
                {collapsed ? <ChevronRightIcon /> : <ChevronLeftIcon />}
              </IconButton>
            </Tooltip>
          </div>
        </div>

        <div className="sidebar-nav-container">
          <nav className="sidebar-nav">
            <Tooltip title="Resumen Comercial" placement="right" arrow disableHoverListener={!collapsed}>
              <button
                type="button"
                className={`nav-item ${activeTab === 'resumen' ? 'active' : ''}`}
                onClick={() => setActiveTab && setActiveTab('resumen')}
              >
                <span className="nav-icon"><DashboardIcon /></span>
                {!collapsed && <span>Resumen Comercial</span>}
              </button>
            </Tooltip>

            <Tooltip title="Autorizar Cotizaciones" placement="right" arrow disableHoverListener={!collapsed}>
              <button
                type="button"
                className={`nav-item ${activeTab === 'cotizaciones' ? 'active' : ''}`}
                onClick={() => setActiveTab && setActiveTab('cotizaciones')}
                style={{ justifyContent: collapsed ? 'center' : 'space-between' }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span className="nav-icon"><ApprovalIcon /></span>
                  {!collapsed && <span>Autorizar Cotizaciones</span>}
                </span>
                {!collapsed && pendientesCount > 0 && (
                  <span
                    style={{
                      backgroundColor: '#f59e0b',
                      color: '#0f172a',
                      fontWeight: 800,
                      fontSize: '11px',
                      borderRadius: '999px',
                      padding: '1px 7px',
                      lineHeight: 1.4
                    }}
                  >
                    {pendientesCount}
                  </span>
                )}
              </button>
            </Tooltip>

            <Tooltip title="Seguimiento de Monitoreo" placement="right" arrow disableHoverListener={!collapsed}>
              <button
                type="button"
                className={`nav-item ${activeTab === 'crm' ? 'active' : ''}`}
                onClick={() => setActiveTab && setActiveTab('crm')}
              >
                <span className="nav-icon"><CrmCalendarIcon /></span>
                {!collapsed && <span>Seguimiento de Monitoreo</span>}
              </button>
            </Tooltip>

            <CrmNotificacionesBell
              collapsed={collapsed}
              onNavigateCrm={() => setActiveTab && setActiveTab('crm')}
            />

            <Tooltip title="Cartera Global" placement="right" arrow disableHoverListener={!collapsed}>
              <button
                type="button"
                className={`nav-item ${activeTab === 'clientes' ? 'active' : ''}`}
                onClick={() => setActiveTab && setActiveTab('clientes')}
              >
                <span className="nav-icon"><GlobalClientsIcon /></span>
                {!collapsed && <span>Cartera Global</span>}
              </button>
            </Tooltip>

            <Tooltip title="Ejecutivas de Ventas" placement="right" arrow disableHoverListener={!collapsed}>
              <button
                type="button"
                className={`nav-item ${activeTab === 'ejecutivas' ? 'active' : ''}`}
                onClick={() => setActiveTab && setActiveTab('ejecutivas')}
              >
                <span className="nav-icon"><TeamSalesIcon /></span>
                {!collapsed && <span>Ejecutivas de Ventas</span>}
              </button>
            </Tooltip>

            <Tooltip title="Modelos Analíticos" placement="right" arrow disableHoverListener={!collapsed}>
              <button
                type="button"
                className={`nav-item ${activeTab === 'modelos' ? 'active' : ''}`}
                onClick={() => setActiveTab && setActiveTab('modelos')}
              >
                <span className="nav-icon"><ModelIcon /></span>
                {!collapsed && <span>Modelos Analíticos</span>}
              </button>
            </Tooltip>

            <NavSupervisionDesplegable
              activeTab={activeTab}
              setActiveTab={setActiveTab}
              collapsed={collapsed}
              icono={<SupervisionIcon />}
              puedeAutorizar
            />

            <Tooltip title="Canales WhatsApp" placement="right" arrow disableHoverListener={!collapsed}>
              <button
                type="button"
                className={`nav-item ${activeTab === 'canales-whatsapp' ? 'active' : ''}`}
                onClick={() => setActiveTab && setActiveTab('canales-whatsapp')}
              >
                <span className="nav-icon" style={{ color: '#25D366' }}><WhatsAppNavIcon /></span>
                {!collapsed && <span>Canales WhatsApp</span>}
              </button>
            </Tooltip>

            <Tooltip title="Guía Técnica" placement="right" arrow disableHoverListener={!collapsed}>
              <button
                type="button"
                className={`nav-item ${activeTab === 'guia-tecnica' ? 'active' : ''}`}
                onClick={() => setActiveTab && setActiveTab('guia-tecnica')}
              >
                <span className="nav-icon"><InfoBookIcon /></span>
                {!collapsed && <span>Guía Técnica</span>}
              </button>
            </Tooltip>

            <Tooltip title="Formatos" placement="right" arrow disableHoverListener={!collapsed}>
              <button
                type="button"
                className={`nav-item ${activeTab === 'formatos' ? 'active' : ''}`}
                onClick={() => setActiveTab && setActiveTab('formatos')}
              >
                <span className="nav-icon"><FormatosIcon /></span>
                {!collapsed && <span>Formatos</span>}
              </button>
            </Tooltip>

            <Tooltip
              title={
                user?.tieneFirmaRegistrada === true
                  ? 'Mi firma (Registrada)'
                  : user?.tieneFirmaRegistrada === false
                    ? 'Mi firma (Pendiente de registrar)'
                    : 'Mi firma'
              }
              placement="right"
              arrow
              disableHoverListener={!collapsed}
            >
              <button
                type="button"
                className="nav-item"
                onClick={() => setOpenMiFirmaDialog(true)}
                style={{ justifyContent: collapsed ? 'center' : 'space-between' }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span className="nav-icon"><SignatureNavIcon /></span>
                  {!collapsed && <span>Mi firma</span>}
                </span>
                {!collapsed && (
                  <span
                    style={{
                      width: '8px',
                      height: '8px',
                      borderRadius: '50%',
                      backgroundColor:
                        user?.tieneFirmaRegistrada === true
                          ? '#22c55e'
                          : user?.tieneFirmaRegistrada === false
                            ? '#f59e0b'
                            : '#94a3b8'
                    }}
                  />
                )}
              </button>
            </Tooltip>
          </nav>
        </div>

        <div className="sidebar-footer">
          <Tooltip
            title={`${displayName} ${displayLastName}${user?.email ? ` (${user.email})` : ''}`}
            placement="right"
            arrow
            disableHoverListener={!collapsed}
          >
            <div className="user-profile">
              <div className="user-avatar">{initials}</div>
              {!collapsed && (
                <div className="user-info">
                  <span className="user-name">{displayName} {displayLastName}</span>
                  {/* El rol ya se muestra junto al logo; aquí va el correo de la sesión */}
                  <span className="user-role user-email" title={user?.email || undefined}>
                    {user?.email || user?.tituloCargo || 'Jefa de Ventas'}
                  </span>
                </div>
              )}
            </div>
          </Tooltip>
          <Tooltip title="Cerrar sesión" placement="right" arrow>
            <IconButton
              size="small"
              className="logout-icon-btn"
              onClick={() => setOpenLogoutDialog(true)}
            >
              <LogoutIcon />
            </IconButton>
          </Tooltip>
        </div>
      </aside>

      <Dialog
        open={openLogoutDialog}
        onClose={() => setOpenLogoutDialog(false)}
        maxWidth="xs"
        fullWidth
        slotProps={{
          paper: {
            sx: {
              borderRadius: '18px',
              padding: '8px 4px',
              boxShadow: '0 20px 40px -15px rgba(15, 23, 42, 0.25)'
            }
          }
        }}
      >
        <DialogTitle sx={{ fontWeight: 800, color: '#082548', fontSize: '19px', pb: 1 }}>
          ¿Cerrar sesión?
        </DialogTitle>
        <DialogContent>
          <DialogContentText sx={{ color: '#64748b', fontSize: '14px' }}>
            ¿Estás segura de que deseas salir de tu cuenta en ICAYS NEXUS? Tendrás que volver a ingresar tus credenciales para acceder.
          </DialogContentText>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2, pt: 1, gap: 1 }}>
          <Button
            onClick={() => setOpenLogoutDialog(false)}
            sx={{
              color: '#64748b',
              textTransform: 'none',
              fontWeight: 600,
              borderRadius: '10px'
            }}
          >
            Cancelar
          </Button>
          <Button
            variant="contained"
            onClick={() => {
              setOpenLogoutDialog(false);
              if (onLogout) onLogout();
            }}
            sx={{
              backgroundColor: '#ef4444',
              color: '#ffffff',
              textTransform: 'none',
              fontWeight: 600,
              borderRadius: '10px',
              px: 2.5,
              '&:hover': { backgroundColor: '#dc2626' }
            }}
          >
            Cerrar sesión
          </Button>
        </DialogActions>
      </Dialog>

      <MiFirmaDialog
        open={openMiFirmaDialog}
        onClose={() => setOpenMiFirmaDialog(false)}
        user={user}
        onFirmaActualizada={(registrada) => {
          if (onUserUpdated) {
            onUserUpdated({ tieneFirmaRegistrada: registrada });
          }
          setToastFirma({
            open: true,
            message: 'Tu firma autógrafa (Firma 2) se guardó correctamente en el servidor.'
          });
        }}
      />

      <Snackbar
        open={toastFirma.open}
        autoHideDuration={4500}
        onClose={() => setToastFirma((prev) => ({ ...prev, open: false }))}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        <Alert
          onClose={() => setToastFirma((prev) => ({ ...prev, open: false }))}
          severity="success"
          variant="filled"
          sx={{ width: '100%' }}
        >
          {toastFirma.message}
        </Alert>
      </Snackbar>
    </>
  );
}
