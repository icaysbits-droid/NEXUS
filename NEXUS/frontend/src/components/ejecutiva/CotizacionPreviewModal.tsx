import { useEffect, useMemo, useRef, useState } from 'react';
import Dialog from '@mui/material/Dialog';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import SvgIcon from '@mui/material/SvgIcon';
import CircularProgress from '@mui/material/CircularProgress';
import type { SvgIconProps } from '@mui/material/SvgIcon';
import logoIcaysOficial from '../../assets/iconos/icays_logo_oficial.png';
import selloConfidencialIcays from '../../assets/iconos/icays_documento_confidencial.png';
import { FirmaApiError, obtenerFirmasCotizacion } from '../../services/firmaService';
import type { FirmasCotizacion } from '../../types/firmas';
import type {
  CotizacionPreviewModalProps,
  CotizacionVEF04Metadata,
  NotaOperativaItem
} from '../../types/cotizacion';
import {
  ACREDITACIONES_EMA_ICAYS,
  APROBACIONES_OFICIALES_ICAYS,
  calcularTotalesCotizacion,
  construirNotasInteligentes,
  DATOS_BANCARIOS_ICAYS,
  DATOS_CONTACTO_ICAYS,
  DEFAULT_CONDICION_ESPECIAL,
  DEFAULT_DATOS_OPERATIVOS,
  ESTATUS_S_META,
  extraerDatosFiscalesDeCliente,
  FORMA_PAGO_LABELS,
  formatMoneyMXN,
  FRECUENCIA_MUESTREO_LABELS,
  FRECUENCIA_SERVICIO_LABELS,
  MOTIVO_ESPECIAL_OPTIONS,
  numeroALetrasMXN,
  obtenerMetaVEF04,
  obtenerParametrosPorModelo,
  RESPONSABLE_MUESTREO_LABELS,
  TIEMPO_ENTREGA_LABELS
} from '../../utils/cotizacionVef04';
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

interface EncabezadoProps {
  folio: string;
  pagina: number;
  totalPaginas: number;
  claveDocumento: string;
}

function EncabezadoCorporativoVEF04({ folio, pagina, totalPaginas, claveDocumento }: EncabezadoProps) {
  return (
    <header className="vef04-header">
      <div className="vef04-brand-block">
        <img src={logoIcaysOficial} alt="ICAYS Logo Oficial" className="vef04-logo-img" />
        <div>
          <div className="vef04-brand-name">ICAYS · LABORATORIO DE ENSAYOS</div>
          <div className="vef04-brand-sub">{DATOS_CONTACTO_ICAYS.razonSocial}</div>
          <div className="vef04-brand-contact">
            {DATOS_CONTACTO_ICAYS.direccion} · {DATOS_CONTACTO_ICAYS.correo} · Tel. {DATOS_CONTACTO_ICAYS.telefono}
          </div>
        </div>
      </div>

      <div className="vef04-sgc-box">
        <img
          src={selloConfidencialIcays}
          alt="ICAYS Documento Confidencial"
          className="vef04-confidential-img"
        />
        <table className="vef04-sgc-table">
          <tbody>
            <tr>
              <td className="vef04-sgc-label">Clave SGC</td>
              <td className="vef04-sgc-val">{claveDocumento}</td>
            </tr>
            <tr>
              <td className="vef04-sgc-label">Folio</td>
              <td className="vef04-sgc-val">{folio}</td>
            </tr>
            <tr>
              <td className="vef04-sgc-label">Paginación</td>
              <td className="vef04-sgc-val">
                Pág. {pagina} de {totalPaginas}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </header>
  );
}

function PieCorporativoVEF04({ folio }: { folio: string }) {
  return (
    <footer className="vef04-footer">
      <span>ICAYS NEXUS · Sistema de Gestión de Calidad (NMX-EC-17025-IMNC-2018)</span>
      <span>Folio: {folio} · {DATOS_CONTACTO_ICAYS.correo}</span>
    </footer>
  );
}

const escapeHtmlAttr = (val: string): string =>
  val
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const formatearFechaAutorizacion = (fecha?: string | null): string => {
  if (!fecha) return 'Sin fecha registrada';
  const parsed = new Date(fecha);
  if (Number.isNaN(parsed.getTime())) return fecha;
  return parsed.toLocaleDateString('es-MX', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  });
};

interface FirmasFetchState {
  cotId: string;
  data: FirmasCotizacion | null;
  aviso: string | null;
}

export default function CotizacionPreviewModal({
  open,
  onClose,
  cotizacion,
  clientes = [],
  catalogoModelos = [],
  user = null,
  metaOverride = null,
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
  const esBorradorLocal = !cotIdActivo || cotIdActivo.startsWith('preview-');

  // Consultar GET /api/cotizaciones/{id}/firmas solo al abrir el PDF y limpiar al cerrar (F2)
  useEffect(() => {
    let cancelado = false;
    if (!open || esBorradorLocal) {
      return () => {
        cancelado = true;
      };
    }

    obtenerFirmasCotizacion(cotIdActivo)
      .then((data) => {
        if (!cancelado) {
          setFirmasState({ cotId: cotIdActivo, data, aviso: null });
        }
      })
      .catch((err: unknown) => {
        if (cancelado) return;
        const aviso =
          err instanceof FirmaApiError && err.status === 403
            ? 'Vista previa solo con nombres (sin imágenes de firma por permisos de consulta).'
            : 'No fue posible cargar las imágenes de firma; el documento se muestra solo con nombres.';
        setFirmasState({ cotId: cotIdActivo, data: null, aviso });
      });

    return () => {
      cancelado = true;
    };
  }, [open, cotIdActivo, esBorradorLocal]);

  const cargandoFirmas = open && !esBorradorLocal && firmasState.cotId !== cotIdActivo;
  const firmasDoc = open && !esBorradorLocal && firmasState.cotId === cotIdActivo ? firmasState.data : null;
  const avisoFirmas = open && !esBorradorLocal && firmasState.cotId === cotIdActivo ? firmasState.aviso : null;

  const handleCerrarModal = () => {
    setFirmasState({ cotId: '', data: null, aviso: null });
    onClose();
  };

  const metaResuelta: CotizacionVEF04Metadata = useMemo(() => {
    if (metaOverride) return metaOverride;
    const stored = cotizacion ? obtenerMetaVEF04(cotizacion.id, cotizacion.folio) : null;
    if (stored) return stored;

    const matrizFallback = (cotizacion?.modelo?.matriz || 'AGUAS').toUpperCase();
    return {
      cotizacionId: cotizacion?.id,
      folio: cotizacion?.folio || 'COT-0001',
      tipoEmision: 'FORMAL_VEF04',
      datosOperativos: DEFAULT_DATOS_OPERATIVOS,
      condicionEspecial: DEFAULT_CONDICION_ESPECIAL,
      parametrosModelo: obtenerParametrosPorModelo(cotizacion?.modelo || null, matrizFallback, cotizacion?.modelo?.norma),
      notasOperativas: construirNotasInteligentes({
        responsableMuestreo: DEFAULT_DATOS_OPERATIVOS.responsableMuestreo,
        matriz: matrizFallback,
        tiempoEntrega: DEFAULT_DATOS_OPERATIVOS.tiempoEntrega,
        condicionEspecialActiva: false,
        incluirInformeImpreso: false
      }),
      updatedAt: new Date().toISOString()
    };
  }, [cotizacion, metaOverride]);

  const clienteResuelto = useMemo(() => {
    if (!cotizacion) return null;
    if (cotizacion.cliente && (cotizacion.cliente.razonSocial || cotizacion.cliente.razon_social)) {
      return cotizacion.cliente;
    }
    if (cotizacion.clienteId) {
      return clientes.find((c) => String(c.id) === String(cotizacion.clienteId)) || null;
    }
    return null;
  }, [cotizacion, clientes]);

  const modeloResuelto = useMemo(() => {
    if (!cotizacion) return null;
    if (cotizacion.modelo && (cotizacion.modelo.folioModelo || cotizacion.modelo.norma)) {
      return cotizacion.modelo;
    }
    if (cotizacion.modeloId) {
      return catalogoModelos.find((m) => String(m.id) === String(cotizacion.modeloId)) || null;
    }
    return null;
  }, [cotizacion, catalogoModelos]);

  if (!cotizacion) return null;

  const esRapida = metaResuelta.tipoEmision === 'RAPIDA';
  const folio = cotizacion.folio || metaResuelta.folio || 'COT-0001';
  const fechaEmision = cotizacion.fechaEmision || new Date().toISOString().slice(0, 10);
  const fechaVigencia = cotizacion.fechaVigencia || '30 días naturales';
  const datosFiscales = metaResuelta.datosFiscales || extraerDatosFiscalesDeCliente(clienteResuelto);
  const prospecto = metaResuelta.prospectoRapido;

  const nombreClienteMostrado =
    (esRapida ? prospecto?.nombreEmpresa : datosFiscales.razonSocial) ||
    datosFiscales.razonSocial ||
    clienteResuelto?.razonSocial ||
    clienteResuelto?.razon_social ||
    'Cliente / Prospecto';

  const telefonoMostrado =
    (esRapida ? prospecto?.whatsapp : datosFiscales.telefono) ||
    datosFiscales.telefono ||
    clienteResuelto?.telefono ||
    clienteResuelto?.telefonoContacto ||
    'No registrado';

  const correoMostrado =
    (esRapida ? prospecto?.correo : datosFiscales.correo) ||
    datosFiscales.correo ||
    clienteResuelto?.correo ||
    clienteResuelto?.email ||
    '—';

  const puntos = Math.max(1, Number(cotizacion.puntosMuestreo || 1));
  const descuentoPct = Number(cotizacion.descuentoPorcentaje || 0);
  const precioBaseModelo =
    Number(modeloResuelto?.precioBase || 0) ||
    (Number(cotizacion.subtotal || 0) / puntos);

  const calculos = calcularTotalesCotizacion({
    precioUnitarioBase: precioBaseModelo,
    puntosMuestreo: puntos,
    descuentoPorcentaje: descuentoPct,
    condicionEspecial: metaResuelta.condicionEspecial
  });

  // Si la cotización ya viene persistida del backend sin recargo especial activo, respetar exacto el total guardado
  const usarBackendMontos = !metaResuelta.condicionEspecial.activa && Number(cotizacion.montoTotal || 0) > 0;
  const subtotalMostrar = usarBackendMontos ? Number(cotizacion.subtotal || calculos.subtotalBruto) : calculos.subtotalBruto;
  const ivaMostrar = usarBackendMontos ? Number(cotizacion.iva || calculos.iva) : calculos.iva;
  const totalMostrar = usarBackendMontos ? Number(cotizacion.montoTotal || calculos.total) : calculos.total;

  const parametros =
    metaResuelta.parametrosModelo && metaResuelta.parametrosModelo.length > 0
      ? metaResuelta.parametrosModelo
      : obtenerParametrosPorModelo(modeloResuelto, modeloResuelto?.matriz, modeloResuelto?.norma);

  const notasActivas: NotaOperativaItem[] =
    metaResuelta.notasOperativas && metaResuelta.notasOperativas.length > 0
      ? metaResuelta.notasOperativas.filter((n) => n.activa)
      : (cotizacion.notas || []).map((n, idx) => ({
          id: `db-n-${idx}`,
          descripcion: n.descripcion,
          esPredefinida: Boolean(n.esPredefinida),
          activa: true,
          orden: n.orden || idx + 1
        }));

  const ejecutiva = cotizacion.ejecutiva || user;
  const nombreEjecutivaFallback =
    `${ejecutiva?.nombre || 'Ejecutiva'} ${ejecutiva?.apellido || 'Comercial'}`.trim();
  const nombreEjecutiva = firmasDoc?.elaboro?.nombreCompleto || nombreEjecutivaFallback;
  const cargoEjecutiva = firmasDoc?.elaboro?.tituloCargo || null;
  const firmaEjecutivaUrl = firmasDoc?.elaboro?.firma || null;

  const autorizadorFallback = cotizacion.autorizadaPor || cotizacion.autorizadoPor;
  const estaAprobada = (cotizacion.estatus || '').toUpperCase() === 'APROBADA';
  const revisoAutorizo = firmasDoc
    ? firmasDoc.revisoAutorizo
    : estaAprobada && autorizadorFallback
      ? {
          usuarioId: Number(autorizadorFallback.id || 0),
          nombreCompleto: `${autorizadorFallback.nombre || ''} ${autorizadorFallback.apellido || ''}`.trim() || 'Autorizada',
          tituloCargo: autorizadorFallback.tituloCargo || null,
          fecha: null,
          firma: null
        }
      : null;

  const handlePrintPdf = () => {
    if (cargandoFirmas) return;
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
      await onEnviarWhatsApp(cotizacion, telefonoMostrado !== 'No registrado' ? telefonoMostrado : undefined);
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
            disabled={cargandoFirmas}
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
          {esRapida ? (
            /* ============================================================
               MODO RÁPIDO: 1 SOLA PÁGINA EJECUTIVA
               ============================================================ */
            <article className="vef04-page vef04-page-rapida">
              <div>
                <EncabezadoCorporativoVEF04
                  folio={folio}
                  pagina={1}
                  totalPaginas={1}
                  claveDocumento="VEF-04 (RÁPIDA)"
                />

                <div className="vef04-hero-grid">
                  <div className="vef04-card">
                    <div className="vef04-card-title">Datos del Prospecto</div>
                    <div className="vef04-kv-list">
                      <div className="vef04-kv-row">
                        <span className="vef04-kv-label">Nombre / Empresa:</span>
                        <span className="vef04-kv-value">{nombreClienteMostrado}</span>
                      </div>
                      <div className="vef04-kv-row">
                        <span className="vef04-kv-label">WhatsApp / Tel.:</span>
                        <span className="vef04-kv-value">{telefonoMostrado}</span>
                      </div>
                      <div className="vef04-kv-row">
                        <span className="vef04-kv-label">Correo:</span>
                        <span className="vef04-kv-value">{correoMostrado}</span>
                      </div>
                      <div className="vef04-kv-row">
                        <span className="vef04-kv-label">Muestreo a cargo de:</span>
                        <span className="vef04-kv-value">
                          {RESPONSABLE_MUESTREO_LABELS[metaResuelta.datosOperativos.responsableMuestreo]}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="vef04-card vef04-card-accent">
                    <div className="vef04-card-title">Resumen Ejecutivo</div>
                    <div className="vef04-kv-list">
                      <div className="vef04-kv-row">
                        <span className="vef04-kv-label">Fecha de emisión:</span>
                        <span className="vef04-kv-value">{fechaEmision}</span>
                      </div>
                      <div className="vef04-kv-row">
                        <span className="vef04-kv-label">Vigencia:</span>
                        <span className="vef04-kv-value">{fechaVigencia}</span>
                      </div>
                      <div className="vef04-kv-row">
                        <span className="vef04-kv-label">Ejecutiva comercial:</span>
                        <span className="vef04-kv-value">{nombreEjecutiva}</span>
                      </div>
                    </div>
                    <div className="vef04-total-highlight">
                      <span style={{ fontSize: '10.5px', fontWeight: 700 }}>TOTAL ESTIMADO</span>
                      <span style={{ fontSize: '16px', fontWeight: 800, color: '#38bdf8' }}>
                        {formatMoneyMXN(totalMostrar)} MXN
                      </span>
                    </div>
                  </div>
                </div>

                {/* Tabla Resumen Económico */}
                <table className="vef04-table">
                  <thead>
                    <tr>
                      <th style={{ width: '14%' }}>Clave</th>
                      <th style={{ width: '44%' }}>Descripción del Análisis / Servicio</th>
                      <th style={{ width: '10%', textAlign: 'center' }}>Puntos</th>
                      <th style={{ width: '16%', textAlign: 'right' }}>P. Unitario</th>
                      <th style={{ width: '16%', textAlign: 'right' }}>Importe</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td style={{ fontFamily: 'monospace', fontWeight: 700 }}>
                        {modeloResuelto?.folioModelo || modeloResuelto?.folio_modelo || 'SERV-01'}
                      </td>
                      <td>
                        <strong>[{modeloResuelto?.matriz || 'AGUAS'}] {modeloResuelto?.norma || 'Servicio Analítico'}</strong>
                        <div style={{ fontSize: '9.8px', color: '#475569', marginTop: '2px' }}>
                          {modeloResuelto?.descripcion || 'Análisis de laboratorio conforme a normatividad aplicable.'}
                        </div>
                      </td>
                      <td style={{ textAlign: 'center', fontWeight: 700 }}>{puntos}</td>
                      <td style={{ textAlign: 'right' }}>{formatMoneyMXN(calculos.precioUnitarioMostrado)}</td>
                      <td style={{ textAlign: 'right', fontWeight: 700 }}>{formatMoneyMXN(subtotalMostrar)}</td>
                    </tr>
                    {metaResuelta.condicionEspecial.activa &&
                      calculos.montoRecargo > 0 &&
                      metaResuelta.condicionEspecial.visualizacion === 'DESGLOSADO' && (
                        <tr>
                          <td style={{ fontFamily: 'monospace', fontWeight: 700, color: '#b45309' }}>ESP-4.4</td>
                          <td>
                            <strong>Cargo por Servicio Especial / Fuera de Estándar</strong>
                            <div style={{ fontSize: '9.5px', color: '#64748b' }}>
                              {metaResuelta.condicionEspecial.motivos
                                .map((m) => MOTIVO_ESPECIAL_OPTIONS.find((o) => o.value === m)?.label || m)
                                .join(' · ')}
                            </div>
                          </td>
                          <td style={{ textAlign: 'center' }}>1</td>
                          <td style={{ textAlign: 'right' }}>{formatMoneyMXN(calculos.montoRecargo)}</td>
                          <td style={{ textAlign: 'right', fontWeight: 700 }}>{formatMoneyMXN(calculos.montoRecargo)}</td>
                        </tr>
                      )}
                  </tbody>
                </table>

                <div className="vef04-totals-wrapper">
                  <div className="vef04-totals-card">
                    <div className="vef04-totals-row">
                      <span>Subtotal:</span>
                      <strong>{formatMoneyMXN(subtotalMostrar)}</strong>
                    </div>
                    {calculos.montoDescuento > 0 && (
                      <div className="vef04-totals-row" style={{ color: '#15803d' }}>
                        <span>Descuento ({descuentoPct}%):</span>
                        <strong>-{formatMoneyMXN(calculos.montoDescuento)}</strong>
                      </div>
                    )}
                    {metaResuelta.condicionEspecial.activa &&
                      calculos.montoRecargo > 0 &&
                      metaResuelta.condicionEspecial.visualizacion === 'DESGLOSADO' && (
                        <div className="vef04-totals-row" style={{ color: '#b45309' }}>
                          <span>Recargo Especial:</span>
                          <strong>+{formatMoneyMXN(calculos.montoRecargo)}</strong>
                        </div>
                      )}
                    <div className="vef04-totals-row">
                      <span>IVA (16%):</span>
                      <strong>{formatMoneyMXN(ivaMostrar)}</strong>
                    </div>
                    <div className="vef04-totals-grand">
                      <span>TOTAL MXN:</span>
                      <span>{formatMoneyMXN(totalMostrar)}</span>
                    </div>
                    <div className="vef04-amount-words">({numeroALetrasMXN(totalMostrar)})</div>
                  </div>
                </div>

                <div className="vef04-notes-box">
                  <div style={{ fontSize: '10px', fontWeight: 800, color: '#0f2a4a' }}>
                    Nota Informativa (Modo Cotización Rápida)
                  </div>
                  <p style={{ margin: '4px 0 0', fontSize: '10px', color: '#334155', lineHeight: 1.45 }}>
                    <strong>Cotización informativa sujeta a bases comerciales VEF-04.</strong> Para programar el
                    servicio y emitir la propuesta oficial formal se requerirán los datos fiscales completos del
                    cliente, confirmación de Capacidad Instalada (LAF-124) y aceptación mediante formato VEF-20.
                  </p>
                </div>
              </div>

              <PieCorporativoVEF04 folio={folio} />
            </article>
          ) : (
            /* ============================================================
               MODO FORMAL VEF-04: 4 PÁGINAS MODERNAS CORPORATIVAS
               ============================================================ */
            <>
              {/* PÁGINA 1: CARÁTULA EJECUTIVA */}
              <article className="vef04-page">
                <div>
                  <EncabezadoCorporativoVEF04
                    folio={folio}
                    pagina={1}
                    totalPaginas={4}
                    claveDocumento="VEF-04"
                  />

                  <div style={{ textAlign: 'center', marginBottom: '12px' }}>
                    <div style={{ fontSize: '15px', fontWeight: 800, color: '#0f2a4a', letterSpacing: '0.5px' }}>
                      PROPUESTA TÉCNICO-ECONÓMICA DE SERVICIOS ANALÍTICOS
                    </div>
                    <div style={{ fontSize: '10.5px', color: '#64748b' }}>
                      Laboratorio de Ensayos Acreditado ante EMA conforme a NMX-EC-17025-IMNC-2018
                    </div>
                  </div>

                  {/* Grid de 2 tarjetas: Datos del Cliente vs Resumen de Propuesta */}
                  <div className="vef04-hero-grid">
                    <div className="vef04-card">
                      <div className="vef04-card-title">Datos del Cliente</div>
                      <div className="vef04-kv-list">
                        <div className="vef04-kv-row">
                          <span className="vef04-kv-label">Clave Cliente:</span>
                          <span className="vef04-kv-value">{datosFiscales.claveCliente || 'CLI'}</span>
                        </div>
                        <div className="vef04-kv-row">
                          <span className="vef04-kv-label">Razón Social:</span>
                          <span className="vef04-kv-value">{nombreClienteMostrado}</span>
                        </div>
                        <div className="vef04-kv-row">
                          <span className="vef04-kv-label">RFC:</span>
                          <span className="vef04-kv-value" style={{ fontFamily: 'monospace' }}>
                            {datosFiscales.rfc || 'Por confirmar'}
                          </span>
                        </div>
                        <div className="vef04-kv-row">
                          <span className="vef04-kv-label">Atención a:</span>
                          <span className="vef04-kv-value">{datosFiscales.atencion || 'Departamento de Calidad / Compras'}</span>
                        </div>
                        <div className="vef04-kv-row">
                          <span className="vef04-kv-label">Teléfono:</span>
                          <span className="vef04-kv-value">{telefonoMostrado}</span>
                        </div>
                        <div className="vef04-kv-row">
                          <span className="vef04-kv-label">Domicilio:</span>
                          <span className="vef04-kv-value" style={{ maxWidth: '68%' }}>
                            {datosFiscales.direccion || 'Registrado en expediente fiscal'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="vef04-card vef04-card-accent">
                      <div className="vef04-card-title">Resumen de Propuesta</div>
                      <div className="vef04-kv-list">
                        <div className="vef04-kv-row">
                          <span className="vef04-kv-label">Folio Oficial:</span>
                          <span className="vef04-kv-value">{folio}</span>
                        </div>
                        <div className="vef04-kv-row">
                          <span className="vef04-kv-label">Fecha de Emisión:</span>
                          <span className="vef04-kv-value">{fechaEmision}</span>
                        </div>
                        <div className="vef04-kv-row">
                          <span className="vef04-kv-label">Vigencia:</span>
                          <span className="vef04-kv-value">{fechaVigencia}</span>
                        </div>
                        <div className="vef04-kv-row">
                          <span className="vef04-kv-label">Forma de Pago:</span>
                          <span className="vef04-kv-value">
                            {FORMA_PAGO_LABELS[metaResuelta.datosOperativos.formaPago]}
                          </span>
                        </div>
                        <div className="vef04-kv-row">
                          <span className="vef04-kv-label">Tiempo de Entrega:</span>
                          <span className="vef04-kv-value">
                            {TIEMPO_ENTREGA_LABELS[metaResuelta.datosOperativos.tiempoEntrega]}
                          </span>
                        </div>
                      </div>
                      <div className="vef04-total-highlight">
                        <span style={{ fontSize: '10px', fontWeight: 700 }}>IMPORTE TOTAL (IVA INCL.)</span>
                        <span style={{ fontSize: '16px', fontWeight: 800, color: '#38bdf8' }}>
                          {formatMoneyMXN(totalMostrar)} MXN
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Condiciones Operativas VEF-04 */}
                  <div className="vef04-ops-grid">
                    <div className="vef04-ops-item">
                      <div className="vef04-ops-label">Frecuencia del Servicio</div>
                      <div className="vef04-ops-value">
                        {FRECUENCIA_SERVICIO_LABELS[metaResuelta.datosOperativos.frecuenciaServicio]}
                      </div>
                    </div>
                    <div className="vef04-ops-item">
                      <div className="vef04-ops-label">Frecuencia de Muestreo</div>
                      <div className="vef04-ops-value">
                        {FRECUENCIA_MUESTREO_LABELS[metaResuelta.datosOperativos.frecuenciaMuestreo]}
                      </div>
                    </div>
                    <div className="vef04-ops-item">
                      <div className="vef04-ops-label">Responsable de Muestreo</div>
                      <div className="vef04-ops-value">
                        {RESPONSABLE_MUESTREO_LABELS[metaResuelta.datosOperativos.responsableMuestreo]}
                      </div>
                    </div>
                  </div>

                  {/* Acreditaciones EMA y Aprobaciones en 2 columnas */}
                  <div className="vef04-accred-section">
                    <h4 className="vef04-section-heading">
                      Acreditaciones EMA Vigentes y Aprobaciones Institucionales
                    </h4>
                    <div className="vef04-accred-grid">
                      {ACREDITACIONES_EMA_ICAYS.map((acc) => (
                        <div key={acc.codigo} className="vef04-accred-card">
                          <div>
                            <div className="vef04-accred-code">{acc.codigo}</div>
                            <div className="vef04-accred-area">{acc.area}</div>
                          </div>
                          <span className="vef04-accred-pill ema">{acc.organismo}</span>
                        </div>
                      ))}
                      {APROBACIONES_OFICIALES_ICAYS.map((ap) => (
                        <div key={ap.codigo} className="vef04-accred-card">
                          <div>
                            <div className="vef04-accred-code">{ap.codigo}</div>
                            <div className="vef04-accred-area">{ap.area}</div>
                          </div>
                          <span className="vef04-accred-pill aprobacion">{ap.organismo}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Firmas y Control LAF-124 */}
                  <div className="vef04-signatures-grid">
                    <div className="vef04-signature-box">
                      <div style={{ fontSize: '9.5px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
                        Elaboró
                      </div>
                      <div className="vef04-signature-canvas-slot">
                        {firmaEjecutivaUrl && (
                          <img src={firmaEjecutivaUrl} alt="Firma Elaboró" className="vef04-signature-img" />
                        )}
                      </div>
                      <div style={{ fontSize: '10.5px', fontWeight: 800, color: '#0f2a4a' }}>{nombreEjecutiva}</div>
                      {cargoEjecutiva && (
                        <div style={{ fontSize: '9px', color: '#64748b', marginTop: '1px' }}>{cargoEjecutiva}</div>
                      )}
                    </div>

                    <div className="vef04-signature-box">
                      <div style={{ fontSize: '9.5px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
                        Revisó y Autorizó
                      </div>
                      <div className="vef04-signature-canvas-slot">
                        {revisoAutorizo ? (
                          revisoAutorizo.firma ? (
                            <img src={revisoAutorizo.firma} alt="Firma Autorizó" className="vef04-signature-img" />
                          ) : null
                        ) : (
                          <span style={{ fontSize: '10px', fontWeight: 700, color: '#b45309' }}>
                            Pendiente de autorización
                          </span>
                        )}
                      </div>
                      {revisoAutorizo ? (
                        <>
                          <div style={{ fontSize: '10.5px', fontWeight: 800, color: '#0f2a4a' }}>
                            {revisoAutorizo.nombreCompleto}
                          </div>
                          {revisoAutorizo.tituloCargo && (
                            <div style={{ fontSize: '9px', color: '#64748b', marginTop: '1px' }}>
                              {revisoAutorizo.tituloCargo}
                            </div>
                          )}
                          <div style={{ fontSize: '8.8px', color: '#64748b', marginTop: '2px' }}>
                            {formatearFechaAutorizacion(revisoAutorizo.fecha)}
                          </div>
                        </>
                      ) : (
                        <div style={{ fontSize: '10px', fontWeight: 600, color: '#94a3b8' }}>
                          Pendiente de autorización
                        </div>
                      )}
                    </div>
                  </div>

                  <div style={{ textAlign: 'center' }}>
                    <span
                      className="vef04-laf-badge"
                      style={{
                        backgroundColor: metaResuelta.datosOperativos.capacidadInstaladaLAF124 ? '#dcfce7' : '#fef3c7',
                        color: metaResuelta.datosOperativos.capacidadInstaladaLAF124 ? '#15803d' : '#b45309',
                        border: metaResuelta.datosOperativos.capacidadInstaladaLAF124
                          ? '1px solid #86efac'
                          : '1px solid #fcd34d'
                      }}
                    >
                      {metaResuelta.datosOperativos.capacidadInstaladaLAF124
                        ? '✔ Capacidad Instalada LAF-124 Verificada (Vigente al día previo)'
                        : '⚠ Capacidad Instalada LAF-124 Pendiente de Confirmación'}
                    </span>
                  </div>
                </div>

                <PieCorporativoVEF04 folio={folio} />
              </article>

              {/* PÁGINA 2: DETALLE TÉCNICO-ECONÓMICO */}
              <article className="vef04-page">
                <div>
                  <EncabezadoCorporativoVEF04
                    folio={folio}
                    pagina={2}
                    totalPaginas={4}
                    claveDocumento="VEF-04"
                  />

                  <h4 className="vef04-section-heading">Detalle Técnico-Económico de la Propuesta</h4>

                  <table className="vef04-table">
                    <thead>
                      <tr>
                        <th style={{ width: '13%' }}>Clave</th>
                        <th style={{ width: '47%' }}>Concepto / Matriz / Norma</th>
                        <th style={{ width: '10%', textAlign: 'center' }}>Puntos</th>
                        <th style={{ width: '15%', textAlign: 'right' }}>Precio Unit.</th>
                        <th style={{ width: '15%', textAlign: 'right' }}>Importe</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td style={{ fontFamily: 'monospace', fontWeight: 700 }}>
                          {modeloResuelto?.folioModelo || modeloResuelto?.folio_modelo || 'MOD-01'}
                        </td>
                        <td>
                          <strong>
                            [{modeloResuelto?.matriz || 'AGUAS'}] {modeloResuelto?.norma || 'Servicio Analítico'}
                          </strong>
                          <div style={{ fontSize: '9.8px', color: '#475569', marginTop: '2px' }}>
                            {modeloResuelto?.descripcion || 'Servicio analítico conforme a norma oficial.'}
                          </div>
                          <div style={{ fontSize: '9.2px', color: '#64748b', marginTop: '2px' }}>
                            Punto de muestreo: {metaResuelta.datosOperativos.puntoMuestreo}
                          </div>
                        </td>
                        <td style={{ textAlign: 'center', fontWeight: 700 }}>{puntos}</td>
                        <td style={{ textAlign: 'right' }}>{formatMoneyMXN(calculos.precioUnitarioMostrado)}</td>
                        <td style={{ textAlign: 'right', fontWeight: 700 }}>{formatMoneyMXN(subtotalMostrar)}</td>
                      </tr>

                      {metaResuelta.condicionEspecial.activa &&
                        calculos.montoRecargo > 0 &&
                        metaResuelta.condicionEspecial.visualizacion === 'DESGLOSADO' && (
                          <tr>
                            <td style={{ fontFamily: 'monospace', fontWeight: 700, color: '#b45309' }}>ESP-4.4</td>
                            <td>
                              <strong>Recargo por Servicio Especial / Fuera de Estándar</strong>
                              <div style={{ fontSize: '9.3px', color: '#64748b', marginTop: '2px' }}>
                                {metaResuelta.condicionEspecial.motivos
                                  .map((m) => MOTIVO_ESPECIAL_OPTIONS.find((o) => o.value === m)?.label || m)
                                  .join(' · ')}
                              </div>
                            </td>
                            <td style={{ textAlign: 'center' }}>1</td>
                            <td style={{ textAlign: 'right' }}>{formatMoneyMXN(calculos.montoRecargo)}</td>
                            <td style={{ textAlign: 'right', fontWeight: 700 }}>
                              {formatMoneyMXN(calculos.montoRecargo)}
                            </td>
                          </tr>
                        )}
                    </tbody>
                  </table>

                  {/* Sub-tabla de Parámetros NMX con pills *S */}
                  <h4 className="vef04-section-heading" style={{ marginTop: '8px' }}>
                    Desglose de Parámetros y Métodos NMX (*S: A=Acreditado, NA=No Acreditado, SE=Ext. Acreditado, SENA=Ext. No Acreditado)
                  </h4>
                  <table className="vef04-subtable">
                    <thead>
                      <tr>
                        <th style={{ width: '40%' }}>Parámetro</th>
                        <th style={{ width: '16%' }}>Unidad</th>
                        <th style={{ width: '32%' }}>Método / Norma NMX</th>
                        <th style={{ width: '12%', textAlign: 'center' }}>*S</th>
                      </tr>
                    </thead>
                    <tbody>
                      {parametros.map((p) => {
                        const st = ESTATUS_S_META[p.estatusS];
                        return (
                          <tr key={p.id}>
                            <td style={{ fontWeight: 600, color: '#0f172a' }}>{p.parametro}</td>
                            <td style={{ color: '#475569' }}>{p.unidad}</td>
                            <td style={{ fontFamily: 'monospace', fontSize: '9.3px', color: '#334155' }}>
                              {p.normaNmx}
                            </td>
                            <td style={{ textAlign: 'center' }}>
                              <span
                                style={{
                                  display: 'inline-block',
                                  fontSize: '8.8px',
                                  fontWeight: 800,
                                  padding: '1px 7px',
                                  borderRadius: '999px',
                                  backgroundColor: st.bg,
                                  color: st.color,
                                  border: `1px solid ${st.border}`
                                }}
                              >
                                {st.label}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>

                  {/* Tarjeta de Totales alineada a la derecha */}
                  <div className="vef04-totals-wrapper">
                    <div className="vef04-totals-card">
                      <div className="vef04-totals-row">
                        <span>Subtotal:</span>
                        <strong>{formatMoneyMXN(subtotalMostrar)}</strong>
                      </div>
                      {calculos.montoDescuento > 0 && (
                        <div className="vef04-totals-row" style={{ color: '#15803d' }}>
                          <span>Descuento ({descuentoPct}%):</span>
                          <strong>-{formatMoneyMXN(calculos.montoDescuento)}</strong>
                        </div>
                      )}
                      {metaResuelta.condicionEspecial.activa &&
                        calculos.montoRecargo > 0 &&
                        metaResuelta.condicionEspecial.visualizacion === 'DESGLOSADO' && (
                          <div className="vef04-totals-row" style={{ color: '#b45309' }}>
                            <span>Recargo Especial:</span>
                            <strong>+{formatMoneyMXN(calculos.montoRecargo)}</strong>
                          </div>
                        )}
                      <div className="vef04-totals-row">
                        <span>IVA (16%):</span>
                        <strong>{formatMoneyMXN(ivaMostrar)}</strong>
                      </div>
                      <div className="vef04-totals-grand">
                        <span>TOTAL MXN:</span>
                        <span>{formatMoneyMXN(totalMostrar)}</span>
                      </div>
                      <div className="vef04-amount-words">({numeroALetrasMXN(totalMostrar)})</div>
                    </div>
                  </div>

                  {/* Caja agrupada de Notas Operativas */}
                  <div className="vef04-notes-box">
                    <div style={{ fontSize: '10.2px', fontWeight: 800, color: '#0f2a4a' }}>
                      Notas Operativas y Condiciones Específicas
                    </div>
                    <ul className="vef04-notes-list">
                      {notasActivas.map((n) => (
                        <li key={n.id}>{n.descripcion}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <PieCorporativoVEF04 folio={folio} />
              </article>

              {/* PÁGINA 3: BASES COMERCIALES (CLÁUSULAS 1.0 A 3.0) */}
              <article className="vef04-page">
                <div>
                  <EncabezadoCorporativoVEF04
                    folio={folio}
                    pagina={3}
                    totalPaginas={4}
                    claveDocumento="VEF-04"
                  />

                  <h4 className="vef04-section-heading">Bases Comerciales y Condiciones Generales del Servicio</h4>

                  <div className="vef04-clauses-grid">
                    <div>
                      <div className="vef04-clause-block">
                        <h5 className="vef04-clause-title">1.0 Características del Servicio</h5>
                        <p>
                          <strong>1.1 Alcance técnico:</strong> Los análisis se ejecutan conforme a las normas oficiales
                          mexicanas (NOM/NMX) vigentes y bajo el Sistema de Gestión de Calidad acreditado por EMA
                          conforme a la norma NMX-EC-17025-IMNC-2018.
                        </p>
                        <p>
                          <strong>1.2 Estatus de acreditación (*S):</strong> Los parámetros marcados con <strong>A</strong>{' '}
                          cuentan con acreditación EMA vigente; <strong>NA</strong> corresponde a pruebas internas no
                          acreditadas; <strong>SE</strong> y <strong>SENA</strong> corresponden a servicios
                          subcontratados en laboratorios evaluados y aprobados por ICAYS.
                        </p>
                        <p>
                          <strong>1.3 Confidencialidad:</strong> Toda la información generada y los resultados son
                          estrictamente confidenciales entre el cliente e ICAYS, salvo requerimiento expreso de
                          autoridad competente con previa notificación al cliente.
                        </p>
                      </div>

                      <div className="vef04-clause-block">
                        <h5 className="vef04-clause-title">2.0 Monitoreo, Muestreo y Horarios</h5>
                        <p>
                          <strong>2.1 Horario hábil estándar:</strong> De lunes a viernes de <strong>08:30 a 17:00 horas</strong>.
                          Cualquier servicio fuera de este horario, en fines de semana, días festivos o periodos
                          vacacionales se cotiza como Servicio Especial sujeto a disponibilidad de Capacidad Instalada
                          (LAF-124).
                        </p>
                        <p>
                          <strong>2.2 Acceso y seguridad:</strong> Cuando el muestreo sea realizado por personal de
                          ICAYS, el cliente deberá garantizar acceso seguro a los puntos de muestreo, equipo de
                          protección específico de planta y acompañamiento de personal autorizado.
                        </p>
                        <p>
                          <strong>2.3 Cancelaciones o reprogramaciones:</strong> Deberán notificarse por escrito con al
                          menos <strong>24 horas hábiles</strong> de anticipación; de lo contrario, se aplicará un cargo
                          del <strong>30%</strong> por movilización, preparación de envases y reactivos.
                        </p>
                      </div>
                    </div>

                    <div>
                      <div className="vef04-clause-block">
                        <h5 className="vef04-clause-title">3.0 Bases Comerciales, Pagos y Facturación</h5>
                        <p>
                          <strong>3.1 Aceptación formal:</strong> Para agendar el servicio es indispensable enviar el
                          Formato de Aceptación <strong>VEF-20</strong> firmado, Orden de Compra (cuando aplique) y
                          comprobante de pago o anticipo acordado.
                        </p>
                        <p>
                          <strong>3.2 Restricción de efectivo y CSF:</strong> El límite máximo de pago en efectivo es de{' '}
                          <strong>$1,999.00 MXN</strong>. Todo pago superior deberá realizarse por transferencia
                          bancaria adjuntando Constancia de Situación Fiscal (CSF) vigente para la emisión del CFDI.
                        </p>
                        <p>
                          <strong>3.3 Mensajería de informes impresos:</strong> Los informes digitales con Código QR se
                          entregan sin costo por correo electrónico. El envío de ejemplares impresos por paquetería
                          externa tiene un cargo adicional de <strong>$250.00 MXN + IVA</strong> por envío nacional.
                        </p>
                      </div>

                      <div className="vef04-bank-card">
                        <div className="vef04-bank-title">Datos Bancarios Oficiales — BBVA México</div>
                        <div className="vef04-kv-list" style={{ fontSize: '9.8px' }}>
                          <div className="vef04-kv-row">
                            <span className="vef04-kv-label">Beneficiario:</span>
                            <span className="vef04-kv-value">{DATOS_BANCARIOS_ICAYS.razonSocial}</span>
                          </div>
                          <div className="vef04-kv-row">
                            <span className="vef04-kv-label">Institución:</span>
                            <span className="vef04-kv-value">{DATOS_BANCARIOS_ICAYS.banco}</span>
                          </div>
                          <div className="vef04-kv-row">
                            <span className="vef04-kv-label">Cuenta:</span>
                            <span className="vef04-kv-value" style={{ fontFamily: 'monospace' }}>
                              {DATOS_BANCARIOS_ICAYS.cuenta}
                            </span>
                          </div>
                          <div className="vef04-kv-row">
                            <span className="vef04-kv-label">CLABE Interbancaria:</span>
                            <span className="vef04-kv-value" style={{ fontFamily: 'monospace' }}>
                              {DATOS_BANCARIOS_ICAYS.clabe}
                            </span>
                          </div>
                          <div className="vef04-kv-row">
                            <span className="vef04-kv-label">Enviar comprobante a:</span>
                            <span className="vef04-kv-value">{DATOS_BANCARIOS_ICAYS.correoPagos}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <PieCorporativoVEF04 folio={folio} />
              </article>

              {/* PÁGINA 4: BASES COMERCIALES (CLÁUSULAS 4.0 A 6.0) */}
              <article className="vef04-page">
                <div>
                  <EncabezadoCorporativoVEF04
                    folio={folio}
                    pagina={4}
                    totalPaginas={4}
                    claveDocumento="VEF-04"
                  />

                  <h4 className="vef04-section-heading">Entrega de Informes, Devoluciones y Vigencia</h4>

                  <div className="vef04-clauses-grid">
                    <div>
                      <div className="vef04-clause-block">
                        <h5 className="vef04-clause-title">4.0 Informe de Resultados</h5>
                        <p>
                          <strong>4.1 Tiempos estándar:</strong> Los informes de ensayos internos se entregan en un
                          plazo normal de <strong>10 días hábiles</strong> (o <strong>10 a 15 días hábiles</strong>{' '}
                          según complejidad analítica) contados a partir del día hábil siguiente a la recepción completa
                          de muestras y validación administrativa.
                        </p>
                        <p>
                          <strong>4.2 Servicios subcontratados (SE / SENA):</strong> Para determinaciones ejecutadas en
                          laboratorios externos aprobados, el plazo de entrega es de hasta{' '}
                          <strong>25 días hábiles</strong>.
                        </p>
                        <p>
                          <strong>4.3 Formato electrónico seguro:</strong> En matrices de Agua y Alimentos los informes
                          se emiten en PDF protegido con Código QR verificable. Para entrega de informes se requiere
                          tener cubierto el pago conforme a la condición pactada.
                        </p>
                        <p>
                          <strong>4.4 Entregas urgentes:</strong> Cuando el cliente solicite emisión prioritaria o al
                          día siguiente, se evaluará la viabilidad técnica del método y se aplicará un cargo adicional
                          del <strong>+50% al +100%</strong> sobre el importe de los parámetros solicitados.
                        </p>
                      </div>
                    </div>

                    <div>
                      <div className="vef04-clause-block">
                        <h5 className="vef04-clause-title">5.0 Política de Devoluciones y Reclamaciones</h5>
                        <p>
                          <strong>5.1 Garantía de calidad:</strong> En caso de inconformidad o solicitud de aclaración
                          sobre un informe de resultados, el cliente cuenta con <strong>10 días hábiles</strong>{' '}
                          posteriores a la entrega para presentar su queja formal al área de Calidad ICAYS.
                        </p>
                        <p>
                          <strong>5.2 Devoluciones:</strong> Una vez iniciados los ensayos o realizada la movilización
                          de muestreo no proceden devoluciones económicas, salvo incumplimiento técnico atribuible
                          directamente a ICAYS debidamente dictaminado por la Dirección Técnica.
                        </p>
                      </div>

                      <div className="vef04-clause-block">
                        <h5 className="vef04-clause-title">6.0 Vigencia de la Cotización</h5>
                        <p>
                          <strong>6.1 Plazo de validez:</strong> La presente propuesta técnico-económica tiene una
                          vigencia de <strong>30 días naturales</strong> (o la fecha límite indicada en la carátula:
                          <strong> {fechaVigencia}</strong>). Transcurrido este plazo, precios, alcances y
                          disponibilidad deberán reconfirmarse por escrito con su ejecutiva comercial.
                        </p>
                      </div>

                      <div
                        style={{
                          marginTop: '14px',
                          padding: '10px 12px',
                          borderRadius: '8px',
                          border: '1px dashed #64748b',
                          backgroundColor: '#f8fafc'
                        }}
                      >
                        <div style={{ fontSize: '10px', fontWeight: 800, color: '#0f2a4a', marginBottom: '4px' }}>
                          Referencia de Aceptación del Cliente (Formato VEF-20)
                        </div>
                        <p style={{ margin: 0, fontSize: '9.3px', color: '#475569' }}>
                          Al confirmar esta cotización <strong>{folio}</strong> mediante el formato <strong>VEF-20</strong>{' '}
                          o la emisión de Orden de Compra, el cliente acepta las Bases Comerciales (Cláusulas 1.0 a 6.0)
                          y las notas operativas descritas en este documento.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                <PieCorporativoVEF04 folio={folio} />
              </article>
            </>
          )}
        </div>
      </div>
    </Dialog>
  );
}
