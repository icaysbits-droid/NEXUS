import { formatearFecha, obtenerFechaHoyIsoLocal } from './fechaService';
import {
  calcularTotalesCotizacion,
  construirNotasInteligentes,
  DEFAULT_CONDICION_ESPECIAL,
  DEFAULT_DATOS_OPERATIVOS,
  extraerDatosFiscalesDeCliente,
  obtenerMetaVEF04,
  obtenerParametrosPorModelo
} from '../utils/cotizacionVef04';
import type {
  ClienteCatalogoItem,
  CotizacionCalculoTotales,
  CotizacionRecord,
  CotizacionVEF04Metadata,
  DatosFiscalesClienteVEF04,
  ModeloCatalogoItem,
  NotaOperativaItem,
  ParametroModeloItem,
  UsuarioSesionCotizacion
} from '../types/cotizacion';
import type { FirmanteCotizacion, FirmasCotizacion } from '../types/firmas';

/**
 * Datos ya resueltos del documento de cotización (Rápida o Formal VEF-04).
 * Una sola fuente para la vista previa (CotizacionPreviewModal) y el PDF de WhatsApp
 * (cotizacionPdfService), para que ambos muestren exactamente lo mismo.
 */
export interface DocumentoVEF04 {
  esRapida: boolean;
  esBorradorLocal: boolean;
  meta: CotizacionVEF04Metadata;
  modelo: ModeloCatalogoItem | null;
  folio: string;
  fechaEmision: string;
  fechaVigencia: string;
  datosFiscales: DatosFiscalesClienteVEF04;
  nombreClienteMostrado: string;
  telefonoMostrado: string;
  correoMostrado: string;
  puntos: number;
  descuentoPct: number;
  calculos: CotizacionCalculoTotales;
  subtotalMostrar: number;
  ivaMostrar: number;
  totalMostrar: number;
  parametros: ParametroModeloItem[];
  notasActivas: NotaOperativaItem[];
  nombreEjecutiva: string;
  cargoEjecutiva: string | null;
  firmaEjecutivaUrl: string | null;
  revisoAutorizo: FirmanteCotizacion | null;
  fechaRevisoAutorizo: string;
}

export interface ConstruirDocumentoVEF04Params {
  cotizacion: CotizacionRecord;
  meta: CotizacionVEF04Metadata;
  clientes?: ClienteCatalogoItem[];
  catalogoModelos?: ModeloCatalogoItem[];
  user?: UsuarioSesionCotizacion | null;
  /** Firmas de GET /api/cotizaciones/{id}/firmas. Solo viven en memoria (F2). */
  firmas?: FirmasCotizacion | null;
  esBorradorLocal?: boolean;
}

export const TELEFONO_NO_REGISTRADO = 'No registrado';

/**
 * Metadatos VEF-04 de la cotización: override explícito, los guardados al crearla
 * o, si no hay, unos por defecto armados a partir del modelo.
 */
export function resolverMetaVEF04(
  cotizacion: CotizacionRecord | null | undefined,
  metaOverride?: CotizacionVEF04Metadata | null
): CotizacionVEF04Metadata {
  if (metaOverride) return metaOverride;
  const stored = cotizacion ? obtenerMetaVEF04(cotizacion.id, cotizacion.folio) : null;
  if (stored) return stored;

  const matrizFallback = (cotizacion?.modelo?.matriz || 'AGUAS').toUpperCase();
  return {
    cotizacionId: cotizacion?.id,
    folio: cotizacion?.folio || 'COT-0001',
    tipoEmision: 'FORMAL_VEF04',
    datosOperativos: DEFAULT_DATOS_OPERATIVOS,
    condicionEspecial: DEFAULT_CONDICION_ESPECIAL,
    parametrosModelo: obtenerParametrosPorModelo(cotizacion?.modelo || null, matrizFallback, cotizacion?.modelo?.norma),
    notasOperativas: construirNotasInteligentes({
      responsableMuestreo: DEFAULT_DATOS_OPERATIVOS.responsableMuestreo,
      matriz: matrizFallback,
      tiempoEntrega: DEFAULT_DATOS_OPERATIVOS.tiempoEntrega,
      condicionEspecialActiva: false,
      incluirInformeImpreso: false
    }),
    updatedAt: new Date().toISOString()
  };
}

/** La cotización Rápida no lleva bloque de firmas; el borrador local tampoco. */
export function documentoLlevaFirmas(meta: CotizacionVEF04Metadata, esBorradorLocal = false): boolean {
  return !esBorradorLocal && meta.tipoEmision !== 'RAPIDA';
}

/** Mismo nombre que asigna el backend al adjunto de WhatsApp (folio limpio). */
export function nombreArchivoPdfCotizacion(folio: string | null | undefined): string {
  const folioSeguro = folio && folio.trim() ? folio.trim().replace(/[^A-Za-z0-9_-]/g, '_') : 'SF';
  return `Cotizacion_${folioSeguro}_ICAYS.pdf`;
}

function resolverCliente(
  cotizacion: CotizacionRecord,
  clientes: ClienteCatalogoItem[]
): ClienteCatalogoItem | null {
  if (cotizacion.cliente && (cotizacion.cliente.razonSocial || cotizacion.cliente.razon_social)) {
    return cotizacion.cliente;
  }
  if (cotizacion.clienteId) {
    return clientes.find((c) => String(c.id) === String(cotizacion.clienteId)) || null;
  }
  return null;
}

function resolverModelo(
  cotizacion: CotizacionRecord,
  catalogoModelos: ModeloCatalogoItem[]
): ModeloCatalogoItem | null {
  if (cotizacion.modelo && (cotizacion.modelo.folioModelo || cotizacion.modelo.norma)) {
    return cotizacion.modelo;
  }
  if (cotizacion.modeloId) {
    return catalogoModelos.find((m) => String(m.id) === String(cotizacion.modeloId)) || null;
  }
  return null;
}

/**
 * Resuelve todos los datos que se pintan en el documento: cliente, montos, parámetros,
 * notas y firmantes (Elaboró / Revisó y Autorizó).
 */
export function construirDocumentoVEF04({
  cotizacion,
  meta,
  clientes = [],
  catalogoModelos = [],
  user = null,
  firmas = null,
  esBorradorLocal = false
}: ConstruirDocumentoVEF04Params): DocumentoVEF04 {
  const esRapida = meta.tipoEmision === 'RAPIDA';
  const firmasDoc = documentoLlevaFirmas(meta, esBorradorLocal) ? firmas : null;
  const clienteResuelto = resolverCliente(cotizacion, clientes);
  const modeloResuelto = resolverModelo(cotizacion, catalogoModelos);

  const folio = cotizacion.folio || meta.folio || 'COT-0001';
  const fechaEmision = cotizacion.fechaEmision || obtenerFechaHoyIsoLocal();
  const fechaVigencia = cotizacion.fechaVigencia || '30 días naturales';
  const datosFiscales = meta.datosFiscales || extraerDatosFiscalesDeCliente(clienteResuelto);
  const prospecto = meta.prospectoRapido;

  const nombreClienteMostrado =
    (esRapida ? prospecto?.nombreEmpresa : datosFiscales.razonSocial) ||
    datosFiscales.razonSocial ||
    clienteResuelto?.razonSocial ||
    clienteResuelto?.razon_social ||
    'Cliente / Prospecto';

  const telefonoMostrado =
    (esRapida ? prospecto?.whatsapp : datosFiscales.telefono) ||
    datosFiscales.telefono ||
    clienteResuelto?.telefono ||
    clienteResuelto?.telefonoContacto ||
    TELEFONO_NO_REGISTRADO;

  const correoMostrado =
    (esRapida ? prospecto?.correo : datosFiscales.correo) ||
    datosFiscales.correo ||
    clienteResuelto?.correo ||
    clienteResuelto?.email ||
    '—';

  const puntos = Math.max(1, Number(cotizacion.puntosMuestreo || 1));
  const descuentoPct = Number(cotizacion.descuentoPorcentaje || 0);
  const precioBaseModelo =
    Number(modeloResuelto?.precioBase || 0) ||
    (Number(cotizacion.subtotal || 0) / puntos);

  const calculos = calcularTotalesCotizacion({
    precioUnitarioBase: precioBaseModelo,
    puntosMuestreo: puntos,
    descuentoPorcentaje: descuentoPct,
    condicionEspecial: meta.condicionEspecial
  });

  // Si la cotización ya viene persistida del backend sin recargo especial activo, respetar exacto el total guardado
  const usarBackendMontos = !meta.condicionEspecial.activa && Number(cotizacion.montoTotal || 0) > 0;
  const subtotalMostrar = usarBackendMontos ? Number(cotizacion.subtotal || calculos.subtotalBruto) : calculos.subtotalBruto;
  const ivaMostrar = usarBackendMontos ? Number(cotizacion.iva || calculos.iva) : calculos.iva;
  const totalMostrar = usarBackendMontos ? Number(cotizacion.montoTotal || calculos.total) : calculos.total;

  const parametros =
    meta.parametrosModelo && meta.parametrosModelo.length > 0
      ? meta.parametrosModelo
      : obtenerParametrosPorModelo(modeloResuelto, modeloResuelto?.matriz, modeloResuelto?.norma);

  const notasActivas: NotaOperativaItem[] =
    meta.notasOperativas && meta.notasOperativas.length > 0
      ? meta.notasOperativas.filter((n) => n.activa)
      : (cotizacion.notas || []).map((n, idx) => ({
          id: `db-n-${idx}`,
          descripcion: n.descripcion,
          esPredefinida: Boolean(n.esPredefinida),
          activa: true,
          orden: n.orden || idx + 1
        }));

  const ejecutiva = cotizacion.ejecutiva || user;
  const nombreEjecutivaFallback =
    `${ejecutiva?.nombre || 'Ejecutiva'} ${ejecutiva?.apellido || 'Comercial'}`.trim();
  const nombreEjecutiva = esBorradorLocal
    ? nombreEjecutivaFallback
    : firmasDoc?.elaboro?.nombreCompleto || nombreEjecutivaFallback;
  const cargoEjecutiva = esBorradorLocal ? null : firmasDoc?.elaboro?.tituloCargo || null;
  const firmaEjecutivaUrl = esBorradorLocal ? null : firmasDoc?.elaboro?.firma || null;

  const autorizadorFallback = cotizacion.autorizadaPor || cotizacion.autorizadoPor;
  const estaAprobada = (cotizacion.estatus || '').toUpperCase() === 'APROBADA';
  const revisoAutorizo: FirmanteCotizacion | null = esBorradorLocal
    ? null
    : firmasDoc
      ? firmasDoc.revisoAutorizo
      : estaAprobada && autorizadorFallback
        ? {
            usuarioId: Number(autorizadorFallback.id || 0),
            nombreCompleto: `${autorizadorFallback.nombre || ''} ${autorizadorFallback.apellido || ''}`.trim() || 'Autorizada',
            tituloCargo: autorizadorFallback.tituloCargo || null,
            fecha: null,
            firma: null
          }
        : null;

  return {
    esRapida,
    esBorradorLocal,
    meta,
    modelo: modeloResuelto,
    folio,
    fechaEmision,
    fechaVigencia,
    datosFiscales,
    nombreClienteMostrado,
    telefonoMostrado,
    correoMostrado,
    puntos,
    descuentoPct,
    calculos,
    subtotalMostrar,
    ivaMostrar,
    totalMostrar,
    parametros,
    notasActivas,
    nombreEjecutiva,
    cargoEjecutiva,
    firmaEjecutivaUrl,
    revisoAutorizo,
    fechaRevisoAutorizo: formatearFecha(revisoAutorizo?.fecha, undefined, 'Sin fecha registrada')
  };
}
