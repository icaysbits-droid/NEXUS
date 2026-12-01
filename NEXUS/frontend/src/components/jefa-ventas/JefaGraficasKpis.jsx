import { useState } from 'react';
import { BarChart, LineChart, PieChart } from '@mui/x-charts';

const COLORES_MATRICES = ['#0284c7', '#16a34a', '#f59e0b', '#8b5cf6', '#ec4899', '#64748b'];

const formatCurrencyShort = (val) =>
  `$${Number(val || 0).toLocaleString('es-MX', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  })}`;

/**
 * Bloque modular de gráficas de KPIs para la Jefa de Ventas.
 * Separado de la vista principal para facilitar cambios de tipo de gráfica o diseño.
 */
export default function JefaGraficasKpis({
  anioSeleccionado,
  periodoLabel,
  rendimientoEjecutivas = [],
  distribucionMatrices = [],
  tendenciaAnual = []
}) {
  const [tipoTendencia, setTipoTendencia] = useState('barras'); // 'barras' | 'lineas'

  const mesesLabels = tendenciaAnual.map((t) => t.mesLabel);
  const serieCotizadoMes = tendenciaAnual.map((t) => Number(t.cotizado.toFixed(2)));
  const serieAprobadoMes = tendenciaAnual.map((t) => Number(t.aprobado.toFixed(2)));
  const hayDatosAnuales = tendenciaAnual.some((t) => t.cotizado > 0);

  const ejecutivasLabels = rendimientoEjecutivas.map((e) => e.nombre);
  const ejecutivasCotizado = rendimientoEjecutivas.map((e) => Number(e.montoTotal.toFixed(2)));
  const ejecutivasAprobado = rendimientoEjecutivas.map((e) => Number(e.montoAprobado.toFixed(2)));

  const pieData = distribucionMatrices.map((item, idx) => ({
    ...item,
    color: COLORES_MATRICES[idx % COLORES_MATRICES.length]
  }));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginTop: '16px' }}>
      {/* Fila superior: Evolución Mensual + Participación por Matriz */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(380px, 1fr))',
          gap: '16px'
        }}
      >
        {/* 1. Evolución Mensual Ene-Dic */}
        <div className="core-panel-card" style={{ marginBottom: 0 }}>
          <div className="core-panel-toolbar">
            <div>
              <strong style={{ fontSize: '13.5px', color: '#0f172a', display: 'block' }}>
                Evolución Mensual de Cotizaciones ({anioSeleccionado})
              </strong>
              <span style={{ fontSize: '11.5px', color: '#64748b' }}>
                Comparativa anual Ene–Dic: Monto Cotizado vs. Aprobado (MXN)
              </span>
            </div>

            <select
              value={tipoTendencia}
              onChange={(e) => setTipoTendencia(e.target.value)}
              className="core-select-filter"
              style={{ fontSize: '12px', padding: '4px 8px' }}
              aria-label="Cambiar visualización de tendencia"
            >
              <option value="barras">Vista: Barras</option>
              <option value="lineas">Vista: Líneas</option>
            </select>
          </div>

          <div style={{ padding: '12px 8px 4px 8px', minHeight: '270px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            {!hayDatosAnuales ? (
              <span style={{ color: '#94a3b8', fontSize: '13px' }}>
                Sin movimientos registrados en el año {anioSeleccionado}.
              </span>
            ) : tipoTendencia === 'barras' ? (
              <BarChart
                height={260}
                xAxis={[{ scaleType: 'band', data: mesesLabels }]}
                series={[
                  {
                    data: serieCotizadoMes,
                    label: 'Cotizado',
                    color: '#0284c7',
                    valueFormatter: formatCurrencyShort
                  },
                  {
                    data: serieAprobadoMes,
                    label: 'Aprobado',
                    color: '#16a34a',
                    valueFormatter: formatCurrencyShort
                  }
                ]}
              />
            ) : (
              <LineChart
                height={260}
                xAxis={[{ scaleType: 'point', data: mesesLabels }]}
                series={[
                  {
                    data: serieCotizadoMes,
                    label: 'Cotizado',
                    color: '#0284c7',
                    valueFormatter: formatCurrencyShort
                  },
                  {
                    data: serieAprobadoMes,
                    label: 'Aprobado',
                    color: '#16a34a',
                    valueFormatter: formatCurrencyShort
                  }
                ]}
              />
            )}
          </div>
        </div>

        {/* 2. Distribución por Matriz Analítica */}
        <div className="core-panel-card" style={{ marginBottom: 0 }}>
          <div className="core-panel-toolbar">
            <div>
              <strong style={{ fontSize: '13.5px', color: '#0f172a', display: 'block' }}>
                Participación por Matriz ({periodoLabel})
              </strong>
              <span style={{ fontSize: '11.5px', color: '#64748b' }}>
                Distribución del monto cotizado según tipo de análisis
              </span>
            </div>
          </div>

          <div style={{ padding: '12px', minHeight: '270px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            {pieData.length === 0 ? (
              <span style={{ color: '#94a3b8', fontSize: '13px' }}>
                Sin cotizaciones en {periodoLabel} para graficar matrices.
              </span>
            ) : (
              <PieChart
                height={250}
                series={[
                  {
                    data: pieData,
                    innerRadius: 48,
                    outerRadius: 95,
                    paddingAngle: 2,
                    cornerRadius: 4,
                    valueFormatter: (item) => formatCurrencyShort(item.value)
                  }
                ]}
              />
            )}
          </div>
        </div>
      </div>

      {/* Fila inferior: Comparativa por Ejecutiva */}
      {rendimientoEjecutivas.length > 0 && (
        <div className="core-panel-card" style={{ marginBottom: 0 }}>
          <div className="core-panel-toolbar">
            <div>
              <strong style={{ fontSize: '13.5px', color: '#0f172a', display: 'block' }}>
                Cotizado vs. Aprobado por Ejecutiva ({periodoLabel})
              </strong>
              <span style={{ fontSize: '11.5px', color: '#64748b' }}>
                Productividad comercial y cierre efectivo en el periodo seleccionado
              </span>
            </div>
          </div>

          <div style={{ padding: '12px 8px 4px 8px' }}>
            <BarChart
              height={260}
              xAxis={[{ scaleType: 'band', data: ejecutivasLabels }]}
              series={[
                {
                  data: ejecutivasCotizado,
                  label: 'Monto Cotizado (MXN)',
                  color: '#0284c7',
                  valueFormatter: formatCurrencyShort
                },
                {
                  data: ejecutivasAprobado,
                  label: 'Monto Aprobado (MXN)',
                  color: '#16a34a',
                  valueFormatter: formatCurrencyShort
                }
              ]}
            />
          </div>
        </div>
      )}
    </div>
  );
}
