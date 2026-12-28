import { API_BASE_URL } from './api';
import { solicitarApi } from './paginacionService';
import { obtenerParametrosPorModelo, obtenerMetaVEF04 } from '../utils/cotizacionVef04';

export const API_SOLICITUDES_SERVICIO_URL = `${API_BASE_URL}/solicitudes-servicio`;

export interface SolicitudServicioPartidaItem {
  id?: string;
  orden?: number;
  cantidad: number;
  clave: string;
  descripcion: string;
  norma: string;
  precioUnitario: number;
  importe?: number;
}

export interface SolicitudServicioItem {
  id: string;
  folioSs: string;
  numeroConsecutivo?: number | null;
  cotizacion?: {
    id: string;
    folio?: string;
    puntosMuestreo?: number;
    subtotal?: number | string;
    descuentoPorcentaje?: number | string;
    iva?: number | string;
    montoTotal?: number | string;
    modelo?: {
      folioModelo?: string;
      matriz?: string;
      norma?: string;
      modalidad?: string;
      descripcion?: string;
      precioBase?: number | string;
    };
  };
  cliente?: {
    id: string;
    claveCliente?: string;
    razonSocial?: string;
    rfc?: string;
    telefono?: string;
    calle?: string;
    numExterior?: string;
    colonia?: string;
    codigoPostal?: string;
    municipio?: string;
    estado?: string;
  };
  ejecutiva?: {
    id: number;
    nombre?: string;
    apellido?: string;
    email?: string;
  };
  fechaEmision: string;
  atencion?: string | null;
  giro?: string | null;
  facturar: boolean;
  formaPago?: string | null;
  tiempoEntregaDias: number;
  observacionesCaptura?: string | null;
  observacionesFacturacion?: string | null;
  subtotal: number | string;
  descuento: number | string;
  impuesto: number | string;
  total: number | string;
  claveSgc: string;
  revisionSgc: string;
  fechaSgc: string;
  actualizacionSgc: string;
  estatus: string;
  partidas: SolicitudServicioPartidaItem[];
  createdAt?: string;
  updatedAt?: string;
}

export interface SiguienteFolioSsResponse {
  ultimoNumero: number | null;
  siguienteFolio: string;
}

export interface GuardarSolicitudServicioPayload {
  cotizacionId: string;
  folioSs: string;
  fechaEmision: string;
  atencion: string | null;
  giro: string | null;
  facturar: boolean;
  formaPago: string | null;
  tiempoEntregaDias: number;
  observacionesCaptura: string | null;
  observacionesFacturacion: string | null;
  descuento: number;
  claveSgc?: string;
  revisionSgc?: string;
  fechaSgc?: string;
  actualizacionSgc?: string;
  partidas: Array<{
    cantidad: number;
    clave: string | null;
    descripcion: string;
    norma: string | null;
    precioUnitario: number;
  }>;
}

export function formatearDireccionClienteSs(cliente?: SolicitudServicioItem['cliente'] | null): string {
  if (!cliente) return 'Sin dirección registrada';
  const partes: string[] = [];
  if (cliente.calle?.trim()) {
    const ext = cliente.numExterior?.trim() ? ` No. ${cliente.numExterior.trim()}` : '';
    partes.push(`${cliente.calle.trim()}${ext}`);
  }
  if (cliente.colonia?.trim()) partes.push(`COL. ${cliente.colonia.trim()}`);
  if (cliente.codigoPostal?.trim()) partes.push(`CP. ${cliente.codigoPostal.trim()}`);
  if (cliente.municipio?.trim()) partes.push(cliente.municipio.trim());
  if (cliente.estado?.trim()) partes.push(cliente.estado.trim());
  return partes.length > 0 ? partes.join(', ').toUpperCase() : 'Sin dirección registrada';
}

export function construirPartidasInicialesDesdeCotizacion(cot: any): SolicitudServicioPartidaItem[] {
  const puntos = Number(cot?.puntosMuestreo || 1);
  const modelo = cot?.modelo || {};
  const folioModelo = modelo.folioModelo || modelo.folio_modelo || 'ANALISIS';
  const matriz = (modelo.matriz || 'AGUA').toUpperCase();
  const norma = modelo.norma || '';
  const subtotal = Number(cot?.subtotal || 0);
  const precioUnitario = puntos > 0 && subtotal > 0
    ? Number((subtotal / puntos).toFixed(3))
    : Number(modelo.precioBase || 0);

  const meta = obtenerMetaVEF04(cot?.id, cot?.folio);
  const frecServ = meta?.datosOperativos?.frecuenciaServicio || 'ÚNICA';
  const frecMuest = meta?.datosOperativos?.frecuenciaMuestreo || 'PUNTUAL';
  const respMuest = meta?.datosOperativos?.responsableMuestreo === 'CLIENTE'
    ? 'MUESTRA PROPORCIONADA POR EL CLIENTE.'
    : 'RESPONSABLE DEL MUESTREO: ICAYS.';

  const partidas: SolicitudServicioPartidaItem[] = [
    {
      cantidad: puntos,
      clave: folioModelo,
      descripcion: `ANALISIS\nFREC. DEL SERVICIO: ${frecServ}, FREC. DEL MUESTREO: ${frecMuest}. ${respMuest}`,
      norma: '',
      precioUnitario: 0,
    },
    {
      cantidad: puntos,
      clave: 'PUNTOS',
      descripcion: `${matriz}\nPUNTOS DE MUESTREO:\n---${meta?.datosOperativos?.puntoMuestreo || 'POR DEFINIR EN CAMPO'}`,
      norma: '',
      precioUnitario: 0,
    },
    {
      cantidad: puntos,
      clave: folioModelo,
      descripcion: modelo.descripcion ? `ANALISIS - ${modelo.descripcion.toUpperCase()}` : 'ANALISIS',
      norma,
      precioUnitario,
    },
  ];

  const parametros = obtenerParametrosPorModelo(modelo, matriz, norma);
  parametros.forEach((p, i) => {
    partidas.push({
      cantidad: puntos,
      clave: `P${String(i + 1).padStart(2, '0')}`,
      descripcion: (p.parametro || '').toUpperCase(),
      norma: p.normaNmx || norma || '',
      precioUnitario: 0,
    });
  });

  partidas.push({
    cantidad: puntos,
    clave: 'OBS-CAP',
    descripcion: `OBSERVACIONES CAPTURA\nCOTIZACION No. ${cot?.folio || 'N/D'}. FORMA DE ENTREGA DEL REPORTE VIA MAIL.`,
    norma: '',
    precioUnitario: 0,
  });

  partidas.push({
    cantidad: puntos,
    clave: 'OBS-FAC',
    descripcion: 'OBSERVACIONES FACTURACION\nFACTURAR CONFORME A ORDEN DE COMPRA Y CONDICIONES ACORDADAS.',
    norma: '',
    precioUnitario: 0,
  });

  return partidas;
}

export const solicitudServicioService = {
  listar: async (criterio?: string, signal?: AbortSignal): Promise<SolicitudServicioItem[]> => {
    const query = criterio?.trim() ? `?criterio=${encodeURIComponent(criterio.trim())}` : '';
    const data = await solicitarApi<SolicitudServicioItem[]>(`${API_SOLICITUDES_SERVICIO_URL}${query}`, {
      signal,
      mensajeError: 'No se pudieron cargar las Solicitudes de Servicio',
    });
    return Array.isArray(data) ? data : [];
  },

  obtenerSiguienteFolio: async (signal?: AbortSignal): Promise<SiguienteFolioSsResponse> => {
    const data = await solicitarApi<SiguienteFolioSsResponse>(`${API_SOLICITUDES_SERVICIO_URL}/siguiente-folio`, {
      signal,
      mensajeError: 'No se pudo consultar el consecutivo de Solicitud de Servicio',
    });
    return data ?? { ultimoNumero: null, siguienteFolio: '' };
  },

  crear: async (payload: GuardarSolicitudServicioPayload): Promise<SolicitudServicioItem> => {
    const data = await solicitarApi<SolicitudServicioItem>(API_SOLICITUDES_SERVICIO_URL, {
      method: 'POST',
      body: payload,
      mensajeError: 'No se pudo emitir la Solicitud de Servicio',
    });
    if (!data) throw new Error('El servidor no devolvió la Solicitud de Servicio creada.');
    return data;
  },

  actualizar: async (id: string, payload: GuardarSolicitudServicioPayload): Promise<SolicitudServicioItem> => {
    const data = await solicitarApi<SolicitudServicioItem>(`${API_SOLICITUDES_SERVICIO_URL}/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: payload,
      mensajeError: 'No se pudo actualizar la Solicitud de Servicio',
    });
    if (!data) throw new Error('El servidor no devolvió la Solicitud de Servicio actualizada.');
    return data;
  },
};

export default solicitudServicioService;
