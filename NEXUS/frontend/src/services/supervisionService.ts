import { API_COTIZACION_URL } from './api';
import { getActiveSession } from './auth';

export type EstatusSupervision =
  | 'PENDIENTE_REVISION'
  | 'EN_REVISION'
  | 'APROBADA'
  | 'CON_OBSERVACIONES';

export type EstatusDictamenSupervision = 'EN_REVISION' | 'APROBADA' | 'CON_OBSERVACIONES';

export interface UsuarioResumen {
  id: number;
  nombre: string;
  apellido?: string;
  email?: string;
  role?: string;
  tituloCargo?: string;
  superUsuario?: boolean;
  tieneFirmaRegistrada?: boolean;
  rol?: {
    id?: number;
    nombre?: string;
  } | null;
}

export interface SupervisionAsignacion {
  id: string;
  revisora: UsuarioResumen;
  ejecutivaRevisada: UsuarioResumen;
  asignadaPor?: UsuarioResumen | null;
  activa: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface SupervisionAsignacionPayload {
  revisoraId: number;
  ejecutivasRevisadasIds: number[];
  reemplazar?: boolean;
}

export interface DictamenSupervisionPayload {
  estatusSupervision: EstatusDictamenSupervision;
  observaciones?: string;
}

export interface ClienteSupervisionResumen {
  id: string;
  claveCliente?: string;
  razonSocial?: string;
  rfc?: string;
  telefono?: string;
  correo?: string;
}

export interface ModeloSupervisionResumen {
  id: string;
  folioModelo?: string;
  matriz?: string;
  norma?: string;
  modalidad?: string;
  descripcion?: string;
  precioBase?: number | string;
}

export interface NotaSupervisionItem {
  id?: string | number;
  descripcion: string;
  esPredefinida?: boolean;
  orden?: number;
}

export interface CotizacionSupervision {
  id: string;
  folio: string;
  cliente?: ClienteSupervisionResumen | null;
  modelo?: ModeloSupervisionResumen | null;
  matriz?: string;
  puntosMuestreo: number;
  subtotal?: number | string;
  descuentoPorcentaje?: number | string;
  iva?: number | string;
  montoTotal: number | string;
  estatus: string;
  fechaEmision?: string;
  fechaVigencia?: string;
  estatusSupervision?: EstatusSupervision | string | null;
  observacionesSupervision?: string | null;
  fechaSupervision?: string | null;
  ejecutiva?: UsuarioResumen | null; // Elaboró
  revisorAsignado?: UsuarioResumen | null; // Override puntual pendiente
  supervisadaPor?: UsuarioResumen | null; // Revisó
  autorizadaPor?: UsuarioResumen | null; // Autorizó (Firma 2)
  notas?: NotaSupervisionItem[];
}

export interface ListarSupervisionParams {
  criterio?: string;
  estatusSupervision?: string;
  excluirBorradores?: boolean;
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

const parseErrorMessage = async (res: Response, fallback: string): Promise<string> => {
  try {
    const errJson = (await res.json()) as { error?: string; message?: string; mensaje?: string };
    return errJson.error || errJson.message || errJson.mensaje || fallback;
  } catch {
    return fallback;
  }
};

export const supervisionService = {
  /**
   * GET /api/cotizaciones/supervision
   */
  listarSupervision: async (
    params?: ListarSupervisionParams
  ): Promise<CotizacionSupervision[]> => {
    const query = new URLSearchParams();
    if (params?.criterio && params.criterio.trim()) {
      query.set('criterio', params.criterio.trim());
    }
    if (params?.estatusSupervision && params.estatusSupervision.trim()) {
      query.set('estatusSupervision', params.estatusSupervision.trim());
    }
    if (params?.excluirBorradores !== undefined) {
      query.set('excluirBorradores', String(params.excluirBorradores));
    }

    const qs = query.toString();
    const url = `${API_COTIZACION_URL}/supervision${qs ? `?${qs}` : ''}`;
    const res = await fetch(url, {
      method: 'GET',
      headers: getAuthHeaders()
    });

    if (!res.ok) {
      throw new Error(
        await parseErrorMessage(res, `Error al consultar bandeja de supervisión (${res.status})`)
      );
    }

    return (await res.json()) as CotizacionSupervision[];
  },

  /**
   * GET /api/cotizaciones/supervision/mis-asignaciones
   */
  listarMisAsignaciones: async (): Promise<SupervisionAsignacion[]> => {
    const res = await fetch(`${API_COTIZACION_URL}/supervision/mis-asignaciones`, {
      method: 'GET',
      headers: getAuthHeaders()
    });

    if (!res.ok) {
      throw new Error(
        await parseErrorMessage(res, `Error al consultar tus asignaciones (${res.status})`)
      );
    }

    return (await res.json()) as SupervisionAsignacion[];
  },

  /**
   * GET /api/cotizaciones/supervision/asignaciones
   */
  listarAsignaciones: async (): Promise<SupervisionAsignacion[]> => {
    const res = await fetch(`${API_COTIZACION_URL}/supervision/asignaciones`, {
      method: 'GET',
      headers: getAuthHeaders()
    });

    if (!res.ok) {
      throw new Error(
        await parseErrorMessage(res, `Error al consultar matriz de supervisión (${res.status})`)
      );
    }

    return (await res.json()) as SupervisionAsignacion[];
  },

  /**
   * GET /api/cotizaciones/supervision/ejecutivas
   */
  listarEjecutivas: async (): Promise<UsuarioResumen[]> => {
    const res = await fetch(`${API_COTIZACION_URL}/supervision/ejecutivas`, {
      method: 'GET',
      headers: getAuthHeaders()
    });

    if (!res.ok) {
      throw new Error(
        await parseErrorMessage(res, `Error al consultar catálogo de ejecutivas (${res.status})`)
      );
    }

    return (await res.json()) as UsuarioResumen[];
  },

  /**
   * POST /api/cotizaciones/supervision/asignaciones
   */
  guardarAsignaciones: async (
    payload: SupervisionAsignacionPayload
  ): Promise<SupervisionAsignacion[]> => {
    const res = await fetch(`${API_COTIZACION_URL}/supervision/asignaciones`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload)
    });

    if (!res.ok) {
      throw new Error(
        await parseErrorMessage(res, `Error al guardar asignaciones de supervisión (${res.status})`)
      );
    }

    return (await res.json()) as SupervisionAsignacion[];
  },

  /**
   * DELETE /api/cotizaciones/supervision/asignaciones/{asignacionId}
   */
  eliminarAsignacion: async (
    asignacionId: string
  ): Promise<{ mensaje: string; id: string }> => {
    const res = await fetch(
      `${API_COTIZACION_URL}/supervision/asignaciones/${encodeURIComponent(asignacionId)}`,
      {
        method: 'DELETE',
        headers: getAuthHeaders()
      }
    );

    if (!res.ok) {
      throw new Error(
        await parseErrorMessage(res, `Error al eliminar asignación de supervisión (${res.status})`)
      );
    }

    return (await res.json()) as { mensaje: string; id: string };
  },

  /**
   * PATCH /api/cotizaciones/{id}/asignar-supervisor
   */
  asignarSupervisorPuntual: async (
    cotizacionId: string,
    revisorId: number | null
  ): Promise<CotizacionSupervision> => {
    const res = await fetch(
      `${API_COTIZACION_URL}/${encodeURIComponent(cotizacionId)}/asignar-supervisor`,
      {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify({ revisorId })
      }
    );

    if (!res.ok) {
      throw new Error(
        await parseErrorMessage(res, `Error al reasignar revisora puntual (${res.status})`)
      );
    }

    return (await res.json()) as CotizacionSupervision;
  },

  /**
   * PATCH /api/cotizaciones/{id}/autorizar?aprobar=true|false (Firma 2: Jefa de Ventas / Admin)
   */
  autorizarCotizacion: async (
    cotizacionId: string,
    aprobar: boolean
  ): Promise<CotizacionSupervision> => {
    const res = await fetch(
      `${API_COTIZACION_URL}/${encodeURIComponent(cotizacionId)}/autorizar?aprobar=${aprobar}`,
      {
        method: 'PATCH',
        headers: getAuthHeaders()
      }
    );

    if (!res.ok) {
      throw new Error(
        await parseErrorMessage(
          res,
          `Error al ${aprobar ? 'autorizar' : 'rechazar'} la cotización (${res.status})`
        )
      );
    }

    return (await res.json()) as CotizacionSupervision;
  },

  /**
   * PATCH /api/cotizaciones/{id}/supervisar
   */
  dictaminarSupervision: async (
    cotizacionId: string,
    payload: DictamenSupervisionPayload
  ): Promise<CotizacionSupervision> => {
    const res = await fetch(
      `${API_COTIZACION_URL}/${encodeURIComponent(cotizacionId)}/supervisar`,
      {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify(payload)
      }
    );

    if (!res.ok) {
      throw new Error(
        await parseErrorMessage(res, `Error al registrar dictamen de supervisión (${res.status})`)
      );
    }

    return (await res.json()) as CotizacionSupervision;
  }
};

export default supervisionService;
