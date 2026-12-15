import { useEffect, useMemo, useRef, useState } from 'react';
import Dialog from '@mui/material/Dialog';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import SvgIcon from '@mui/material/SvgIcon';
import CircularProgress from '@mui/material/CircularProgress';
import type { SvgIconProps } from '@mui/material/SvgIcon';
import CotizacionDocumentoVEF04 from './CotizacionDocumentoVEF04';
import { FirmaApiError, obtenerFirmasCotizacion } from '../../services/firmaService';
import {
  construirDocumentoVEF04,
  documentoLlevaFirmas,
  resolverMetaVEF04,
  TELEFONO_NO_REGISTRADO
} from '../../services/cotizacionDocumentoService';
import type { FirmasCotizacion } from '../../types/firmas';
import type { CotizacionPreviewModalProps, CotizacionVEF04Metadata } from '../../types/cotizacion';
import { formatMoneyMXN } from '../../utils/cotizacionVef04';
import '../../css/CotizacionVEF04.css';

function CloseIcon(props: SvgIconProps) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 20 }}>
      <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" />
    </SvgIcon>
  );
}

function PrintIcon(props: SvgIconProps) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 17 }}>
      <path d="M19 8H5c-1.66 0-3 1.34-3 3v6h4v4h12v-4h4v-6c0-1.66-1.34-3-3-3zm-3 11H8v-5h8v5zm3-7c-.55 0-1-.45-1-1s.45-1 1-1 1 .45 1 1-.45 1-1 1zm-1-9H6v4h12V3z" />
    </SvgIcon>
  );
}

function WhatsAppIcon(props: SvgIconProps) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 16 }}>
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91C2.13 13.66 2.59 15.36 3.45 16.86L2.05 22L7.3 20.62C8.75 21.41 10.38 21.83 12.04 21.83C17.5 21.83 21.95 17.38 21.95 11.92C21.95 9.27 20.92 6.78 19.05 4.91C17.18 3.03 14.69 2 12.04 2Z" />
    </SvgIcon>
  );
}

function UpgradeDocIcon(props: SvgIconProps) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 16 }}>
      <path d="M14 2H6c-1.1 0-1.99.9-1.99 2L4 20c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8l-6-6zm-2 16l-4-4h2.5v-3h3v3H16l-4 4zm1-9V3.5L18.5 9H13z" />
    </SvgIcon>
  );
}

const escapeHtmlAttr = (val: string): string =>
  val
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

interface FirmasFetchState {
  cotId: string;
  data: FirmasCotizacion | null;
  aviso: string | null;
  bloqueoImpresion?: boolean;
}

export default function CotizacionPreviewModal({
  open,
  onClose,
  cotizacion,
  clientes = [],
  catalogoModelos = [],
  user = null,
  metaOverride = null,
  modoVistaPreviaBorrador = false,
  onFormalizarVEF04,
  onEnviarWhatsApp
}: CotizacionPreviewModalProps) {
  const [enviandoWa, setEnviandoWa] = useState<boolean>(false);
  const [firmasState, setFirmasState] = useState<FirmasFetchState>({
    cotId: '',
    data: null,
    aviso: null
  });
  const printRootRef = useRef<HTMLDivElement | null>(null);

  const cotIdActivo = cotizacion?.id ? String(cotizacion.id) : '';
  const esBorradorLocal = Boolean(modoVistaPreviaBorrador) || !cotIdActivo || cotIdActivo.startsWith('preview-');

  const metaResuelta: CotizacionVEF04Metadata = useMemo(
    () => resolverMetaVEF04(cotizacion, metaOverride),
    [cotizacion, metaOverride]
  );

  const esRapida = metaResuelta.tipoEmision === 'RAPIDA';
  const esModoSinFirmas = !documentoLlevaFirmas(metaResuelta, esBorradorLocal);

  // Consultar GET /api/cotizaciones/{id}/firmas solo al abrir el PDF oficial y limpiar al cerrar (F2)
  useEffect(() => {
    let cancelado = false;
    if (!open || esModoSinFirmas) {
      return () => {
        cancelado = true;
      };
    }

    obtenerFirmasCotizacion(cotIdActivo)
      .then((data) => {
        if (!cancelado) {
          setFirmasState({ cotId: cotIdActivo, data, aviso: null, bloqueoImpresion: false });
        }
      })
      .catch((err: unknown) => {
        if (cancelado) return;
        const status = err instanceof FirmaApiError ? err.status : 0;
        const esErrorAuthOPermisos = status === 401 || status === 403;
        const aviso =
          status === 401
            ? 'Tu sesión expiró. Inicia sesión nuevamente para consultar e imprimir las firmas oficiales.'
            : status === 403
              ? 'No tienes permisos para consultar las firmas oficiales de esta cotización.'
              : 'No fue posible cargar las imágenes de firma; el documento se muestra solo con nombres.';
        setFirmasState({
          cotId: cotIdActivo,
          data: null,
          aviso,
          bloqueoImpresion: esErrorAuthOPermisos
        });
      });

    return () => {
      cancelado = true;
    };
  }, [open, cotIdActivo, esModoSinFirmas]);

  const cargandoFirmas = open && !esModoSinFirmas && firmasState.cotId !== cotIdActivo;
  const firmasDoc = open && !esModoSinFirmas && firmasState.cotId === cotIdActivo ? firmasState.data : null;
  const avisoFirmas = open && !esModoSinFirmas && firmasState.cotId === cotIdActivo ? firmasState.aviso : null;
  const bloqueoImpresion =
    open && !esModoSinFirmas && firmasState.cotId === cotIdActivo && Boolean(firmasState.bloqueoImpresion);

  const handleCerrarModal = () => {
    setFirmasState({ cotId: '', data: null, aviso: null, bloqueoImpresion: false });
    onClose();
  };

  if (!cotizacion) return null;

  const documento = construirDocumentoVEF04({
    cotizacion,
    meta: metaResuelta,
    clientes,
    catalogoModelos,
    user,
    firmas: firmasDoc,
    esBorradorLocal
  });
  const { folio, nombreClienteMostrado, telefonoMostrado, totalMostrar } = documento;

  const handlePrintPdf = () => {
    if (cargandoFirmas || bloqueoImpresion) return;
    const printNode = printRootRef.current;
    if (!printNode) {
      window.print();
      return;
    }

    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const doc = iframe.contentDocument || iframe.contentWindow?.document;
    if (!doc) {
      document.body.removeChild(iframe);
      window.print();
      return;
    }

    const styleTags = Array.from(document.querySelectorAll('style, link[rel="stylesheet"]'))
      .map((el) => el.outerHTML)
      .join('\n');

    const tituloArchivo = escapeHtmlAttr(
      esRapida ? `ICAYS_Rapida_${folio}` : `ICAYS_VEF04_${folio}`
    );

    doc.open();
    doc.write(`<!DOCTYPE html>
<html lang="es">
  <head>
    <meta charset="utf-8" />
    <title>${tituloArchivo}</title>
    ${styleTags}
    <style>
      @page { size: letter portrait; margin: 0; }
      html, body {
        margin: 0 !important;
        padding: 0 !important;
        background: #ffffff !important;
        overflow: visible !important;
        height: auto !important;
      }
      .vef04-print-root {
        display: block !important;
        position: static !important;
        width: 100% !important;
        margin: 0 !important;
        padding: 0 !important;
      }
      .vef04-page {
        width: 215.9mm !important;
        height: 279mm !important;
        min-height: 279mm !important;
        margin: 0 auto !important;
        box-shadow: none !important;
        border-radius: 0 !important;
        page-break-after: always !important;
        break-after: page !important;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }
      .vef04-page.vef04-page-rapida {
        height: auto !important;
        min-height: 260mm !important;
      }
      .vef04-page:last-child {
        page-break-after: auto !important;
        break-after: auto !important;
      }
    </style>
  </head>
  <body>
    <div class="vef04-print-root">${printNode.innerHTML}</div>
  </body>
</html>`);
    doc.close();

    const triggerPrint = () => {
      const win = iframe.contentWindow;
      if (!win) {
        document.body.removeChild(iframe);
        return;
      }
      win.focus();
      win.print();
      window.setTimeout(() => {
        if (document.body.contains(iframe)) {
          document.body.removeChild(iframe);
        }
      }, 1500);
    };

    const imgs = Array.from(doc.images);
    if (imgs.length === 0) {
      window.setTimeout(triggerPrint, 120);
    } else {
      const waitImage = (img: HTMLImageElement): Promise<void> =>
        new Promise((resolve) => {
          const finish = () => {
            if (typeof img.decode === 'function') {
              img.decode().catch(() => undefined).finally(resolve);
            } else {
              resolve();
            }
          };
          if (img.complete) {
            finish();
          } else {
            img.onload = finish;
            img.onerror = () => resolve();
          }
        });

      void Promise.all(imgs.map(waitImage)).then(() => {
        window.setTimeout(triggerPrint, 120);
      });
    }
  };

  const handleDispatchWhatsApp = async () => {
    if (!onEnviarWhatsApp) return;
    try {
      setEnviandoWa(true);
      await onEnviarWhatsApp(cotizacion, telefonoMostrado !== TELEFONO_NO_REGISTRADO ? telefonoMostrado : undefined);
    } finally {
      setEnviandoWa(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={handleCerrarModal}
      maxWidth="lg"
      fullWidth
      slotProps={{
        paper: {
          sx: {
            borderRadius: '12px',
            overflow: 'hidden',
            maxHeight: '94vh'
          }
        }
      }}
    >
      {/* BARRA SUPERIOR (NO SE IMPRIME) */}
      <div className="vef04-modal-toolbar vef04-no-print">
        <div className="vef04-modal-toolbar-left">
          <div>
            <div style={{ fontWeight: 800, fontSize: '14px' }}>
              {esRapida ? `Vista Rápida (1 Pág.) — ${folio}` : `Cotización Oficial VEF-04 — ${folio}`}
            </div>
            <div style={{ fontSize: '11px', opacity: 0.8 }}>
              {nombreClienteMostrado} · Total: {formatMoneyMXN(totalMostrar)} MXN
            </div>
          </div>
        </div>

        <div className="vef04-modal-toolbar-actions">
          {esRapida && onFormalizarVEF04 && (
            <Button
              variant="contained"
              size="small"
              startIcon={<UpgradeDocIcon />}
              onClick={() => onFormalizarVEF04(cotizacion, metaResuelta)}
              sx={{
                textTransform: 'none',
                fontWeight: 700,
                backgroundColor: '#f59e0b',
                color: '#0f172a',
                borderRadius: '7px',
                '&:hover': { backgroundColor: '#d97706', color: '#ffffff' }
              }}
            >
              Formalizar a VEF-04
            </Button>
          )}

          {onEnviarWhatsApp && (
            <Button
              variant="contained"
              size="small"
              disabled={enviandoWa}
              startIcon={enviandoWa ? <CircularProgress size={14} color="inherit" /> : <WhatsAppIcon />}
              onClick={handleDispatchWhatsApp}
              sx={{
                textTransform: 'none',
                fontWeight: 700,
                backgroundColor: '#25D366',
                color: '#ffffff',
                borderRadius: '7px',
                '&:hover': { backgroundColor: '#1eb855' }
              }}
            >
              {enviandoWa ? 'Enviando...' : 'Enviar por WhatsApp'}
            </Button>
          )}

          <Button
            variant="contained"
            size="small"
            disabled={cargandoFirmas || bloqueoImpresion}
            startIcon={cargandoFirmas ? <CircularProgress size={14} color="inherit" /> : <PrintIcon />}
            onClick={handlePrintPdf}
            sx={{
              textTransform: 'none',
              fontWeight: 700,
              backgroundColor: '#0284c7',
              borderRadius: '7px',
              '&:hover': { backgroundColor: '#0369a1' }
            }}
          >
            {cargandoFirmas ? 'Cargando firmas...' : 'Imprimir / Guardar PDF'}
          </Button>

          <IconButton size="small" onClick={handleCerrarModal} sx={{ color: '#cbd5e1' }}>
            <CloseIcon />
          </IconButton>
        </div>
      </div>

      {avisoFirmas && (
        <div
          className="vef04-no-print"
          style={{
            backgroundColor: '#f8fafc',
            borderBottom: '1px solid #e2e8f0',
            color: '#475569',
            fontSize: '12px',
            padding: '7px 20px',
            textAlign: 'center'
          }}
        >
          {avisoFirmas}
        </div>
      )}

      {/* ÁREA DE DOCUMENTO */}
      <div className="vef04-preview-viewport">
        <div className="vef04-print-root" ref={printRootRef}>
          <CotizacionDocumentoVEF04 doc={documento} />
        </div>
      </div>
    </Dialog>
  );
}
