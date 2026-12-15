import { useState, useEffect, useMemo, useRef } from 'react';
import SvgIcon from '@mui/material/SvgIcon';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Alert from '@mui/material/Alert';
import Tooltip from '@mui/material/Tooltip';
import TextoRecortado from '../comun/TextoRecortado';
import { getCoreAuditLogs } from '../../services/coreService';
import {
  OPCIONES_PERIODO_BITACORA,
  PERIODO_BITACORA_DEFAULT,
  TAMANOS_PAGINA_BITACORA,
  TAMANO_PAGINA_BITACORA_DEFAULT,
  codigoEventoAuditoria,
  describirRangoBitacora,
  describirUsuarioExportador,
  etiquetaModulo,
  etiquetaNivel,
  exportarBitacoraCsvUtf8,
  exportarBitacoraExcel,
  filtrarBitacora,
  modulosDisponibles,
  normalizarNivel,
  normalizarSistemaOperativo,
  paginarBitacora,
  rangoBitacoraInvertido,
} from '../../services/auditExportService';

/*
 * ISO/IEC 17025 e ISO/IEC 27001: la bitácora es inmutable (append-only).
 * Esta pantalla solo consulta y exporta. No agregar botones de "Reset", "Limpiar"
 * ni "Eliminar" sobre los registros de auditoría.
 */

const NIVELES_FILTRO = ['INFO', 'SUCCESS', 'WARN', 'ERROR'];

const ESTILO_NIVEL = {
  ERROR: { backgroundColor: '#fee2e2', color: '#b91c1c' },
  WARN: { backgroundColor: '#fef3c7', color: '#92400e' },
  SUCCESS: { backgroundColor: '#dcfce7', color: '#166534' },
  INFO: { backgroundColor: '#e0f2fe', color: '#0369a1' },
};

function ClockIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 18 }}>
      <path d="M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67z" />
    </SvgIcon>
  );
}

function DownloadIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 18 }}>
      <path d="M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z" />
    </SvgIcon>
  );
}

function TableIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 18 }}>
      <path d="M3 3v18h18V3H3zm8 16H5v-6h6v6zm0-8H5V5h6v6zm8 8h-6v-6h6v6zm0-8h-6V5h6v6z" />
    </SvgIcon>
  );
}

function RefreshIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 18 }}>
      <path d="M17.65 6.35A7.958 7.958 0 0 0 12 4c-4.42 0-7.99 3.58-7.99 8s3.57 8 7.99 8c3.73 0 6.84-2.55 7.73-6h-2.08A5.99 5.99 0 0 1 12 18c-3.31 0-6-2.69-6-6s2.69-6 6-6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z" />
    </SvgIcon>
  );
}

function LockIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 15 }}>
      <path d="M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z" />
    </SvgIcon>
  );
}

const estiloInputFecha = { minWidth: 0, width: '140px' };

const estiloBotonPagina = {
  textTransform: 'none',
  fontWeight: 600,
  borderRadius: '8px',
  borderColor: '#cbd5e1',
  color: '#334155',
  minWidth: '92px',
};

export default function CoreHistorial({ user }) {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [errorExportacion, setErrorExportacion] = useState(null);
  const [exportandoExcel, setExportandoExcel] = useState(false);
  const [busqueda, setBusqueda] = useState('');
  const [filtroModulo, setFiltroModulo] = useState('TODOS');
  const [filtroNivel, setFiltroNivel] = useState('TODOS');
  const [periodo, setPeriodo] = useState(PERIODO_BITACORA_DEFAULT);
  const [desde, setDesde] = useState('');
  const [hasta, setHasta] = useState('');
  const [pageSize, setPageSize] = useState(TAMANO_PAGINA_BITACORA_DEFAULT);
  const [currentPage, setCurrentPage] = useState(1);
  const scrollTablaRef = useRef(null);

  const cargarLogs = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getCoreAuditLogs();
      setLogs(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err?.message || 'Error al conectar con la bitácora de auditoría');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    cargarLogs();
  }, []);

  const filtroPeriodo = useMemo(() => ({ periodo, desde, hasta }), [periodo, desde, hasta]);

  const filtrados = useMemo(
    () =>
      filtrarBitacora(logs, {
        ...filtroPeriodo,
        busqueda,
        modulo: filtroModulo,
        nivel: filtroNivel,
      }),
    [logs, filtroPeriodo, busqueda, filtroModulo, filtroNivel]
  );

  // Solo pantalla: Excel y CSV siguen exportando todos los `filtrados`.
  const pagina = useMemo(
    () => paginarBitacora(filtrados, currentPage, pageSize),
    [filtrados, currentPage, pageSize]
  );

  const opcionesModulo = useMemo(() => modulosDisponibles(logs), [logs]);
  const rangoTexto = describirRangoBitacora(filtroPeriodo);
  const rangoInvertido = rangoBitacoraInvertido(filtroPeriodo);

  const irAPagina = (numero) => {
    setCurrentPage(numero);
    if (scrollTablaRef.current) scrollTablaRef.current.scrollTop = 0;
  };

  // Cualquier cambio de filtro o de tamaño de página regresa a la página 1.
  const cambiarBusqueda = (valor) => {
    setBusqueda(valor);
    irAPagina(1);
  };

  const cambiarModulo = (valor) => {
    setFiltroModulo(valor);
    irAPagina(1);
  };

  const cambiarNivel = (valor) => {
    setFiltroNivel(valor);
    irAPagina(1);
  };

  const cambiarPageSize = (valor) => {
    setPageSize(Number(valor) || TAMANO_PAGINA_BITACORA_DEFAULT);
    irAPagina(1);
  };

  const cambiarPeriodo = (valor) => {
    setPeriodo(valor);
    if (valor !== 'PERSONALIZADO') {
      setDesde('');
      setHasta('');
    }
    irAPagina(1);
  };

  const cambiarDesde = (valor) => {
    setDesde(valor);
    setPeriodo('PERSONALIZADO');
    irAPagina(1);
  };

  const cambiarHasta = (valor) => {
    setHasta(valor);
    setPeriodo('PERSONALIZADO');
    irAPagina(1);
  };

  const handleExportarExcel = async () => {
    setErrorExportacion(null);
    setExportandoExcel(true);
    try {
      await exportarBitacoraExcel(filtrados, {
        exportadoPor: describirUsuarioExportador(user),
        rangoFechas: rangoTexto,
        moduloFiltro: filtroModulo === 'TODOS' ? 'Todos los módulos' : etiquetaModulo(filtroModulo),
        nivelFiltro: filtroNivel === 'TODOS' ? 'Todas las severidades' : etiquetaNivel(filtroNivel),
        busqueda,
      });
    } catch (err) {
      setErrorExportacion(
        `No se pudo generar el Excel de auditoría: ${err?.message || 'error desconocido'}`
      );
    } finally {
      setExportandoExcel(false);
    }
  };

  const handleExportarCsv = () => {
    setErrorExportacion(null);
    try {
      exportarBitacoraCsvUtf8(filtrados);
    } catch (err) {
      setErrorExportacion(
        `No se pudo generar el CSV de auditoría: ${err?.message || 'error desconocido'}`
      );
    }
  };

  const sinRegistros = filtrados.length === 0;

  return (
    <div>
      <header className="core-header">
        <div className="core-header-title">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <h2>Bitácora de Auditoría e Historial de Eventos</h2>
            <Tooltip
              arrow
              title="Los registros de auditoría son de solo lectura (append-only): no se pueden editar, limpiar ni eliminar desde el sistema."
            >
              <span
                className="core-badge"
                style={{
                  gap: '4px',
                  backgroundColor: '#ecfdf5',
                  color: '#047857',
                  border: '1px solid #a7f3d0',
                  cursor: 'default',
                }}
              >
                <LockIcon />
                Registro inmutable (ISO/IEC 17025)
              </span>
            </Tooltip>
          </div>
          <p className="core-header-subtitle">
            Trazabilidad inmutable de accesos, altas, modificaciones críticas y eventos de seguridad en la plataforma
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <Button
            variant="text"
            size="small"
            startIcon={loading ? <CircularProgress size={16} color="inherit" /> : <RefreshIcon />}
            onClick={cargarLogs}
            disabled={loading}
            sx={{ textTransform: 'none', fontWeight: 600, borderRadius: '8px', color: '#475569' }}
          >
            {loading ? 'Cargando...' : 'Actualizar'}
          </Button>

          <Button
            variant="outlined"
            size="small"
            startIcon={<DownloadIcon />}
            onClick={handleExportarCsv}
            disabled={sinRegistros || exportandoExcel}
            sx={{
              textTransform: 'none',
              fontWeight: 600,
              borderRadius: '8px',
              borderColor: '#cbd5e1',
              color: '#334155',
            }}
          >
            CSV (UTF-8)
          </Button>

          <Button
            variant="contained"
            size="small"
            startIcon={
              exportandoExcel ? <CircularProgress size={16} color="inherit" /> : <TableIcon />
            }
            onClick={handleExportarExcel}
            disabled={sinRegistros || exportandoExcel}
            sx={{
              textTransform: 'none',
              fontWeight: 700,
              borderRadius: '8px',
              backgroundColor: '#0c4a6e',
              '&:hover': { backgroundColor: '#075985' },
            }}
          >
            {exportandoExcel ? 'Generando Excel...' : 'Exportar Excel (.xlsx)'}
          </Button>
        </div>
      </header>

      {error && (
        <Alert
          severity="error"
          sx={{ mb: 2, borderRadius: '8px' }}
          action={
            <Button color="inherit" size="small" onClick={cargarLogs}>
              Reintentar
            </Button>
          }
        >
          {error}
        </Alert>
      )}

      {errorExportacion && (
        <Alert
          severity="error"
          sx={{ mb: 2, borderRadius: '8px' }}
          onClose={() => setErrorExportacion(null)}
        >
          {errorExportacion}
        </Alert>
      )}

      <div className="core-panel-card">
        <div className="core-panel-toolbar">
          <div className="core-toolbar-filters">
            <input
              type="text"
              placeholder="Buscar usuario, acción, IP, equipo..."
              title="Busca por usuario, acción, detalle, IP, dispositivo, sistema operativo o navegador"
              value={busqueda}
              onChange={(e) => cambiarBusqueda(e.target.value)}
              className="core-search-input"
            />
            <select
              value={periodo}
              onChange={(e) => cambiarPeriodo(e.target.value)}
              className="core-select-filter"
              aria-label="Periodo"
            >
              {OPCIONES_PERIODO_BITACORA.map((op) => (
                <option key={op.value} value={op.value}>
                  {op.label}
                </option>
              ))}
            </select>
            <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12.5px', color: '#475569', fontWeight: 600 }}>
              Desde
              <input
                type="date"
                value={desde}
                max={hasta || undefined}
                onChange={(e) => cambiarDesde(e.target.value)}
                className="core-select-filter"
                style={estiloInputFecha}
              />
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12.5px', color: '#475569', fontWeight: 600 }}>
              Hasta
              <input
                type="date"
                value={hasta}
                min={desde || undefined}
                onChange={(e) => cambiarHasta(e.target.value)}
                className="core-select-filter"
                style={estiloInputFecha}
              />
            </label>
            <select
              value={filtroModulo}
              onChange={(e) => cambiarModulo(e.target.value)}
              className="core-select-filter"
              aria-label="Módulo"
            >
              <option value="TODOS">Todos los módulos</option>
              {opcionesModulo.map((op) => (
                <option key={op.value} value={op.value}>
                  {op.label}
                </option>
              ))}
            </select>
            <select
              value={filtroNivel}
              onChange={(e) => cambiarNivel(e.target.value)}
              className="core-select-filter"
              aria-label="Severidad"
            >
              <option value="TODOS">Todas las severidades</option>
              {NIVELES_FILTRO.map((nivel) => (
                <option key={nivel} value={nivel}>
                  {etiquetaNivel(nivel)}
                </option>
              ))}
            </select>
          </div>
          <span style={{ fontSize: '12.5px', color: '#64748b', fontWeight: 600 }}>
            {filtrados.length} registros encontrados
            <span style={{ fontWeight: 500, color: '#94a3b8' }}> · {rangoTexto}</span>
          </span>
        </div>

        {rangoInvertido && (
          <Alert severity="warning" sx={{ mx: 2, mb: 1.5, borderRadius: '8px' }}>
            La fecha "Desde" es posterior a "Hasta". Corrige el rango para ver registros.
          </Alert>
        )}

        <div className="core-historial-table-scroll" ref={scrollTablaRef}>
          <table className="core-table">
            <thead>
              <tr>
                <th>Código Evento</th>
                <th>Fecha y Hora</th>
                <th>Usuario Responsable</th>
                <th>Rol</th>
                <th>Acción Realizada</th>
                <th>Módulo</th>
                <th>Equipo / Red (Yauaa)</th>
                <th>Detalle Operativo</th>
                <th>Severidad</th>
              </tr>
            </thead>
            <tbody>
              {loading && logs.length === 0 ? (
                <tr>
                  <td colSpan={9} style={{ textAlign: 'center', padding: '36px', color: '#64748b' }}>
                    <CircularProgress size={24} sx={{ mb: 1, display: 'block', mx: 'auto' }} />
                    Cargando bitácora de auditoría en tiempo real...
                  </td>
                </tr>
              ) : sinRegistros ? (
                <tr>
                  <td colSpan={9} style={{ textAlign: 'center', padding: '36px', color: '#64748b' }}>
                    {logs.length > 0 && periodo !== 'TODO'
                      ? 'No hay registros de auditoría en este periodo con los filtros seleccionados. Prueba con "Todo el histórico".'
                      : 'No se encontraron registros de auditoría con los filtros seleccionados.'}
                  </td>
                </tr>
              ) : (
                pagina.elementos.map((log) => {
                  const rawId = String(log.id || '');
                  const nivel = normalizarNivel(log.nivel);
                  const deviceParts = [
                    log.dispositivo,
                    normalizarSistemaOperativo(log.sistemaOperativo),
                    log.navegador,
                  ]
                    .filter(Boolean)
                    .join(' · ');

                  return (
                    <tr key={log.id}>
                      <td
                        title={rawId}
                        style={{
                          fontWeight: 800,
                          color: '#0284c7',
                          fontSize: '11.5px',
                          cursor: 'help',
                        }}
                      >
                        {codigoEventoAuditoria(rawId)}
                      </td>
                      <td style={{ whiteSpace: 'nowrap', fontSize: '12px', color: '#64748b' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <ClockIcon />
                          {log.timestamp}
                        </div>
                      </td>
                      <td style={{ fontWeight: 600 }}>{log.usuario || 'Anónimo / Sistema'}</td>
                      <td>
                        <span
                          className="core-badge"
                          style={{ backgroundColor: '#f1f5f9', color: '#334155' }}
                        >
                          {log.rol || 'INVITADO'}
                        </span>
                      </td>
                      <td style={{ fontWeight: 700, fontSize: '12px' }}>{log.accion}</td>
                      <td>
                        <span
                          title={etiquetaModulo(log.modulo)}
                          style={{ fontSize: '11px', fontWeight: 700, color: '#0284c7' }}
                        >
                          {log.modulo}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                          <span
                            style={{
                              fontFamily: 'monospace',
                              fontWeight: 700,
                              fontSize: '11.5px',
                              color: '#0f172a',
                            }}
                          >
                            {log.ipOrigen || 'IP no registrada'}
                          </span>
                          <span style={{ fontSize: '11px', color: '#64748b' }}>
                            {deviceParts || 'Dispositivo no identificado'}
                          </span>
                        </div>
                      </td>
                      <td>
                        <TextoRecortado
                          texto={log.detalle || ''}
                          lineas={2}
                          ariaLabel={`Detalle del evento ${codigoEventoAuditoria(rawId)}`}
                          style={{ width: '340px', color: '#334155', fontSize: '12.5px', lineHeight: 1.35 }}
                        />
                      </td>
                      <td>
                        <span className="core-badge" style={ESTILO_NIVEL[nivel] || ESTILO_NIVEL.INFO}>
                          {nivel}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="core-historial-paginacion">
          <div className="core-historial-paginacion-info">
            <label className="core-historial-paginacion-label">
              Mostrar
              <select
                value={pageSize}
                onChange={(e) => cambiarPageSize(e.target.value)}
                className="core-select-filter"
                aria-label="Registros por página"
              >
                {TAMANOS_PAGINA_BITACORA.map((tamano) => (
                  <option key={tamano} value={tamano}>
                    {tamano}
                  </option>
                ))}
              </select>
            </label>
            <span>
              {pagina.total === 0
                ? 'Sin eventos para mostrar'
                : `Mostrando ${pagina.inicio}–${pagina.fin} de ${pagina.total} eventos`}
            </span>
          </div>

          <div className="core-historial-paginacion-nav">
            <Button
              variant="outlined"
              size="small"
              onClick={() => irAPagina(pagina.paginaActual - 1)}
              disabled={pagina.paginaActual <= 1}
              sx={estiloBotonPagina}
            >
              Anterior
            </Button>
            <span className="core-historial-paginacion-pagina">
              Página {pagina.paginaActual} de {pagina.totalPaginas}
            </span>
            <Button
              variant="outlined"
              size="small"
              onClick={() => irAPagina(pagina.paginaActual + 1)}
              disabled={pagina.paginaActual >= pagina.totalPaginas}
              sx={estiloBotonPagina}
            >
              Siguiente
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
