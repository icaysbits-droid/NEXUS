import { useId, useRef, useState } from 'react';
import Tooltip from '@mui/material/Tooltip';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import SvgIcon from '@mui/material/SvgIcon';
import {
  bandejasDisponibles,
  ETIQUETAS_BANDEJA,
  seleccionarBandeja,
  useBandejaSupervision,
  useConteosBandeja
} from '../../services/supervisionBandejaService';

function ChevronAbajoIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 16 }}>
      <polyline
        points="6 9 12 15 18 9"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </SvgIcon>
  );
}

function ConteoBandeja({ valor }) {
  if (valor === null || valor === undefined) return null;
  return <span className={`nav-subitem-badge ${valor === 0 ? 'cero' : ''}`}>{valor}</span>;
}

/**
 * Opción "Supervisión" del menú lateral como desplegable con sus bandejas.
 * La Jefa ve Por revisar, Por autorizar y Completos; la Ejecutiva no ve "Por autorizar"
 * porque solo revisa (prop `puedeAutorizar`). Con el menú minimizado, las bandejas
 * se abren en un menú flotante.
 */
export default function NavSupervisionDesplegable({
  activeTab,
  setActiveTab,
  collapsed = false,
  icono = null,
  puedeAutorizar = false
}) {
  const bandejas = bandejasDisponibles(puedeAutorizar);
  const enSupervision = activeTab === 'supervision';
  const bandejaActual = useBandejaSupervision();
  const conteos = useConteosBandeja();

  const [abierto, setAbierto] = useState(enSupervision);
  const [tabPrevio, setTabPrevio] = useState(activeTab);
  const [anclaMenu, setAnclaMenu] = useState(null);
  const botonPadreRef = useRef(null);
  const idSublista = useId();
  const idMenu = useId();

  // Al entrar a Supervisión (p. ej. desde el menú flotante) el desplegable se abre.
  if (tabPrevio !== activeTab) {
    setTabPrevio(activeTab);
    if (activeTab === 'supervision') setAbierto(true);
  }

  const irABandeja = (bandeja) => {
    seleccionarBandeja(bandeja);
    setAnclaMenu(null);
    if (setActiveTab) setActiveTab('supervision');
  };

  const handleClickPadre = (event) => {
    if (collapsed) {
      setAnclaMenu(event.currentTarget);
      return;
    }
    setAbierto((prev) => !prev);
  };

  const handleKeyDownSublista = (event) => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      setAbierto(false);
      botonPadreRef.current?.focus();
    }
  };

  const claseEstadoPadre = enSupervision ? (collapsed ? 'active' : 'padre-activo') : '';
  const menuAbierto = Boolean(anclaMenu);

  return (
    <div className="nav-grupo">
      <Tooltip title="Supervisión" placement="right" arrow disableHoverListener={!collapsed || menuAbierto}>
        <button
          ref={botonPadreRef}
          type="button"
          className={`nav-item nav-item-padre ${claseEstadoPadre}`}
          onClick={handleClickPadre}
          aria-expanded={collapsed ? menuAbierto : abierto}
          aria-controls={collapsed ? (menuAbierto ? idMenu : undefined) : abierto ? idSublista : undefined}
          aria-haspopup={collapsed ? 'menu' : undefined}
          aria-label={collapsed ? 'Supervisión' : undefined}
        >
          <span className="nav-item-padre-contenido">
            <span className="nav-icon">{icono}</span>
            {!collapsed && <span>Supervisión</span>}
          </span>
          {!collapsed && <ChevronAbajoIcon className={`nav-chevron ${abierto ? 'abierto' : ''}`} />}
        </button>
      </Tooltip>

      {!collapsed && abierto && (
        <div
          id={idSublista}
          className="nav-sublista"
          role="group"
          aria-label="Bandejas de supervisión"
          onKeyDown={handleKeyDownSublista}
        >
          {bandejas.map((bandeja) => {
            const activa = enSupervision && bandejaActual === bandeja;
            return (
              <button
                key={bandeja}
                type="button"
                className={`nav-subitem ${activa ? 'active' : ''}`}
                aria-current={activa ? 'page' : undefined}
                onClick={() => irABandeja(bandeja)}
              >
                <span>{ETIQUETAS_BANDEJA[bandeja]}</span>
                <ConteoBandeja valor={conteos ? conteos[bandeja] : null} />
              </button>
            );
          })}
        </div>
      )}

      <Menu
        anchorEl={anclaMenu}
        open={menuAbierto}
        onClose={() => setAnclaMenu(null)}
        anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'left' }}
        slotProps={{
          list: { id: idMenu, 'aria-label': 'Bandejas de supervisión', dense: true },
          paper: { sx: { ml: 1, minWidth: 190, borderRadius: '10px' } }
        }}
      >
        {bandejas.map((bandeja) => {
          const activa = enSupervision && bandejaActual === bandeja;
          return (
            <MenuItem
              key={bandeja}
              selected={activa}
              aria-current={activa ? 'page' : undefined}
              onClick={() => irABandeja(bandeja)}
              sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, fontSize: '13px' }}
            >
              <span>{ETIQUETAS_BANDEJA[bandeja]}</span>
              <ConteoBandeja valor={conteos ? conteos[bandeja] : null} />
            </MenuItem>
          );
        })}
      </Menu>
    </div>
  );
}
