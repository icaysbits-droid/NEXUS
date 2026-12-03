import { getClienteNombre, getNombreUsuario, parseMonto } from './kpisComerciales';
import {
  exportarExcelTrazabilidad,
  exportarCsvTrazabilidad,
  imprimirPdfTrazabilidad
} from '../services/reporteTrazabilidadExport';

/**
 * Módulo independiente para la entrega mensual de reportes de la Jefa de Ventas.
 * Soporta exportación en 3 formatos: Excel (.xlsx vía exceljs), CSV (UTF-8 con BOM) y PDF Ejecutivo.
 */

const limpiarNombreArchivo = (texto) =>
  String(texto || 'Periodo')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '_');

const descargarBlob = (blob, fileName) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
};

/**
 * 1. Exportación a Excel (.xlsx) con 2 pestañas formateadas usando ExcelJS.
 */
export async function exportarReporteExcel({ periodoLabel, stats, reporte }) {
  if (reporte) {
    await exportarExcelTrazabilidad({ periodoLabel, stats, reporte });
    return;
  }
  const ExcelJSModule = await import('exceljs');
  const ExcelJS = ExcelJSModule.default || ExcelJSModule;

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'ICAYS NEXUS';
  workbook.created = new Date();

  const headerFill = {
    type: 'pattern',
    pattern: 'solid',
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

  wsResumen.getCell('A2').value = `Fecha de generación: ${new Date().toLocaleString('es-MX')}`;
  wsResumen.getCell('A2').font = { italic: true, size: 10, color: { argb: 'FF64748B' } };

  // Bloque de indicadores generales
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
    stats.totalCotizado,
    stats.montoAprobado,
    stats.totalCotizacionesPeriodo,
    stats.aprobadas,
    stats.pendientes,
    stats.tasaConversion / 100,
    stats.clientesActivos
  ]);
  kpiValues.getCell(1).numFmt = currencyFmt;
  kpiValues.getCell(2).numFmt = currencyFmt;
  kpiValues.getCell(6).numFmt = '0.0%';
  kpiValues.font = { bold: true, size: 11 };

  // Tabla por ejecutiva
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

  // --- HOJA 2: DETALLE DE COTIZACIONES ---
  const wsDetalle = workbook.addWorksheet('Detalle Cotizaciones');
  const detHeader = wsDetalle.addRow([
    'Folio',
    'Fecha Emisión',
    'Fecha Vigencia',
    'Ejecutiva (Firma 1)',
    'Cliente',
    'Clave Cliente',
    'Modelo',
    'Matriz',
    'Descuento (%)',
    'Subtotal (MXN)',
    'IVA (MXN)',
    'Monto Total (MXN)',
    'Estatus',
    'Autorizó (Firma 2)'
  ]);
  detHeader.eachCell((cell) => {
    cell.fill = headerFill;
    cell.font = headerFont;
  });

  (stats.cotizacionesPeriodo || []).forEach((c) => {
    const row = wsDetalle.addRow([
      c.folio || '—',
      c.fechaEmision || '—',
      c.fechaVigencia || '—',
      getNombreUsuario(c.ejecutiva),
      getClienteNombre(c),
      c.cliente?.claveCliente || '—',
      c.modelo?.folioModelo || '—',
      c.modelo?.matriz || c.matriz || '—',
      Number(c.descuentoPorcentaje || 0) / 100,
      parseMonto(c.subtotal),
      parseMonto(c.iva),
      parseMonto(c.montoTotal),
      (c.estatus || 'PENDIENTE').toUpperCase(),
      c.autorizadaPor ? getNombreUsuario(c.autorizadaPor) : '—'
    ]);
    row.getCell(9).numFmt = '0.0%';
    row.getCell(10).numFmt = currencyFmt;
    row.getCell(11).numFmt = currencyFmt;
    row.getCell(12).numFmt = currencyFmt;
  });

  wsDetalle.columns.forEach((col) => {
    col.width = 20;
  });

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  });
  descargarBlob(blob, `Reporte_KPIs_ICAYS_${limpiarNombreArchivo(periodoLabel)}.xlsx`);
}

/**
 * 2. Exportación rápida a CSV con BOM UTF-8 (compatible con acentos en Excel).
 */
export function exportarReporteCsv({ periodoLabel, stats, reporte }) {
  if (reporte) {
    exportarCsvTrazabilidad({ periodoLabel, reporte });
    return;
  }
  const encabezados = [
    'Folio',
    'Fecha Emisión',
    'Vigencia',
    'Ejecutiva',
    'Cliente',
    'Modelo',
    'Matriz',
    'Descuento %',
    'Subtotal MXN',
    'IVA MXN',
    'Monto Total MXN',
    'Estatus',
    'Autorizó (Firma 2)'
  ];

  const escaparCsv = (val) => {
    const str = String(val ?? '').replace(/"/g, '""');
    return `"${str}"`;
  };

  const filas = (stats.cotizacionesPeriodo || []).map((c) =>
    [
      c.folio || '',
      c.fechaEmision || '',
      c.fechaVigencia || '',
      getNombreUsuario(c.ejecutiva),
      getClienteNombre(c),
      c.modelo?.folioModelo || '',
      c.modelo?.matriz || c.matriz || '',
      Number(c.descuentoPorcentaje || 0),
      parseMonto(c.subtotal).toFixed(2),
      parseMonto(c.iva).toFixed(2),
      parseMonto(c.montoTotal).toFixed(2),
      (c.estatus || 'PENDIENTE').toUpperCase(),
      c.autorizadaPor ? getNombreUsuario(c.autorizadaPor) : ''
    ]
      .map(escaparCsv)
      .join(',')
  );

  const contenido = '\uFEFF' + [encabezados.map(escaparCsv).join(','), ...filas].join('\r\n');
  const blob = new Blob([contenido], { type: 'text/csv;charset=utf-8;' });
  descargarBlob(blob, `Reporte_KPIs_ICAYS_${limpiarNombreArchivo(periodoLabel)}.csv`);
}

/**
 * 3. Vista Ejecutiva Imprimible / Guardar como PDF.
 */
export function imprimirReportePdf({ periodoLabel, stats, reporte, usuarioNombre = 'Dirección Comercial' }) {
  if (reporte) {
    imprimirPdfTrazabilidad({ periodoLabel, stats, reporte });
    return;
  }
  const escapeHtml = (v) =>
    String(v ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

  const fmtMoney = (n) =>
    `$${Number(n || 0).toLocaleString('es-MX', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    })}`;

  const filasEjecutivas = stats.rendimientoEjecutivas
    .map(
      (ej) => `
      <tr>
        <td><strong>${escapeHtml(ej.nombre)}</strong><br/><small>${escapeHtml(ej.email)}</small></td>
        <td style="text-align:center">${ej.totalCotizaciones}</td>
        <td style="text-align:center">${ej.pendientes}</td>
        <td style="text-align:center">${ej.aprobadas}</td>
        <td style="text-align:center">${ej.tasaConversion}%</td>
        <td style="text-align:right">${fmtMoney(ej.montoAprobado)}</td>
        <td style="text-align:right"><strong>${fmtMoney(ej.montoTotal)}</strong></td>
      </tr>`
    )
    .join('');

  const printWindow = window.open('', '_blank', 'width=1024,height=780');
  if (!printWindow) {
    window.print();
    return;
  }

  printWindow.document.open();
  printWindow.document.write(`<!doctype html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>Reporte KPIs - ${escapeHtml(periodoLabel)}</title>
  <style>
    body { font-family: Arial, Helvetica, sans-serif; color: #0f172a; margin: 0; padding: 24px; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 3px solid #082548; padding-bottom: 12px; margin-bottom: 18px; }
    .title { font-size: 20px; font-weight: 800; color: #082548; margin: 0; }
    .subtitle { font-size: 12px; color: #475569; margin: 4px 0 0 0; }
    .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 20px; }
    .kpi-box { border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px 12px; background: #f8fafc; }
    .kpi-lbl { font-size: 10px; text-transform: uppercase; color: #64748b; font-weight: 700; }
    .kpi-val { font-size: 16px; font-weight: 800; color: #082548; margin-top: 4px; }
    h3 { font-size: 14px; color: #082548; margin: 18px 0 8px 0; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th { background: #082548; color: #ffffff; text-align: left; padding: 8px; font-size: 11px; }
    td { border-bottom: 1px solid #e2e8f0; padding: 7px 8px; }
    small { color: #64748b; }
    @page { size: letter portrait; margin: 12mm; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1 class="title">ICAYS NEXUS — Reporte Mensual de KPIs Comerciales</h1>
      <p class="subtitle">Periodo evaluado: <strong>${escapeHtml(periodoLabel)}</strong></p>
    </div>
    <div style="text-align:right; font-size:11px; color:#475569;">
      <div>Emitido por: <strong>${escapeHtml(usuarioNombre)}</strong></div>
      <div>Fecha: ${escapeHtml(new Date().toLocaleDateString('es-MX'))}</div>
    </div>
  </div>

  <div class="kpis">
    <div class="kpi-box">
      <div class="kpi-lbl">Total Cotizado</div>
      <div class="kpi-val">${fmtMoney(stats.totalCotizado)}</div>
    </div>
    <div class="kpi-box">
      <div class="kpi-lbl">Monto Aprobado</div>
      <div class="kpi-val" style="color:#15803d">${fmtMoney(stats.montoAprobado)}</div>
    </div>
    <div class="kpi-box">
      <div class="kpi-lbl">Tasa de Conversión</div>
      <div class="kpi-val">${stats.tasaConversion}% (${stats.aprobadas}/${stats.totalCotizacionesPeriodo})</div>
    </div>
    <div class="kpi-box">
      <div class="kpi-lbl">Pendientes Firma 2</div>
      <div class="kpi-val" style="color:#b45309">${stats.pendientes}</div>
    </div>
  </div>

  <h3>Desempeño por Ejecutiva Comercial</h3>
  <table>
    <thead>
      <tr>
        <th>Ejecutiva</th>
        <th style="text-align:center">Cotizaciones</th>
        <th style="text-align:center">Pendientes</th>
        <th style="text-align:center">Aprobadas</th>
        <th style="text-align:center">% Conversión</th>
        <th style="text-align:right">Monto Aprobado</th>
        <th style="text-align:right">Total Cotizado</th>
      </tr>
    </thead>
    <tbody>
      ${
        filasEjecutivas ||
        '<tr><td colspan="7" style="text-align:center; padding:18px;">Sin registros en este periodo</td></tr>'
      }
    </tbody>
  </table>
</body>
</html>`);
  printWindow.document.close();
  printWindow.focus();
  setTimeout(() => {
    printWindow.print();
  }, 250);
}
