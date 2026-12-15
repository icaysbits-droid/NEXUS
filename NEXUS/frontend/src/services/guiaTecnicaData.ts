export type MatrizAnalisis =
  | 'AGUAS'
  | 'ALIMENTOS'
  | 'FUENTES_FIJAS'
  | 'AMBIENTE_LABORAL'
  | 'EXTERNOS';

export interface ParametroGuia {
  nombre: string;
  unidad: string;
  metodo: string;
  estatus?: 'A' | 'NA' | 'SE' | 'SENA';
  nota?: string;
}

export interface NormaGuiaItem {
  id: string;
  norma: string;
  titulo: string;
  matriz: MatrizAnalisis;
  matrizLabel: string;
  diasAnalisis: string;
  diasUrgente: string;
  muestreo: string;
  responsableMuestreo: string;
  formatoEntrega: string;
  requisitosCampo: string[];
  notasEjecutiva: string[];
  parametros: ParametroGuia[];
}

export interface ReglaComercialGuia {
  id: string;
  titulo: string;
  detalle: string;
  destacado?: string;
}

export const ACREDITACIONES_ICAYS: { tipo: string; clave: string; alcance: string }[] = [
  { tipo: 'EMA', clave: 'AG-008-152/10', alcance: 'Aguas (vigente desde 22/10/2010)' },
  { tipo: 'EMA', clave: 'A-088-007/11', alcance: 'Alimentos (vigente desde 30/09/2011)' },
  { tipo: 'EMA', clave: 'FF-0046-003/11', alcance: 'Fuentes Fijas (vigente desde 11/03/2011)' },
  { tipo: 'EMA', clave: 'AL-0769-053/16', alcance: 'Ambiente Laboral (vigente desde 20/10/2016)' },
  { tipo: 'CNA', clave: 'CNA-GCA-2915', alcance: 'Comisión Nacional del Agua (21/01/2025)' },
  { tipo: 'PROFEPA', clave: 'PFPA-APR-LP-FF-008/2021', alcance: 'Fuentes Fijas (30/09/2021)' },
  { tipo: 'PROFEPA', clave: 'PFPA-APR-LP-RUIDO-019/2022', alcance: 'Ruido Ambiental (06/06/2022)' },
  { tipo: 'STPS', clave: 'LPSTPS-141/2019', alcance: 'Ambiente Laboral (24/05/2019)' },
  { tipo: 'SMADSOT', clave: 'SMADSOT-SGASE.0297/2022', alcance: 'Edo. de Puebla (07/03/2022)' }
];

export const GUIA_NORMAS_ANALISIS: NormaGuiaItem[] = [
  {
    id: 'nom-002-semarnat-1996',
    norma: 'NOM-002-SEMARNAT-1996',
    titulo: 'Descargas de Aguas Residuales a Sistemas de Alcantarillado Urbano o Municipal',
    matriz: 'AGUAS',
    matrizLabel: 'Aguas Residuales',
    diasAnalisis: '10 días hábiles desde recepción en laboratorio (no incluye traslado)',
    diasUrgente: 'Sujeto a viabilidad (+50% a +100%). DBO5 requiere mínimo 5 días de incubación.',
    muestreo: 'Puntual o Compuesta (según condición de descarga) • NMX-AA-003-1980',
    responsableMuestreo: 'ICAYS o Cliente (si muestrea el cliente, ICAYS no responde por representatividad)',
    formatoEntrega: 'Electrónico con Código QR (+ 1 original impreso en instalaciones ICAYS si aplica)',
    requisitosCampo: [
      'El punto de muestreo debe estar libre de acceso e identificado por el cliente en campo.',
      'Registros y/o tapas deben ser removidos por personal del cliente (ICAYS no está autorizado).',
      'No incluye asesoría a plantas de tratamiento, limpieza de drenajes ni ajuste de equipos.'
    ],
    notasEjecutiva: [
      'Para análisis urgentes: DBO5 tarda 5 días obligatorios de incubación; no prometer entrega al día siguiente sin validar con Jefatura de Laboratorio.',
      'Recepción de muestras L–V 08:30 a 17:00 h (antes de 12:00 h ingresa el mismo día hábil; después de 12:00 h al día siguiente hábil).'
    ],
    parametros: [
      { nombre: 'DBO5 (Demanda Bioquímica de Oxígeno)', unidad: 'mg/L', metodo: 'NMX-AA-028-SCFI-2021', estatus: 'A', nota: '5 días incubación' },
      { nombre: 'Sólidos Suspendidos Totales (SST)', unidad: 'mg/L', metodo: 'NMX-AA-034-SCFI-2015', estatus: 'A' },
      { nombre: 'Sólidos Sedimentables', unidad: 'mL/L', metodo: 'NMX-AA-004-SCFI-2013', estatus: 'A' },
      { nombre: 'Grasas y Aceites', unidad: 'mg/L', metodo: 'NMX-AA-005-SCFI-2013', estatus: 'A' },
      { nombre: 'Cobre Total (Cu)', unidad: 'mg/L', metodo: 'NMX-AA-051-SCFI-2016', estatus: 'A' },
      { nombre: 'Plomo Total (Pb)', unidad: 'mg/L', metodo: 'NMX-AA-051-SCFI-2016', estatus: 'A' },
      { nombre: 'Zinc Total (Zn)', unidad: 'mg/L', metodo: 'NMX-AA-051-SCFI-2016', estatus: 'A' },
      { nombre: 'Cadmio Total (Cd)', unidad: 'mg/L', metodo: 'NMX-AA-051-SCFI-2016', estatus: 'A' },
      { nombre: 'Níquel Total (Ni)', unidad: 'mg/L', metodo: 'NMX-AA-051-SCFI-2016', estatus: 'A' },
      { nombre: 'Mercurio Total (Hg)', unidad: 'mg/L', metodo: 'NMX-AA-051-SCFI-2016', estatus: 'A' },
      { nombre: 'Arsénico Total (As)', unidad: 'mg/L', metodo: 'NMX-AA-051-SCFI-2016', estatus: 'A' },
      { nombre: 'Cianuros', unidad: 'mg/L', metodo: 'NMX-AA-058-SCFI-2001', estatus: 'A' },
      { nombre: 'Cromo Hexavalente', unidad: 'mg/L', metodo: 'NMX-AA-044-SCFI-2014', estatus: 'A' },
      { nombre: 'Temperatura', unidad: '°C', metodo: 'NMX-AA-007-SCFI-2013', estatus: 'A' },
      { nombre: 'Materia Flotante', unidad: 'A/P', metodo: 'NMX-AA-006-SCFI-2010', estatus: 'A' },
      { nombre: 'Determinación de pH', unidad: 'Unidades', metodo: 'NMX-AA-008-SCFI-2016', estatus: 'A' },
      { nombre: 'Muestreo en Campo', unidad: 'Servicio', metodo: 'NMX-AA-003-1980', estatus: 'A' }
    ]
  },
  {
    id: 'nom-001-semarnat-2021',
    norma: 'NOM-001-SEMARNAT-2021',
    titulo: 'Descargas de Aguas Residuales en Cuerpos Receptores Propiedad de la Nación',
    matriz: 'AGUAS',
    matrizLabel: 'Aguas Residuales',
    diasAnalisis: '10 días hábiles desde recepción en laboratorio (no incluye traslado)',
    diasUrgente: 'Sujeto a viabilidad (+50% a +100%); consultar con Gerencia/Jefatura de Lab.',
    muestreo: 'Compuesta 24 h (4 o 6 muestras simples según horario de descarga) o Puntual',
    responsableMuestreo: 'ICAYS (recomendado para validez ante CONAGUA) o Cliente',
    formatoEntrega: 'Electrónico con Código QR',
    requisitosCampo: [
      'Confirmar cuerpo receptor (río, suelo, embalse, zona costera) y horas de operación de la descarga.',
      'Acceso libre y seguro al punto de descarga; el cliente destapa registros.',
      'En actos de autoridad ingresados por el cliente, la muestra debe llegar dentro de las 12 h posteriores a la toma.'
    ],
    notasEjecutiva: [
      'La NOM-001-2021 incorpora DQO, COT, Color Verdadero y Toxicidad Aguda según el cuerpo receptor; confirmar exactamente qué parámetros requiere el cliente.',
      'Validar Capacidad Instalada (LAF-124) antes de comprometer muestreo compuesto de 24 horas.'
    ],
    parametros: [
      { nombre: 'DQO (Demanda Química de Oxígeno)', unidad: 'mg/L', metodo: 'NMX-AA-030/2-SCFI', estatus: 'A' },
      { nombre: 'Sólidos Suspendidos Totales (SST)', unidad: 'mg/L', metodo: 'NMX-AA-034-SCFI-2015', estatus: 'A' },
      { nombre: 'Grasas y Aceites', unidad: 'mg/L', metodo: 'NMX-AA-005-SCFI-2013', estatus: 'A' },
      { nombre: 'Nitrógeno Total y Fósforo Total', unidad: 'mg/L', metodo: 'NMX-AA-026 / NMX-AA-029', estatus: 'A' },
      { nombre: 'Metales Pesados (Cu, Pb, Zn, Cd, Ni, Hg, As, Cr)', unidad: 'mg/L', metodo: 'NMX-AA-051-SCFI-2016', estatus: 'A' },
      { nombre: 'Temperatura y pH', unidad: '°C / UpH', metodo: 'NMX-AA-007 / NMX-AA-008', estatus: 'A' },
      { nombre: 'E. coli / Huevos de Helminto (según uso)', unidad: 'NMP / H/L', metodo: 'NMX-AA-042 / NMX-AA-113', estatus: 'A' }
    ]
  },
  {
    id: 'nom-127-ssa1-2021',
    norma: 'NOM-127-SSA1-2021',
    titulo: 'Agua para Uso y Consumo Humano (Límites Permisibles de Calidad)',
    matriz: 'AGUAS',
    matrizLabel: 'Agua Potable',
    diasAnalisis: '10 días hábiles desde recepción en laboratorio',
    diasUrgente: 'Sujeto a viabilidad (+50% a +100%). Microbiología requiere tiempo mínimo de cultivo.',
    muestreo: 'Puntual en toma o red de distribución (envases estériles para microbiológico)',
    responsableMuestreo: 'ICAYS o Cliente (respetando envases y cadena de frío)',
    formatoEntrega: 'Electrónico con Código QR',
    requisitosCampo: [
      'Para análisis microbiológico, las muestras son perecederas y se desechan de forma inmediata posterior al análisis.',
      'Mantener cadena de frío (4 °C) e ingresar dentro de tiempos máximos previos al análisis (TMPA).'
    ],
    notasEjecutiva: [
      'Preguntar siempre al cliente si requiere paquete Básico (fisicoquímico + microbiológico) o paquete Completo (con metales y compuestos orgánicos).',
      'Si el cliente trae la muestra, advertir que debe venir en envase adecuado y antes de 12:00 h para ingreso el mismo día.'
    ],
    parametros: [
      { nombre: 'Coliformes Totales y E. coli', unidad: 'NMP/100 mL', metodo: 'NMX-AA-042-SCFI-2015', estatus: 'A' },
      { nombre: 'Cloro Residual Libre', unidad: 'mg/L', metodo: 'Campo / Colorimetría', estatus: 'A' },
      { nombre: 'Turbiedad, Color Verdadero y Olor/Sabor', unidad: 'UTN / Pt-Co', metodo: 'NMX-AA-038 / NMX-AA-045', estatus: 'A' },
      { nombre: 'pH, Dureza Total y Sólidos Disueltos Totales', unidad: 'UpH / mg/L', metodo: 'NMX-AA-008 / NMX-AA-072', estatus: 'A' },
      { nombre: 'Nitratos, Nitritos, Fluoruros y Sulfatos', unidad: 'mg/L', metodo: 'Métodos oficiales NMX', estatus: 'A' }
    ]
  },
  {
    id: 'alimentos-generales',
    norma: 'Alimentos / Microbiología y Fisicoquímicos',
    titulo: 'Análisis de Alimentos, Superficies Vivas/Inertes y Materia Prima',
    matriz: 'ALIMENTOS',
    matrizLabel: 'Alimentos',
    diasAnalisis: '10 días hábiles desde recepción en laboratorio',
    diasUrgente: 'Sujeto a tiempos biológicos de cultivo/incubación (+50% a +100% si es viable).',
    muestreo: 'Según VEF-04 (2.1): ICAYS debe realizar la toma de muestra en alimentos',
    responsableMuestreo: 'ICAYS (si entrega cliente, solo se reconoce número de lote del recipiente)',
    formatoEntrega: 'Electrónico con Código QR',
    requisitosCampo: [
      'Las muestras perecederas y análisis microbiológicos se desechan de forma inmediata posterior al análisis.',
      'El recipiente proporcionado por cliente debe conservar intactas las condiciones iniciales y número de lote.'
    ],
    notasEjecutiva: [
      'Confirmar si el producto es perecedero o congelado para coordinar traslado inmediato y evitar vencimiento de TMPA.'
    ],
    parametros: [
      { nombre: 'Mesófilos Aerobios', unidad: 'UFC/g o mL', metodo: 'NOM-092-SSA1-1994', estatus: 'A' },
      { nombre: 'Coliformes Totales / Fecales', unidad: 'UFC o NMP', metodo: 'NOM-113-SSA1 / NOM-112', estatus: 'A' },
      { nombre: 'Hongos y Levaduras', unidad: 'UFC/g o mL', metodo: 'NOM-111-SSA1-1994', estatus: 'A' },
      { nombre: 'Salmonella spp. / Staphylococcus aureus', unidad: 'Presencia / UFC', metodo: 'NOM-210-SSA1-2014', estatus: 'A' }
    ]
  },
  {
    id: 'fuentes-fijas-emisiones',
    norma: 'NOM-043 / NOM-085-SEMARNAT',
    titulo: 'Emisiones a la Atmósfera en Fuentes Fijas (Chimeneas / Ductos)',
    matriz: 'FUENTES_FIJAS',
    matrizLabel: 'Fuentes Fijas',
    diasAnalisis: '10 a 15 días hábiles desde recepción en laboratorio',
    diasUrgente: 'Previa validación técnica con Gerencia / Jefatura (+50% a +100%).',
    muestreo: 'En sitio (chimenea / ducto en operación normal)',
    responsableMuestreo: 'ICAYS',
    formatoEntrega: 'Informe técnico original (validar si requiere mensajería)',
    requisitosCampo: [
      'El cliente debe contar con plataformas y puertos de muestreo instalados acorde a normas vigentes.',
      'La cotización NO incluye maniobras ni renta de plataformas móviles o andamios.',
      'Proporcionar condiciones de seguridad, limpieza y accesos para equipo y personal.'
    ],
    notasEjecutiva: [
      'Preguntar siempre diámetro del ducto, altura, si tiene puertos/plataforma y combustible que utiliza la caldera/horno.'
    ],
    parametros: [
      { nombre: 'Partículas Suspendidas Totales (PST)', unidad: 'mg/m³', metodo: 'NOM-043-SEMARNAT-1993', estatus: 'A' },
      { nombre: 'Gases de Combustión (CO, NOx, SO2, O2)', unidad: 'ppm / %', metodo: 'NOM-085-SEMARNAT-2011', estatus: 'A' },
      { nombre: 'Opacidad / Velocidad y Flujo de Gases', unidad: 'm/s / m³/min', metodo: 'Métodos EPA / NOM', estatus: 'A' }
    ]
  },
  {
    id: 'ambiente-laboral-stps',
    norma: 'NOM-011 / NOM-025 / NOM-010-STPS',
    titulo: 'Estudios de Ambiente Laboral (Ruido, Iluminación, Agentes Químicos)',
    matriz: 'AMBIENTE_LABORAL',
    matrizLabel: 'Ambiente Laboral',
    diasAnalisis: '10 a 15 días hábiles desde evaluación / recepción',
    diasUrgente: 'Previa validación con Gerencia / Jefatura (+50% a +100%).',
    muestreo: 'Evaluación en planta por puntos / turnos laborales',
    responsableMuestreo: 'ICAYS',
    formatoEntrega: 'Informe técnico original conforme a lineamientos STPS',
    requisitosCampo: [
      'OBLIGATORIO: Realizar reconocimiento previo en todas las áreas de la empresa para definir el número exacto de puntos y generar orden de trabajo.',
      'Solicitar información administrativa completa incluida en la hoja de toma de datos antes del día de evaluación.',
      'Si el cliente pide menos puntos de los que exige la norma, Ventas deberá recotizar antes de ejecutar (no se ejecutan servicios con desviaciones).'
    ],
    notasEjecutiva: [
      'Nunca cerrar una cotización definitiva de STPS sin confirmar cuántos puntos salieron en el reconocimiento o aclarar que está sujeta a reconocimiento previo.'
    ],
    parametros: [
      { nombre: 'Ruido Laboral (NER / NPA)', unidad: 'dB(A)', metodo: 'NOM-011-STPS-2001', estatus: 'A' },
      { nombre: 'Iluminación en Centros de Trabajo', unidad: 'Luxes', metodo: 'NOM-025-STPS-2008', estatus: 'A' },
      { nombre: 'Agentes Químicos Contaminantes / Tierras Físicas', unidad: 'mg/m³ / Ω', metodo: 'NOM-010-STPS / NOM-022-STPS', estatus: 'A' }
    ]
  },
  {
    id: 'servicios-externos',
    norma: 'Servicios Suministrados Externamente (SE / SENA)',
    titulo: 'Parámetros Subcontratados con Laboratorios Externos Aprobados',
    matriz: 'EXTERNOS',
    matrizLabel: 'Externos (SE/SENA)',
    diasAnalisis: '25 días hábiles contados a partir de la recepción en el laboratorio',
    diasUrgente: 'No garantiza entrega urgente; depende del laboratorio externo.',
    muestreo: 'Según matriz',
    responsableMuestreo: 'ICAYS o Laboratorio Subcontratado',
    formatoEntrega: 'Según servicio (con trazabilidad de subcontratación)',
    requisitosCampo: [
      'Si el parámetro es No Acreditado (NA o SENA), el cliente debe firmarlo aceptado explícitamente en el formato VEF-20 o por escrito.'
    ],
    notasEjecutiva: [
      'Advertir siempre al cliente el tiempo de entrega de 25 días hábiles para evitar reclamos.'
    ],
    parametros: [
      { nombre: 'Parámetros especiales subcontratados (SE)', unidad: 'Variable', metodo: 'Según laboratorio acreditado externo', estatus: 'SE' },
      { nombre: 'Métodos internos o externos no acreditados (NA / SENA)', unidad: 'Variable', metodo: 'Requiere aceptación VEF-20', estatus: 'SENA' }
    ]
  }
];

export const REGLAS_COMERCIALES_VEF04: ReglaComercialGuia[] = [
  {
    id: 'aceptacion',
    titulo: 'Aceptación para programar servicio',
    detalle: 'Indispensable recibir formato VEF-20 firmado + Orden de Compra y/o comprobante de pago vía correo (referenciado con cotización/empresa) + validar Capacidad Instalada (LAF-124).',
    destacado: 'VEF-20 + LAF-124'
  },
  {
    id: 'pagos',
    titulo: 'Forma de pago y límite en efectivo',
    detalle: 'Contado o 50% anticipo (liquidado 100% antes del traslado de personal o ingreso de muestras por paquetería). No se aceptan pagos en efectivo mayores a $1,999.00 (usar transferencia BBVA + Constancia de Situación Fiscal).',
    destacado: 'Máx. $1,999 efectivo'
  },
  {
    id: 'cancelaciones',
    titulo: 'Cancelaciones y reprogramaciones',
    detalle: 'Servicios únicos: sin cargo con 24 h hábiles de anticipación. Contratos anuales: 5 días antes. Fuera de tiempo o en campo genera cargo del 30% sobre la cotización autorizada.',
    destacado: '30% cargo'
  },
  {
    id: 'recepcion',
    titulo: 'Horario de recepción de muestras',
    detalle: 'Lunes a Viernes de 08:30 a 17:00 h. Ingreso antes de 12:00 h cuenta el mismo día hábil; después de 12:00 h cuenta al día siguiente hábil. Sin aceptación se resguardan máx. 3 días hábiles.',
    destacado: '08:30 – 17:00 h'
  },
  {
    id: 'extras',
    titulo: 'Mensajería, impresos y vigencia',
    detalle: 'Mensajería/paquetería: $250.00 + IVA. Impresión adicional en Puebla: $150.00 + IVA. Reportes fotográficos se cotizan desde el inicio. Vigencia de cotización: 30 días. Resguardo de informes: 5 años.',
    destacado: 'Vigencia 30 días'
  }
];
