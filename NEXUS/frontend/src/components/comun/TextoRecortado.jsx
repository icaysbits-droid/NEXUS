import { useEffect, useRef, useState } from 'react';
import Popover from '@mui/material/Popover';
import Typography from '@mui/material/Typography';

export default function TextoRecortado({
  texto,
  lineas = 1,
  detalle = '',
  ariaLabel = '',
  className = '',
  style = {},
}) {
  const textRef = useRef(null);
  const [recortado, setRecortado] = useState(false);
  const [anchorEl, setAnchorEl] = useState(null);

  const textoSeguro = texto ?? '';

  useEffect(() => {
    const el = textRef.current;
    if (!el) return;

    const medir = () => {
      if (lineas <= 1) {
        setRecortado(el.scrollWidth > el.clientWidth + 1);
      } else {
        setRecortado(
          el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1,
        );
      }
    };

    medir();

    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(medir);
    observer.observe(el);
    return () => observer.disconnect();
  }, [textoSeguro, lineas]);

  const abrirPopover = (target) => {
    if (!recortado || !target) return;
    setAnchorEl(target);
  };

  const handleClick = (e) => {
    if (!recortado) return;
    e.stopPropagation();
    abrirPopover(e.currentTarget);
  };

  const handleKeyDown = (e) => {
    if (!recortado) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      e.stopPropagation();
      abrirPopover(e.currentTarget);
    }
  };

  const baseClampStyle =
    lineas <= 1
      ? {
          display: 'block',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }
      : {
          display: '-webkit-box',
          WebkitLineClamp: lineas,
          WebkitBoxOrient: 'vertical',
          overflow: 'hidden',
          whiteSpace: 'normal',
          wordBreak: 'break-word',
        };

  return (
    <>
      <span
        ref={textRef}
        className={`${recortado ? 'texto-recortado-interactivo' : ''} ${className}`.trim()}
        role={recortado ? 'button' : undefined}
        tabIndex={recortado ? 0 : undefined}
        aria-label={recortado ? ariaLabel || String(textoSeguro) : undefined}
        aria-expanded={recortado ? Boolean(anchorEl) : undefined}
        onClick={handleClick}
        onKeyDown={handleKeyDown}
        style={{
          ...baseClampStyle,
          ...style,
        }}
      >
        {textoSeguro}
      </span>

      <Popover
        open={Boolean(anchorEl)}
        anchorEl={anchorEl}
        onClose={() => setAnchorEl(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        transformOrigin={{ vertical: 'top', horizontal: 'left' }}
        slotProps={{
          paper: {
            sx: {
              maxWidth: 360,
              p: 1.5,
              borderRadius: '10px',
              boxShadow: '0 10px 25px rgba(15, 23, 42, 0.16)',
            },
          },
        }}
      >
        <Typography
          variant="body2"
          sx={{ fontWeight: 700, color: '#0f172a', whiteSpace: 'normal', wordBreak: 'break-word' }}
        >
          {textoSeguro}
        </Typography>
        {detalle ? (
          <Typography
            variant="caption"
            sx={{ display: 'block', mt: 0.75, color: '#475569', whiteSpace: 'normal' }}
          >
            {detalle}
          </Typography>
        ) : null}
      </Popover>
    </>
  );
}
