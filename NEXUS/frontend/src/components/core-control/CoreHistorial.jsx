import { useEffect, useMemo, useRef, useState } from 'react';
import SvgIcon from '@mui/material/SvgIcon';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Alert from '@mui/material/Alert';
import Tooltip from '@mui/material/Tooltip';
import TextoRecortado from '../comun/TextoRecortado';
import BarraPaginacion from '../comun/BarraPaginacion';
import CampoBusquedaServidor from '../comun/CampoBusquedaServidor';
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
  modulosDisponibles,
  normalizarNivel,
  normalizarSistemaOperativo,
  rangoBitacoraInvertido,
} from '../../services/auditExportService';
import {
  getAuditLogsPaginado,
  obtenerBitacoraFiltradaCompleta,
  rangoServidorBitacora,
} from '../../services/auditQueryService';
import { esCancelacion, usePaginacionServidor } from '../../services/paginacionService';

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

export default function CoreHistorial({ user }) {
  const [errorExportacion, setErrorExportacion] = useState(null);
  // 'EXCEL' | 'CSV' | null, y avance de la descarga completa para exportar
  const [exportando, setExportando] = useState(null);
  const [progresoExportacion, setProgresoExportacion] = useState(null);
  // Criterio con debounce de 300 ms (lo entrega CampoBusquedaServidor; escribir no repinta 500 filas)
  const [criterio, setCriterio] = useState('');
  const [filtroModulo, setFiltroModulo] = useState('TODOS');
  const [filtroNivel, setFiltroNivel] = useState('TODOS');
  const [periodo, setPeriodo] = useState(PERIODO_BITACORA_DEFAULT);
  const [desde, setDesde] = useState('');
  const [hasta, setHasta] = useState('');
  const scrollTablaRef = useRef(null);
  const exportacionRef = useRef(null);

  // Si se sale de la pantalla a media exportación, se cancela la descarga de lotes
  useEffect(() => () => exportacionRef.current?.abort(), []);

  const filtroPeriodo = useMemo(() => ({ periodo, desde, hasta }), [periodo, desde, hasta]);

  // Filtros que viajan a PostgreSQL: búsqueda y periodo traducido a desde/hasta
  const rangoServidor = rangoServidorBitacora(filtroPeriodo);
  const filtrosServidor = useMemo(
    () => ({
      criterio,
      modulo: filtroModulo,
      nivel: filtroNivel,
      desde: rangoServidor.desde,
      hasta: rangoServidor.hasta,
    }),
    [criterio, filtroModulo, filtroNivel, rangoServidor.desde, rangoServidor.hasta]
  );

  // Página visible (25/50/100/500). Excel y CSV descargan TODOS los registros filtrados (F15).
  const tabla = usePaginacionServidor({
    filtros: filtrosServidor,
    tamanoInicial: TAMANO_PAGINA_BITACORA_DEFAULT,
    mensajeError: 'Error al conectar con la bitácora de auditoría',
    cargar: ({ page, size, filtros, signal }) => getAuditLogsPaginado({ ...filtros, page, size, signal }),
  });

  const logs = tabla.items;
  const loading = tabla.loading;
  const error = tabla.error;
  // Módulos conocidos + los vistos en la página; el seleccionado se conserva aunque la página venga vacía
  const opcionesModulo = useMemo(() => {
    const opciones = modulosDisponibles(logs);
    if (filtroModulo === 'TODOS' || opciones.some((op) => op.value === filtroModulo)) return opciones;
    return [...opciones, { value: filtroModulo, label: etiquetaModulo(filtroModulo) }];
  }, [logs, filtroModulo]);
  const rangoTexto = describirRangoBitacora(filtroPeriodo);
  const rangoInvertido = rangoBitacoraInvertido(filtroPeriodo);

  const subirTabla = () => {
    if (scrollTablaRef.current) scrollTablaRef.current.scrollTop = 0;
  };

  const irAPagina = (numero) => {
    tabla.setPage(numero);
    subirTabla();
  };

  const cambiarPageSize = (valor) => {
    tabla.setSize(Number(valor) || TAMANO_PAGINA_BITACORA_DEFAULT);
    subirTabla();
  };

  // Un filtro nuevo regresa a la primera página (lo hace usePaginacionServidor).
  const cambiarPeriodo = (valor) => {
    setPeriodo(valor);
    if (valor !== 'PERSONALIZADO') {
      setDesde('');
      setHasta('');
    }
    subirTabla();
  };

  const cambiarDesde = (valor) => {
    setDesde(valor);
    setPeriodo('PERSONALIZADO');
    subirTabla();
  };

  const cambiarHasta = (valor) => {
    setHasta(valor);
    setPeriodo('PERSONALIZADO');
    subirTabla();
  };

  // Descarga en lotes de 500 todo lo filtrado (no solo la página visible).
  const descargarFiltradosCompletos = async () => {
    exportacionRef.current?.abort();
    const controller = new AbortController();
    exportacionRef.current = controller;
    setProgresoExportacion({ descargados: 0, total: tabla.totalElements });
    try {
      return await obtenerBitacoraFiltradaCompleta(filtrosServidor, {
        signal: controller.signal,
        onProgreso: (progreso) => setProgresoExportacion(progreso),
      });
    } finally {
      if (exportacionRef.current === controller) exportacionRef.current = null;
    }
  };

  const exportar = async (formato) => {
    setErrorExportacion(null);
    setExportando(formato);
    try {
      const registros = await descargarFiltradosCompletos();
      if (formato === 'EXCEL') {
        await exportarBitacoraExcel(registros, {
          exportadoPor: describirUsuarioExportador(user),
          rangoFechas: rangoTexto,
          moduloFiltro: filtroModulo === 'TODOS' ? 'Todos los módulos' : etiquetaModulo(filtroModulo),
          nivelFiltro: filtroNivel === 'TODOS' ? 'Todas las severidades' : etiquetaNivel(filtroNivel),
          busqueda: criterio,
        });
      } else {
        exportarBitacoraCsvUtf8(registros);
      }
    } catch (err) {
      if (esCancelacion(err)) return;
      const tipo = formato === 'EXCEL' ? 'el Excel' : 'el CSV';
      setErrorExportacion(
        `No se pudo generar ${tipo} de auditoría: ${err?.message || 'error desconocido'}`
      );
    } finally {
      setExportando(null);
      setProgresoExportacion(null);
    }
  };

  const textoProgreso = progresoExportacion
    ? `${progresoExportacion.descargados.toLocaleString('es-MX')} de ${progresoExportacion.total.toLocaleString('es-MX')}`
    : '';

  const sinRegistros = !tabla.cargandoInicial && tabla.totalElements === 0;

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
            onClick={tabla.recargar}
            disabled={loading}
            sx={{ textTransform: 'none', fontWeight: 600, borderRadius: '8px', color: '#475569' }}
          >
            {loading ? 'Cargando...' : 'Actualizar'}
          </Button>

          <Button
            variant="outlined"
            size="small"
            startIcon={
              exportando === 'CSV' ? <CircularProgress size={16} color="inherit" /> : <DownloadIcon />
            }
            onClick={() => void exportar('CSV')}
            disabled={sinRegistros || Boolean(exportando)}
            sx={{
              textTransform: 'none',
              fontWeight: 600,
              borderRadius: '8px',
              borderColor: '#cbd5e1',
              color: '#334155',
            }}
          >
            {exportando === 'CSV' ? `Generando CSV... ${textoProgreso}` : 'CSV (UTF-8)'}
          </Button>

          <Button
            variant="contained"
            size="small"
            startIcon={
              exportando === 'EXCEL' ? <CircularProgress size={16} color="inherit" /> : <TableIcon />
            }
            onClick={() => void exportar('EXCEL')}
            disabled={sinRegistros || Boolean(exportando)}
            sx={{
              textTransform: 'none',
              fontWeight: 700,
              borderRadius: '8px',
              backgroundColor: '#0c4a6e',
              '&:hover': { backgroundColor: '#075985' },
            }}
          >
            {exportando === 'EXCEL'
              ? `Generando Excel... ${textoProgreso}`
              : 'Exportar Excel (.xlsx)'}
          </Button>
        </div>
      </header>

      {error && (
        <Alert
          severity="error"
          sx={{ mb: 2, borderRadius: '8px' }}
          action={
            <Button color="inherit" size="small" onClick={tabla.recargar}>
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
            <CampoBusquedaServidor
              onBuscar={(valor) => {
                setCriterio(valor);
                subirTabla();
              }}
              placeholder="Buscar usuario, acción, detalle o IP..."
              title="Busca en el servidor por usuario, acción, detalle o IP de origen"
              ariaLabel="Buscar en la bitácora"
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
              onChange={(e) => {
                setFiltroModulo(e.target.value);
                subirTabla();
              }}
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
              onChange={(e) => {
                setFiltroNivel(e.target.value);
                subirTabla();
              }}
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
            {tabla.cargandoInicial
              ? 'Consultando...'
              : `${tabla.totalElements.toLocaleString('es-MX')} registros encontrados`}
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
              {tabla.cargandoInicial || (loading && logs.length === 0) ? (
                <tr>
                  <td colSpan={9} style={{ textAlign: 'center', padding: '36px', color: '#64748b' }}>
                    <CircularProgress size={24} sx={{ mb: 1, display: 'block', mx: 'auto' }} />
                    Cargando bitácora de auditoría en tiempo real...
                  </td>
                </tr>
              ) : sinRegistros ? (
                <tr>
                  <td colSpan={9} style={{ textAlign: 'center', padding: '36px', color: '#64748b' }}>
                    {periodo !== 'TODO'
                      ? 'No hay registros de auditoría en este periodo con los filtros seleccionados. Prueba con "Todo el histórico".'
                      : 'No se encontraron registros de auditoría con los filtros seleccionados.'}
                  </td>
                </tr>
              ) : (
                logs.map((log) => {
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

        <BarraPaginacion
          page={tabla.page}
          size={tabla.size}
          totalElements={tabla.totalElements}
          totalPages={tabla.totalPages}
          onPageChange={irAPagina}
          onSizeChange={cambiarPageSize}
          tamanos={TAMANOS_PAGINA_BITACORA}
          loading={loading}
          sustantivo="eventos"
        />
      </div>
    </div>
  );
}
