import type { FilaTrazabilidad, ReporteTrazabilidad } from '../types/firmas';
import {
  formatearFecha as formatearFechaLocal,
  formatearFechaHora as formatearFechaHoraLocal
} from './fechaService';

export interface RendimientoEjecutivaKpi {
  nombre: string;
  email: string;
  totalCotizaciones: number;
  pendientes: number;
  aprobadas: number;
  tasaConversion: number;
  montoAprobado: number;
  montoTotal: number;
}

export interface KpisPeriodoStats {
  totalCotizado: number;
  montoAprobado: number;
  totalCotizacionesPeriodo: number;
  aprobadas: number;
  pendientes: number;
  tasaConversion: number;
  clientesActivos: number;
  rendimientoEjecutivas: RendimientoEjecutivaKpi[];
}

export interface ExportarTrazabilidadParams {
  periodoLabel: string;
  stats: KpisPeriodoStats;
  reporte: ReporteTrazabilidad;
}

const VALID_DATA_URL_REGEX = /^data:image\/(png|jpeg|jpg);base64,[A-Za-z0-9+/=]+$/i;

const limpiarNombreArchivo = (texto: string): string =>
  String(texto || 'Periodo')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '_');

const descargarBlob = (blob: Blob, fileName: string): void => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
};

export function escapeHtml(val: unknown): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const formatearFecha = (iso?: string | null): string =>
  formatearFechaLocal(iso, undefined, 'Sin fecha registrada');

const formatearFechaHora = (iso?: string | null): string =>
  formatearFechaHoraLocal(iso, 'Sin fecha registrada');

// Lenguaje de la empresa: Elaboró / Revisó / Autorizó. El dictamen APROBADA se muestra como REVISADA.
const ETIQUETAS_DICTAMEN_REVISION: Record<string, string> = {
  APROBADA: 'REVISADA',
  CON_OBSERVACIONES: 'CON OBSERVACIONES',
  EN_REVISION: 'EN REVISIÓN',
  PENDIENTE_REVISION: 'PENDIENTE DE REVISIÓN'
};

const etiquetaDictamen = (dictamen?: string | null): string | null => {
  if (!dictamen) return null;
  const clave = dictamen.trim().toUpperCase();
  return ETIQUETAS_DICTAMEN_REVISION[clave] || clave.replace(/_/g, ' ');
};

const calcularDimensionFirmaExcel = (
  dataUrl: string,
  maxW = 115,
  maxH = 38
): Promise<{ width: number; height: number }> =>
  new Promise((resolve) => {
    if (typeof Image === 'undefined') {
      resolve({ width: maxW, height: maxH });
      return;
    }
    const img = new Image();
    img.onload = () => {
      const natW = img.naturalWidth || maxW;
      const natH = img.naturalHeight || maxH;
      const scale = Math.min(maxW / natW, maxH / natH);
      resolve({
        width: Math.max(24, Math.round(natW * scale)),
        height: Math.max(14, Math.round(natH * scale))
      });
    };
    img.onerror = () => resolve({ width: maxW, height: maxH });
    img.src = dataUrl;
  });

const reconciliarKpisConFilas = (
  stats: KpisPeriodoStats,
  filas: FilaTrazabilidad[] = []
): KpisPeriodoStats => {
  if (!Array.isArray(filas)) return stats;
  const totalCotizacionesPeriodo = filas.length;
  const totalCotizado = filas.reduce((acc, f) => acc + Number(f.montoTotal || 0), 0);
  const aprobadasList = filas.filter((f) => (f.estatus || '').toUpperCase() === 'APROBADA');
  const aprobadas = aprobadasList.length;
  const montoAprobado = aprobadasList.reduce((acc, f) => acc + Number(f.montoTotal || 0), 0);
  const pendientes = filas.filter((f) => (f.estatus || '').toUpperCase() === 'PENDIENTE').length;
  const tasaConversion =
    totalCotizacionesPeriodo > 0 ? (aprobadas / totalCotizacionesPeriodo) * 100 : 0;

  return {
    ...stats,
    totalCotizado,
    montoAprobado,
    totalCotizacionesPeriodo,
    aprobadas,
    pendientes,
    tasaConversion
  };
};

const extraerExtensionDataUrl = (dataUrl: string): 'png' | 'jpeg' | null => {
  const m = VALID_DATA_URL_REGEX.exec(dataUrl.trim());
  if (!m) return null;
  return m[1].toLowerCase() === 'png' ? 'png' : 'jpeg';
};

/**
 * Calcula el rango de fechas YYYY-MM-DD a partir de año y mes ('TODOS' = año completo).
 */
export function calcularRangoFechasPeriodo(
  anio: string,
  mes: string
): { desde: string; hasta: string } {
  const y = parseInt(anio, 10) || new Date().getFullYear();
  if (!mes || mes === 'TODOS') {
    return {
      desde: `${y}-01-01`,
      hasta: `${y}-12-31`
    };
  }
  const mNum = Math.min(12, Math.max(1, parseInt(mes, 10) || 1));
  const mStr = String(mNum).padStart(2, '0');
  const ultimoDia = new Date(y, mNum, 0).getDate();
  return {
    desde: `${y}-${mStr}-01`,
    hasta: `${y}-${mStr}-${String(ultimoDia).padStart(2, '0')}`
  };
}

/**
 * 1. Exportación a Excel (.xlsx) con Resumen Ejecutivo + Trazabilidad con las 3 firmas en imagen (deduplicadas).
 */
export async function exportarExcelTrazabilidad({
  periodoLabel,
  stats,
  reporte
}: ExportarTrazabilidadParams): Promise<void> {
  const statsReconciliados = reconciliarKpisConFilas(stats, reporte.filas || []);
  const ExcelJSModule = await import('exceljs');
  const ExcelJS = ExcelJSModule.default || ExcelJSModule;

  const workbook = new ExcelJS.Workbook();
  workbook.creator = reporte.generadoPor || 'ICAYS NEXUS';
  workbook.created = new Date();

  const headerFill = {
    type: 'pattern' as const,
    pattern: 'solid' as const,
    fgColor: { argb: 'FF082548' }
  };
  const headerFont = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
  const currencyFmt = '$#,##0.00';

  // --- HOJA 1: RESUMEN EJECUTIVO ---
  const wsResumen = workbook.addWorksheet('Resumen Ejecutivo');
  wsResumen.mergeCells('A1:G1');
  const titleCell = wsResumen.getCell('A1');
  titleCell.value = `ICAYS NEXUS — Reporte Comercial de KPIs (${periodoLabel})`;
  titleCell.font = { bold: true, size: 14, color: { argb: 'FF082548' } };

  wsResumen.getCell('A2').value = `Generado en: ${formatearFechaHora(reporte.generadoEn)} | Generado por: ${reporte.generadoPor}`;
  wsResumen.getCell('A2').font = { italic: true, size: 10, color: { argb: 'FF64748B' } };

  wsResumen.addRow([]);
  const kpiHeader = wsResumen.addRow([
    'Total Cotizado (MXN)',
    'Monto Aprobado (MXN)',
    'Cotizaciones Emitidas',
    'Aprobadas',
    'Pendientes Firma 2',
    'Tasa de Conversión (%)',
    'Clientes Activos'
  ]);
  kpiHeader.eachCell((cell) => {
    cell.fill = headerFill;
    cell.font = headerFont;
  });

  const kpiValues = wsResumen.addRow([
    statsReconciliados.totalCotizado,
    statsReconciliados.montoAprobado,
    statsReconciliados.totalCotizacionesPeriodo,
    statsReconciliados.aprobadas,
    statsReconciliados.pendientes,
    statsReconciliados.tasaConversion / 100,
    statsReconciliados.clientesActivos
  ]);
  kpiValues.getCell(1).numFmt = currencyFmt;
  kpiValues.getCell(2).numFmt = currencyFmt;
  kpiValues.getCell(6).numFmt = '0.0%';
  kpiValues.font = { bold: true, size: 11 };

  wsResumen.addRow([]);
  wsResumen.addRow(['Desempeño Comercial por Ejecutiva']).font = {
    bold: true,
    size: 12,
    color: { argb: 'FF0F172A' }
  };

  const ejHeader = wsResumen.addRow([
    'Ejecutiva Comercial',
    'Correo',
    'Cotizaciones',
    'Pendientes',
    'Aprobadas',
    '% Conversión',
    'Monto Aprobado (MXN)',
    'Monto Total Cotizado (MXN)'
  ]);
  ejHeader.eachCell((cell) => {
    cell.fill = headerFill;
    cell.font = headerFont;
  });

  stats.rendimientoEjecutivas.forEach((ej) => {
    const row = wsResumen.addRow([
      ej.nombre,
      ej.email,
      ej.totalCotizaciones,
      ej.pendientes,
      ej.aprobadas,
      ej.tasaConversion / 100,
      ej.montoAprobado,
      ej.montoTotal
    ]);
    row.getCell(6).numFmt = '0.0%';
    row.getCell(7).numFmt = currencyFmt;
    row.getCell(8).numFmt = currencyFmt;
  });

  wsResumen.columns.forEach((col) => {
    col.width = 24;
  });

  // --- HOJA 2: TRAZABILIDAD CON 3 FIRMAS ---
  const wsTraz = workbook.addWorksheet('Trazabilidad Firmas');
  const detHeader = wsTraz.addRow([
    'Folio',
    'Cliente',
    'Monto',
    'Estatus',
    'Elaboró (Firma 1)',
    'Revisó (Revisión cruzada)',
    'Autorizó (Firma 2)'
  ]);
  detHeader.eachCell((cell) => {
    cell.fill = headerFill;
    cell.font = headerFont;
  });

  // Registrar cada firma una sola vez en el libro (deduplicadas por usuarioId) y medir sus dimensiones reales
  const imageIdByUser = new Map<string, number>();
  const extByUser = new Map<string, { width: number; height: number }>();
  for (const [userIdKey, dataUrl] of Object.entries(reporte.firmas || {})) {
    if (!dataUrl) continue;
    const ext = extraerExtensionDataUrl(dataUrl);
    if (!ext) continue;
    const imgId = workbook.addImage({
      base64: dataUrl,
      extension: ext
    });
    imageIdByUser.set(userIdKey, imgId);
    extByUser.set(userIdKey, await calcularDimensionFirmaExcel(dataUrl));
  }

  const textoPaso = (
    paso: { usuarioId: number; nombreCompleto: string; fecha: string | null } | null,
    extra?: string | null
  ): string => {
    if (!paso) return 'Pendiente';
    const tieneImg = imageIdByUser.has(String(paso.usuarioId));
    const lineas = [
      paso.nombreCompleto,
      formatearFecha(paso.fecha),
      ...(extra ? [extra] : []),
      ...(tieneImg ? [] : ['Sin firma registrada'])
    ];
    return lineas.join('\n');
  };

  (reporte.filas || []).forEach((fila: FilaTrazabilidad) => {
    const row = wsTraz.addRow([
      fila.folio || '—',
      fila.cliente || '—',
      Number(fila.montoTotal || 0),
      (fila.estatus || 'PENDIENTE').toUpperCase(),
      textoPaso(fila.elaboro),
      textoPaso(fila.superviso, etiquetaDictamen(fila.superviso?.dictamen)),
      textoPaso(fila.autorizo, fila.autorizo?.resultado || null)
    ]);

    row.getCell(3).numFmt = currencyFmt;
    row.alignment = { vertical: 'top', wrapText: true };

    const rowIdxZero = row.number - 1;
    const tieneAlgunaImagen = [
      fila.elaboro?.usuarioId,
      fila.superviso?.usuarioId,
      fila.autorizo?.usuarioId
    ].some((uid) => uid !== undefined && imageIdByUser.has(String(uid)));

    // Fijar altura de fila ANTES de addImage para que ExcelJS calcule correctamente los offsets EMU (F10)
    row.height = tieneAlgunaImagen ? 84 : 42;

    const insertarFirmaEnColumna = (usuarioId: number | undefined, colIndexZero: number) => {
      if (usuarioId === undefined) return;
      const key = String(usuarioId);
      const imgId = imageIdByUser.get(key);
      if (imgId === undefined) return;
      wsTraz.addImage(imgId, {
        tl: { col: colIndexZero + 0.12, row: rowIdxZero + 0.56 },
        ext: extByUser.get(key) || { width: 115, height: 38 }
      });
    };

    insertarFirmaEnColumna(fila.elaboro?.usuarioId, 4);
    insertarFirmaEnColumna(fila.superviso?.usuarioId, 5);
    insertarFirmaEnColumna(fila.autorizo?.usuarioId, 6);
  });

  // Pie de documento con generadoEn y generadoPor
  wsTraz.addRow([]);
  const footerRow = wsTraz.addRow([
    `Generado en: ${formatearFechaHora(reporte.generadoEn)}`,
    `Generado por: ${reporte.generadoPor}`
  ]);
  footerRow.font = { italic: true, size: 10, color: { argb: 'FF475569' } };

  const widths = [16, 32, 18, 16, 28, 28, 28];
  wsTraz.columns.forEach((col, i) => {
    col.width = widths[i] ?? 22;
  });

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  });
  descargarBlob(blob, `Reporte_Trazabilidad_ICAYS_${limpiarNombreArchivo(periodoLabel)}.xlsx`);
}

/**
 * 2. Exportación CSV de trazabilidad: solo texto (nombres + fechas de los 3 pasos, sin imágenes).
 */
export function exportarCsvTrazabilidad({
  periodoLabel,
  reporte
}: Pick<ExportarTrazabilidadParams, 'periodoLabel' | 'reporte'>): void {
  const encabezados = [
    'Folio',
    'Cliente',
    'Monto (MXN)',
    'Estatus',
    'Elaboró (Nombre)',
    'Elaboró (Fecha)',
    'Revisó (Nombre)',
    'Revisó (Fecha)',
    'Revisó (Dictamen)',
    'Autorizó (Nombre)',
    'Autorizó (Fecha)',
    'Autorizó (Resultado)'
  ];

  const escaparCsv = (val: unknown): string => {
    const str = String(val ?? '').replace(/"/g, '""');
    return `"${str}"`;
  };

  const filas = (reporte.filas || []).map((f) =>
    [
      f.folio || '',
      f.cliente || '',
      Number(f.montoTotal || 0).toFixed(2),
      (f.estatus || '').toUpperCase(),
      f.elaboro ? f.elaboro.nombreCompleto : 'Pendiente',
      f.elaboro ? formatearFecha(f.elaboro.fecha) : '',
      f.superviso ? f.superviso.nombreCompleto : 'Pendiente',
      f.superviso ? formatearFecha(f.superviso.fecha) : '',
      etiquetaDictamen(f.superviso?.dictamen) || '',
      f.autorizo ? f.autorizo.nombreCompleto : 'Pendiente',
      f.autorizo ? formatearFecha(f.autorizo.fecha) : '',
      f.autorizo?.resultado || ''
    ]
      .map(escaparCsv)
      .join(',')
  );

  const pie = [
    escaparCsv(`Generado en: ${formatearFechaHora(reporte.generadoEn)}`),
    escaparCsv(`Generado por: ${reporte.generadoPor}`)
  ].join(',');

  const contenido =
    '\uFEFF' + [encabezados.map(escaparCsv).join(','), ...filas, '', pie].join('\r\n');
  const blob = new Blob([contenido], { type: 'text/csv;charset=utf-8;' });
  descargarBlob(blob, `Reporte_Trazabilidad_ICAYS_${limpiarNombreArchivo(periodoLabel)}.csv`);
}

/**
 * 3. Vista Ejecutiva Imprimible / PDF con las 3 firmas en imagen (todo texto escapado con escapeHtml).
 */
export function imprimirPdfTrazabilidad({
  periodoLabel,
  stats,
  reporte
}: ExportarTrazabilidadParams): void {
  const statsReconciliados = reconciliarKpisConFilas(stats, reporte.filas || []);
  const fmtMoney = (n: number): string =>
    `$${Number(n || 0).toLocaleString('es-MX', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    })}`;

  const renderCeldaFirma = (
    paso: { usuarioId: number; nombreCompleto: string; fecha: string | null } | null,
    extra?: string | null
  ): string => {
    if (!paso) {
      return '<span class="muted">Pendiente</span>';
    }
    const rawDataUrl = reporte.firmas?.[String(paso.usuarioId)] || '';
    const esValida = Boolean(rawDataUrl && extraerExtensionDataUrl(rawDataUrl));
    const imgHtml = esValida
      ? `<img src="${rawDataUrl}" alt="Firma" class="sig-img" />`
      : '<div class="no-sig">Sin firma registrada</div>';

    return `
      <div class="sig-cell">
        ${imgHtml}
        <div class="sig-name">${escapeHtml(paso.nombreCompleto)}</div>
        <div class="sig-date">${escapeHtml(formatearFecha(paso.fecha))}</div>
        ${extra ? `<div class="sig-extra">${escapeHtml(extra)}</div>` : ''}
      </div>
    `;
  };

  const filasHtml = (reporte.filas || [])
    .map(
      (f) => `
      <tr>
        <td><strong>${escapeHtml(f.folio)}</strong></td>
        <td>${escapeHtml(f.cliente)}</td>
        <td style="text-align:right;white-space:nowrap">${escapeHtml(fmtMoney(f.montoTotal))}</td>
        <td style="text-align:center"><span class="badge">${escapeHtml((f.estatus || '').toUpperCase())}</span></td>
        <td>${renderCeldaFirma(f.elaboro)}</td>
        <td>${renderCeldaFirma(f.superviso, etiquetaDictamen(f.superviso?.dictamen))}</td>
        <td>${renderCeldaFirma(f.autorizo, f.autorizo?.resultado)}</td>
      </tr>`
    )
    .join('');

  const printWindow = window.open('', '_blank', 'width=1140,height=800');
  if (!printWindow) {
    throw new Error(
      'El navegador bloqueó la ventana emergente de impresión. Habilita las ventanas emergentes para este sitio e intenta nuevamente.'
    );
  }

  printWindow.document.open();
  printWindow.document.write(`<!doctype html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>Reporte de Trazabilidad ICAYS - ${escapeHtml(periodoLabel)}</title>
  <style>
    body { font-family: Arial, Helvetica, sans-serif; color: #0f172a; margin: 0; padding: 20px; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 3px solid #082548; padding-bottom: 10px; margin-bottom: 14px; }
    .header h1 { margin: 0; font-size: 18px; color: #082548; }
    .header p { margin: 3px 0 0; font-size: 11px; color: #64748b; }
    .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 14px; }
    .kpi { border: 1px solid #cbd5e1; border-radius: 6px; padding: 8px 10px; background: #f8fafc; }
    .kpi-l { font-size: 10px; color: #64748b; text-transform: uppercase; font-weight: 700; }
    .kpi-v { font-size: 15px; font-weight: 800; color: #082548; margin-top: 2px; }
    table { width: 100%; border-collapse: collapse; font-size: 10.5px; }
    thead th { background: #082548; color: #ffffff; padding: 7px 6px; text-align: left; }
    tbody td { border-bottom: 1px solid #e2e8f0; padding: 6px; vertical-align: middle; }
    .sig-cell { text-align: center; }
    .sig-img { max-height: 36px; max-width: 110px; object-fit: contain; display: block; margin: 0 auto 3px; }
    .no-sig { font-size: 9px; color: #94a3b8; font-style: italic; margin-bottom: 2px; }
    .sig-name { font-weight: 700; color: #0f172a; font-size: 10px; }
    .sig-date { font-size: 9px; color: #64748b; }
    .sig-extra { font-size: 9px; color: #0369a1; font-weight: 700; }
    .muted { color: #94a3b8; font-size: 10px; }
    .badge { display: inline-block; padding: 2px 6px; border-radius: 999px; background: #f1f5f9; font-weight: 700; font-size: 9.5px; }
    .footer { margin-top: 14px; padding-top: 8px; border-top: 1px solid #cbd5e1; display: flex; justify-content: space-between; font-size: 10px; color: #64748b; }
    @media print {
      body { padding: 8mm; }
      * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1>ICAYS NEXUS — Reporte de Trazabilidad y KPIs</h1>
      <p>Periodo: ${escapeHtml(periodoLabel)} · Evidencia ISO/IEC 17025 (Elaboró, Revisó y Autorizó)</p>
    </div>
    <div style="text-align:right;font-size:10.5px;color:#475569">
      <div><strong>Generado por:</strong> ${escapeHtml(reporte.generadoPor)}</div>
      <div><strong>Fecha:</strong> ${escapeHtml(formatearFechaHora(reporte.generadoEn))}</div>
    </div>
  </div>

  <div class="kpis">
    <div class="kpi"><div class="kpi-l">Total Cotizado</div><div class="kpi-v">${escapeHtml(fmtMoney(statsReconciliados.totalCotizado))}</div></div>
    <div class="kpi"><div class="kpi-l">Monto Aprobado</div><div class="kpi-v">${escapeHtml(fmtMoney(statsReconciliados.montoAprobado))}</div></div>
    <div class="kpi"><div class="kpi-l">Cotizaciones</div><div class="kpi-v">${escapeHtml(statsReconciliados.totalCotizacionesPeriodo)}</div></div>
    <div class="kpi"><div class="kpi-l">Conversión</div><div class="kpi-v">${escapeHtml(statsReconciliados.tasaConversion.toFixed(1))}%</div></div>
  </div>

  <table>
    <thead>
      <tr>
        <th style="width:10%">Folio</th>
        <th style="width:18%">Cliente</th>
        <th style="width:11%;text-align:right">Monto</th>
        <th style="width:9%;text-align:center">Estatus</th>
        <th style="width:17%;text-align:center">Elaboró (Firma 1)</th>
        <th style="width:18%;text-align:center">Revisó (Revisión cruzada)</th>
        <th style="width:17%;text-align:center">Autorizó (Firma 2)</th>
      </tr>
    </thead>
    <tbody>
      ${filasHtml || '<tr><td colspan="7" style="text-align:center;padding:20px;color:#64748b">Sin cotizaciones en el periodo seleccionado.</td></tr>'}
    </tbody>
  </table>

  <div class="footer">
    <span>ICAYS NEXUS · Sistema de Gestión de Calidad ISO/IEC 17025</span>
    <span>Generado en: ${escapeHtml(formatearFechaHora(reporte.generadoEn))} · Por: ${escapeHtml(reporte.generadoPor)}</span>
  </div>
</body>
</html>`);
  printWindow.document.close();

  const imgs = Array.from(printWindow.document.images);
  const lanzar = () => {
    printWindow.focus();
    printWindow.print();
  };

  if (imgs.length === 0) {
    window.setTimeout(lanzar, 150);
  } else {
    void Promise.all(
      imgs.map(
        (img) =>
          new Promise<void>((resolve) => {
            if (img.complete) {
              resolve();
            } else {
              img.onload = () => resolve();
              img.onerror = () => resolve();
            }
          })
      )
    ).then(() => window.setTimeout(lanzar, 150));
  }
}
