export interface FirmanteCotizacion {
  usuarioId: number;
  nombreCompleto: string;
  tituloCargo: string | null;
  fecha?: string | null;
  firma: string | null;
}

export interface FirmasCotizacion {
  elaboro: FirmanteCotizacion | null;
  revisoAutorizo: FirmanteCotizacion | null;
}

export interface ActualizarFirmaResponse {
  id: number;
  tieneFirmaRegistrada: boolean;
}

export interface PasoElaboroTrazabilidad {
  usuarioId: number;
  nombreCompleto: string;
  fecha: string | null;
}

export interface PasoSupervisoTrazabilidad {
  usuarioId: number;
  nombreCompleto: string;
  fecha: string | null;
  dictamen: string | null;
}

export interface PasoAutorizoTrazabilidad {
  usuarioId: number;
  nombreCompleto: string;
  fecha: string | null;
  resultado: string | null;
}

export interface FilaTrazabilidad {
  cotizacionId: string;
  folio: string;
  cliente: string;
  montoTotal: number;
  estatus: string;
  estatusSupervision: string | null;
  elaboro: PasoElaboroTrazabilidad | null;
  superviso: PasoSupervisoTrazabilidad | null;
  autorizo: PasoAutorizoTrazabilidad | null;
}

export interface ReporteTrazabilidad {
  generadoEn: string;
  generadoPor: string;
  filas: FilaTrazabilidad[];
  firmas: Record<string, string>;
}

export interface ReporteTrazabilidadParams {
  desde?: string;
  hasta?: string;
  ejecutivaId?: number | string;
  estatus?: string;
}
