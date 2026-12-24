import { useCallback, useEffect, useState } from 'react';
import Button from '@mui/material/Button';
import Popover from '@mui/material/Popover';
import SvgIcon from '@mui/material/SvgIcon';
import Tooltip from '@mui/material/Tooltip';
import CircularProgress from '@mui/material/CircularProgress';
import crmService from '../../services/crmService';
import { formatearFechaHora } from '../../services/fechaService';

function BellIcon(props) {
  // Ícono combinado de Radar + Renovación (en sintonía con Radar de clientes)
  return (
    <SvgIcon {...props} sx={{ fontSize: 18 }}>
      <path
        d="M21 12a9 9 0 1 1-3.2-6.9"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <polyline
        points="21 3 21 8 16 8"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle
        cx="12"
        cy="12"
        r="4.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeDasharray="3 2"
      />
      <circle cx="12" cy="12" r="1.6" fill="currentColor" />
    </SvgIcon>
  );
}

const NIVEL_CONFIG = {
  VENCIDO: { label: 'VENCIDO', bg: '#fee2e2', color: '#b91c1c', border: '#fca5a5' },
  URGENTE: { label: 'URGENTE', bg: '#ffedd5', color: '#c2410c', border: '#fdba74' },
  PROXIMO: { label: 'PRÓXIMO', bg: '#fef3c7', color: '#b45309', border: '#fcd34d' },
};

export default function CrmNotificacionesBell({ onNavigateCrm, collapsed = false }) {
  const [anchorEl, setAnchorEl] = useState(null);
  const [notificaciones, setNotificaciones] = useState([]);
  const [totalNoLeidas, setTotalNoLeidas] = useState(0);
  const [loading, setLoading] = useState(false);
  const [procesandoTodas, setProcesandoTodas] = useState(false);

  const cargarNotificaciones = useCallback(async () => {
    try {
      setLoading(true);
      const data = await crmService.listarNotificaciones(false);
      const lista = Array.isArray(data?.notificaciones) ? data.notificaciones : [];
      setNotificaciones(lista);
      setTotalNoLeidas(
        typeof data?.totalNoLeidas === 'number'
          ? data.totalNoLeidas
          : lista.filter((n) => !n.leida).length,
      );
    } catch {
      // Silencioso en navegación para no interrumpir la vista actual
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void cargarNotificaciones();
    const unsubscribe = crmService.conectarStreamNotificaciones((nueva) => {
      setNotificaciones((prev) => {
        if (prev.some((item) => item.id === nueva.id)) return prev;
        return [nueva, ...prev];
      });
      if (!nueva.leida) {
        setTotalNoLeidas((prev) => prev + 1);
      }
    });
    return () => {
      unsubscribe();
    };
  }, [cargarNotificaciones]);

  const handleOpen = (e) => {
    setAnchorEl(e.currentTarget);
    void cargarNotificaciones();
  };

  const handleClose = () => {
    setAnchorEl(null);
  };

  const handleMarcarLeida = async (e, notif) => {
    e.stopPropagation();
    if (notif.leida) return;
    try {
      await crmService.marcarNotificacionLeida(notif.id);
      setNotificaciones((prev) =>
        prev.map((item) => (item.id === notif.id ? { ...item, leida: true } : item)),
      );
      setTotalNoLeidas((prev) => Math.max(0, prev - 1));
    } catch {
      // Ignorar error puntual
    }
  };

  const handleMarcarTodas = async () => {
    if (totalNoLeidas === 0 || procesandoTodas) return;
    try {
      setProcesandoTodas(true);
      await crmService.marcarTodasLeidas();
      setNotificaciones((prev) => prev.map((item) => ({ ...item, leida: true })));
      setTotalNoLeidas(0);
    } catch {
      // Ignorar error puntual
    } finally {
      setProcesandoTodas(false);
    }
  };

  const handleClickAlerta = async (notif) => {
    if (!notif.leida) {
      try {
        await crmService.marcarNotificacionLeida(notif.id);
        setNotificaciones((prev) =>
          prev.map((item) => (item.id === notif.id ? { ...item, leida: true } : item)),
        );
        setTotalNoLeidas((prev) => Math.max(0, prev - 1));
      } catch {
        // Continuar navegación aunque falle el marcado
      }
    }
    handleClose();
    if (onNavigateCrm) {
      onNavigateCrm();
    }
  };

  const tieneCritica = notificaciones.some(
    (n) =>
      !n.leida &&
      ((n.nivelAlerta || '').toUpperCase() === 'VENCIDO' ||
        (n.nivelAlerta || '').toUpperCase() === 'URGENTE'),
  );
  const badgeBg = tieneCritica ? '#dc2626' : '#f59e0b';
  const badgeColor = tieneCritica ? '#ffffff' : '#0f172a';
  const open = Boolean(anchorEl);

  return (
    <>
      <Tooltip
        title={
          totalNoLeidas > 0
            ? `Alertas renovaciones (${totalNoLeidas} sin leer)`
            : 'Alertas renovaciones (sin renovaciones pendientes)'
        }
        placement="right"
        arrow
        disableHoverListener={!collapsed}
      >
        <button
          type="button"
          className={`nav-item ${open ? 'active' : ''}`}
          onClick={handleOpen}
          style={{ justifyContent: collapsed ? 'center' : 'space-between', position: 'relative' }}
          aria-label="Alertas renovaciones"
        >
          <span style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span className="nav-icon" style={{ position: 'relative', display: 'inline-flex' }}>
              <BellIcon />
              {collapsed && totalNoLeidas > 0 && (
                <span
                  style={{
                    position: 'absolute',
                    top: '-4px',
                    right: '-5px',
                    minWidth: '15px',
                    height: '15px',
                    borderRadius: '999px',
                    backgroundColor: badgeBg,
                    color: badgeColor,
                    fontSize: '9.5px',
                    fontWeight: 800,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '0 3px',
                    lineHeight: 1,
                  }}
                >
                  {totalNoLeidas > 99 ? '99+' : totalNoLeidas}
                </span>
              )}
            </span>
            {!collapsed && <span>Alertas renovaciones</span>}
          </span>

          {!collapsed && totalNoLeidas > 0 && (
            <span
              style={{
                backgroundColor: badgeBg,
                color: badgeColor,
                fontWeight: 800,
                fontSize: '11px',
                borderRadius: '999px',
                padding: '1px 7px',
                lineHeight: 1.4,
              }}
            >
              {totalNoLeidas > 99 ? '99+' : totalNoLeidas}
            </span>
          )}
        </button>
      </Tooltip>

      <Popover
        open={open}
        anchorEl={anchorEl}
        onClose={handleClose}
        anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'left' }}
        slotProps={{
          paper: {
            sx: {
              width: 390,
              maxWidth: '92vw',
              maxHeight: '78vh',
              borderRadius: '14px',
              boxShadow: '0 18px 40px rgba(15, 23, 42, 0.22)',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              ml: 1,
            },
          },
        }}
      >
        {/* Cabecera del Popover */}
        <div
          style={{
            padding: '12px 16px',
            borderBottom: '1px solid #e2e8f0',
            backgroundColor: '#f8fafc',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
          }}
        >
          <div>
            <div style={{ fontWeight: 800, fontSize: '14px', color: '#0f2a4a' }}>
              Alertas renovaciones
            </div>
            <div style={{ fontSize: '11.5px', color: '#64748b' }}>
              {totalNoLeidas > 0
                ? `${totalNoLeidas} alerta${totalNoLeidas === 1 ? '' : 's'} sin leer`
                : 'Al día con tus vencimientos'}
            </div>
          </div>

          {totalNoLeidas > 0 && (
            <Button
              size="small"
              disabled={procesandoTodas}
              onClick={() => void handleMarcarTodas()}
              sx={{
                textTransform: 'none',
                fontSize: '11.5px',
                fontWeight: 700,
                color: '#0284c7',
              }}
            >
              {procesandoTodas ? 'Marcando...' : 'Marcar todas'}
            </Button>
          )}
        </div>

        {/* Cuerpo */}
        <div style={{ overflowY: 'auto', maxHeight: '420px' }}>
          {loading && notificaciones.length === 0 ? (
            <div
              style={{
                padding: '28px 16px',
                textAlign: 'center',
                color: '#64748b',
                fontSize: '12.5px',
              }}
            >
              <CircularProgress size={18} sx={{ mr: 1, verticalAlign: 'middle' }} />
              Cargando alertas...
            </div>
          ) : notificaciones.length === 0 ? (
            <div
              style={{
                padding: '28px 16px',
                textAlign: 'center',
                color: '#64748b',
                fontSize: '12.5px',
              }}
            >
              No tienes alertas de vencimiento o re-muestreo registradas.
            </div>
          ) : (
            notificaciones.slice(0, 25).map((notif) => {
              const nivelKey = (notif.nivelAlerta || 'PROXIMO').toUpperCase();
              const cfg = NIVEL_CONFIG[nivelKey] || NIVEL_CONFIG.PROXIMO;

              return (
                <div
                  key={notif.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => void handleClickAlerta(notif)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      void handleClickAlerta(notif);
                    }
                  }}
                  style={{
                    padding: '11px 14px',
                    borderBottom: '1px solid #f1f5f9',
                    backgroundColor: notif.leida ? '#ffffff' : '#f0f9ff',
                    cursor: 'pointer',
                    transition: 'background-color 0.15s ease',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '8px',
                      marginBottom: '4px',
                    }}
                  >
                    <span
                      style={{
                        fontSize: '10px',
                        fontWeight: 800,
                        padding: '2px 7px',
                        borderRadius: '999px',
                        backgroundColor: cfg.bg,
                        color: cfg.color,
                        border: `1px solid ${cfg.border}`,
                      }}
                    >
                      {cfg.label}
                    </span>
                    <span style={{ fontSize: '10.5px', color: '#64748b' }}>
                      {formatearFechaHora(notif.fechaEnvio)}
                    </span>
                  </div>

                  <div
                    style={{
                      fontSize: '12.5px',
                      fontWeight: notif.leida ? 600 : 800,
                      color: '#0f172a',
                      marginBottom: '3px',
                    }}
                  >
                    {notif.titulo}
                  </div>

                  <div style={{ fontSize: '12px', color: '#475569', lineHeight: 1.35 }}>
                    {notif.mensaje}
                  </div>

                  {!notif.leida && (
                    <div style={{ marginTop: '6px', textAlign: 'right' }}>
                      <button
                        type="button"
                        onClick={(e) => void handleMarcarLeida(e, notif)}
                        style={{
                          background: 'none',
                          border: 'none',
                          padding: 0,
                          color: '#0284c7',
                          fontSize: '11px',
                          fontWeight: 700,
                          cursor: 'pointer',
                          textDecoration: 'underline',
                        }}
                      >
                        Marcar leída
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Pie */}
        <div
          style={{
            padding: '10px 14px',
            borderTop: '1px solid #e2e8f0',
            backgroundColor: '#f8fafc',
            textAlign: 'center',
          }}
        >
          <Button
            size="small"
            fullWidth
            variant="outlined"
            onClick={() => {
              handleClose();
              if (onNavigateCrm) onNavigateCrm();
            }}
            sx={{
              textTransform: 'none',
              fontWeight: 700,
              fontSize: '12px',
              borderRadius: '8px',
            }}
          >
            Ir a Seguimiento de Monitoreo
          </Button>
        </div>
      </Popover>
    </>
  );
}
