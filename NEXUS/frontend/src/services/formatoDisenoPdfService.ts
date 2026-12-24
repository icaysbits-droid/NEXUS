import { createElement } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import type { jsPDF } from 'jspdf';
import FormatoDisenoHoja from '../components/ejecutiva/FormatoDisenoHoja';
import { altoUtilHojaPx, dimensionesHojaMm, medirSegmentosPaginaFormato } from './formatoDisenoService';
import type { DatosFormato, EsquemaFormato, SegmentoPaginaFormato } from './formatoDisenoService';

// ---------------------------------------------------------------------------
// PDF del Diseñador Visual de Formatos: se pinta la hoja limpia (sin selección ni controles) en una
// capa invisible, se captura con html2canvas y se arma con jsPDF en Carta o A4. Ambas librerías se
// cargan bajo demanda (F19). Si el contenido no cabe en una hoja, se reparte en hojas consecutivas
// sin partir bloques (el que no cabe pasa completo a la hoja siguiente; una tabla más alta que una
// hoja se corta entre renglones) y se repiten los márgenes del formato en cada hoja.
// ---------------------------------------------------------------------------

/** Mismo tope que el backend para adjuntar el PDF por correo (`GmailService.MAX_PDF_BYTES`). */
export const MAX_PDF_FORMATO_BYTES = 10 * 1024 * 1024;

const ESCALA_CAPTURA = 2;
const CALIDAD_JPEG = 0.9;
const ESPERA_MAXIMA_RECURSOS_MS = 10_000;

export interface PdfFormatoGenerado {
  blob: Blob;
  filename: string;
}

export interface OpcionesPdfFormato {
  /** Título de las propiedades del PDF (p. ej. "VEF-04 Rev. 3"). */
  titulo?: string;
}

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

/** Espera el logo, el sello y las fuentes; nunca más de ESPERA_MAXIMA_RECURSOS_MS. */
async function esperarRecursos(nodo: HTMLElement): Promise<void> {
  const imagenes = Array.from(nodo.querySelectorAll('img'));
  const listo = Promise.all([
    ...imagenes.map(esperarImagen),
    document.fonts ? document.fonts.ready.then(() => undefined) : Promise.resolve(),
  ]);
  await Promise.race([listo, esperar(ESPERA_MAXIMA_RECURSOS_MS)]);
}

async function empiezaConFirmaPdf(blob: Blob): Promise<boolean> {
  const cabecera = new Uint8Array(await blob.slice(0, 5).arrayBuffer());
  return String.fromCharCode(...cabecera) === '%PDF-';
}

/**
 * Reparte la captura del contenido (ancho útil de la hoja) en hojas del PDF: cada hoja lleva su trozo
 * (`segmentos`, en px de pantalla) colocado dentro de los márgenes; lo que sobra abajo queda en blanco.
 */
function agregarContenidoAlPdf(
  pdf: jsPDF,
  canvas: HTMLCanvasElement,
  esquema: EsquemaFormato,
  segmentos: SegmentoPaginaFormato[],
  anchoContenidoPx: number,
): void {
  const { ancho } = dimensionesHojaMm(esquema.pagina);
  const m = esquema.pagina.margenesMm;
  const anchoUtilMm = ancho - m.izquierdo - m.derecho;
  const pxPorMm = canvas.width / anchoUtilMm;
  // px de la captura por px de pantalla (la captura se hace a ESCALA_CAPTURA)
  const factor = anchoContenidoPx > 0 ? canvas.width / anchoContenidoPx : ESCALA_CAPTURA;
  const formato = esquema.pagina.tamano === 'A4' ? 'a4' : 'letter';
  const orientacion = esquema.pagina.orientacion === 'HORIZONTAL' ? 'landscape' : 'portrait';

  let hojas = 0;
  for (const segmento of segmentos) {
    const desplazamiento = Math.max(0, Math.round(segmento.inicio * factor));
    const altoTrozo = Math.min(canvas.height, Math.round(segmento.fin * factor)) - desplazamiento;
    if (altoTrozo <= 0) continue;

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

    if (hojas > 0) {
      pdf.addPage(formato, orientacion);
    }
    pdf.addImage(
      trozo.toDataURL('image/jpeg', CALIDAD_JPEG),
      'JPEG',
      m.izquierdo,
      m.superior,
      anchoUtilMm,
      altoTrozo / pxPorMm,
      undefined,
      'FAST',
    );
    hojas += 1;
  }
}

/**
 * Genera en memoria el PDF del formato (Blob `application/pdf`). Con `datosEnBlancoFormato()` sale el
 * formato limpio para llenar a mano (así exporta "Editar diseño"); `datos = null` dejaría los `{{token}}`.
 */
export async function generarPdfFormatoDiseno(
  esquema: EsquemaFormato,
  datos: DatosFormato | null,
  filename: string,
  opciones: OpcionesPdfFormato = {},
): Promise<PdfFormatoGenerado> {
  if (esquema.bloques.length === 0) {
    throw new Error('Agrega al menos un bloque al formato para generar el PDF.');
  }

  const [{ jsPDF: JsPdf }, { default: html2canvas }] = await Promise.all([import('jspdf'), import('html2canvas')]);

  const capa = document.createElement('div');
  capa.className = 'fd-pdf-capa';
  capa.setAttribute('aria-hidden', 'true');
  const host = document.createElement('div');
  host.className = 'fd-pdf-captura';
  capa.appendChild(host);
  document.body.appendChild(capa);
  const root = createRoot(host);

  try {
    flushSync(() => {
      root.render(
        createElement(FormatoDisenoHoja, {
          esquema,
          datos,
          modo: 'impresion',
          renderBloque: undefined,
          onClickFondo: undefined,
        }),
      );
    });
    await esperarRecursos(host);

    const contenido = host.querySelector<HTMLElement>('.fd-hoja-contenido');
    if (!contenido || contenido.offsetHeight === 0) {
      throw new Error('No se pudo construir el formato para el PDF.');
    }
    const segmentos = medirSegmentosPaginaFormato(contenido, altoUtilHojaPx(esquema.pagina));
    const anchoContenidoPx = contenido.getBoundingClientRect().width;

    const canvas = await html2canvas(contenido, {
      scale: ESCALA_CAPTURA,
      backgroundColor: '#ffffff',
      useCORS: true,
      logging: false,
    });

    const pdf = new JsPdf({
      orientation: esquema.pagina.orientacion === 'HORIZONTAL' ? 'landscape' : 'portrait',
      unit: 'mm',
      format: esquema.pagina.tamano === 'A4' ? 'a4' : 'letter',
      compress: true,
    });
    pdf.setProperties({ title: opciones.titulo || filename.replace(/\.pdf$/i, ''), creator: 'ICAYS NEXUS' });
    agregarContenidoAlPdf(pdf, canvas, esquema, segmentos, anchoContenidoPx);

    const salida = pdf.output('blob');
    const blob = salida.type === 'application/pdf' ? salida : new Blob([salida], { type: 'application/pdf' });
    if (!(await empiezaConFirmaPdf(blob))) {
      throw new Error('El PDF generado no es válido.');
    }
    return { blob, filename };
  } finally {
    root.unmount();
    capa.remove();
  }
}

/** Descarga el PDF generado en el navegador. */
export function descargarPdfFormato({ blob, filename }: PdfFormatoGenerado): void {
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = filename;
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
