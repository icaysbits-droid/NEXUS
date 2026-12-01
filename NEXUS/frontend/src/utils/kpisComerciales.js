/**
 * Motor modular de cálculo de KPIs comerciales y series para gráficas (Jefa de Ventas).
 * Centraliza las fórmulas y agrupaciones para facilitar futuros cambios de reglas de negocio.
 */

export const MESES_CATALOGO = [
  { value: '01', label: 'Enero', short: 'Ene' },
  { value: '02', label: 'Febrero', short: 'Feb' },
  { value: '03', label: 'Marzo', short: 'Mar' },
  { value: '04', label: 'Abril', short: 'Abr' },
  { value: '05', label: 'Mayo', short: 'May' },
  { value: '06', label: 'Junio', short: 'Jun' },
  { value: '07', label: 'Julio', short: 'Jul' },
  { value: '08', label: 'Agosto', short: 'Ago' },
  { value: '09', label: 'Septiembre', short: 'Sep' },
  { value: '10', label: 'Octubre', short: 'Oct' },
  { value: '11', label: 'Noviembre', short: 'Nov' },
  { value: '12', label: 'Diciembre', short: 'Dic' }
];

export const parseMonto = (val) => (typeof val === 'number' ? val : parseFloat(val) || 0);

export const extraerAnioMes = (cotizacion) => {
  const raw = cotizacion?.fechaEmision || cotizacion?.createdAt || '';
  if (!raw || typeof raw !== 'string' || raw.length < 7) {
    return { anio: null, mes: null };
  }
  return {
    anio: raw.slice(0, 4),
    mes: raw.slice(5, 7)
  };
};

export const obtenerAniosDisponibles = (cotizaciones = []) => {
  const currentYear = String(new Date().getFullYear());
  const set = new Set([currentYear]);
  cotizaciones.forEach((c) => {
    const { anio } = extraerAnioMes(c);
    if (anio && /^\d{4}$/.test(anio)) {
      set.add(anio);
    }
  });
  return Array.from(set).sort((a, b) => Number(b) - Number(a));
};

export const formatearEtiquetaPeriodo = (anio, mes) => {
  if (!mes || mes === 'TODOS') {
    return `Año Completo ${anio}`;
  }
  const mesObj = MESES_CATALOGO.find((m) => m.value === mes);
  return `${mesObj ? mesObj.label : mes} ${anio}`;
};

export const getNombreUsuario = (u, fallback = 'Sin asignar') => {
  if (!u) return fallback;
  return `${u.nombre || ''} ${u.apellido || ''}`.trim() || u.email || fallback;
};

export const getClienteNombre = (c) =>
  c?.cliente?.razonSocial ||
  c?.cliente?.razon_social ||
  c?.cliente?.rfc ||
  c?.clienteNombre ||
  'Sin Cliente';

export function calcularKpisPeriodo({
  cotizaciones = [],
  clientes = [],
  anio,
  mes = 'TODOS'
}) {
  // 1. Cotizaciones filtradas por el periodo (Año + Mes opcional)
  const cotizacionesPeriodo = cotizaciones.filter((c) => {
    const fecha = extraerAnioMes(c);
    if (!fecha.anio) return mes === 'TODOS';
    if (String(fecha.anio) !== String(anio)) return false;
    if (mes !== 'TODOS' && fecha.mes !== mes) return false;
    return true;
  });

  // 2. Totales principales del periodo
  let totalCotizado = 0;
  let montoAprobado = 0;
  let pendientes = 0;
  let aprobadas = 0;
  let rechazadas = 0;

  const porEjecutivaMap = new Map();
  const porMatrizMap = new Map();

  cotizacionesPeriodo.forEach((c) => {
    const monto = parseMonto(c.montoTotal);
    const est = (c.estatus || 'PENDIENTE').toUpperCase();
    const matriz = (c.modelo?.matriz || c.matriz || 'OTRAS').toUpperCase();

    totalCotizado += monto;
    if (est === 'PENDIENTE') pendientes += 1;
    if (est === 'RECHAZADA') rechazadas += 1;
    if (est === 'APROBADA') {
      aprobadas += 1;
      montoAprobado += monto;
    }

    // Agrupación por ejecutiva
    const ej = c.ejecutiva;
    const key = ej?.id || 'sin-asignar';
    const nombre = getNombreUsuario(ej, 'Sin Ejecutiva');
    const email = ej?.email || '—';

    if (!porEjecutivaMap.has(key)) {
      porEjecutivaMap.set(key, {
        id: key,
        nombre,
        email,
        totalCotizaciones: 0,
        pendientes: 0,
        aprobadas: 0,
        rechazadas: 0,
        montoTotal: 0,
        montoAprobado: 0,
        tasaConversion: 0
      });
    }

    const itemEj = porEjecutivaMap.get(key);
    itemEj.totalCotizaciones += 1;
    itemEj.montoTotal += monto;
    if (est === 'PENDIENTE') itemEj.pendientes += 1;
    if (est === 'RECHAZADA') itemEj.rechazadas += 1;
    if (est === 'APROBADA') {
      itemEj.aprobadas += 1;
      itemEj.montoAprobado += monto;
    }

    // Agrupación por matriz analítica (por monto cotizado)
    porMatrizMap.set(matriz, (porMatrizMap.get(matriz) || 0) + monto);
  });

  const rendimientoEjecutivas = Array.from(porEjecutivaMap.values())
    .map((ej) => ({
      ...ej,
      tasaConversion:
        ej.totalCotizaciones > 0
          ? Number(((ej.aprobadas / ej.totalCotizaciones) * 100).toFixed(1))
          : 0
    }))
    .sort((a, b) => b.montoTotal - a.montoTotal);

  const distribucionMatrices = Array.from(porMatrizMap.entries())
    .map(([matriz, monto], idx) => ({
      id: idx,
      label: matriz,
      value: Number(monto.toFixed(2))
    }))
    .filter((m) => m.value > 0)
    .sort((a, b) => b.value - a.value);

  // 3. Serie anual Ene–Dic del año seleccionado (para comparativa mensual)
  const tendenciaAnual = MESES_CATALOGO.map((m) => ({
    mesValue: m.value,
    mesLabel: m.short,
    cotizado: 0,
    aprobado: 0,
    cantidad: 0
  }));

  cotizaciones.forEach((c) => {
    const fecha = extraerAnioMes(c);
    if (String(fecha.anio) !== String(anio)) return;
    const idx = tendenciaAnual.findIndex((t) => t.mesValue === fecha.mes);
    if (idx === -1) return;

    const monto = parseMonto(c.montoTotal);
    const est = (c.estatus || 'PENDIENTE').toUpperCase();
    tendenciaAnual[idx].cotizado += monto;
    tendenciaAnual[idx].cantidad += 1;
    if (est === 'APROBADA') {
      tendenciaAnual[idx].aprobado += monto;
    }
  });

  const totalCotizacionesPeriodo = cotizacionesPeriodo.length;
  const tasaConversion =
    totalCotizacionesPeriodo > 0
      ? Number(((aprobadas / totalCotizacionesPeriodo) * 100).toFixed(1))
      : 0;

  const clientesActivos = clientes.filter(
    (c) => (c.estatus || '').toUpperCase() === 'ACTIVO'
  ).length;

  return {
    cotizacionesPeriodo,
    totalCotizacionesPeriodo,
    totalCotizado,
    montoAprobado,
    pendientes,
    aprobadas,
    rechazadas,
    tasaConversion,
    clientesActivos,
    totalClientes: clientes.length,
    rendimientoEjecutivas,
    distribucionMatrices,
    tendenciaAnual
  };
}
