import { useState, useMemo } from 'react';
import Button from '@mui/material/Button';

/**
 * Vista transversal de la Cartera Global 360° de Clientes para la Jefa de Ventas.
 */
export default function JefaClientesGlobal({ clientesState }) {
  const { clientes = [], loading, error, loadClientes } = clientesState;
  const [busqueda, setBusqueda] = useState('');
  const [filtroEjecutiva, setFiltroEjecutiva] = useState('TODAS');
  const [filtroEstatus, setFiltroEstatus] = useState('TODOS');

  const getEjecutivaNombre = (c) => {
    const ej = c.ejecutivaAsignada;
    if (!ej) return 'Sin asignar';
    return `${ej.nombre || ''} ${ej.apellido || ''}`.trim() || ej.email || 'Sin asignar';
  };

  const ejecutivasDisponibles = useMemo(() => {
    const set = new Set();
    clientes.forEach((c) => set.add(getEjecutivaNombre(c)));
    return Array.from(set).sort();
  }, [clientes]);

  const filtrados = useMemo(() => {
    const q = busqueda.toLowerCase().trim();
    return clientes.filter((c) => {
      const clave = (c.claveCliente || c.clave_cliente || '').toLowerCase();
      const razon = (c.razonSocial || c.razon_social || '').toLowerCase();
      const rfc = (c.rfc || '').toLowerCase();
      const ejNombre = getEjecutivaNombre(c);

      const matchTexto =
        !q ||
        clave.includes(q) ||
        razon.includes(q) ||
        rfc.includes(q) ||
        ejNombre.toLowerCase().includes(q);

      const matchEjecutiva = filtroEjecutiva === 'TODAS' || ejNombre === filtroEjecutiva;
      const matchEstatus =
        filtroEstatus === 'TODOS' || (c.estatus || 'ACTIVO').toUpperCase() === filtroEstatus;

      return matchTexto && matchEjecutiva && matchEstatus;
    });
  }, [clientes, busqueda, filtroEjecutiva, filtroEstatus]);

  return (
    <div className="cotizaciones-container">
      <header className="cotizaciones-header">
        <div className="cotizaciones-titulo">
          <h2>Cartera Global de Clientes (360°)</h2>
          <p className="cotizaciones-subtitulo">
            Visibilidad transversal de todos los clientes registrados y su ejecutiva comercial asignada
          </p>
        </div>
      </header>

      <div className="core-panel-card">
        <div className="core-panel-toolbar">
          <div className="core-toolbar-filters">
            <input
              type="text"
              placeholder="Buscar por clave, razón social, RFC o ejecutiva..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="core-search-input"
              style={{ minWidth: '300px' }}
            />
            <select
              value={filtroEjecutiva}
              onChange={(e) => setFiltroEjecutiva(e.target.value)}
              className="core-select-filter"
            >
              <option value="TODAS">Todas las ejecutivas</option>
              {ejecutivasDisponibles.map((ej) => (
                <option key={ej} value={ej}>
                  {ej}
                </option>
              ))}
            </select>
            <select
              value={filtroEstatus}
              onChange={(e) => setFiltroEstatus(e.target.value)}
              className="core-select-filter"
            >
              <option value="TODOS">Todos los estatus</option>
              <option value="ACTIVO">Activos</option>
              <option value="UNICO">Cliente Único</option>
              <option value="INACTIVO">Inactivos</option>
            </select>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            {error && (
              <Button size="small" variant="outlined" color="error" onClick={loadClientes}>
                Reintentar
              </Button>
            )}
            <span style={{ fontSize: '12.5px', color: '#64748b', fontWeight: 600 }}>
              {loading ? 'Cargando cartera...' : `${filtrados.length} clientes`}
            </span>
          </div>
        </div>

        <div className="core-table-wrap">
          <table className="core-table">
            <thead>
              <tr>
                <th>Clave</th>
                <th>Razón Social</th>
                <th>RFC</th>
                <th>Ejecutiva Asignada</th>
                <th>Teléfono</th>
                <th>Ciudad / Estado</th>
                <th>Saldo (MXN)</th>
                <th style={{ textAlign: 'center' }}>Estatus</th>
              </tr>
            </thead>
            <tbody>
              {loading && clientes.length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', padding: '36px', color: '#64748b' }}>
                    Cargando cartera global de clientes...
                  </td>
                </tr>
              ) : filtrados.length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', padding: '36px', color: '#64748b' }}>
                    No se encontraron clientes con los filtros seleccionados.
                  </td>
                </tr>
              ) : (
                filtrados.map((c) => {
                  const est = (c.estatus || 'ACTIVO').toUpperCase();
                  const badgeClass =
                    est === 'ACTIVO' ? 'aprobada' : est === 'UNICO' ? 'pendiente' : 'borrador';
                  return (
                    <tr key={c.id}>
                      <td style={{ fontWeight: 800, color: '#0284c7', whiteSpace: 'nowrap' }}>
                        {c.claveCliente || c.clave_cliente || '—'}
                      </td>
                      <td style={{ fontWeight: 700, color: '#0f172a' }}>
                        {c.razonSocial || c.razon_social || '—'}
                      </td>
                      <td style={{ fontFamily: 'monospace', fontSize: '12px', color: '#475569' }}>
                        {c.rfc || '—'}
                      </td>
                      <td style={{ color: '#0369a1', fontWeight: 600, fontSize: '12.5px' }}>
                        {getEjecutivaNombre(c)}
                      </td>
                      <td style={{ color: '#475569', fontSize: '12.5px' }}>
                        {c.telefono || '—'}
                      </td>
                      <td style={{ color: '#64748b', fontSize: '12.5px' }}>
                        {[c.poblacion, c.estado].filter(Boolean).join(', ') || '—'}
                      </td>
                      <td style={{ fontWeight: 700, color: '#0f172a' }}>
                        ${Number(c.saldo || 0).toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <span className={`status-cot ${badgeClass}`}>{est}</span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
