import { API_AUTH_URL, API_COTIZACION_URL } from './api';
import { getActiveSession } from './auth';
import { HttpError, manejarErrorHttp } from './sesionService';
import type { ActualizarFirmaResponse, FirmasCotizacion } from '../types/firmas';

// El backend es la autoridad (FirmaAutografaValidator); estos límites solo evitan un 400 evitable.
const FIRMA_MAX_CHARS = 200_000;
const FIRMA_MAX_WIDTH = 2000;
const FIRMA_MAX_HEIGHT = 1000;
const FIRMA_TARGET_MAX_DIM = 1200;
const ALLOWED_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/jpg']);

export class FirmaApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'FirmaApiError';
    this.status = status;
  }
}

const getAuthHeaders = (): Record<string, string> => {
  const session = getActiveSession();
  const token =
    session?.token ||
    localStorage.getItem('nexus_token') ||
    localStorage.getItem('jwt_token');

  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {})
  };
};

/**
 * Elimina el antiguo caché local de firmas.
 * Único lugar del código donde aparece esta llave.
 */
export function purgarCacheFirmasLocal(): void {
  try {
    localStorage.removeItem('nexus_firmas_ejecutivas_cache');
  } catch {
    // Ignorar si localStorage no está disponible
  }
}

/**
 * Actualiza únicamente el indicador booleano `tieneFirmaRegistrada` en la sesión almacenada (`nexus_user`).
 */
export function actualizarTieneFirmaEnSesion(tieneFirmaRegistrada: boolean): void {
  try {
    const raw = localStorage.getItem('nexus_user');
    if (!raw) return;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    parsed.tieneFirmaRegistrada = Boolean(tieneFirmaRegistrada);
    localStorage.setItem('nexus_user', JSON.stringify(parsed));
  } catch {
    // Ignorar error de parseo o almacenamiento
  }
}

/**
 * Recorta los márgenes transparentes alrededor de la firma para exportarla limpia al PDF.
 */
export function exportTrimmedSignaturePng(canvas: HTMLCanvasElement): string {
  const ctx = canvas.getContext('2d');
  const { width, height } = canvas;
  if (!ctx || !width || !height) return canvas.toDataURL('image/png');

  const pixels = ctx.getImageData(0, 0, width, height).data;
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (pixels[(y * width + x) * 4 + 3] > 0) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    return canvas.toDataURL('image/png');
  }

  const padding = Math.round(10 * Math.max(window.devicePixelRatio || 1, 1));
  const sx = Math.max(0, minX - padding);
  const sy = Math.max(0, minY - padding);
  const sw = Math.min(width - sx, maxX - minX + 1 + padding * 2);
  const sh = Math.min(height - sy, maxY - minY + 1 + padding * 2);

  const trimmed = document.createElement('canvas');
  trimmed.width = sw;
  trimmed.height = sh;
  const trimmedCtx = trimmed.getContext('2d');
  if (trimmedCtx) {
    trimmedCtx.drawImage(canvas, sx, sy, sw, sh, 0, 0, sw, sh);
  }
  return trimmed.toDataURL('image/png');
}

const readFileAsDataUrl = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const result = event.target?.result;
      if (typeof result === 'string') {
        resolve(result);
      } else {
        reject(new Error('No se pudo leer el archivo de imagen de firma.'));
      }
    };
    reader.onerror = () => reject(new Error('No se pudo leer el archivo de la firma.'));
    reader.readAsDataURL(file);
  });

const loadImageElement = (dataUrl: string): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('La imagen seleccionada está dañada o no es válida.'));
    img.src = dataUrl;
  });

/**
 * Valida, redimensiona y optimiza una firma (File o data URL PNG/JPEG) antes de enviarla al backend.
 * Rechaza SVG, GIF, WebP y URLs externas.
 */
export async function prepararImagenFirma(entrada: File | string): Promise<string> {
  let rawDataUrl: string;

  if (entrada instanceof File) {
    const mime = (entrada.type || '').toLowerCase();
    if (!ALLOWED_MIME_TYPES.has(mime)) {
      throw new Error('Formato no permitido. Solo se aceptan imágenes PNG o JPEG (no SVG, GIF ni WebP).');
    }
    rawDataUrl = await readFileAsDataUrl(entrada);
  } else if (typeof entrada === 'string') {
    const trimmed = entrada.trim();
    const match = /^data:(image\/(?:png|jpeg|jpg));base64,[A-Za-z0-9+/=]+$/i.exec(trimmed);
    if (!match) {
      throw new Error('La firma debe ser una imagen válida en formato PNG o JPEG (no se aceptan URLs ni otros formatos).');
    }
    rawDataUrl = trimmed;
  } else {
    throw new Error('No se proporcionó una imagen de firma válida.');
  }

  const img = await loadImageElement(rawDataUrl);
  const origW = img.naturalWidth || img.width;
  const origH = img.naturalHeight || img.height;

  if (!origW || !origH) {
    throw new Error('No se pudieron determinar las dimensiones de la imagen de firma.');
  }

  const scaleToFit = Math.min(
    1,
    FIRMA_TARGET_MAX_DIM / Math.max(origW, origH),
    FIRMA_MAX_WIDTH / origW,
    FIRMA_MAX_HEIGHT / origH
  );

  let targetW = Math.max(1, Math.round(origW * scaleToFit));
  let targetH = Math.max(1, Math.round(origH * scaleToFit));

  const renderToDataUrl = (w: number, h: number, format: 'image/png' | 'image/jpeg', quality?: number): string => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    if (!ctx) {
      throw new Error('No se pudo inicializar el lienzo para procesar la firma.');
    }
    if (format === 'image/jpeg') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
    }
    ctx.drawImage(img, 0, 0, w, h);
    return quality !== undefined ? c.toDataURL(format, quality) : c.toDataURL(format);
  };

  // Intento 1: PNG redimensionado
  let resultado = renderToDataUrl(targetW, targetH, 'image/png');

  // Intento 2: reducir escala progresivamente en PNG manteniendo la relación de aspecto
  let intentos = 0;
  while (resultado.length > FIRMA_MAX_CHARS && intentos < 4) {
    const nextW = Math.round(targetW * 0.72);
    const nextH = Math.round(targetH * 0.72);
    if (nextW < 120 || nextH < 48) break;
    targetW = nextW;
    targetH = nextH;
    resultado = renderToDataUrl(targetW, targetH, 'image/png');
    intentos += 1;
  }

  // Intento 3: fallback a JPEG con fondo blanco
  if (resultado.length > FIRMA_MAX_CHARS) {
    const qualities = [0.85, 0.72, 0.58];
    for (const q of qualities) {
      resultado = renderToDataUrl(targetW, targetH, 'image/jpeg', q);
      if (resultado.length <= FIRMA_MAX_CHARS) break;
    }
  }

  if (resultado.length > FIRMA_MAX_CHARS) {
    throw new Error(
      'La imagen de la firma excede el tamaño máximo permitido incluso tras optimizarla. Intenta con una imagen más ligera o dibújala en pantalla.'
    );
  }

  return resultado;
}

/**
 * PUT /api/auth/usuarios/{id}/firma
 */
export async function actualizarFirmaUsuario(
  usuarioId: number,
  dataUrl: string
): Promise<ActualizarFirmaResponse> {
  const res = await fetch(`${API_AUTH_URL}/usuarios/${encodeURIComponent(String(usuarioId))}/firma`, {
    method: 'PUT',
    headers: getAuthHeaders(),
    body: JSON.stringify({ firmaAutografaUrl: dataUrl })
  });

  if (!res.ok) {
    const fallback = `Error al guardar la firma autógrafa (${res.status})`;
    try {
      await manejarErrorHttp(res, fallback);
    } catch (err) {
      const status = err instanceof HttpError ? err.status : res.status;
      throw new FirmaApiError(err instanceof Error ? err.message : fallback, status);
    }
  }

  return (await res.json()) as ActualizarFirmaResponse;
}

/**
 * GET /api/cotizaciones/{id}/firmas (cache: 'no-store')
 */
export async function obtenerFirmasCotizacion(cotizacionId: string): Promise<FirmasCotizacion> {
  const res = await fetch(
    `${API_COTIZACION_URL}/${encodeURIComponent(cotizacionId)}/firmas`,
    {
      method: 'GET',
      headers: getAuthHeaders(),
      cache: 'no-store'
    }
  );

  if (!res.ok) {
    const fallback =
      res.status === 403
        ? 'No tienes permiso para consultar las imágenes de firma de esta cotización.'
        : `Error al consultar las firmas de la cotización (${res.status})`;
    try {
      await manejarErrorHttp(res, fallback);
    } catch (err) {
      const status = err instanceof HttpError ? err.status : res.status;
      throw new FirmaApiError(err instanceof Error ? err.message : fallback, status);
    }
  }

  return (await res.json()) as FirmasCotizacion;
}
