import { API_BASE_URL } from './api';
import { solicitarApi } from './paginacionService';
import { formatearFecha, formatearFechaHora, obtenerFechaHoyIsoLocal } from './fechaService';
import {
  DEFAULT_DATOS_OPERATIVOS,
  RESPONSABLE_MUESTREO_LABELS,
  formatMoneyMXN,
  obtenerMetaVEF04,
} from '../utils/cotizacionVef04';
import type { CotizacionRecord, UsuarioSesionCotizacion } from '../types/cotizacion';

// ---------------------------------------------------------------------------
// Diseñador Visual de Formatos (`/api/crm/formatos-diseno`).
// Cada plantilla guarda su diseño como `esquemaJson` y cada cambio es una nueva Rev. (BORRADOR);
// aprobar o rechazar lo hacen solo Jefa de Ventas / Admin, y nadie dictamina una Rev. que elaboró.
// El esquema sigue el contrato del seed VEF-04 (version, pagina, bloques); los campos de estilo
// de cada bloque son opcionales, así que el VEF-04 sembrado se abre sin cambios.
// ---------------------------------------------------------------------------

export const API_FORMATOS_DISENO_URL = `${API_BASE_URL}/crm/formatos-diseno`;

const MENSAJE_NO_DISPONIBLE = 'El Diseñador Visual de Formatos aún no está disponible en el servidor.';

// ---------------------------------------------------------------------------
// Esquema visual
// ---------------------------------------------------------------------------

export type TipoBloqueFormato =
  | 'ENCABEZADO'
  | 'TEXTO'
  | 'DATOS_CLIENTE'
  | 'TABLA_PARTIDAS'
  | 'TOTALES'
  | 'NOTAS'
  | 'FIRMAS'
  | 'SEPARADOR';

export type AlineacionBloqueFormato = 'left' | 'center' | 'right';
export type TamanoHojaFormato = 'CARTA' | 'A4';
export type OrientacionHojaFormato = 'VERTICAL' | 'HORIZONTAL';

/** Estilo de un bloque. En el JSON todos son opcionales; `estiloDeBloque` completa los que falten. */
export interface EstiloBloqueFormato {
  /** px */
  tamanoFuente: number;
  alineacion: AlineacionBloqueFormato;
  /** `#rrggbb`; vacío = sin fondo. */
  colorFondo: string;
  /** `#rrggbb`; vacío = color de texto del formato. */
  colorTexto: string;
  /** px; 0 = sin borde. En el Separador es el grosor de la línea. */
  bordeAncho: number;
  /** `#rrggbb`; en el Separador vacío = color secundario. */
  bordeColor: string;
  /** px */
  padding: number;
}

export interface BloqueFormato {
  id: string;
  tipo: TipoBloqueFormato;
  titulo?: string;
  /** Texto libre (Texto libre y Notas); admite variables `{{...}}`. */
  texto?: string;
  /** Encabezado. */
  claveSgc?: string;
  /** Encabezado y Datos del cliente: etiquetas de los campos. */
  campos?: string[];
  /** Tabla de partidas. */
  columnas?: string[];
  filas?: number;
  /** Totales. */
  conceptos?: string[];
  /** Firmas. */
  firmantes?: string[];
  /** Encabezado: logo oficial de ICAYS. */
  mostrarLogo?: boolean;
  /** Encabezado: sello "Documento Confidencial". */
  mostrarSello?: boolean;
  estilo?: Partial<EstiloBloqueFormato>;
}

export interface MargenesFormatoMm {
  superior: number;
  inferior: number;
  izquierdo: number;
  derecho: number;
}

export interface ColoresFormato {
  primario: string;
  secundario: string;
  texto: string;
}

export interface PaginaFormato {
  tamano: TamanoHojaFormato;
  orientacion: OrientacionHojaFormato;
  margenesMm: MargenesFormatoMm;
  fuente: string;
  colores: ColoresFormato;
}

export interface EsquemaFormato {
  version: number;
  pagina: PaginaFormato;
  bloques: BloqueFormato[];
}

// ---------------------------------------------------------------------------
// Plantillas y revisiones (respuestas del backend)
// ---------------------------------------------------------------------------

export type EstatusFormatoPlantilla = 'BORRADOR' | 'APROBADO' | 'RECHAZADO';

/** Elemento de `GET /formatos-diseno`; `esquemaJson` solo viene en el detalle y al crear/guardar. */
export interface FormatoPlantillaItem {
  id: string;
  codigo: string;
  nombre: string;
  descripcion: string | null;
  revisionActual: number;
  estatus: EstatusFormatoPlantilla;
  esquemaJson: string | null;
  creadoPorId: string | null;
  creadoPorNombre: string | null;
  revisadoPorId: string | null;
  revisadoPorNombre: string | null;
  revisadoEn: string | null;
  createdAt: string | null;
  updatedAt: string | null;
}

/** Elemento de `GET /formatos-diseno/{id}/revisiones` (de la más reciente a la más antigua). */
export interface FormatoRevisionItem {
  id: string;
  plantillaId: string | null;
  numeroRevision: number;
  motivoCambio: string;
  esquemaJson: string | null;
  estatusRevision: EstatusFormatoPlantilla;
  elaboradoPorId: string | null;
  elaboradoPorNombre: string | null;
  revisadoPorId: string | null;
  revisadoPorNombre: string | null;
  comentarioRevision: string | null;
  createdAt: string | null;
  revisadoEn: string | null;
}

/** Datos para crear la plantilla (Rev. 1) o guardar una nueva Rev. */
export interface GuardarFormatoDisenoPayload {
  /** Obligatorio al crear; al guardar una Rev. no se puede cambiar. */
  codigo?: string;
  nombre?: string;
  descripcion?: string | null;
  motivoCambio: string;
  esquema: EsquemaFormato;
}

export type DictamenRevisionFormato = 'APROBADO' | 'RECHAZADO';

export interface DictaminarRevisionFormatoPayload {
  estatusRevision: DictamenRevisionFormato;
  /** Obligatorio al rechazar (el backend responde 400 sin él). */
  comentarioRevision?: string | null;
}

// ---------------------------------------------------------------------------
// Catálogos del diseñador
// ---------------------------------------------------------------------------

export const TIPOS_BLOQUE_FORMATO: ReadonlyArray<TipoBloqueFormato> = [
  'ENCABEZADO',
  'TEXTO',
  'DATOS_CLIENTE',
  'TABLA_PARTIDAS',
  'TOTALES',
  'NOTAS',
  'FIRMAS',
  'SEPARADOR',
];

/** Texto de los botones de la paleta y del panel de propiedades. */
export const ETIQUETAS_BLOQUE_FORMATO: Readonly<Record<TipoBloqueFormato, string>> = {
  ENCABEZADO: 'Encabezado ICAYS',
  TEXTO: 'Texto libre',
  DATOS_CLIENTE: 'Datos del cliente',
  TABLA_PARTIDAS: 'Tabla de partidas',
  TOTALES: 'Totales',
  NOTAS: 'Notas',
  FIRMAS: 'Firmas',
  SEPARADOR: 'Separador',
};

export const ETIQUETAS_TAMANO_HOJA: Readonly<Record<TamanoHojaFormato, string>> = {
  CARTA: 'Carta (215.9 × 279.4 mm)',
  A4: 'A4 (210 × 297 mm)',
};

/**
 * Tipografías permitidas (solo fuentes del sistema; no se carga ninguna fuente externa). El valor se
 * guarda en `pagina.fuente`; uno que no esté en la lista (p. ej. "Inter" del seed) se abre como Arial.
 */
export const FUENTES_FORMATO: ReadonlyArray<string> = ['Arial', 'Segoe UI', 'Verdana', 'Georgia', 'Times New Roman'];

export const FUENTE_FORMATO_DEFAULT = 'Arial';

const PILA_FUENTE: Readonly<Record<string, string>> = {
  Arial: 'Arial, Helvetica, sans-serif',
  'Segoe UI': "'Segoe UI', Tahoma, Arial, sans-serif",
  Verdana: 'Verdana, Geneva, sans-serif',
  Georgia: "Georgia, 'Times New Roman', serif",
  'Times New Roman': "'Times New Roman', Times, serif",
};

export const COLORES_FORMATO_DEFAULT: Readonly<ColoresFormato> = {
  primario: '#0f2a4a',
  secundario: '#0284c7',
  texto: '#0f172a',
};

export const MARGENES_MM_DEFAULT: Readonly<MargenesFormatoMm> = { superior: 15, inferior: 15, izquierdo: 15, derecho: 15 };
export const MARGEN_MAXIMO_MM = 50;
export const LIMITES_TAMANO_FUENTE = { min: 8, max: 48 } as const;
export const LIMITES_PADDING = { min: 0, max: 48 } as const;
export const LIMITES_BORDE = { min: 0, max: 8 } as const;
export const LIMITES_FILAS_TABLA = { min: 1, max: 30 } as const;

/** Medidas en mm de la hoja vertical. */
export const DIMENSIONES_HOJA_MM: Readonly<Record<TamanoHojaFormato, { ancho: number; alto: number }>> = {
  CARTA: { ancho: 215.9, alto: 279.4 },
  A4: { ancho: 210, alto: 297 },
};

/** 96 px por pulgada: la hoja Carta mide 816 px de ancho en pantalla. */
export const PX_POR_MM = 96 / 25.4;

const ESTILO_BASE: EstiloBloqueFormato = {
  tamanoFuente: 11,
  alineacion: 'left',
  colorFondo: '',
  colorTexto: '',
  bordeAncho: 0,
  bordeColor: '#94a3b8',
  padding: 8,
};

const ESTILO_BASE_POR_TIPO: Readonly<Record<TipoBloqueFormato, EstiloBloqueFormato>> = {
  ENCABEZADO: { ...ESTILO_BASE, tamanoFuente: 11 },
  TEXTO: { ...ESTILO_BASE, tamanoFuente: 12 },
  DATOS_CLIENTE: ESTILO_BASE,
  TABLA_PARTIDAS: ESTILO_BASE,
  TOTALES: { ...ESTILO_BASE, alineacion: 'right' },
  NOTAS: ESTILO_BASE,
  FIRMAS: { ...ESTILO_BASE, alineacion: 'center' },
  SEPARADOR: { ...ESTILO_BASE, bordeAncho: 2, bordeColor: '', padding: 6 },
};

// ---------------------------------------------------------------------------
// Variables dinámicas
// ---------------------------------------------------------------------------

export type VariableFormato =
  | 'folio'
  | 'fechaEmision'
  | 'vigencia'
  | 'cliente'
  | 'rfc'
  | 'telefono'
  | 'correo'
  | 'responsableMuestreo'
  | 'ejecutiva'
  | 'subtotal'
  | 'iva'
  | 'total';

export interface DefinicionVariableFormato {
  clave: VariableFormato;
  /** Texto que se escribe en el formato, p. ej. `{{folio}}`. */
  token: string;
  etiqueta: string;
}

export const VARIABLES_FORMATO: ReadonlyArray<DefinicionVariableFormato> = [
  { clave: 'folio', token: '{{folio}}', etiqueta: 'Folio' },
  { clave: 'fechaEmision', token: '{{fechaEmision}}', etiqueta: 'Fecha de emisión' },
  { clave: 'vigencia', token: '{{vigencia}}', etiqueta: 'Vigencia' },
  { clave: 'cliente', token: '{{cliente}}', etiqueta: 'Cliente / Razón social' },
  { clave: 'rfc', token: '{{rfc}}', etiqueta: 'RFC' },
  { clave: 'telefono', token: '{{telefono}}', etiqueta: 'Teléfono' },
  { clave: 'correo', token: '{{correo}}', etiqueta: 'Correo' },
  { clave: 'responsableMuestreo', token: '{{responsableMuestreo}}', etiqueta: 'Responsable de muestreo' },
  { clave: 'ejecutiva', token: '{{ejecutiva}}', etiqueta: 'Ejecutiva comercial' },
  { clave: 'subtotal', token: '{{subtotal}}', etiqueta: 'Subtotal' },
  { clave: 'iva', token: '{{iva}}', etiqueta: 'IVA' },
  { clave: 'total', token: '{{total}}', etiqueta: 'Total' },
];

const CLAVES_VARIABLES = new Set<string>(VARIABLES_FORMATO.map((v) => v.clave));

export type ValoresVariablesFormato = Record<VariableFormato, string>;

/** Renglón de la Tabla de partidas, en el orden de las columnas del VEF-04. */
export interface PartidaFormato {
  clave: string;
  descripcion: string;
  puntos: string;
  precioUnitario: string;
  importe: string;
}

/** Nombres del bloque Firmas (sin imagen de firma, F2). Vacío = solo línea y rol. */
export interface FirmantesFormato {
  elaboro: string;
  /** Solo si la revisión ya está dictaminada como REVISADA. */
  reviso: string;
  /** Solo si la cotización ya está autorizada. */
  autorizo: string;
}

/**
 * - MUESTRA / COTIZACION: "Vista previa con datos" y su PDF.
 * - BLANCO: PDF exportado desde "Editar diseño": formato limpio para llenar a mano, sin `{{...}}`.
 */
export type OrigenDatosFormato = 'MUESTRA' | 'COTIZACION' | 'BLANCO';

/** Datos con los que se llena el formato en "Vista previa con datos" y en el PDF. */
export interface DatosFormato {
  origen: OrigenDatosFormato;
  variables: ValoresVariablesFormato;
  partidas: PartidaFormato[];
  /** Totales sin variable propia. */
  descuentoPorcentaje: string;
  montoDescuento: string;
  firmantes: FirmantesFormato;
  /** Notas de la cotización: se muestran debajo del texto del bloque Notas. */
  notas: string[];
}

const ETIQUETA_RESPONSABLE_DEFAULT = RESPONSABLE_MUESTREO_LABELS[DEFAULT_DATOS_OPERATIVOS.responsableMuestreo];

function sumarDiasIso(fechaIso: string, dias: number): string {
  const [anio, mes, dia] = fechaIso.split('-').map(Number);
  const fecha = new Date(anio, mes - 1, dia + dias);
  return `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}-${String(fecha.getDate()).padStart(2, '0')}`;
}

/** Datos de muestra (sin cotización elegida). Se calculan al llamar para que las fechas sean las de hoy. */
export function datosMuestraFormato(): DatosFormato {
  const hoy = obtenerFechaHoyIsoLocal();
  return {
    origen: 'MUESTRA',
    variables: {
      folio: 'COT-0000',
      fechaEmision: formatearFecha(hoy, undefined, ''),
      vigencia: formatearFecha(sumarDiasIso(hoy, 30), undefined, ''),
      cliente: 'Cliente de Muestra, S.A. de C.V.',
      rfc: 'XAXX010101000',
      telefono: '55 0000 0000',
      correo: 'contacto@example.com',
      responsableMuestreo: ETIQUETA_RESPONSABLE_DEFAULT,
      ejecutiva: 'Ejecutiva Comercial',
      subtotal: formatMoneyMXN(1000),
      iva: formatMoneyMXN(160),
      total: formatMoneyMXN(1160),
    },
    partidas: [
      {
        clave: 'MOD-000',
        descripcion: '[AGUA RESIDUAL] NOM-001-SEMARNAT-2021 — Análisis de muestra',
        puntos: '1',
        precioUnitario: formatMoneyMXN(1000),
        importe: formatMoneyMXN(1000),
      },
    ],
    descuentoPorcentaje: '0.00 %',
    montoDescuento: formatMoneyMXN(0),
    firmantes: { elaboro: 'Ejecutiva Comercial', reviso: '', autorizo: '' },
    notas: [],
  };
}

/** PDF desde "Editar diseño": todas las variables y totales en blanco, tabla con renglones vacíos. */
export function datosEnBlancoFormato(): DatosFormato {
  const variables = Object.fromEntries(VARIABLES_FORMATO.map((v) => [v.clave, ''])) as ValoresVariablesFormato;
  return {
    origen: 'BLANCO',
    variables,
    partidas: [],
    descuentoPorcentaje: '',
    montoDescuento: '',
    firmantes: { elaboro: '', reviso: '', autorizo: '' },
    notas: [],
  };
}

function aNumero(valor: unknown): number {
  const n = typeof valor === 'number' ? valor : Number.parseFloat(String(valor ?? ''));
  return Number.isFinite(n) ? n : 0;
}

function textoLimpio(valor: unknown): string {
  return typeof valor === 'string' ? valor.trim() : '';
}

function nombreUsuario(usuario: UsuarioSesionCotizacion | null | undefined): string {
  return `${textoLimpio(usuario?.nombre)} ${textoLimpio(usuario?.apellido)}`.trim() || textoLimpio(usuario?.email);
}

/** La respuesta de `/api/cotizaciones` también trae la revisión (Revisó). */
type CotizacionConRevision = CotizacionRecord & {
  supervisadaPor?: UsuarioSesionCotizacion | null;
  estatusSupervision?: string | null;
};

/**
 * Datos de una cotización real (`listarCotizacionesPaginado`). Mismo criterio que la carga en Google
 * Sheets: una partida con el modelo; precio unitario = subtotal / puntos (o el precio base del modelo).
 * - Responsable de muestreo: el mismo dato que pinta el PDF VEF-04 (datos operativos de la cotización
 *   o, si no hay, el valor por defecto "Personal de ICAYS").
 * - Firmas: Elaboró = ejecutiva; Revisó solo con la revisión REVISADA (`estatusSupervision` APROBADA)
 *   y Autorizó solo con la cotización autorizada (`estatus` APROBADA), igual que el VEF-04.
 */
export function datosFormatoDeCotizacion(cotizacion: CotizacionConRevision): DatosFormato {
  const cliente = cotizacion.cliente ?? null;
  const modelo = cotizacion.modelo ?? null;
  const ejecutiva = cotizacion.ejecutiva ?? null;

  const subtotal = aNumero(cotizacion.subtotal);
  const puntos = Math.max(0, Math.trunc(aNumero(cotizacion.puntosMuestreo)));
  const descuentoPct = aNumero(cotizacion.descuentoPorcentaje);
  const precioUnitario = puntos > 0 && subtotal > 0 ? subtotal / puntos : aNumero(modelo?.precioBase);

  const nombreEjecutiva = nombreUsuario(ejecutiva);
  const responsable = obtenerMetaVEF04(cotizacion.id, cotizacion.folio)?.datosOperativos?.responsableMuestreo;
  const revisada = textoLimpio(cotizacion.estatusSupervision).toUpperCase() === 'APROBADA';
  const autorizada = textoLimpio(cotizacion.estatus).toUpperCase() === 'APROBADA';
  const notas = (cotizacion.notas ?? [])
    .map((nota, indice) => ({ texto: textoLimpio(nota?.descripcion), orden: nota?.orden ?? indice + 1 }))
    .filter((nota) => nota.texto)
    .sort((a, b) => a.orden - b.orden)
    .map((nota) => nota.texto);

  const partidas: PartidaFormato[] = [];
  if (modelo) {
    const matriz = textoLimpio(modelo.matriz);
    const norma = textoLimpio(modelo.norma);
    const descripcionModelo = textoLimpio(modelo.descripcion);
    const encabezado = [matriz ? `[${matriz}]` : '', norma].filter(Boolean).join(' ');
    partidas.push({
      clave: textoLimpio(modelo.folioModelo) || textoLimpio(modelo.folio_modelo),
      descripcion: [encabezado, descripcionModelo].filter(Boolean).join(' — '),
      puntos: puntos > 0 ? String(puntos) : '',
      precioUnitario: formatMoneyMXN(precioUnitario),
      importe: formatMoneyMXN(subtotal),
    });
  }

  return {
    origen: 'COTIZACION',
    variables: {
      folio: textoLimpio(cotizacion.folio),
      fechaEmision: formatearFecha(cotizacion.fechaEmision, undefined, ''),
      vigencia: formatearFecha(cotizacion.fechaVigencia, undefined, ''),
      cliente: textoLimpio(cliente?.razonSocial) || textoLimpio(cliente?.razon_social),
      rfc: textoLimpio(cliente?.rfc),
      telefono: textoLimpio(cliente?.telefono) || textoLimpio(cliente?.telefonoContacto),
      correo: textoLimpio(cliente?.correo) || textoLimpio(cliente?.email),
      responsableMuestreo: (responsable && RESPONSABLE_MUESTREO_LABELS[responsable]) || ETIQUETA_RESPONSABLE_DEFAULT,
      ejecutiva: nombreEjecutiva,
      subtotal: formatMoneyMXN(subtotal),
      iva: formatMoneyMXN(cotizacion.iva),
      total: formatMoneyMXN(cotizacion.montoTotal),
    },
    partidas,
    descuentoPorcentaje: `${descuentoPct.toFixed(2)} %`,
    montoDescuento: formatMoneyMXN((subtotal * descuentoPct) / 100),
    firmantes: {
      elaboro: nombreEjecutiva,
      reviso: revisada ? nombreUsuario(cotizacion.supervisadaPor) : '',
      autorizo: autorizada ? nombreUsuario(cotizacion.autorizadaPor ?? cotizacion.autorizadoPor) : '',
    },
    notas,
  };
}

const PATRON_VARIABLE = /\{\{\s*([A-Za-z]+)\s*\}\}/g;

/**
 * Sustituye `{{folio}}`, `{{cliente}}`, etc. por sus valores. Sin valores (modo "Editar diseño") el
 * texto queda igual. Las variables desconocidas se dejan tal cual, salvo con `quitarDesconocidas`
 * (formato en blanco), donde no debe quedar ningún `{{...}}`.
 */
export function sustituirVariables(
  texto: string | null | undefined,
  valores: ValoresVariablesFormato | null,
  quitarDesconocidas = false,
): string {
  const base = texto ?? '';
  if (!valores) return base;
  return base.replace(PATRON_VARIABLE, (coincidencia, clave: string) => {
    if (CLAVES_VARIABLES.has(clave)) return valores[clave as VariableFormato];
    return quitarDesconocidas ? '' : coincidencia;
  });
}

/** Sustitución de variables según los datos de la hoja (null = "Editar diseño", con los tokens). */
export function sustituirVariablesFormato(texto: string | null | undefined, datos: DatosFormato | null): string {
  return sustituirVariables(texto, datos?.variables ?? null, datos?.origen === 'BLANCO');
}

/** Origen del valor de un campo (Encabezado, Datos del cliente y Totales) según su etiqueta. */
export type OrigenCampoFormato =
  | { tipo: 'VARIABLE'; clave: VariableFormato }
  | { tipo: 'DESCUENTO_PORCENTAJE' }
  | { tipo: 'MONTO_DESCUENTO' }
  | { tipo: 'NINGUNO' };

function normalizarEtiqueta(etiqueta: string): string {
  return etiqueta
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/** Relaciona la etiqueta de un campo con su dato. Las etiquetas sin dato quedan como renglón en blanco. */
export function origenDeCampo(etiqueta: string): OrigenCampoFormato {
  const e = normalizarEtiqueta(etiqueta);
  if (e.includes('monto descuento')) return { tipo: 'MONTO_DESCUENTO' };
  if (e.includes('descuento')) return { tipo: 'DESCUENTO_PORCENTAJE' };
  if (e.includes('folio')) return { tipo: 'VARIABLE', clave: 'folio' };
  if (e.includes('emision')) return { tipo: 'VARIABLE', clave: 'fechaEmision' };
  if (e.includes('vigencia')) return { tipo: 'VARIABLE', clave: 'vigencia' };
  if (e.includes('razon social') || e.startsWith('cliente')) return { tipo: 'VARIABLE', clave: 'cliente' };
  if (e.includes('rfc')) return { tipo: 'VARIABLE', clave: 'rfc' };
  if (e.includes('telefono')) return { tipo: 'VARIABLE', clave: 'telefono' };
  if (e.includes('correo')) return { tipo: 'VARIABLE', clave: 'correo' };
  if (e.includes('responsable')) return { tipo: 'VARIABLE', clave: 'responsableMuestreo' };
  if (e.includes('ejecutiva')) return { tipo: 'VARIABLE', clave: 'ejecutiva' };
  if (e.includes('subtotal')) return { tipo: 'VARIABLE', clave: 'subtotal' };
  if (e.includes('iva')) return { tipo: 'VARIABLE', clave: 'iva' };
  if (e.includes('total')) return { tipo: 'VARIABLE', clave: 'total' };
  return { tipo: 'NINGUNO' };
}

/**
 * Valor que se pinta junto a la etiqueta de un campo: con datos, el valor (vacío en el formato en
 * blanco); sin datos ("Editar diseño"), el token de la variable (`{{folio}}`) o vacío.
 */
export function valorDeCampo(etiqueta: string, datos: DatosFormato | null): string {
  const origen = origenDeCampo(etiqueta);
  if (origen.tipo === 'VARIABLE') {
    return datos ? datos.variables[origen.clave] : `{{${origen.clave}}}`;
  }
  if (!datos) return '';
  if (origen.tipo === 'DESCUENTO_PORCENTAJE') return datos.descuentoPorcentaje;
  if (origen.tipo === 'MONTO_DESCUENTO') return datos.montoDescuento;
  return '';
}

export type RolFirmanteFormato = 'ELABORO' | 'REVISO' | 'AUTORIZO';

/** Rol de un firmante según su etiqueta ("Revisó y Autorizó" cuenta como Autorizó, como en el VEF-04). */
export function rolDeFirmante(etiqueta: string): RolFirmanteFormato | null {
  const e = normalizarEtiqueta(etiqueta);
  if (e.includes('elabor')) return 'ELABORO';
  if (e.includes('autoriz')) return 'AUTORIZO';
  if (e.includes('revis')) return 'REVISO';
  return null;
}

/** Nombre que va bajo la línea de firma; vacío en "Editar diseño", en el formato en blanco o sin dictamen. */
export function nombreDeFirmante(etiqueta: string, datos: DatosFormato | null): string {
  if (!datos) return '';
  switch (rolDeFirmante(etiqueta)) {
    case 'ELABORO':
      return datos.firmantes.elaboro;
    case 'REVISO':
      return datos.firmantes.reviso;
    case 'AUTORIZO':
      return datos.firmantes.autorizo;
    default:
      return '';
  }
}

/** Valores de una fila de la Tabla de partidas, en el orden de las columnas (las extra van vacías). */
export function valoresPartida(partida: PartidaFormato | undefined, totalColumnas: number): string[] {
  const base = partida
    ? [partida.clave, partida.descripcion, partida.puntos, partida.precioUnitario, partida.importe]
    : [];
  return Array.from({ length: totalColumnas }, (_, i) => base[i] ?? '');
}

// ---------------------------------------------------------------------------
// Normalización del esquema (el JSON guardado puede venir incompleto)
// ---------------------------------------------------------------------------

const PATRON_COLOR = /^#[0-9a-fA-F]{6}$/;

function esObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

function colorValido(valor: unknown, porDefecto: string): string {
  return typeof valor === 'string' && PATRON_COLOR.test(valor.trim()) ? valor.trim().toLowerCase() : porDefecto;
}

/** Color opcional: `#rrggbb` o vacío. */
function colorOpcional(valor: unknown, porDefecto: string): string {
  if (valor === '') return '';
  return colorValido(valor, porDefecto);
}

function numeroEnRango(valor: unknown, min: number, max: number, porDefecto: number): number {
  const n = typeof valor === 'number' ? valor : Number.parseFloat(String(valor ?? ''));
  if (!Number.isFinite(n)) return porDefecto;
  return Math.min(max, Math.max(min, Math.round(n * 10) / 10));
}

function listaDeTextos(valor: unknown): string[] | undefined {
  if (!Array.isArray(valor)) return undefined;
  return valor.filter((v): v is string => typeof v === 'string').map((v) => v.trim()).filter(Boolean);
}

/** `crypto.randomUUID` solo existe en contexto seguro (https o localhost); fuera de él se usa un respaldo. */
export function generarIdBloque(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `b-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function normalizarEstilo(raw: unknown): Partial<EstiloBloqueFormato> | undefined {
  if (!esObjeto(raw)) return undefined;
  const estilo: Partial<EstiloBloqueFormato> = {};
  if (raw.tamanoFuente !== undefined) {
    estilo.tamanoFuente = numeroEnRango(raw.tamanoFuente, LIMITES_TAMANO_FUENTE.min, LIMITES_TAMANO_FUENTE.max, ESTILO_BASE.tamanoFuente);
  }
  if (raw.alineacion === 'left' || raw.alineacion === 'center' || raw.alineacion === 'right') {
    estilo.alineacion = raw.alineacion;
  }
  if (raw.colorFondo !== undefined) estilo.colorFondo = colorOpcional(raw.colorFondo, '');
  if (raw.colorTexto !== undefined) estilo.colorTexto = colorOpcional(raw.colorTexto, '');
  if (raw.bordeAncho !== undefined) {
    estilo.bordeAncho = numeroEnRango(raw.bordeAncho, LIMITES_BORDE.min, LIMITES_BORDE.max, 0);
  }
  if (raw.bordeColor !== undefined) estilo.bordeColor = colorOpcional(raw.bordeColor, '');
  if (raw.padding !== undefined) {
    estilo.padding = numeroEnRango(raw.padding, LIMITES_PADDING.min, LIMITES_PADDING.max, ESTILO_BASE.padding);
  }
  return Object.keys(estilo).length > 0 ? estilo : undefined;
}

function normalizarBloque(raw: unknown): BloqueFormato | null {
  if (!esObjeto(raw)) return null;
  const tipo = raw.tipo;
  if (typeof tipo !== 'string' || !TIPOS_BLOQUE_FORMATO.includes(tipo as TipoBloqueFormato)) return null;

  const bloque: BloqueFormato = {
    id: typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : generarIdBloque(),
    tipo: tipo as TipoBloqueFormato,
  };
  if (typeof raw.titulo === 'string') bloque.titulo = raw.titulo;
  if (typeof raw.texto === 'string') bloque.texto = raw.texto;
  if (typeof raw.claveSgc === 'string') bloque.claveSgc = raw.claveSgc;
  const campos = listaDeTextos(raw.campos);
  if (campos) bloque.campos = campos;
  const columnas = listaDeTextos(raw.columnas);
  if (columnas) bloque.columnas = columnas;
  if (raw.filas !== undefined) {
    bloque.filas = Math.round(
      numeroEnRango(raw.filas, LIMITES_FILAS_TABLA.min, LIMITES_FILAS_TABLA.max, FILAS_PARTIDAS_DEFAULT),
    );
  }
  const conceptos = listaDeTextos(raw.conceptos);
  if (conceptos) bloque.conceptos = conceptos;
  const firmantes = listaDeTextos(raw.firmantes);
  if (firmantes) bloque.firmantes = firmantes;
  if (typeof raw.mostrarLogo === 'boolean') bloque.mostrarLogo = raw.mostrarLogo;
  if (typeof raw.mostrarSello === 'boolean') bloque.mostrarSello = raw.mostrarSello;
  const estilo = normalizarEstilo(raw.estilo);
  if (estilo) bloque.estilo = estilo;
  return bloque;
}

/** Hoja Carta vertical, márgenes de 15 mm, Arial y los colores institucionales. */
export function paginaFormatoDefault(): PaginaFormato {
  return {
    tamano: 'CARTA',
    orientacion: 'VERTICAL',
    margenesMm: { ...MARGENES_MM_DEFAULT },
    fuente: FUENTE_FORMATO_DEFAULT,
    colores: { ...COLORES_FORMATO_DEFAULT },
  };
}

/** Esquema de un formato nuevo: hoja en blanco, sin bloques. */
export function esquemaFormatoVacio(): EsquemaFormato {
  return { version: 1, pagina: paginaFormatoDefault(), bloques: [] };
}

/** Completa y valida un esquema leído del servidor (colores `#rrggbb`, rangos, tipografías permitidas). */
export function normalizarEsquemaFormato(raw: unknown): EsquemaFormato {
  const base = paginaFormatoDefault();
  const obj = esObjeto(raw) ? raw : {};
  const pagina = esObjeto(obj.pagina) ? obj.pagina : {};
  const margenes = esObjeto(pagina.margenesMm) ? pagina.margenesMm : {};
  const colores = esObjeto(pagina.colores) ? pagina.colores : {};

  const ids = new Set<string>();
  const bloques = (Array.isArray(obj.bloques) ? obj.bloques : [])
    .map(normalizarBloque)
    .filter((b): b is BloqueFormato => b !== null)
    .map((b) => {
      const bloque = ids.has(b.id) ? { ...b, id: generarIdBloque() } : b;
      ids.add(bloque.id);
      return bloque;
    });

  return {
    version: typeof obj.version === 'number' && Number.isFinite(obj.version) ? obj.version : 1,
    pagina: {
      tamano: pagina.tamano === 'A4' ? 'A4' : 'CARTA',
      orientacion: pagina.orientacion === 'HORIZONTAL' ? 'HORIZONTAL' : 'VERTICAL',
      margenesMm: {
        superior: numeroEnRango(margenes.superior, 0, MARGEN_MAXIMO_MM, base.margenesMm.superior),
        inferior: numeroEnRango(margenes.inferior, 0, MARGEN_MAXIMO_MM, base.margenesMm.inferior),
        izquierdo: numeroEnRango(margenes.izquierdo, 0, MARGEN_MAXIMO_MM, base.margenesMm.izquierdo),
        derecho: numeroEnRango(margenes.derecho, 0, MARGEN_MAXIMO_MM, base.margenesMm.derecho),
      },
      fuente:
        typeof pagina.fuente === 'string' && FUENTES_FORMATO.includes(pagina.fuente) ? pagina.fuente : base.fuente,
      colores: {
        primario: colorValido(colores.primario, base.colores.primario),
        secundario: colorValido(colores.secundario, base.colores.secundario),
        texto: colorValido(colores.texto, base.colores.texto),
      },
    },
    bloques,
  };
}

/** Lee `esquemaJson`; si falta o no es JSON válido devuelve la hoja en blanco. */
export function parsearEsquemaFormato(esquemaJson: string | null | undefined): EsquemaFormato {
  if (!esquemaJson || !esquemaJson.trim()) return esquemaFormatoVacio();
  try {
    return normalizarEsquemaFormato(JSON.parse(esquemaJson));
  } catch {
    return esquemaFormatoVacio();
  }
}

/** Texto estable del esquema para detectar cambios sin guardar. */
export function serializarEsquemaFormato(esquema: EsquemaFormato): string {
  return JSON.stringify(esquema);
}

// ---------------------------------------------------------------------------
// Bloques
// ---------------------------------------------------------------------------

/** Listas iniciales de cada bloque (mismas etiquetas que el VEF-04 sembrado). */
export const CAMPOS_ENCABEZADO_DEFAULT: ReadonlyArray<string> = ['Folio', 'Fecha de emisión', 'Vigencia'];
export const CAMPOS_DATOS_CLIENTE_DEFAULT: ReadonlyArray<string> = [
  'Cliente / Razón social',
  'RFC',
  'Teléfono',
  'Correo',
  'Responsable de muestreo',
  'Ejecutiva comercial',
];
export const COLUMNAS_PARTIDAS_DEFAULT: ReadonlyArray<string> = [
  'Clave',
  'Descripción del Análisis / Servicio',
  'Puntos',
  'Precio Unitario',
  'Importe',
];
export const FILAS_PARTIDAS_DEFAULT = 6;
export const CONCEPTOS_TOTALES_DEFAULT: ReadonlyArray<string> = [
  'Subtotal',
  'Descuento (%)',
  'Monto Descuento',
  'IVA (16%)',
  'TOTAL MXN',
];
export const FIRMANTES_DEFAULT: ReadonlyArray<string> = ['Elaboró', 'Revisó', 'Autorizó'];

export interface OpcionesNuevoBloque {
  /** Clave SGC que lleva un Encabezado nuevo (normalmente el código de la plantilla). */
  claveSgc?: string;
}

/** Bloque nuevo con el contenido inicial de cada tipo (mismas etiquetas que el VEF-04). */
export function crearBloqueFormato(tipo: TipoBloqueFormato, opciones: OpcionesNuevoBloque = {}): BloqueFormato {
  const id = generarIdBloque();
  switch (tipo) {
    case 'ENCABEZADO':
      return {
        id,
        tipo,
        titulo: 'ICAYS · LABORATORIO DE ENSAYOS',
        claveSgc: opciones.claveSgc ?? '',
        campos: [...CAMPOS_ENCABEZADO_DEFAULT],
        mostrarLogo: true,
        mostrarSello: true,
      };
    case 'TEXTO':
      return { id, tipo, texto: 'Escribe aquí el texto. Puedes usar variables como {{cliente}} o {{folio}}.' };
    case 'DATOS_CLIENTE':
      return {
        id,
        tipo,
        titulo: 'Datos del Cliente',
        campos: [...CAMPOS_DATOS_CLIENTE_DEFAULT],
      };
    case 'TABLA_PARTIDAS':
      return { id, tipo, columnas: [...COLUMNAS_PARTIDAS_DEFAULT], filas: FILAS_PARTIDAS_DEFAULT };
    case 'TOTALES':
      return { id, tipo, conceptos: [...CONCEPTOS_TOTALES_DEFAULT] };
    case 'NOTAS':
      return { id, tipo, titulo: 'Notas', texto: '' };
    case 'FIRMAS':
      return { id, tipo, firmantes: [...FIRMANTES_DEFAULT] };
    case 'SEPARADOR':
    default:
      return { id, tipo: 'SEPARADOR' };
  }
}

/** Copia del bloque con id nuevo (para "Duplicar"). */
export function duplicarBloqueFormato(bloque: BloqueFormato): BloqueFormato {
  return {
    ...bloque,
    id: generarIdBloque(),
    ...(bloque.campos ? { campos: [...bloque.campos] } : {}),
    ...(bloque.columnas ? { columnas: [...bloque.columnas] } : {}),
    ...(bloque.conceptos ? { conceptos: [...bloque.conceptos] } : {}),
    ...(bloque.firmantes ? { firmantes: [...bloque.firmantes] } : {}),
    ...(bloque.estilo ? { estilo: { ...bloque.estilo } } : {}),
  };
}

/** Mueve el bloque `desde` a la posición `hacia` (índice de inserción en la lista original, 0…length). */
export function moverBloqueFormato(bloques: BloqueFormato[], desde: number, hacia: number): BloqueFormato[] {
  if (desde < 0 || desde >= bloques.length) return bloques;
  const destino = Math.max(0, Math.min(bloques.length, hacia));
  if (destino === desde || destino === desde + 1) return bloques;
  const copia = [...bloques];
  const [bloque] = copia.splice(desde, 1);
  copia.splice(destino > desde ? destino - 1 : destino, 0, bloque);
  return copia;
}

/** Estilo completo del bloque (lo guardado + los valores por defecto de su tipo). */
export function estiloDeBloque(bloque: BloqueFormato): EstiloBloqueFormato {
  return { ...ESTILO_BASE_POR_TIPO[bloque.tipo], ...(bloque.estilo ?? {}) };
}

/** Bloques que tienen texto libre editable. */
export function bloqueTieneTexto(tipo: TipoBloqueFormato): boolean {
  return tipo === 'TEXTO' || tipo === 'NOTAS';
}

/** Bloques que muestran título (el Separador no). */
export function bloqueTieneTitulo(tipo: TipoBloqueFormato): boolean {
  return tipo !== 'SEPARADOR';
}

// ---------------------------------------------------------------------------
// Hoja
// ---------------------------------------------------------------------------

export function pilaFuenteFormato(fuente: string): string {
  return PILA_FUENTE[fuente] ?? PILA_FUENTE[FUENTE_FORMATO_DEFAULT];
}

/** Medidas de la hoja en mm según tamaño y orientación. */
export function dimensionesHojaMm(pagina: PaginaFormato): { ancho: number; alto: number } {
  const { ancho, alto } = DIMENSIONES_HOJA_MM[pagina.tamano];
  return pagina.orientacion === 'HORIZONTAL' ? { ancho: alto, alto: ancho } : { ancho, alto };
}

export function mmAPx(mm: number): number {
  return mm * PX_POR_MM;
}

/** Alto útil de una hoja (sin márgenes superior e inferior), en px de pantalla. */
export function altoUtilHojaPx(pagina: PaginaFormato): number {
  const { alto } = dimensionesHojaMm(pagina);
  return mmAPx(Math.max(10, alto - pagina.margenesMm.superior - pagina.margenesMm.inferior));
}

// ---------------------------------------------------------------------------
// Saltos de página por bloques (lienzo y PDF usan el mismo cálculo)
// ---------------------------------------------------------------------------

/** Posición vertical de un bloque dentro del contenido de la hoja, en px. */
export interface CajaBloquePaginacion {
  inicio: number;
  fin: number;
  /** Borde inferior de cada renglón de tabla; solo se mide si el bloque no cabe en una hoja. */
  cortesRenglon: number[];
}

/** Trozo del contenido (px) que va en una hoja del PDF. */
export interface SegmentoPaginaFormato {
  inicio: number;
  fin: number;
}

/** Diferencias menores (redondeo de píxeles) no mandan un bloque a la hoja siguiente. */
const TOLERANCIA_PAGINACION_PX = 0.5;

/**
 * Reparte el contenido en hojas sin partir bloques: el bloque que no cabe en lo que resta de la hoja
 * pasa completo a la siguiente. Solo un bloque más alto que una hoja entera se parte, y si es una
 * tabla se corta entre renglones, nunca a la mitad de uno.
 */
export function calcularSegmentosPaginaFormato(
  cajas: CajaBloquePaginacion[],
  altoTotal: number,
  altoUtil: number,
): SegmentoPaginaFormato[] {
  const segmentos: SegmentoPaginaFormato[] = [];
  if (altoUtil <= 0) return [{ inicio: 0, fin: altoTotal }];

  let inicio = 0;
  while (altoTotal - inicio > altoUtil + TOLERANCIA_PAGINACION_PX) {
    const limite = inicio + altoUtil + TOLERANCIA_PAGINACION_PX;
    // Sin ningún corte posible (bloque sin renglones más alto que una hoja) se corta al alto de la hoja
    let fin = inicio + altoUtil;
    let siguiente = fin;
    let hayCorte = false;

    for (let i = 0; i < cajas.length; i += 1) {
      const caja = cajas[i];
      // Corte entre bloques: la hoja termina con este bloque y la siguiente empieza con el que sigue
      if (caja.fin > inicio && caja.fin <= limite && (!hayCorte || caja.fin > fin)) {
        fin = caja.fin;
        siguiente = i + 1 < cajas.length ? Math.max(caja.fin, cajas[i + 1].inicio) : caja.fin;
        hayCorte = true;
      }
      // Bloque más alto que una hoja: se corta entre renglones
      if (caja.fin - caja.inicio > altoUtil + TOLERANCIA_PAGINACION_PX) {
        for (const renglon of caja.cortesRenglon) {
          if (renglon > inicio && renglon <= limite && (!hayCorte || renglon > fin)) {
            fin = renglon;
            siguiente = renglon;
            hayCorte = true;
          }
        }
      }
    }

    segmentos.push({ inicio, fin });
    inicio = siguiente;
  }

  // La última hoja solo se agrega si todavía queda algún bloque por pintar
  if (segmentos.length === 0 || cajas.some((caja) => caja.fin > inicio + TOLERANCIA_PAGINACION_PX)) {
    segmentos.push({ inicio, fin: Math.max(inicio, altoTotal) });
  }
  return segmentos;
}

/**
 * Mide los bloques (hijos directos de `.fd-hoja-contenido`) en px sin zoom: si el lienzo está escalado
 * con `transform`, las medidas se dividen entre la escala.
 */
export function medirCajasBloquesFormato(
  contenido: HTMLElement,
  altoUtil: number,
): { cajas: CajaBloquePaginacion[]; altoTotal: number } {
  const caja = contenido.getBoundingClientRect();
  const escala = contenido.offsetWidth > 0 && caja.width > 0 ? caja.width / contenido.offsetWidth : 1;
  const local = (y: number) => (y - caja.top) / escala;

  const cajas = Array.from(contenido.children).map((hijo) => {
    const r = hijo.getBoundingClientRect();
    const inicio = local(r.top);
    const fin = local(r.bottom);
    const cortesRenglon =
      fin - inicio > altoUtil + TOLERANCIA_PAGINACION_PX
        ? Array.from(hijo.querySelectorAll('tbody tr')).map((renglon) => local(renglon.getBoundingClientRect().bottom))
        : [];
    return { inicio, fin, cortesRenglon };
  });
  return { cajas, altoTotal: caja.height / escala };
}

/** Hojas en que se reparte el contenido ya pintado (`.fd-hoja-contenido`). */
export function medirSegmentosPaginaFormato(contenido: HTMLElement, altoUtil: number): SegmentoPaginaFormato[] {
  const { cajas, altoTotal } = medirCajasBloquesFormato(contenido, altoUtil);
  return calcularSegmentosPaginaFormato(cajas, altoTotal, altoUtil);
}

// ---------------------------------------------------------------------------
// Zoom del lienzo
// ---------------------------------------------------------------------------

export type ZoomLienzoFormato = number | 'AJUSTAR';

export const NIVELES_ZOOM_LIENZO: ReadonlyArray<number> = [0.5, 0.75, 1, 1.25, 1.5];
const ZOOM_MINIMO = 0.25;
const ZOOM_MAXIMO = 2;

/** Zoom para que la hoja quepa a lo ancho del lienzo (sin el relleno del lienzo). */
export function zoomAjustadoAlAncho(anchoDisponiblePx: number, anchoHojaPx: number): number {
  if (anchoDisponiblePx <= 0 || anchoHojaPx <= 0) return 1;
  const zoom = Math.floor((anchoDisponiblePx / anchoHojaPx) * 100) / 100;
  return Math.min(ZOOM_MAXIMO, Math.max(ZOOM_MINIMO, zoom));
}

/** Siguiente nivel de la lista hacia arriba (+1) o hacia abajo (-1); null si ya no hay. */
export function siguienteNivelZoom(actual: number, direccion: 1 | -1): number | null {
  const candidatos =
    direccion > 0
      ? NIVELES_ZOOM_LIENZO.filter((nivel) => nivel > actual + 0.001)
      : NIVELES_ZOOM_LIENZO.filter((nivel) => nivel < actual - 0.001);
  if (candidatos.length === 0) return null;
  return direccion > 0 ? candidatos[0] : candidatos[candidatos.length - 1];
}

export function etiquetaZoom(zoom: number): string {
  return `${Math.round(zoom * 100)} %`;
}

// ---------------------------------------------------------------------------
// Presentación
// ---------------------------------------------------------------------------

export function etiquetaPlantillaFormato(plantilla: Pick<FormatoPlantillaItem, 'codigo' | 'nombre'>): string {
  return plantilla.nombre ? `${plantilla.codigo} — ${plantilla.nombre}` : plantilla.codigo;
}

/** Fecha y hora del backend (`LocalDateTime`) en es-MX. */
export function formatearFechaHoraFormato(valor: string | null | undefined): string {
  return formatearFechaHora(valor, '');
}

/** Nombre del PDF: `VEF-04_Rev3_COT-0007.pdf` (sin caracteres raros). */
export function nombreArchivoPdfFormato(codigo: string | null | undefined, revision: number | null, folio?: string | null): string {
  const limpiar = (valor: string) => valor.trim().replace(/[^A-Za-z0-9_-]/g, '_');
  const partes = [codigo && codigo.trim() ? limpiar(codigo) : 'Formato'];
  if (revision && revision > 0) partes.push(`Rev${revision}`);
  if (folio && folio.trim()) partes.push(limpiar(folio));
  return `${partes.join('_')}.pdf`;
}

const PATRON_CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Validación básica del destinatario; el backend vuelve a validar. */
export function validarCorreoDestino(valor: string): string | null {
  const limpio = valor.trim();
  if (!limpio) return 'Captura el correo del destinatario.';
  if (!PATRON_CORREO.test(limpio)) return 'El correo del destinatario no es válido.';
  return null;
}

// ---------------------------------------------------------------------------
// API
// ---------------------------------------------------------------------------

const ESTATUS_VALIDOS: ReadonlyArray<EstatusFormatoPlantilla> = ['BORRADOR', 'APROBADO', 'RECHAZADO'];

function estatusDe(valor: unknown): EstatusFormatoPlantilla {
  const texto = typeof valor === 'string' ? valor.trim().toUpperCase() : '';
  return ESTATUS_VALIDOS.includes(texto as EstatusFormatoPlantilla) ? (texto as EstatusFormatoPlantilla) : 'BORRADOR';
}

function textoONull(valor: unknown): string | null {
  if (valor === null || valor === undefined) return null;
  const texto = String(valor).trim();
  return texto ? texto : null;
}

function normalizarPlantilla(raw: Record<string, unknown> | null): FormatoPlantillaItem {
  const r = raw ?? {};
  return {
    id: String(r.id ?? ''),
    codigo: String(r.codigo ?? '').trim(),
    nombre: String(r.nombre ?? '').trim(),
    descripcion: textoONull(r.descripcion),
    revisionActual: Math.max(0, Math.trunc(aNumero(r.revisionActual))),
    estatus: estatusDe(r.estatus),
    esquemaJson: typeof r.esquemaJson === 'string' ? r.esquemaJson : null,
    creadoPorId: textoONull(r.creadoPorId),
    creadoPorNombre: textoONull(r.creadoPorNombre),
    revisadoPorId: textoONull(r.revisadoPorId),
    revisadoPorNombre: textoONull(r.revisadoPorNombre),
    revisadoEn: textoONull(r.revisadoEn),
    createdAt: textoONull(r.createdAt),
    updatedAt: textoONull(r.updatedAt),
  };
}

function normalizarRevision(raw: Record<string, unknown> | null): FormatoRevisionItem {
  const r = raw ?? {};
  return {
    id: String(r.id ?? ''),
    plantillaId: textoONull(r.plantillaId),
    numeroRevision: Math.max(0, Math.trunc(aNumero(r.numeroRevision))),
    motivoCambio: String(r.motivoCambio ?? '').trim(),
    esquemaJson: typeof r.esquemaJson === 'string' ? r.esquemaJson : null,
    estatusRevision: estatusDe(r.estatusRevision),
    elaboradoPorId: textoONull(r.elaboradoPorId),
    elaboradoPorNombre: textoONull(r.elaboradoPorNombre),
    revisadoPorId: textoONull(r.revisadoPorId),
    revisadoPorNombre: textoONull(r.revisadoPorNombre),
    comentarioRevision: textoONull(r.comentarioRevision),
    createdAt: textoONull(r.createdAt),
    revisadoEn: textoONull(r.revisadoEn),
  };
}

function urlPlantilla(id: string): string {
  return `${API_FORMATOS_DISENO_URL}/${encodeURIComponent(id)}`;
}

/** `GET /api/crm/formatos-diseno` (plantillas activas, sin esquema). */
export async function listarFormatosDiseno(signal?: AbortSignal): Promise<FormatoPlantillaItem[]> {
  const data = await solicitarApi<Record<string, unknown>[]>(API_FORMATOS_DISENO_URL, {
    signal,
    mensajeError: 'No se pudieron cargar las plantillas de formatos',
    mensaje404: MENSAJE_NO_DISPONIBLE,
  });
  return (Array.isArray(data) ? data : []).map(normalizarPlantilla).filter((p) => p.id);
}

/** `GET /api/crm/formatos-diseno/{id}` (con `esquemaJson`). */
export async function obtenerFormatoDiseno(id: string, signal?: AbortSignal): Promise<FormatoPlantillaItem> {
  const data = await solicitarApi<Record<string, unknown>>(urlPlantilla(id), {
    signal,
    mensajeError: 'No se pudo cargar la plantilla',
    mensaje404: MENSAJE_NO_DISPONIBLE,
  });
  return normalizarPlantilla(data);
}

/** `GET /api/crm/formatos-diseno/{id}/revisiones` (de la más reciente a la más antigua). */
export async function listarRevisionesFormato(id: string, signal?: AbortSignal): Promise<FormatoRevisionItem[]> {
  const data = await solicitarApi<Record<string, unknown>[]>(`${urlPlantilla(id)}/revisiones`, {
    signal,
    mensajeError: 'No se pudo cargar el historial de revisiones',
    mensaje404: MENSAJE_NO_DISPONIBLE,
  });
  return (Array.isArray(data) ? data : []).map(normalizarRevision);
}

function cuerpoGuardar(payload: GuardarFormatoDisenoPayload): Record<string, unknown> {
  return {
    ...(payload.codigo !== undefined ? { codigo: payload.codigo.trim() } : {}),
    ...(payload.nombre !== undefined ? { nombre: payload.nombre.trim() } : {}),
    ...(payload.descripcion !== undefined ? { descripcion: payload.descripcion?.trim() || null } : {}),
    motivoCambio: payload.motivoCambio.trim(),
    esquemaJson: serializarEsquemaFormato(payload.esquema),
  };
}

/** `POST /api/crm/formatos-diseno`: crea la plantilla con su Rev. 1 en BORRADOR. */
export async function crearFormatoDiseno(payload: GuardarFormatoDisenoPayload): Promise<FormatoPlantillaItem> {
  const data = await solicitarApi<Record<string, unknown>>(API_FORMATOS_DISENO_URL, {
    method: 'POST',
    body: cuerpoGuardar(payload),
    mensajeError: 'No se pudo crear el formato',
    mensaje404: MENSAJE_NO_DISPONIBLE,
  });
  return normalizarPlantilla(data);
}

/** `PUT /api/crm/formatos-diseno/{id}`: guarda el diseño como nueva Rev. en BORRADOR. */
export async function guardarNuevaRevisionFormato(id: string, payload: GuardarFormatoDisenoPayload): Promise<FormatoPlantillaItem> {
  const data = await solicitarApi<Record<string, unknown>>(urlPlantilla(id), {
    method: 'PUT',
    body: cuerpoGuardar(payload),
    mensajeError: 'No se pudo guardar la nueva revisión',
    mensaje404: MENSAJE_NO_DISPONIBLE,
  });
  return normalizarPlantilla(data);
}

/** `PATCH /api/crm/formatos-diseno/{id}/revisiones/{revisionId}/dictaminar` (Jefa de Ventas / Admin). */
export async function dictaminarRevisionFormato(
  id: string,
  revisionId: string,
  payload: DictaminarRevisionFormatoPayload,
): Promise<FormatoRevisionItem> {
  const data = await solicitarApi<Record<string, unknown>>(
    `${urlPlantilla(id)}/revisiones/${encodeURIComponent(revisionId)}/dictaminar`,
    {
      method: 'PATCH',
      body: {
        estatusRevision: payload.estatusRevision,
        comentarioRevision: payload.comentarioRevision?.trim() || null,
      },
      mensajeError: 'No se pudo dictaminar la revisión',
      mensaje404: MENSAJE_NO_DISPONIBLE,
    },
  );
  return normalizarRevision(data);
}

export const formatoDisenoService = {
  listar: listarFormatosDiseno,
  obtener: obtenerFormatoDiseno,
  listarRevisiones: listarRevisionesFormato,
  crear: crearFormatoDiseno,
  guardarNuevaRevision: guardarNuevaRevisionFormato,
  dictaminarRevision: dictaminarRevisionFormato,
};

export default formatoDisenoService;
