import type {
  ClienteCatalogoItem,
  CondicionEspecialData,
  CotizacionCalculoTotales,
  CotizacionVEF04Metadata,
  DatosFiscalesClienteVEF04,
  DatosOperativosVEF04,
  EstatusParametroS,
  FormaPagoVEF04,
  FrecuenciaMuestreo,
  FrecuenciaServicio,
  ModeloCatalogoItem,
  MotivoCondicionEspecial,
  NotaOperativaItem,
  ParametroModeloItem,
  ResponsableMuestreo,
  TiempoEntregaVEF04
} from '../types/cotizacion';

export const VEF04_META_STORAGE_KEY = 'nexus_cotizaciones_vef04_meta';

export const DEFAULT_DATOS_OPERATIVOS: DatosOperativosVEF04 = {
  frecuenciaServicio: 'UNICA',
  frecuenciaMuestreo: 'PUNTUAL',
  responsableMuestreo: 'ICAYS',
  puntoMuestreo: 'El cliente lo identificará en campo',
  formaPago: 'CONTADO',
  tiempoEntrega: 'NORMAL_10_DIAS',
  capacidadInstaladaLAF124: true
};

export const DEFAULT_CONDICION_ESPECIAL: CondicionEspecialData = {
  activa: false,
  motivos: [],
  recargoPorcentaje: 0,
  recargoMontoFijo: 0,
  visualizacion: 'DESGLOSADO',
  observaciones: ''
};

export const FRECUENCIA_SERVICIO_LABELS: Record<FrecuenciaServicio, string> = {
  UNICA: 'Única vez',
  PERIODICA: 'Periódica (Mensual / Trimestral / Semestral)',
  ANUAL: 'Programa Anual'
};

export const FRECUENCIA_MUESTREO_LABELS: Record<FrecuenciaMuestreo, string> = {
  PUNTUAL: 'Puntual (Simple)',
  COMPUESTA_24H: 'Compuesta 24 horas',
  'N/A': 'No aplica (Recepción de muestra)'
};

export const RESPONSABLE_MUESTREO_LABELS: Record<ResponsableMuestreo, string> = {
  ICAYS: 'Personal de ICAYS',
  CLIENTE: 'Cliente (Entrega en laboratorio)'
};

export const FORMA_PAGO_LABELS: Record<FormaPagoVEF04, string> = {
  CONTADO: 'Contado (Transferencia / Pago previo)',
  ANTICIPO_50: '50% Anticipo / 50% Contra entrega',
  CREDITO: 'Crédito autorizado (Según convenio)'
};

export const TIEMPO_ENTREGA_LABELS: Record<TiempoEntregaVEF04, string> = {
  NORMAL_10_DIAS: 'Normal: 10 días hábiles',
  NORMAL_10_15_DIAS: 'Normal: 10 a 15 días hábiles',
  EXTERNO_25_DIAS: 'Subcontratado / Externo: 25 días hábiles',
  URGENTE: 'Urgente / Día siguiente (Sujeto a sección 4.4)'
};

export const MOTIVO_ESPECIAL_OPTIONS: Array<{
  value: MotivoCondicionEspecial;
  label: string;
  helper: string;
  recargoSugeridoPct?: number;
}> = [
  {
    value: 'ENTREGA_URGENTE',
    label: 'Entrega urgente / al siguiente día',
    helper: 'Ref. VEF-04 Sec. 4.4: cargo del +50% al +100% sujeto a viabilidad técnica.',
    recargoSugeridoPct: 50
  },
  {
    value: 'DIA_FESTIVO_DESCANSO',
    label: 'Día festivo, fin de semana o descanso obligatorio',
    helper: 'Ejecución fuera del horario hábil estándar (L–V 08:30–17:00).',
    recargoSugeridoPct: 50
  },
  {
    value: 'PERIODO_VACACIONAL',
    label: 'Periodo vacacional / guardia especial',
    helper: 'Habilitación de brigada de muestreo y/o analistas de guardia.',
    recargoSugeridoPct: 35
  },
  {
    value: 'ASIGNACION_DEDICADA',
    label: 'Área o analista específico / horario nocturno',
    helper: 'Asignación exclusiva de personal técnico o monitoreo nocturno.',
    recargoSugeridoPct: 40
  }
];

export const ESTATUS_S_META: Record<
  EstatusParametroS,
  { label: string; description: string; bg: string; color: string; border: string }
> = {
  A: {
    label: 'A',
    description: 'Acreditado por EMA',
    bg: '#dcfce7',
    color: '#15803d',
    border: '#86efac'
  },
  NA: {
    label: 'NA',
    description: 'No Acreditado (Interno)',
    bg: '#f1f5f9',
    color: '#475569',
    border: '#cbd5e1'
  },
  SE: {
    label: 'SE',
    description: 'Servicio Externo Acreditado',
    bg: '#dbeafe',
    color: '#1d4ed8',
    border: '#93c5fd'
  },
  SENA: {
    label: 'SENA',
    description: 'Servicio Externo No Acreditado',
    bg: '#fef3c7',
    color: '#b45309',
    border: '#fcd34d'
  }
};

export interface AcreditacionBadge {
  codigo: string;
  area: string;
  organismo: string;
  tipo: 'EMA' | 'APROBACION';
}

export const ACREDITACIONES_EMA_ICAYS: AcreditacionBadge[] = [
  { codigo: 'AG-008-152/10', area: 'Rama Agua', organismo: 'EMA', tipo: 'EMA' },
  { codigo: 'A-088-007/11', area: 'Rama Alimentos', organismo: 'EMA', tipo: 'EMA' },
  { codigo: 'FF-0046-003/11', area: 'Fuentes Fijas', organismo: 'EMA', tipo: 'EMA' },
  { codigo: 'AL-0769-053/16', area: 'Ambiente Laboral', organismo: 'EMA', tipo: 'EMA' }
];

export const APROBACIONES_OFICIALES_ICAYS: AcreditacionBadge[] = [
  { codigo: 'CONAGUA (CNA)', area: 'Aguas Nacionales y Residuales', organismo: 'CNA', tipo: 'APROBACION' },
  { codigo: 'PROFEPA', area: 'Fuentes Fijas y Ruido Perimetral', organismo: 'PROFEPA', tipo: 'APROBACION' },
  { codigo: 'STPS', area: 'Seguridad e Higiene Laboral', organismo: 'STPS', tipo: 'APROBACION' },
  { codigo: 'SMADSOT', area: 'Medio Ambiente Estado de Puebla', organismo: 'SMADSOT', tipo: 'APROBACION' }
];

export const DATOS_BANCARIOS_ICAYS = {
  razonSocial: 'ICAYS - Ingeniería en Control Ambiental y Saneamiento, S.A. de C.V.',
  banco: 'BBVA México',
  cuenta: '0195 8421 09',
  clabe: '0126 5000 1958 4210 94',
  moneda: 'MXN (Pesos Mexicanos)',
  correoPagos: 'ventas@icays.mx / cobranza@icays.mx'
};

export const DATOS_CONTACTO_ICAYS = {
  nombreCorto: 'ICAYS',
  razonSocial: 'Ingeniería en Control Ambiental y Saneamiento, S.A. de C.V.',
  direccion: 'Av. 14 Oriente Nº 4017, Col. América Norte, C.P. 72340, Puebla, Pue.',
  correo: 'ventas@icays.mx',
  telefono: '(222) 235-9424 / 236-1128',
  sitioWeb: 'www.icays.mx'
};

/**
 * Genera una lista realista de parámetros NMX para el modelo seleccionado
 * cuando el modelo del backend aún no incluye arreglo explícito de parámetros.
 */
export function obtenerParametrosPorModelo(
  modelo: ModeloCatalogoItem | null,
  matrizOverride?: string,
  normaOverride?: string
): ParametroModeloItem[] {
  if (modelo?.parametros && modelo.parametros.length > 0) {
    return modelo.parametros;
  }

  const matriz = (matrizOverride || modelo?.matriz || 'AGUAS').toUpperCase();
  const norma = (normaOverride || modelo?.norma || '').toUpperCase();

  if (matriz.includes('AGUA')) {
    if (norma.includes('127')) {
      return [
        { id: 'p-ag-1', parametro: 'Coliformes Totales y E. coli', unidad: 'NMP/100 mL', normaNmx: 'NMX-AA-042-SCFI-2015', estatusS: 'A' },
        { id: 'p-ag-2', parametro: 'Cloro Residual Libre', unidad: 'mg/L', normaNmx: 'NMX-AA-100-1987', estatusS: 'A' },
        { id: 'p-ag-3', parametro: 'Potencial de Hidrógeno (pH)', unidad: 'U. pH', normaNmx: 'NMX-AA-008-SCFI-2016', estatusS: 'A' },
        { id: 'p-ag-4', parametro: 'Sólidos Disueltos Totales', unidad: 'mg/L', normaNmx: 'NMX-AA-034-SCFI-2015', estatusS: 'A' },
        { id: 'p-ag-5', parametro: 'Turbiedad', unidad: 'UTN', normaNmx: 'NMX-AA-038-SCFI-2001', estatusS: 'A' }
      ];
    }
    return [
      { id: 'p-ar-1', parametro: 'Demanda Bioquímica de Oxígeno (DBO5)', unidad: 'mg/L', normaNmx: 'NMX-AA-028-SCFI-2021', estatusS: 'A' },
      { id: 'p-ar-2', parametro: 'Demanda Química de Oxígeno (DQO)', unidad: 'mg/L', normaNmx: 'NMX-AA-030/2-SCFI-2011', estatusS: 'A' },
      { id: 'p-ar-3', parametro: 'Sólidos Suspendidos Totales (SST)', unidad: 'mg/L', normaNmx: 'NMX-AA-034-SCFI-2015', estatusS: 'A' },
      { id: 'p-ar-4', parametro: 'Grasas y Aceites (G y A)', unidad: 'mg/L', normaNmx: 'NMX-AA-005-SCFI-2013', estatusS: 'A' },
      { id: 'p-ar-5', parametro: 'Potencial de Hidrógeno (pH) en campo', unidad: 'U. pH', normaNmx: 'NMX-AA-008-SCFI-2016', estatusS: 'A' },
      { id: 'p-ar-6', parametro: 'Toxicidad Aguda (Vibrio fischeri)', unidad: 'UT', normaNmx: 'NMX-AA-112-SCFI-2017', estatusS: 'SE' }
    ];
  }

  if (matriz.includes('ALIMENT')) {
    return [
      { id: 'p-al-1', parametro: 'Cuenta de Bacterias Mesófilas Aerobias', unidad: 'UFC/g o mL', normaNmx: 'NOM-092-SSA1-1994', estatusS: 'A' },
      { id: 'p-al-2', parametro: 'Organismos Coliformes Totales', unidad: 'UFC/g o mL', normaNmx: 'NOM-113-SSA1-1994', estatusS: 'A' },
      { id: 'p-al-3', parametro: 'Mohos y Levaduras', unidad: 'UFC/g o mL', normaNmx: 'NOM-111-SSA1-1994', estatusS: 'A' },
      { id: 'p-al-4', parametro: 'Detección de Salmonella spp.', unidad: 'Presencia/Ausencia', normaNmx: 'NOM-210-SSA1-2014', estatusS: 'A' },
      { id: 'p-al-5', parametro: 'Análisis Fisicoquímico Complementario', unidad: '%', normaNmx: 'NMX-F-066-S-1978', estatusS: 'NA' }
    ];
  }

  if (matriz.includes('EMISION') || matriz.includes('FUENTE')) {
    return [
      { id: 'p-em-1', parametro: 'Partículas Suspendidas Totales (PST)', unidad: 'mg/m³', normaNmx: 'NMX-AA-010-SCFI-2001', estatusS: 'A' },
      { id: 'p-em-2', parametro: 'Gases de Combustión (CO, NOx, SO2, O2)', unidad: 'ppm / %', normaNmx: 'NOM-085-SEMARNAT-2011', estatusS: 'A' },
      { id: 'p-em-3', parametro: 'Velocidad y Flujo Volumétrico en Ducto', unidad: 'm³/min', normaNmx: 'NMX-AA-009-1993-SCFI', estatusS: 'A' },
      { id: 'p-em-4', parametro: 'Humedad en Gases de Chimenea', unidad: '%', normaNmx: 'NMX-AA-054-1978', estatusS: 'A' }
    ];
  }

  if (matriz.includes('LABORAL') || matriz.includes('AMBIENTE')) {
    return [
      { id: 'p-lb-1', parametro: 'Nivel de Exposición a Ruido (NER)', unidad: 'dB(A)', normaNmx: 'NOM-011-STPS-2001', estatusS: 'A' },
      { id: 'p-lb-2', parametro: 'Niveles de Iluminación en Áreas de Trabajo', unidad: 'Lux', normaNmx: 'NOM-025-STPS-2008', estatusS: 'A' },
      { id: 'p-lb-3', parametro: 'Tierras Físicas / Resistencia Eléctrica', unidad: 'Ohms', normaNmx: 'NOM-022-STPS-2015', estatusS: 'A' },
      { id: 'p-lb-4', parametro: 'Condiciones Térmicas Elevadas / Abatidas', unidad: '°C (ITGBH)', normaNmx: 'NOM-015-STPS-2001', estatusS: 'SE' }
    ];
  }

  return [
    { id: 'p-gn-1', parametro: 'Evaluación Analítica Conforme a Norma Aplicable', unidad: 'Según método', normaNmx: norma || 'NMX / NOM Vigente', estatusS: 'A' },
    { id: 'p-gn-2', parametro: 'Determinación Complementaria Especializada', unidad: 'Según método', normaNmx: 'Método Interno Validado', estatusS: 'SENA' }
  ];
}

/**
 * Genera el conjunto de notas operativas inteligentes (obligatorias + condicionales)
 * conservando las notas manuales previamente agregadas por la ejecutiva.
 */
export function construirNotasInteligentes(params: {
  responsableMuestreo: ResponsableMuestreo;
  matriz: string;
  tiempoEntrega: TiempoEntregaVEF04;
  condicionEspecialActiva: boolean;
  incluirInformeImpreso: boolean;
  notasPrevias?: NotaOperativaItem[];
}): NotaOperativaItem[] {
  const {
    responsableMuestreo,
    matriz,
    tiempoEntrega,
    condicionEspecialActiva,
    incluirInformeImpreso,
    notasPrevias = []
  } = params;

  const matrizUpper = (matriz || 'AGUAS').toUpperCase();
  const prevById = new Map(notasPrevias.map((n) => [n.id, n]));
  const notas: NotaOperativaItem[] = [];
  let orden = 1;

  // 1. Obligatorias
  notas.push({
    id: 'nota-ob-vef20',
    descripcion:
      'Para programar y ejecutar el servicio se requiere el Formato de Aceptación VEF-20 debidamente firmado junto con la Orden de Compra o comprobante de pago correspondiente.',
    esPredefinida: true,
    obligatoria: true,
    activa: true,
    orden: orden++,
    categoria: 'OBLIGATORIA'
  });

  notas.push({
    id: 'nota-ob-efectivo',
    descripcion:
      'Límite máximo de pago en efectivo: $1,999.00 MXN. Montos superiores deberán liquidarse mediante transferencia electrónica bancaria anexando Constancia de Situación Fiscal (CSF) actualizada para facturación.',
    esPredefinida: true,
    obligatoria: true,
    activa: true,
    orden: orden++,
    categoria: 'OBLIGATORIA'
  });

  // 2. Condicional: Muestreo por ICAYS
  if (responsableMuestreo === 'ICAYS') {
    const prev = prevById.get('nota-muestreo-icays');
    notas.push({
      id: 'nota-muestreo-icays',
      descripcion:
        'El cliente deberá proporcionar las facilidades de acceso, seguridad e identificación de puntos en campo. Toda cancelación o reprogramación notificada con menos de 24 horas hábiles de anticipación generará un cargo del 30% sobre el importe del servicio.',
      esPredefinida: true,
      obligatoria: false,
      activa: prev ? prev.activa : true,
      orden: orden++,
      categoria: 'MUESTREO'
    });
  }

  // 3. Condicional: Matriz AGUAS o ALIMENTOS (QR + impreso opcional)
  if (matrizUpper.includes('AGUA') || matrizUpper.includes('ALIMENT')) {
    const prevQr = prevById.get('nota-matriz-qr');
    notas.push({
      id: 'nota-matriz-qr',
      descripcion:
        'Los informes de resultados se emiten en formato electrónico protegido con Código QR de verificación de autenticidad y trazabilidad SGC.',
      esPredefinida: true,
      obligatoria: false,
      activa: prevQr ? prevQr.activa : true,
      orden: orden++,
      categoria: 'MATRIZ'
    });

    const prevImpreso = prevById.get('nota-matriz-impreso');
    notas.push({
      id: 'nota-matriz-impreso',
      descripcion:
        'Opcional: Entrega de 1 (un) informe original impreso en instalaciones de ICAYS Puebla (envío por mensajería externa con cargo adicional de $250.00 + IVA).',
      esPredefinida: true,
      obligatoria: false,
      activa: prevImpreso ? prevImpreso.activa : incluirInformeImpreso,
      orden: orden++,
      categoria: 'MATRIZ'
    });
  }

  // 4. Condicional: Entrega Urgente / Servicio Especial
  if (tiempoEntrega === 'URGENTE' || condicionEspecialActiva) {
    const prevUrg = prevById.get('nota-urgencia-44');
    notas.push({
      id: 'nota-urgencia-44',
      descripcion:
        'Servicio urgente / fuera de estándar sujeto a viabilidad técnica, verificación de Capacidad Instalada (LAF-124) y aplicación de cargo de urgencia (+50% al +100%) conforme a la sección 4.4 de las Bases Comerciales VEF-04.',
      esPredefinida: true,
      obligatoria: false,
      activa: prevUrg ? prevUrg.activa : true,
      orden: orden++,
      categoria: 'URGENCIA'
    });
  }

  // 5. Preservar notas manuales existentes
  const manuales = notasPrevias.filter((n) => !n.esPredefinida);
  for (const m of manuales) {
    notas.push({
      ...m,
      orden: orden++,
      categoria: 'MANUAL'
    });
  }

  return notas;
}

/**
 * Calcula subtotal, descuento, recargo operativo especial, IVA (16%) y total a 2 decimales.
 */
export function calcularTotalesCotizacion(params: {
  precioUnitarioBase: number;
  puntosMuestreo: number;
  descuentoPorcentaje: number;
  condicionEspecial: CondicionEspecialData;
}): CotizacionCalculoTotales {
  const base = Number.isFinite(params.precioUnitarioBase) ? Math.max(0, params.precioUnitarioBase) : 0;
  const puntos = Math.max(1, Math.floor(params.puntosMuestreo || 1));
  const descPct = Math.min(100, Math.max(0, Number(params.descuentoPorcentaje) || 0));

  const subtotalBrutoBase = round2(base * puntos);
  const recPct = params.condicionEspecial.activa
    ? Math.max(0, Number(params.condicionEspecial.recargoPorcentaje) || 0)
    : 0;
  const recFijo = params.condicionEspecial.activa
    ? Math.max(0, Number(params.condicionEspecial.recargoMontoFijo) || 0)
    : 0;

  const montoRecargo = params.condicionEspecial.activa
    ? round2(subtotalBrutoBase * (recPct / 100) + recFijo)
    : 0;

  // Si el recargo va INTEGRADO al precio unitario, se prorratea por punto
  const integrado = params.condicionEspecial.activa && params.condicionEspecial.visualizacion === 'INTEGRADO';
  const precioUnitarioMostrado = integrado ? round2(base + montoRecargo / puntos) : round2(base);
  const subtotalBruto = integrado ? round2(precioUnitarioMostrado * puntos) : subtotalBrutoBase;

  const montoDescuento = round2(subtotalBrutoBase * (descPct / 100));
  const subtotalNeto = integrado
    ? round2(Math.max(0, subtotalBruto - montoDescuento))
    : round2(Math.max(0, subtotalBrutoBase - montoDescuento + montoRecargo));

  const iva = round2(subtotalNeto * 0.16);
  const total = round2(subtotalNeto + iva);

  return {
    precioUnitarioBase: round2(base),
    precioUnitarioMostrado,
    puntosMuestreo: puntos,
    subtotalBruto,
    descuentoPorcentaje: descPct,
    montoDescuento,
    recargoPorcentaje: recPct,
    recargoMontoFijo: recFijo,
    montoRecargo,
    subtotalNeto,
    iva,
    total
  };
}

export function round2(val: number): number {
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

export function formatMoneyMXN(val: number | string | undefined | null): string {
  const num = typeof val === 'number' ? val : parseFloat(String(val ?? 0)) || 0;
  return `$${num.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function formatearDireccionCliente(cli: ClienteCatalogoItem | null | undefined): string {
  if (!cli) return '';
  if (cli.direccion && cli.direccion.trim()) return cli.direccion.trim();
  const partes = [
    cli.calle ? `${cli.calle}${cli.numExterior ? ` No. ${cli.numExterior}` : ''}${cli.numInterior ? ` Int. ${cli.numInterior}` : ''}` : '',
    cli.colonia ? `Col. ${cli.colonia}` : '',
    cli.codigoPostal ? `C.P. ${cli.codigoPostal}` : '',
    cli.municipio || '',
    cli.estado || ''
  ].filter(Boolean);
  return partes.join(', ');
}

export function extraerDatosFiscalesDeCliente(cli: ClienteCatalogoItem | null | undefined): DatosFiscalesClienteVEF04 {
  return {
    claveCliente: cli?.claveCliente || cli?.clave_cliente || 'CLI-S/C',
    razonSocial: cli?.razonSocial || cli?.razon_social || '',
    rfc: cli?.rfc || '',
    direccion: formatearDireccionCliente(cli),
    telefono: cli?.telefono || cli?.telefonoContacto || '',
    atencion: cli?.atencion || cli?.contacto || '',
    correo: cli?.correo || cli?.email || ''
  };
}

/**
 * Convierte un monto numérico a importe con letra en español (Pesos Mexicanos M.N.).
 */
export function numeroALetrasMXN(monto: number): string {
  const valor = Number.isFinite(monto) ? Math.max(0, monto) : 0;
  const enteros = Math.floor(valor);
  const centavos = Math.round((valor - enteros) * 100);
  const centavosStr = String(centavos === 100 ? 0 : centavos).padStart(2, '0');
  const enterosAjustados = centavos === 100 ? enteros + 1 : enteros;

  const letras = convertirEnteroALetras(enterosAjustados).trim();
  const moneda = enterosAjustados === 1 ? 'PESO' : 'PESOS';
  return `${letras} ${moneda} ${centavosStr}/100 M.N.`;
}

function convertirEnteroALetras(num: number): string {
  if (num === 0) return 'CERO';
  if (num === 100) return 'CIEN';

  const unidades = ['', 'UN', 'DOS', 'TRES', 'CUATRO', 'CINCO', 'SEIS', 'SIETE', 'OCHO', 'NUEVE'];
  const especiales = [
    'DIEZ', 'ONCE', 'DOCE', 'TRECE', 'CATORCE', 'QUINCE',
    'DIECISÉIS', 'DIECISIETE', 'DIECIOCHO', 'DIECINUEVE'
  ];
  const veintis = [
    'VEINTE', 'VEINTIÚN', 'VEINTIDÓS', 'VEINTITRÉS', 'VEINTICUATRO',
    'VEINTICINCO', 'VEINTISÉIS', 'VEINTISIETE', 'VEINTIOCHO', 'VEINTINUEVE'
  ];
  const decenas = ['', '', '', 'TREINTA', 'CUARENTA', 'CINCUENTA', 'SESENTA', 'SETENTA', 'OCHENTA', 'NOVENTA'];
  const centenas = [
    '', 'CIENTO', 'DOSCIENTOS', 'TRESCIENTOS', 'CUATROCIENTOS',
    'QUINIENTOS', 'SEISCIENTOS', 'SETECIENTOS', 'OCHOCIENTOS', 'NOVECIENTOS'
  ];

  const seccion = (n: number): string => {
    if (n === 0) return '';
    if (n === 100) return 'CIEN';
    const c = Math.floor(n / 100);
    const resto = n % 100;
    let out = c > 0 ? `${centenas[c]} ` : '';
    if (resto < 10) {
      out += unidades[resto];
    } else if (resto < 20) {
      out += especiales[resto - 10];
    } else if (resto < 30) {
      out += veintis[resto - 20];
    } else {
      const d = Math.floor(resto / 10);
      const u = resto % 10;
      out += u > 0 ? `${decenas[d]} Y ${unidades[u]}` : decenas[d];
    }
    return out.trim();
  };

  const millones = Math.floor(num / 1_000_000);
  const miles = Math.floor((num % 1_000_000) / 1000);
  const resto = num % 1000;

  const partes: string[] = [];
  if (millones > 0) {
    partes.push(millones === 1 ? 'UN MILLÓN' : `${seccion(millones)} MILLONES`);
  }
  if (miles > 0) {
    partes.push(miles === 1 ? 'MIL' : `${seccion(miles)} MIL`);
  }
  if (resto > 0) {
    partes.push(seccion(resto));
  }

  return partes.join(' ').replace(/\s+/g, ' ').trim();
}

/**
 * Persistencia local de metadatos enriquecidos VEF-04 por ID/Folio de cotización.
 */
export function leerMapaMetaVEF04(): Record<string, CotizacionVEF04Metadata> {
  try {
    const raw = localStorage.getItem(VEF04_META_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, CotizacionVEF04Metadata>) : {};
  } catch {
    return {};
  }
}

export function guardarMetaVEF04(meta: CotizacionVEF04Metadata): void {
  try {
    const mapa = leerMapaMetaVEF04();
    if (meta.cotizacionId !== undefined && meta.cotizacionId !== null) {
      mapa[String(meta.cotizacionId)] = meta;
    }
    if (meta.folio) {
      mapa[`folio:${meta.folio}`] = meta;
    }
    localStorage.setItem(VEF04_META_STORAGE_KEY, JSON.stringify(mapa));
  } catch {
    // Ignorar error de cuota de almacenamiento
  }
}

export function obtenerMetaVEF04(
  cotizacionId?: string | number | null,
  folio?: string | null
): CotizacionVEF04Metadata | null {
  const mapa = leerMapaMetaVEF04();
  if (cotizacionId !== undefined && cotizacionId !== null && mapa[String(cotizacionId)]) {
    return mapa[String(cotizacionId)];
  }
  if (folio && mapa[`folio:${folio}`]) {
    return mapa[`folio:${folio}`];
  }
  return null;
}
