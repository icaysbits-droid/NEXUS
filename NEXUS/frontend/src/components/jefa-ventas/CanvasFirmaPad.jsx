import { useState, useEffect, useRef } from 'react';
import SignaturePad from 'signature_pad';
import Button from '@mui/material/Button';
import { exportTrimmedSignaturePng } from '../../services/firmaService';

const COLORES_TINTA = [
  { label: 'Azul Marino', value: '#0f2a4a' },
  { label: 'Negro', value: '#111827' },
  { label: 'Azul Bolígrafo', value: '#1d4ed8' }
];

/**
 * Componente interactivo de Lienzo para Firma Autógrafa (signature_pad con escalado HiDPI)
 */
export default function CanvasFirmaPad({ onFirmaCapturada, onLimpiar }) {
  const canvasRef = useRef(null);
  const padRef = useRef(null);
  const onFirmaCapturadaRef = useRef(onFirmaCapturada);
  const [tieneTrazos, setTieneTrazos] = useState(false);
  const [grosor, setGrosor] = useState(1.0);
  const [colorTinta, setColorTinta] = useState('#0f2a4a');

  useEffect(() => {
    onFirmaCapturadaRef.current = onFirmaCapturada;
  }, [onFirmaCapturada]);

  useEffect(() => {
    if (!padRef.current) return;
    padRef.current.minWidth = Math.max(0.25, Number((grosor * 0.45).toFixed(2)));
    padRef.current.maxWidth = Math.max(0.5, Number((grosor * 1.15).toFixed(2)));
    padRef.current.penColor = colorTinta;
  }, [grosor, colorTinta]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const pad = new SignaturePad(canvas, {
      minWidth: 0.45,
      maxWidth: 1.15,
      penColor: '#0f2a4a',
      backgroundColor: 'rgba(0, 0, 0, 0)',
      throttle: 8
    });
    padRef.current = pad;

    const syncCanvasSize = () => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      const ratio = Math.max(window.devicePixelRatio || 1, 1);
      const targetWidth = Math.round(rect.width * ratio);
      const targetHeight = Math.round(rect.height * ratio);

      if (canvas.width === targetWidth && canvas.height === targetHeight) return;

      const strokes = pad.toData();
      canvas.width = targetWidth;
      canvas.height = targetHeight;
      const ctx = canvas.getContext('2d');
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      pad.clear();
      if (strokes && strokes.length > 0) {
        pad.fromData(strokes);
      }
    };

    syncCanvasSize();

    const handleEndStroke = () => {
      const empty = pad.isEmpty();
      setTieneTrazos(!empty);
    };

    pad.addEventListener('endStroke', handleEndStroke);

    const resizeObserver = new ResizeObserver(() => {
      syncCanvasSize();
    });
    resizeObserver.observe(canvas);

    return () => {
      resizeObserver.disconnect();
      pad.removeEventListener('endStroke', handleEndStroke);
      pad.off();
      padRef.current = null;
    };
  }, []);

  const limpiar = () => {
    if (padRef.current) {
      padRef.current.clear();
    }
    setTieneTrazos(false);
    if (onLimpiar) onLimpiar();
  };

  const aceptarFirma = () => {
    const pad = padRef.current;
    const canvas = canvasRef.current;
    if (!pad || !canvas || pad.isEmpty()) return;
    if (onFirmaCapturadaRef.current) {
      onFirmaCapturadaRef.current(exportTrimmedSignaturePng(canvas));
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      {/* Barra de Plumilla: Medidor de grosor + Selector de color de tinta */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '10px',
          padding: '6px 10px',
          backgroundColor: '#f8fafc',
          border: '1px solid #e2e8f0',
          borderRadius: '8px'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ fontSize: '11px', fontWeight: 700, color: '#475569' }}>Grosor:</span>
          <input
            type="range"
            min="0.4"
            max="3.2"
            step="0.2"
            value={grosor}
            onChange={(e) => setGrosor(parseFloat(e.target.value))}
            aria-label="Grosor de plumilla"
            style={{ width: '95px', accentColor: '#0284c7', cursor: 'pointer' }}
          />
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '18px',
              height: '18px'
            }}
            title={`Grosor actual: ${grosor.toFixed(1)}`}
          >
            <span
              style={{
                width: `${Math.max(3, Math.round(grosor * 4.5))}px`,
                height: `${Math.max(3, Math.round(grosor * 4.5))}px`,
                borderRadius: '50%',
                backgroundColor: colorTinta,
                display: 'block'
              }}
            />
          </span>
          <span style={{ fontSize: '11px', fontWeight: 700, color: '#0f172a', minWidth: '30px' }}>
            {grosor.toFixed(1)}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <span style={{ fontSize: '11px', fontWeight: 700, color: '#475569' }}>Tinta:</span>
          {COLORES_TINTA.map((c) => {
            const activo = colorTinta.toLowerCase() === c.value.toLowerCase();
            return (
              <button
                key={c.value}
                type="button"
                title={c.label}
                onClick={() => setColorTinta(c.value)}
                style={{
                  width: '18px',
                  height: '18px',
                  borderRadius: '50%',
                  backgroundColor: c.value,
                  border: activo ? '2px solid #0284c7' : '1.5px solid #cbd5e1',
                  outline: activo ? '2px solid #bae6fd' : 'none',
                  cursor: 'pointer',
                  padding: 0
                }}
              />
            );
          })}
          <input
            type="color"
            value={colorTinta}
            onChange={(e) => setColorTinta(e.target.value)}
            title="Otro color de tinta"
            aria-label="Color personalizado de tinta"
            style={{
              width: '22px',
              height: '20px',
              padding: 0,
              border: '1px solid #cbd5e1',
              borderRadius: '4px',
              backgroundColor: 'transparent',
              cursor: 'pointer'
            }}
          />
        </div>
      </div>

      <div
        style={{
          border: '2px dashed #cbd5e1',
          borderRadius: '8px',
          backgroundColor: '#ffffff',
          position: 'relative',
          overflow: 'hidden',
          touchAction: 'none'
        }}
      >
        <canvas
          ref={canvasRef}
          style={{
            display: 'block',
            width: '100%',
            height: '150px',
            cursor: 'crosshair',
            backgroundColor: 'transparent'
          }}
        />
        {!tieneTrazos && (
          <div
            style={{
              position: 'absolute',
              top: '50%',
              left: '50%',
              transform: 'translate(-50%, -50%)',
              color: '#94a3b8',
              fontSize: '12px',
              pointerEvents: 'none',
              textAlign: 'center'
            }}
          >
            ✍️ Trace su firma autógrafa aquí con el ratón, lápiz o pantalla táctil
          </div>
        )}
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
        <span style={{ fontSize: '11px', color: '#64748b' }}>
          Realiza todos los trazos que necesites y presiona <strong>Aceptar Firma</strong> al terminar.
        </span>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Button
            size="small"
            onClick={limpiar}
            disabled={!tieneTrazos}
            sx={{ textTransform: 'none', fontSize: '11.5px', color: '#64748b' }}
          >
            Borrar / Limpiar
          </Button>
          <Button
            variant="contained"
            size="small"
            onClick={aceptarFirma}
            disabled={!tieneTrazos}
            sx={{
              textTransform: 'none',
              fontSize: '12px',
              fontWeight: 600,
              backgroundColor: '#16a34a',
              borderRadius: '6px',
              boxShadow: 'none',
              '&:hover': { backgroundColor: '#15803d', boxShadow: 'none' }
            }}
          >
            Aceptar Firma
          </Button>
        </div>
      </div>
    </div>
  );
}
