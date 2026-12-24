export type TipoEmisionCotizacion = 'RAPIDA' | 'FORMAL_VEF04';

export type FrecuenciaServicio = 'UNICA' | 'PERIODICA' | 'ANUAL';
export type FrecuenciaMuestreo = 'PUNTUAL' | 'COMPUESTA_24H' | 'N/A';
export type ResponsableMuestreo = 'ICAYS' | 'CLIENTE';
export type FormaPagoVEF04 = 'CONTADO' | 'ANTICIPO_50' | 'CREDITO';
export type TiempoEntregaVEF04 =
  | 'NORMAL_10_DIAS'
  | 'NORMAL_10_15_DIAS'
  | 'EXTERNO_25_DIAS'
  | 'URGENTE';

export type MotivoCondicionEspecial =
  | 'ENTREGA_URGENTE'
  | 'DIA_FESTIVO_DESCANSO'
  | 'PERIODO_VACACIONAL'
  | 'ASIGNACION_DEDICADA';

export type ModoVisualizacionRecargo = 'DESGLOSADO' | 'INTEGRADO';

export type EstatusParametroS = 'A' | 'NA' | 'SE' | 'SENA';

export interface ParametroModeloItem {
  id: string;
  parametro: string;
  unidad: string;
  normaNmx: string;
  estatusS: EstatusParametroS;
}

export interface NotaOperativaItem {
  id: string;
  descripcion: string;
  esPredefinida: boolean;
  obligatoria?: boolean;
  activa: boolean;
  orden: number;
  categoria?: 'OBLIGATORIA' | 'MUESTREO' | 'MATRIZ' | 'URGENCIA' | 'MANUAL';
}

export interface ProspectoRapidoData {
  nombreEmpresa: string;
  whatsapp: string;
  correo: string;
  atencion?: string;
}

export interface DatosFiscalesClienteVEF04 {
  claveCliente: string;
  razonSocial: string;
  rfc: string;
  direccion: string;
  telefono: string;
  atencion: string;
  correo?: string;
}

export interface DatosOperativosVEF04 {
  frecuenciaServicio: FrecuenciaServicio;
  frecuenciaMuestreo: FrecuenciaMuestreo;
  responsableMuestreo: ResponsableMuestreo;
  puntoMuestreo: string;
  formaPago: FormaPagoVEF04;
  tiempoEntrega: TiempoEntregaVEF04;
  capacidadInstaladaLAF124: boolean;
}

export interface CondicionEspecialData {
  activa: boolean;
  motivos: MotivoCondicionEspecial[];
  recargoPorcentaje: number;
  recargoMontoFijo: number;
  visualizacion: ModoVisualizacionRecargo;
  observaciones?: string;
}

export interface ModeloExclusivoForm {
  folioModelo: string;
  matriz: string;
  norma: string;
  modalidad?: string;
  descripcion: string;
  precioBase: string;
}

export interface ModeloCatalogoItem {
  id: string | number;
  folioModelo?: string;
  folio_modelo?: string;
  matriz?: string;
  norma?: string;
  modalidad?: string;
  descripcion?: string;
  precioBase?: number | string;
  anioVigencia?: number;
  activo?: boolean;
  parametros?: ParametroModeloItem[];
}

export interface ClienteCatalogoItem {
  id: string | number;
  claveCliente?: string;
  clave_cliente?: string;
  razonSocial?: string;
  razon_social?: string;
  rfc?: string;
  curp?: string;
  calle?: string;
  numExterior?: string;
  numInterior?: string;
  colonia?: string;
  codigoPostal?: string;
  municipio?: string;
  estado?: string;
  direccion?: string;
  telefono?: string;
  telefonoContacto?: string;
  correo?: string;
  email?: string;
  contacto?: string;
  atencion?: string;
  estatus?: string;
}

export interface UsuarioSesionCotizacion {
  id?: string | number;
  nombre?: string;
  apellido?: string;
  email?: string;
  tituloCargo?: string;
  tieneFirmaRegistrada?: boolean;
}

export interface CotizacionCalculoTotales {
  precioUnitarioBase: number;
  precioUnitarioMostrado: number;
  puntosMuestreo: number;
  subtotalBruto: number;
  descuentoPorcentaje: number;
  montoDescuento: number;
  recargoPorcentaje: number;
  recargoMontoFijo: number;
  montoRecargo: number;
  subtotalNeto: number;
  iva: number;
  total: number;
}

export interface CotizacionVEF04Metadata {
  cotizacionId?: string | number;
  folio?: string;
  tipoEmision: TipoEmisionCotizacion;
  prospectoRapido?: ProspectoRapidoData;
  datosFiscales?: DatosFiscalesClienteVEF04;
  datosOperativos: DatosOperativosVEF04;
  condicionEspecial: CondicionEspecialData;
  parametrosModelo: ParametroModeloItem[];
  notasOperativas: NotaOperativaItem[];
  incluirInformeImpreso?: boolean;
  updatedAt: string;
}

export interface CotizacionNotaBackendPayload {
  descripcion: string;
  esPredefinida: boolean;
  orden: number;
}

export interface CotizacionCreatePayload {
  clienteId?: string | number | null;
  modeloId?: string | number | null;
  modeloExclusivo?: {
    folioModelo?: string;
    matriz: string;
    norma: string;
    modalidad?: string;
    descripcion: string;
    precioBase: number;
  } | null;
  puntosMuestreo: number;
  descuentoPorcentaje: number;
  subtotal?: number;
  vigenciaDias: number;
  matriz?: string;
  estatus: 'BORRADOR' | 'PENDIENTE';
  notas: CotizacionNotaBackendPayload[];
  // Metadatos enriquecidos usados en frontend y VEF-04
  _vef04Meta?: CotizacionVEF04Metadata;
  _prospectoNuevo?: ProspectoRapidoData | null;
  _formalizarCotizacionId?: string | number | null;
}

export interface CotizacionRecord {
  id: string | number;
  folio?: string;
  clienteId?: string | number;
  cliente?: ClienteCatalogoItem | null;
  modeloId?: string | number;
  modelo?: ModeloCatalogoItem | null;
  ejecutiva?: UsuarioSesionCotizacion | null;
  autorizadaPor?: UsuarioSesionCotizacion | null;
  autorizadoPor?: UsuarioSesionCotizacion | null;
  puntosMuestreo?: number;
  subtotal?: number | string;
  descuentoPorcentaje?: number | string;
  iva?: number | string;
  montoTotal?: number | string;
  fechaEmision?: string;
  fechaVigencia?: string;
  estatus?: string;
  notas?: Array<{
    id?: string | number;
    descripcion: string;
    esPredefinida?: boolean;
    orden?: number;
  }>;
  whatsappEnviado?: boolean;
  whatsappFechaEnvio?: string;
  canalWhatsApp?: {
    aliasLinea?: string;
  } | null;
}

export interface CotizacionDrawerProps {
  open: boolean;
  onClose: () => void;
  onSave: (payload: CotizacionCreatePayload) => Promise<CotizacionRecord | void>;
  /** Los clientes se buscan en el servidor (`useBusquedaClientesServidor`); ya no se recibe la lista completa. */
  catalogoModelos: ModeloCatalogoItem[];
  loadingModelos?: boolean;
  siguienteFolio?: string;
  user?: UsuarioSesionCotizacion | null;
  totalCotizaciones?: number;
  cotizacionInicial?: CotizacionRecord | null;
  modoInicial?: TipoEmisionCotizacion;
  onAbrirVistaPrevia?: (cotizacion: CotizacionRecord, meta?: CotizacionVEF04Metadata) => void;
}

export interface CotizacionPreviewModalProps {
  open: boolean;
  onClose: () => void;
  cotizacion: CotizacionRecord | null;
  clientes?: ClienteCatalogoItem[];
  catalogoModelos?: ModeloCatalogoItem[];
  user?: UsuarioSesionCotizacion | null;
  metaOverride?: CotizacionVEF04Metadata | null;
  modoVistaPreviaBorrador?: boolean;
  onFormalizarVEF04?: (cotizacion: CotizacionRecord, meta: CotizacionVEF04Metadata) => void;
  onEnviarWhatsApp?: (cotizacion: CotizacionRecord, telefonoOverride?: string) => Promise<void> | void;
}
