import { useState, useMemo } from 'react';
import Button from '@mui/material/Button';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Snackbar from '@mui/material/Snackbar';
import Alert from '@mui/material/Alert';
import SvgIcon from '@mui/material/SvgIcon';
import JefaGraficasKpis from './JefaGraficasKpis';
import {
  MESES_CATALOGO,
  obtenerAniosDisponibles,
  formatearEtiquetaPeriodo,
  calcularKpisPeriodo
} from '../../utils/kpisComerciales';
import {
  exportarReporteExcel,
  exportarReporteCsv,
  imprimirReportePdf
} from '../../utils/exportarReporteMensual';
import { obtenerReporteTrazabilidad } from '../../services/reportesService';
import { calcularRangoFechasPeriodo } from '../../services/reporteTrazabilidadExport';

function DollarIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 18 }}>
      <path d="M11.8 10.9c-2.27-.59-3-1.2-3-2.15 0-1.09 1.01-1.85 2.7-1.85 1.78 0 2.44.85 2.5 2.1h2.21c-.07-1.72-1.12-3.3-3.21-3.81V3h-3v2.16c-1.94.42-3.5 1.68-3.5 3.61 0 2.31 1.91 3.46 4.7 4.13 2.5.6 3 1.48 3 2.41 0 .69-.49 1.79-2.7 1.79-2.06 0-2.87-.92-2.98-2.1h-2.2c.12 2.19 1.76 3.42 3.68 3.83V21h3v-2.15c1.95-.37 3.5-1.5 3.5-3.55 0-2.84-2.43-3.81-4.7-4.4z" />
    </SvgIcon>
  );
}

function PendingIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 18 }}>
      <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 14h-2v-2h2v2zm0-4h-2V7h2v5z" />
    </SvgIcon>
  );
}

function CheckCircleIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 18 }}>
      <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z" />
    </SvgIcon>
  );
}

function UsersIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 18 }}>
      <path d="M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z" />
    </SvgIcon>
  );
}

function DownloadIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 17 }}>
      <path d="M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z" />
    </SvgIcon>
  );
}

/**
 * Resumen Comercial Global con filtro mensual, gráficas de KPIs y exportación multi-formato.
 */
export default function JefaResumenComercial({
  cotizacionesState,
  clientesState,
  onIrAutorizar,
  onIrClientes
}) {
  const { cotizaciones = [], loading: loadingCot } = cotizacionesState;
  const { clientes = [], loading: loadingCli } = clientesState;

  const currentYear = String(new Date().getFullYear());
  const [anioSeleccionado, setAnioSeleccionado] = useState(currentYear);
  const [mesSeleccionado, setMesSeleccionado] = useState('TODOS');
  const [exportAnchorEl, setExportAnchorEl] = useState(null);
  const [exportando, setExportando] = useState(false);
  const [errorExport, setErrorExport] = useState(null);

  const aniosDisponibles = useMemo(
    () => obtenerAniosDisponibles(cotizaciones),
    [cotizaciones]
  );

  const periodoLabel = useMemo(
    () => formatearEtiquetaPeriodo(anioSeleccionado, mesSeleccionado),
    [anioSeleccionado, mesSeleccionado]
  );

  const stats = useMemo(
    () =>
      calcularKpisPeriodo({
        cotizaciones,
        clientes,
        anio: anioSeleccionado,
        mes: mesSeleccionado
      }),
    [cotizaciones, clientes, anioSeleccionado, mesSeleccionado]
  );

  const obtenerTrazabilidadPeriodo = async () => {
    const { desde, hasta } = calcularRangoFechasPeriodo(anioSeleccionado, mesSeleccionado);
    return await obtenerReporteTrazabilidad({ desde, hasta });
  };

  const handleExportExcel = async () => {
    setExportAnchorEl(null);
    try {
      setExportando(true);
      setErrorExport(null);
      const reporte = await obtenerTrazabilidadPeriodo();
      await exportarReporteExcel({ periodoLabel, stats, reporte });
    } catch (err) {
      setErrorExport(err.message || 'No se pudo generar el archivo Excel.');
    } finally {
      setExportando(false);
    }
  };

  const handleExportCsv = async () => {
    setExportAnchorEl(null);
    try {
      setExportando(true);
      setErrorExport(null);
      const reporte = await obtenerTrazabilidadPeriodo();
      exportarReporteCsv({ periodoLabel, stats, reporte });
    } catch (err) {
      setErrorExport(err.message || 'No se pudo generar el archivo CSV.');
    } finally {
      setExportando(false);
    }
  };

  const handleExportPdf = async () => {
    setExportAnchorEl(null);
    try {
      setExportando(true);
      setErrorExport(null);
      const reporte = await obtenerTrazabilidadPeriodo();
      imprimirReportePdf({ periodoLabel, stats, reporte });
    } catch (err) {
      setErrorExport(err.message || 'No se pudo generar la vista imprimible del reporte.');
    } finally {
      setExportando(false);
    }
  };

  return (
    <div className="cotizaciones-container">
      <header className="cotizaciones-header">
        <div className="cotizaciones-titulo">
          <h2>Resumen Comercial y KPIs ({periodoLabel})</h2>
          <p className="cotizaciones-subtitulo">
            Análisis mensual de cotizaciones, tasa de conversión, aprobaciones Firma 2 y entrega de reportes
          </p>
        </div>

        {/* Selector de Periodo + Exportación + Acciones Rápidas */}
        <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
          <select
            value={mesSeleccionado}
            onChange={(e) => setMesSeleccionado(e.target.value)}
            className="core-select-filter"
            aria-label="Seleccionar mes"
          >
            <option value="TODOS">Todo el año</option>
            {MESES_CATALOGO.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>

          <select
            value={anioSeleccionado}
            onChange={(e) => setAnioSeleccionado(e.target.value)}
            className="core-select-filter"
            aria-label="Seleccionar año"
          >
            {aniosDisponibles.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>

          <Button
            variant="outlined"
            size="small"
            startIcon={<DownloadIcon />}
            disabled={exportando}
            onClick={(e) => setExportAnchorEl(e.currentTarget)}
            sx={{
              textTransform: 'none',
              fontWeight: 600,
              borderRadius: '8px',
              borderColor: '#082548',
              color: '#082548'
            }}
          >
            {exportando ? 'Exportando...' : 'Exportar Reporte'}
          </Button>

          <Menu
            anchorEl={exportAnchorEl}
            open={Boolean(exportAnchorEl)}
            onClose={() => setExportAnchorEl(null)}
          >
            <MenuItem onClick={handleExportExcel} sx={{ fontSize: '13px', fontWeight: 600 }}>
              Descargar Excel (.xlsx)
            </MenuItem>
            <MenuItem onClick={handleExportCsv} sx={{ fontSize: '13px', fontWeight: 600 }}>
              Descargar CSV (.csv)
            </MenuItem>
            <MenuItem onClick={handleExportPdf} sx={{ fontSize: '13px', fontWeight: 600 }}>
              Imprimir / Guardar PDF
            </MenuItem>
          </Menu>

          <Button
            variant="contained"
            size="small"
            onClick={onIrAutorizar}
            sx={{
              textTransform: 'none',
              fontWeight: 600,
              borderRadius: '8px',
              backgroundColor: '#0284c7'
            }}
          >
            Autorizaciones ({stats.pendientes})
          </Button>
        </div>
      </header>

      {/* KPIs del Periodo */}
      <div className="kpis-grid">
        <div className="kpi-card">
          <div className="kpi-icon-wrap kpi-icon-blue">
            <DollarIcon />
          </div>
          <div className="kpi-content">
            <span className="kpi-label">Cotizado ({periodoLabel}):</span>
            <span className="kpi-value">
              ${stats.totalCotizado.toLocaleString('es-MX', { minimumFractionDigits: 2 })}
            </span>
            <span className="kpi-extra">MXN</span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-icon-wrap kpi-icon-green">
            <CheckCircleIcon />
          </div>
          <div className="kpi-content">
            <span className="kpi-label">Aprobado / Conversión:</span>
            <span className="kpi-value">
              ${stats.montoAprobado.toLocaleString('es-MX', { minimumFractionDigits: 2 })}
            </span>
            <span className="kpi-extra">({stats.tasaConversion}% conv.)</span>
          </div>
        </div>

        <div
          className="kpi-card"
          style={{ cursor: 'pointer' }}
          onClick={onIrAutorizar}
          title="Clic para revisar cotizaciones pendientes de autorización"
        >
          <div className="kpi-icon-wrap kpi-icon-amber">
            <PendingIcon />
          </div>
          <div className="kpi-content">
            <span className="kpi-label">Pendientes Firma 2:</span>
            <span className="kpi-value">{stats.pendientes}</span>
            <span className="kpi-extra">en el periodo</span>
          </div>
        </div>

        <div
          className="kpi-card"
          style={{ cursor: 'pointer' }}
          onClick={onIrClientes}
          title="Clic para consultar la cartera global de clientes"
        >
          <div className="kpi-icon-wrap kpi-icon-blue">
            <UsersIcon />
          </div>
          <div className="kpi-content">
            <span className="kpi-label">Cartera Global:</span>
            <span className="kpi-value">{stats.totalClientes}</span>
            <span className="kpi-extra">({stats.clientesActivos} activos)</span>
          </div>
        </div>
      </div>

      {/* Bloque Modular de Gráficas Interactivas */}
      <JefaGraficasKpis
        anioSeleccionado={anioSeleccionado}
        periodoLabel={periodoLabel}
        rendimientoEjecutivas={stats.rendimientoEjecutivas}
        distribucionMatrices={stats.distribucionMatrices}
        tendenciaAnual={stats.tendenciaAnual}
      />

      {/* Tabla de Rendimiento por Ejecutiva */}
      <div className="core-panel-card" style={{ marginTop: '16px' }}>
        <div className="core-panel-toolbar">
          <strong style={{ fontSize: '14px', color: '#0f172a' }}>
            Desempeño Comercial por Ejecutiva — {periodoLabel}
          </strong>
          <span style={{ fontSize: '12.5px', color: '#64748b', fontWeight: 600 }}>
            {loadingCot || loadingCli
              ? 'Actualizando métricas...'
              : `${stats.rendimientoEjecutivas.length} ejecutiva(s) con actividad`}
          </span>
        </div>

        <div className="core-table-wrap">
          <table className="core-table">
            <thead>
              <tr>
                <th>Ejecutiva Comercial</th>
                <th>Correo</th>
                <th style={{ textAlign: 'center' }}>Cotizaciones</th>
                <th style={{ textAlign: 'center' }}>Pendientes</th>
                <th style={{ textAlign: 'center' }}>Aprobadas</th>
                <th style={{ textAlign: 'center' }}>% Conversión</th>
                <th>Monto Aprobado (MXN)</th>
                <th>Monto Total Cotizado (MXN)</th>
              </tr>
            </thead>
            <tbody>
              {stats.rendimientoEjecutivas.length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', padding: '32px', color: '#64748b' }}>
                    {loadingCot
                      ? 'Cargando cotizaciones...'
                      : `No hay cotizaciones registradas en ${periodoLabel}.`}
                  </td>
                </tr>
              ) : (
                stats.rendimientoEjecutivas.map((ej) => (
                  <tr key={ej.id}>
                    <td style={{ fontWeight: 700, color: '#0f172a' }}>{ej.nombre}</td>
                    <td style={{ color: '#64748b', fontSize: '12.5px' }}>{ej.email}</td>
                    <td style={{ textAlign: 'center', fontWeight: 700 }}>{ej.totalCotizaciones}</td>
                    <td style={{ textAlign: 'center' }}>
                      <span className={`status-cot ${ej.pendientes > 0 ? 'pendiente' : 'borrador'}`}>
                        {ej.pendientes}
                      </span>
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <span className="status-cot aprobada">{ej.aprobadas}</span>
                    </td>
                    <td style={{ textAlign: 'center', fontWeight: 700, color: '#0369a1' }}>
                      {ej.tasaConversion}%
                    </td>
                    <td style={{ fontWeight: 700, color: '#15803d' }}>
                      ${ej.montoAprobado.toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                    </td>
                    <td style={{ fontWeight: 800, color: '#0f172a' }}>
                      ${ej.montoTotal.toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Snackbar
        open={Boolean(errorExport)}
        autoHideDuration={6000}
        onClose={() => setErrorExport(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        <Alert
          onClose={() => setErrorExport(null)}
          severity="error"
          variant="filled"
          sx={{ width: '100%' }}
        >
          {errorExport}
        </Alert>
      </Snackbar>
    </div>
  );
}
