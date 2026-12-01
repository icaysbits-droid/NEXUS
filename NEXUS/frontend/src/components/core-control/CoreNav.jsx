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
import nexusIcon from '../../assets/iconos/nexus_icon.png';
import '../../css/core_control.css';

// Iconos de Gobierno y Monitoreo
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

function UsersShieldIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 18 }}>
      <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" fill="none" stroke="currentColor" strokeWidth="2" />
      <circle cx="8.5" cy="7" r="4" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M20 8v6M23 11h-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </SvgIcon>
  );
}

function KeyIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 18 }}>
      <path d="M21 10h-8.35A5.99 5.99 0 0 0 7 6c-3.31 0-6 2.69-6 6s2.69 6 6 6a5.99 5.99 0 0 0 5.65-4H17v4h4v-4h2v-4zM7 15c-1.66 0-3-1.34-3-3s1.34-3 3-3 3 1.34 3 3-1.34 3-3 3z" />
    </SvgIcon>
  );
}

function HistoryIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 18 }}>
      <path d="M13 3a9 9 0 0 0-9 9H1l3.89 3.89.07.14L9 12H6c0-3.87 3.13-7 7-7s7 3.13 7 7-3.13 7-7 7c-1.93 0-3.68-.79-4.94-2.06l-1.42 1.42A8.954 8.954 0 0 0 13 21a9 9 0 0 0 0-18zm-1 5v5l4.28 2.54.72-1.21-3.5-2.08V8H12z" />
    </SvgIcon>
  );
}

function HierarchyIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 18 }}>
      <path d="M12 2L2 7l10 5 10-5-10-5z" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M2 17l10 5 10-5" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M2 12l10 5 10-5" fill="none" stroke="currentColor" strokeWidth="2" />
    </SvgIcon>
  );
}

function WhatsAppCoreIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 18 }}>
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91C2.13 13.66 2.59 15.36 3.45 16.86L2.05 22L7.3 20.62C8.75 21.41 10.38 21.83 12.04 21.83C17.5 21.83 21.95 17.38 21.95 11.92C21.95 9.27 20.92 6.78 19.05 4.91C17.18 3.03 14.69 2 12.04 2M12.05 3.67C14.25 3.67 16.31 4.53 17.87 6.09C19.42 7.65 20.28 9.72 20.28 11.92C20.28 16.46 16.58 20.15 12.04 20.15C10.56 20.15 9.11 19.76 7.85 19L7.55 18.83L4.43 19.65L5.26 16.61L5.06 16.29C4.24 14.99 3.81 13.47 3.81 11.91C3.81 7.37 7.5 3.67 12.05 3.67M9.53 7.07C9.33 7.07 9.09 7.14 8.89 7.36C8.68 7.58 8.08 8.14 8.08 9.29C8.08 10.43 8.91 11.53 9.02 11.69C9.14 11.85 10.63 14.16 12.92 15.15C13.47 15.39 13.9 15.54 14.23 15.65C14.78 15.82 15.28 15.8 15.68 15.74C16.12 15.67 17.04 15.18 17.23 14.64C17.42 14.11 17.42 13.65 17.36 13.56C17.3 13.46 17.15 13.41 16.92 13.29C16.69 13.18 15.57 12.63 15.36 12.55C15.15 12.47 15 12.43 14.85 12.66C14.69 12.89 14.25 13.41 14.12 13.56C13.99 13.71 13.86 13.73 13.63 13.61C13.4 13.5 12.66 13.26 11.78 12.47C11.1 11.86 10.64 11.11 10.5 10.88C10.38 10.65 10.49 10.53 10.6 10.42C10.71 10.31 10.84 10.13 10.96 10C11.08 9.87 11.12 9.77 11.2 9.61C11.28 9.45 11.24 9.32 11.18 9.2C11.12 9.09 10.64 7.91 10.44 7.42C10.24 6.95 10.04 7.01 9.89 7C9.75 7 9.53 7.07 9.53 7.07Z" fill="currentColor"/>
    </SvgIcon>
  );
}

function GlobalPortfolioIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 18 }}>
      <circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" strokeWidth="2" />
      <line x1="2" y1="12" x2="22" y2="12" stroke="currentColor" strokeWidth="2" />
      <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" fill="none" stroke="currentColor" strokeWidth="2" />
    </SvgIcon>
  );
}

function PulseIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 18 }}>
      <path d="M3 13h4l3-9 4 18 3-9h4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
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

export default function CoreNav({ activeCoreTab = 'resumen', setActiveCoreTab, user, onLogout }) {
  const [openLogoutDialog, setOpenLogoutDialog] = useState(false);
  const [collapsed, setCollapsed] = useState(
    () => localStorage.getItem('nexus_core_nav_collapsed') === 'true'
  );

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem('nexus_core_nav_collapsed', String(next));
      return next;
    });
  };

  const displayName = user?.nombre || 'Super';
  const displayLastName = user?.apellido || 'Admin';
  const initials = `${displayName.charAt(0)}${displayLastName.charAt(0)}`.toUpperCase();

  return (
    <>
      <aside className={`core-sidebar ${collapsed ? 'collapsed' : ''}`}>
        <div className="core-sidebar-top">
          {/* Identidad visual Nivel 1 */}
          <div className="core-brand">
            <div className="core-brand-left">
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
                <div className="core-brand-text">
                  <span className="core-brand-title">ICAYS NEXUS</span>
                  <span className="core-brand-badge">CORE CONTROL</span>
                </div>
              )}
            </div>
            <Tooltip title={collapsed ? 'Expandir menú' : 'Minimizar menú'} placement="right" arrow>
              <IconButton
                size="small"
                className="core-toggle-btn"
                onClick={toggleCollapsed}
                aria-label={collapsed ? 'Expandir menú' : 'Minimizar menú'}
              >
                {collapsed ? <ChevronRightIcon /> : <ChevronLeftIcon />}
              </IconButton>
            </Tooltip>
          </div>

          {/* GRUPO 1: MONITOREO Y SUPERVISIÓN */}
          {!collapsed && <div className="core-nav-section-label">Monitoreo & Supervisión</div>}
          <nav className="core-nav-list">
            <Tooltip title="Monitor 360°" placement="right" arrow disableHoverListener={!collapsed}>
              <button
                type="button"
                className={`core-nav-item ${activeCoreTab === 'resumen' ? 'active' : ''}`}
                onClick={() => setActiveCoreTab('resumen')}
              >
                <DashboardIcon />
                {!collapsed && <span>Monitor 360°</span>}
              </button>
            </Tooltip>

            <Tooltip title="Cartera Global" placement="right" arrow disableHoverListener={!collapsed}>
              <button
                type="button"
                className={`core-nav-item ${activeCoreTab === 'cartera-global' ? 'active' : ''}`}
                onClick={() => setActiveCoreTab('cartera-global')}
              >
                <GlobalPortfolioIcon />
                {!collapsed && <span>Cartera Global</span>}
              </button>
            </Tooltip>

            <Tooltip title="Salud del Sistema" placement="right" arrow disableHoverListener={!collapsed}>
              <button
                type="button"
                className={`core-nav-item ${activeCoreTab === 'salud' ? 'active' : ''}`}
                onClick={() => setActiveCoreTab('salud')}
              >
                <PulseIcon />
                {!collapsed && <span>Salud del Sistema</span>}
              </button>
            </Tooltip>
          </nav>

          {/* GRUPO 2: ADMINISTRACIÓN Y ACCESOS */}
          {!collapsed && (
            <div className="core-nav-section-label" style={{ marginTop: '16px' }}>
              Administración & Control
            </div>
          )}
          <nav className="core-nav-list" style={collapsed ? { marginTop: '10px' } : undefined}>
            <Tooltip title="Usuarios" placement="right" arrow disableHoverListener={!collapsed}>
              <button
                type="button"
                className={`core-nav-item ${activeCoreTab === 'usuarios' ? 'active' : ''}`}
                onClick={() => setActiveCoreTab('usuarios')}
              >
                <UsersShieldIcon />
                {!collapsed && <span>Usuarios</span>}
              </button>
            </Tooltip>

            <Tooltip title="Licencias" placement="right" arrow disableHoverListener={!collapsed}>
              <button
                type="button"
                className={`core-nav-item ${activeCoreTab === 'licencias' ? 'active' : ''}`}
                onClick={() => setActiveCoreTab('licencias')}
              >
                <KeyIcon />
                {!collapsed && <span>Licencias</span>}
              </button>
            </Tooltip>

            <Tooltip title="Roles y Áreas" placement="right" arrow disableHoverListener={!collapsed}>
              <button
                type="button"
                className={`core-nav-item ${activeCoreTab === 'roles-areas' ? 'active' : ''}`}
                onClick={() => setActiveCoreTab('roles-areas')}
              >
                <HierarchyIcon />
                {!collapsed && <span>Roles y Áreas</span>}
              </button>
            </Tooltip>

            <Tooltip title="Canales WhatsApp (Meta API)" placement="right" arrow disableHoverListener={!collapsed}>
              <button
                type="button"
                className={`core-nav-item ${activeCoreTab === 'canales-whatsapp' ? 'active' : ''}`}
                onClick={() => setActiveCoreTab('canales-whatsapp')}
              >
                <span style={{ color: '#25D366', display: 'inline-flex', alignItems: 'center' }}><WhatsAppCoreIcon /></span>
                {!collapsed && <span>Canales WhatsApp</span>}
              </button>
            </Tooltip>
          </nav>

          {/* GRUPO 3: AUDITORÍA */}
          {!collapsed && (
            <div className="core-nav-section-label" style={{ marginTop: '16px' }}>
              Auditoría & Trazabilidad
            </div>
          )}
          <nav className="core-nav-list" style={collapsed ? { marginTop: '10px' } : undefined}>
            <Tooltip title="Historial (Bitácora)" placement="right" arrow disableHoverListener={!collapsed}>
              <button
                type="button"
                className={`core-nav-item ${activeCoreTab === 'historial' ? 'active' : ''}`}
                onClick={() => setActiveCoreTab('historial')}
              >
                <HistoryIcon />
                {!collapsed && <span>Historial (Bitácora)</span>}
              </button>
            </Tooltip>
          </nav>
        </div>

        {/* Footer del Sidebar con perfil y logout */}
        <div className="core-sidebar-footer">
          <Tooltip
            title={`${displayName} ${displayLastName} (${user?.rol || 'SUPER_ADMIN'})`}
            placement="right"
            arrow
            disableHoverListener={!collapsed}
          >
            <div className="core-user-profile">
              <div className="core-user-avatar">{initials}</div>
              {!collapsed && (
                <div className="core-user-info">
                  <span className="core-user-name">
                    {displayName} {displayLastName}
                  </span>
                  <span className="core-user-role">{user?.rol || 'SUPER_ADMIN'}</span>
                </div>
              )}
            </div>
          </Tooltip>

          <Tooltip title="Cerrar sesión de Nivel 1" placement="right" arrow>
            <IconButton
              size="small"
              onClick={() => setOpenLogoutDialog(true)}
              sx={{ color: '#94a3b8', '&:hover': { color: '#f87171', backgroundColor: 'rgba(248,113,113,0.1)' } }}
            >
              <LogoutIcon />
            </IconButton>
          </Tooltip>
        </div>
      </aside>

      {/* Diálogo de Confirmación de Salida */}
      <Dialog
        open={openLogoutDialog}
        onClose={() => setOpenLogoutDialog(false)}
        PaperProps={{ sx: { borderRadius: '12px', padding: '8px', minWidth: '340px' } }}
      >
        <DialogTitle sx={{ fontWeight: 700, fontSize: '18px', color: '#0f172a', pb: 1 }}>
          ¿Cerrar sesión de Control Nivel 1?
        </DialogTitle>
        <DialogContent>
          <DialogContentText sx={{ fontSize: '14px', color: '#475569' }}>
            Estás por salir del panel administrativo y de gobierno de ICAYS NEXUS.
          </DialogContentText>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2, gap: 1 }}>
          <Button
            onClick={() => setOpenLogoutDialog(false)}
            variant="outlined"
            size="small"
            sx={{ textTransform: 'none', fontWeight: 600, borderRadius: '8px', color: '#475569', borderColor: '#cbd5e1' }}
          >
            Cancelar
          </Button>
          <Button
            onClick={() => {
              setOpenLogoutDialog(false);
              if (onLogout) onLogout();
            }}
            variant="contained"
            color="error"
            size="small"
            sx={{ textTransform: 'none', fontWeight: 600, borderRadius: '8px' }}
          >
            Sí, cerrar sesión
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
