import { createElement } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import CotizacionDocumentoVEF04 from '../components/ejecutiva/CotizacionDocumentoVEF04';
import {
  construirDocumentoVEF04,
  documentoLlevaFirmas,
  nombreArchivoPdfCotizacion,
  resolverMetaVEF04
} from './cotizacionDocumentoService';
import { FirmaApiError, obtenerFirmasCotizacion } from './firmaService';
import type { jsPDF } from 'jspdf';
import type {
  ClienteCatalogoItem,
  CotizacionRecord,
  CotizacionVEF04Metadata,
  ModeloCatalogoItem,
  UsuarioSesionCotizacion
} from '../types/cotizacion';
import type { FirmasCotizacion } from '../types/firmas';

/** Respuesta de GET /api/cotizaciones/{id}/firmas. */
export type CotizacionFirmasResponse = FirmasCotizacion;

export interface OpcionesPdfCotizacion {
  /** Catálogos para resolver cliente/modelo cuando la cotización no los trae embebidos. */
  clientes?: ClienteCatalogoItem[];
  catalogoModelos?: ModeloCatalogoItem[];
  user?: UsuarioSesionCotizacion | null;
  /** Metadatos VEF-04; si no se pasan se usan los guardados de la cotización. */
  meta?: CotizacionVEF04Metadata | null;
}

export interface PdfCotizacionGenerado {
  blob: Blob;
  filename: string;
}

/** Mismo tope que valida el backend (WhatsAppService.MAX_PDF_WHATSAPP_BYTES). */
export const MAX_PDF_COTIZACION_BYTES = 10 * 1024 * 1024;

const ESCALA_CAPTURA = 2;
const CALIDAD_JPEG = 0.88;
const ESPERA_MAXIMA_RECURSOS_MS = 10_000;
/** Sobrantes menores a esto (redondeo de píxeles) no generan una página extra. */
const SOBRANTE_MINIMO_MM = 2;

function esperar(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function esperarImagen(img: HTMLImageElement): Promise<void> {
  if (img.complete) {
    return typeof img.decode === 'function' ? img.decode().catch(() => undefined) : Promise.resolve();
  }
  return new Promise((resolve) => {
    img.addEventListener('load', () => resolve(), { once: true });
    img.addEventListener('error', () => resolve(), { once: true });
  });
}

/** Espera logos, firmas y fuentes; nunca más de ESPERA_MAXIMA_RECURSOS_MS. */
async function esperarRecursos(nodo: HTMLElement): Promise<void> {
  const imagenes = Array.from(nodo.querySelectorAll('img'));
  const listo = Promise.all([
    ...imagenes.map(esperarImagen),
    document.fonts ? document.fonts.ready.then(() => undefined) : Promise.resolve()
  ]);
  await Promise.race([listo, esperar(ESPERA_MAXIMA_RECURSOS_MS)]);
}

/**
 * Agrega una página capturada al PDF en tamaño Carta. Si la página mide más que una hoja
 * (muchos parámetros), se reparte en hojas consecutivas en lugar de encogerla.
 */
function agregarCanvasAlPdf(
  pdf: jsPDF,
  canvas: HTMLCanvasElement,
  esPrimeraHoja: boolean
): boolean {
  const anchoHojaMm = pdf.internal.pageSize.getWidth();
  const altoHojaMm = pdf.internal.pageSize.getHeight();
  const pxPorMm = canvas.width / anchoHojaMm;
  const altoHojaPx = Math.floor(altoHojaMm * pxPorMm);
  const sobranteMinimoPx = SOBRANTE_MINIMO_MM * pxPorMm;

  let primera = esPrimeraHoja;
  let desplazamiento = 0;

  while (desplazamiento < canvas.height) {
    const altoTrozo = Math.min(altoHojaPx, canvas.height - desplazamiento);
    if (desplazamiento > 0 && altoTrozo < sobranteMinimoPx) break;

    const trozo = document.createElement('canvas');
    trozo.width = canvas.width;
    trozo.height = altoTrozo;
    const ctx = trozo.getContext('2d');
    if (!ctx) {
      throw new Error('El navegador no permitió preparar las páginas del PDF.');
    }
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, trozo.width, trozo.height);
    ctx.drawImage(canvas, 0, desplazamiento, canvas.width, altoTrozo, 0, 0, canvas.width, altoTrozo);

    if (!primera) {
      pdf.addPage('letter', 'portrait');
    }
    pdf.addImage(
      trozo.toDataURL('image/jpeg', CALIDAD_JPEG),
      'JPEG',
      0,
      0,
      anchoHojaMm,
      altoTrozo / pxPorMm,
      undefined,
      'FAST'
    );
    primera = false;
    desplazamiento += altoTrozo;
  }

  return primera;
}

async function empiezaConFirmaPdf(blob: Blob): Promise<boolean> {
  const cabecera = new Uint8Array(await blob.slice(0, 5).arrayBuffer());
  return String.fromCharCode(...cabecera) === '%PDF-';
}

/**
 * Genera en memoria el PDF real (Blob `application/pdf`, `%PDF-`) de la cotización con el
 * mismo diseño de la vista previa (CotizacionDocumentoVEF04): Rápida (1 pág.) o Formal VEF-04.
 *
 * Las firmas solo viven durante la generación (F2): se pintan en un nodo temporal fuera de
 * pantalla que se desmonta y elimina en el `finally`. Nada se guarda ni se escribe en consola.
 */
export async function generarPdfCotizacionBlob(
  cotizacion: CotizacionRecord,
  firmas?: CotizacionFirmasResponse | null,
  opciones: OpcionesPdfCotizacion = {}
): Promise<PdfCotizacionGenerado> {
  const meta = resolverMetaVEF04(cotizacion, opciones.meta);
  const documento = construirDocumentoVEF04({
    cotizacion,
    meta,
    clientes: opciones.clientes,
    catalogoModelos: opciones.catalogoModelos,
    user: opciones.user,
    firmas: firmas ?? null,
    esBorradorLocal: false
  });
  const filename = nombreArchivoPdfCotizacion(documento.folio);

  const [{ jsPDF: JsPdf }, { default: html2canvas }] = await Promise.all([import('jspdf'), import('html2canvas')]);

  // Capa invisible (opacity 0, sin eventos): html2canvas solo pinta el subárbol de cada página.
  const capa = document.createElement('div');
  capa.className = 'vef04-pdf-capa';
  capa.setAttribute('aria-hidden', 'true');
  const host = document.createElement('div');
  host.className = 'vef04-print-root vef04-pdf-captura';
  capa.appendChild(host);
  document.body.appendChild(capa);
  const root = createRoot(host);

  try {
    flushSync(() => {
      root.render(createElement(CotizacionDocumentoVEF04, { doc: documento }));
    });
    await esperarRecursos(host);

    const paginas = Array.from(host.querySelectorAll<HTMLElement>('.vef04-page'));
    if (paginas.length === 0) {
      throw new Error('No se pudo construir el documento de la cotización.');
    }

    const pdf = new JsPdf({ orientation: 'portrait', unit: 'mm', format: 'letter', compress: true });
    pdf.setProperties({
      title: `Cotización ${documento.folio}`,
      subject: documento.esRapida ? 'Cotización rápida' : 'Cotización VEF-04',
      creator: 'ICAYS NEXUS'
    });

    let esPrimeraHoja = true;
    for (const pagina of paginas) {
      const canvas = await html2canvas(pagina, {
        scale: ESCALA_CAPTURA,
        backgroundColor: '#ffffff',
        useCORS: true,
        logging: false
      });
      esPrimeraHoja = agregarCanvasAlPdf(pdf, canvas, esPrimeraHoja);
    }

    const salida = pdf.output('blob');
    const blob = salida.type === 'application/pdf' ? salida : new Blob([salida], { type: 'application/pdf' });

    if (!(await empiezaConFirmaPdf(blob))) {
      throw new Error('El PDF generado no es válido.');
    }
    if (blob.size > MAX_PDF_COTIZACION_BYTES) {
      throw new Error('El PDF de la cotización excede el tamaño máximo permitido (10 MB).');
    }

    return { blob, filename };
  } finally {
    root.unmount();
    capa.remove();
  }
}

/**
 * Pide las firmas justo antes (GET /api/cotizaciones/{id}/firmas) y genera el PDF.
 * Las firmas quedan solo en esta función y se descartan al terminar (F1/F2).
 * - 401/403: se aborta (la sesión expiró o no hay permiso), igual que al imprimir.
 * - Otros errores: el PDF sale solo con nombres, igual que la vista previa.
 */
export async function generarPdfCotizacionParaEnvio(
  cotizacion: CotizacionRecord,
  opciones: OpcionesPdfCotizacion = {}
): Promise<PdfCotizacionGenerado> {
  const meta = resolverMetaVEF04(cotizacion, opciones.meta);
  let firmas: FirmasCotizacion | null = null;

  if (documentoLlevaFirmas(meta)) {
    try {
      firmas = await obtenerFirmasCotizacion(String(cotizacion.id));
    } catch (err) {
      if (err instanceof FirmaApiError && (err.status === 401 || err.status === 403)) {
        throw err;
      }
      firmas = null;
    }
  }

  return generarPdfCotizacionBlob(cotizacion, firmas, { ...opciones, meta });
}
