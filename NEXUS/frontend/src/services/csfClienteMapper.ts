/**
 * Fusión segura de la Constancia de Situación Fiscal (CSF) con el expediente del cliente.
 *
 * La CSF solo actualiza datos fiscales y de domicilio. Los datos comerciales del expediente
 * (estatus, tipo de empresa, clave, teléfono, correo/página web) nunca se pisan: el backend
 * siempre devuelve `estatus: "ACTIVO"` y `tipoEmpresa: "MATRIZ"`, que no describen al cliente real.
 */

/** Respuesta de `POST /api/clientes/extraer-csf` (`LectorPdFService.parsearTextoCsf`). */
export interface DatosCsfExtraidos {
  rfc?: string | null;
  curp?: string | null;
  razonSocial?: string | null;
  /** Siempre "MATRIZ" en el backend: se ignora. */
  tipoEmpresa?: string | null;
  /** Clave SAT (601, 603, 605, 606, 612, 621, 626). El backend usa "601" si no la detecta. */
  regimenFiscal?: string | null;
  codigoPostal?: string | null;
  calle?: string | null;
  numExterior?: string | null;
  numInterior?: string | null;
  colonia?: string | null;
  municipio?: string | null;
  estado?: string | null;
  pais?: string | null;
  /** Correo electrónico leído de la CSF. */
  paginaWeb?: string | null;
  telefono?: string | null;
  /** Siempre "ACTIVO" en el backend: se ignora. */
  estatus?: string | null;
}

/** Campos que edita `ClienteDrawer.jsx`. */
export interface FormularioCliente {
  claveCliente: string;
  razonSocial: string;
  tipoEmpresa: string;
  estatus: string;
  rfc: string;
  regimenFiscal: string;
  curp: string;
  codigoPostal: string;
  calle: string;
  numExterior: string;
  numInterior: string;
  colonia: string;
  municipio: string;
  estado: string;
  pais: string;
  telefono: string;
  paginaWeb: string;
}

/** Cliente tal como llega de `GET /api/clientes` (camelCase de Spring Boot). */
export type ClienteRegistro = Partial<Record<keyof FormularioCliente, string | null>> & {
  id?: string;
  [extra: string]: unknown;
};

export type CampoFiscalCsf =
  | 'rfc'
  | 'razonSocial'
  | 'curp'
  | 'regimenFiscal'
  | 'codigoPostal'
  | 'calle'
  | 'numExterior'
  | 'numInterior'
  | 'colonia'
  | 'municipio'
  | 'estado';

/** Campos de contacto que la CSF solo completa si el expediente los tiene vacíos. */
export type CampoSoloSiVacioCsf = 'telefono' | 'paginaWeb' | 'pais';

export type CampoActualizadoCsf = CampoFiscalCsf | CampoSoloSiVacioCsf;

export const CAMPOS_FISCALES_CSF: ReadonlyArray<CampoFiscalCsf> = [
  'rfc',
  'razonSocial',
  'curp',
  'regimenFiscal',
  'codigoPostal',
  'calle',
  'numExterior',
  'numInterior',
  'colonia',
  'municipio',
  'estado',
];

const CAMPOS_SOLO_SI_VACIO: ReadonlyArray<CampoSoloSiVacioCsf> = ['telefono', 'paginaWeb', 'pais'];

export const ETIQUETAS_CAMPO_CSF: Record<CampoActualizadoCsf, string> = {
  rfc: 'RFC',
  razonSocial: 'Razón social',
  curp: 'CURP',
  regimenFiscal: 'Régimen fiscal',
  codigoPostal: 'Código postal',
  calle: 'Calle',
  numExterior: 'Núm. exterior',
  numInterior: 'Núm. interior',
  colonia: 'Colonia',
  municipio: 'Municipio',
  estado: 'Estado',
  telefono: 'Teléfono',
  paginaWeb: 'Página web / correo',
  pais: 'País',
};

export const FORMULARIO_CLIENTE_VACIO: FormularioCliente = {
  claveCliente: '',
  razonSocial: '',
  tipoEmpresa: 'MATRIZ',
  estatus: 'ACTIVO',
  rfc: '',
  regimenFiscal: '601',
  curp: '',
  codigoPostal: '',
  calle: '',
  numExterior: '',
  numInterior: '',
  colonia: '',
  municipio: '',
  estado: '',
  pais: 'MEX',
  telefono: '',
  paginaWeb: '',
};

/** Mismo límite que `LectorPdFService.MAX_PDF_BYTES` en el backend. */
export const MAX_CSF_BYTES = 5 * 1024 * 1024;

const ROLES_CON_ACCESO_GLOBAL = new Set(['SUPER_ADMIN', 'ADMIN', 'JEFA_VENTAS']);

function texto(valor: unknown): string {
  return valor === null || valor === undefined ? '' : String(valor).trim();
}

function comparable(valor: unknown): string {
  return texto(valor).toUpperCase();
}

/**
 * Valida el archivo antes de subirlo. Devuelve el mensaje de error o `null` si es válido.
 * El backend vuelve a validar (tamaño, firma `%PDF-`, páginas) y es la autoridad.
 */
export function validarArchivoCsf(archivo: File | null | undefined): string | null {
  if (!archivo) return 'Selecciona el PDF de la Constancia de Situación Fiscal.';
  const esPdf =
    archivo.type === 'application/pdf' ||
    (!archivo.type && archivo.name.toLowerCase().endsWith('.pdf'));
  if (!esPdf) return 'La Constancia de Situación Fiscal debe ser un archivo PDF.';
  if (archivo.size === 0) return 'El archivo PDF está vacío.';
  if (archivo.size > MAX_CSF_BYTES) {
    return 'El archivo PDF excede el tamaño máximo permitido (5 MB).';
  }
  return null;
}

/** Solo SUPER_ADMIN, ADMIN y JEFA_VENTAS pueden cambiar un RFC ya registrado (backend `ClientService.guardar`). */
export function esRolConAccesoGlobal(rol: unknown): boolean {
  return ROLES_CON_ACCESO_GLOBAL.has(comparable(rol));
}

/** Convierte el cliente del backend en el formulario del drawer (sin `null`). */
export function clienteAFormulario(cliente: ClienteRegistro | null | undefined): FormularioCliente {
  const formulario: FormularioCliente = { ...FORMULARIO_CLIENTE_VACIO, regimenFiscal: '' };
  if (!cliente) return formulario;
  (Object.keys(formulario) as Array<keyof FormularioCliente>).forEach((campo) => {
    const valor = cliente[campo];
    if (valor !== null && valor !== undefined) formulario[campo] = String(valor);
  });
  if (!formulario.tipoEmpresa) formulario.tipoEmpresa = 'MATRIZ';
  if (!formulario.estatus) formulario.estatus = 'ACTIVO';
  if (!formulario.pais) formulario.pais = 'MEX';
  return formulario;
}

function valorCsf(campo: CampoActualizadoCsf, datos: DatosCsfExtraidos): string {
  const valor = texto(datos[campo]);
  if (!valor) return '';
  switch (campo) {
    case 'rfc':
    case 'curp':
      return valor.toUpperCase();
    case 'codigoPostal': {
      const digitos = valor.replace(/\D/g, '');
      return digitos.length === 5 ? digitos : '';
    }
    case 'regimenFiscal':
      return /^\d{3}$/.test(valor) ? valor : '';
    default:
      return valor;
  }
}

export interface OpcionesFusionCsf {
  /** `true` solo para roles globales: pueden reemplazar un RFC ya registrado. */
  puedeCambiarRfc: boolean;
}

export interface ResultadoFusionCsf {
  formulario: FormularioCliente;
  /** Campos completados o modificados por la CSF (para resaltarlos en el drawer). */
  camposActualizados: CampoActualizadoCsf[];
  /** RFC de la constancia cuando no coincide con el que ya tenía el expediente. */
  rfcNoCoincide: string | null;
  /** `true` si el RFC de la constancia se descartó porque el usuario no puede cambiar un RFC registrado. */
  rfcConservado: boolean;
}

/**
 * Aplica la CSF sobre el formulario actual:
 * - Datos fiscales y de domicilio: se reemplazan cuando la CSF trae un valor no vacío.
 * - Teléfono, correo y país: solo se completan si estaban vacíos.
 * - Estatus, tipo de empresa y clave: nunca se tocan.
 */
export function fusionarDatosCsf(
  actual: FormularioCliente,
  datos: DatosCsfExtraidos,
  opciones: OpcionesFusionCsf,
): ResultadoFusionCsf {
  const formulario: FormularioCliente = { ...actual };
  const camposActualizados: CampoActualizadoCsf[] = [];
  let rfcNoCoincide: string | null = null;
  let rfcConservado = false;

  CAMPOS_FISCALES_CSF.forEach((campo) => {
    const nuevo = valorCsf(campo, datos);
    if (!nuevo) return;

    if (campo === 'rfc') {
      const rfcActual = comparable(actual.rfc);
      if (rfcActual && rfcActual !== nuevo) {
        rfcNoCoincide = nuevo;
        if (!opciones.puedeCambiarRfc) {
          rfcConservado = true;
          return;
        }
      }
    }

    if (comparable(formulario[campo]) !== comparable(nuevo)) {
      formulario[campo] = nuevo;
      camposActualizados.push(campo);
    }
  });

  CAMPOS_SOLO_SI_VACIO.forEach((campo) => {
    const nuevo = valorCsf(campo, datos);
    if (nuevo && !texto(actual[campo])) {
      formulario[campo] = nuevo;
      camposActualizados.push(campo);
    }
  });

  return { formulario, camposActualizados, rfcNoCoincide, rfcConservado };
}

/** Une dos listas de campos resaltados sin duplicados (varias cargas de CSF en el mismo drawer). */
export function unirCamposActualizados(
  previos: ReadonlyArray<CampoActualizadoCsf>,
  nuevos: ReadonlyArray<CampoActualizadoCsf>,
): CampoActualizadoCsf[] {
  return Array.from(new Set([...previos, ...nuevos]));
}

export function describirCamposActualizados(campos: ReadonlyArray<CampoActualizadoCsf>): string {
  return campos.map((campo) => ETIQUETAS_CAMPO_CSF[campo]).join(', ');
}

/**
 * Motivos por los que el expediente fiscal está incompleto (para el badge "Sin CSF / Incompleto").
 * Lista vacía = expediente con RFC, código postal y calle.
 */
export function motivosExpedienteIncompleto(cliente: ClienteRegistro | null | undefined): string[] {
  const motivos: string[] = [];
  if (!texto(cliente?.rfc)) motivos.push('Falta RFC');
  if (!texto(cliente?.codigoPostal)) motivos.push('Falta código postal');
  if (!texto(cliente?.calle)) motivos.push('Falta domicilio fiscal (calle)');
  return motivos;
}
