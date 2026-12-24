import { useState, useMemo, useEffect } from 'react';
import type { FormEvent, SyntheticEvent } from 'react';
import Autocomplete from '@mui/material/Autocomplete';
import type { AutocompleteRenderInputParams } from '@mui/material/Autocomplete';
import Drawer from '@mui/material/Drawer';
import IconButton from '@mui/material/IconButton';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import MenuItem from '@mui/material/MenuItem';
import Switch from '@mui/material/Switch';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import Alert from '@mui/material/Alert';
import Collapse from '@mui/material/Collapse';
import SvgIcon from '@mui/material/SvgIcon';
import type { SvgIconProps } from '@mui/material/SvgIcon';
import type {
  CondicionEspecialData,
  CotizacionCreatePayload,
  CotizacionDrawerProps,
  CotizacionRecord,
  CotizacionVEF04Metadata,
  DatosFiscalesClienteVEF04,
  DatosOperativosVEF04,
  FormaPagoVEF04,
  FrecuenciaMuestreo,
  FrecuenciaServicio,
  ModeloExclusivoForm,
  MotivoCondicionEspecial,
  NotaOperativaItem,
  ProspectoRapidoData,
  ResponsableMuestreo,
  TiempoEntregaVEF04,
  TipoEmisionCotizacion
} from '../../types/cotizacion';
import {
  calcularTotalesCotizacion,
  construirNotasInteligentes,
  DEFAULT_CONDICION_ESPECIAL,
  DEFAULT_DATOS_OPERATIVOS,
  ESTATUS_S_META,
  extraerDatosFiscalesDeCliente,
  FORMA_PAGO_LABELS,
  formatMoneyMXN,
  FRECUENCIA_MUESTREO_LABELS,
  FRECUENCIA_SERVICIO_LABELS,
  MOTIVO_ESPECIAL_OPTIONS,
  numeroALetrasMXN,
  obtenerMetaVEF04,
  obtenerParametrosPorModelo,
  RESPONSABLE_MUESTREO_LABELS,
  TIEMPO_ENTREGA_LABELS
} from '../../utils/cotizacionVef04';
import {
  claveOpcionCatalogo,
  etiquetaModeloCatalogo,
  filtrarModelosCatalogo,
  mismaOpcionCatalogo,
  SLOT_PROPS_AUTOCOMPLETE_CATALOGO,
  TEXTO_SIN_MODELOS
} from '../../services/catalogoBusquedaService';
import type { ClienteOption, ModeloOption } from '../../services/catalogoBusquedaService';
import { OpcionModeloCatalogo } from '../comun/OpcionCatalogoAutocomplete';
import AutocompleteClienteServidor from '../comun/AutocompleteClienteServidor';
import '../../css/ClienteDrawer.css';
import '../../css/Cotizaciones.css';

function CloseIcon(props: SvgIconProps) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 20 }}>
      <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" />
    </SvgIcon>
  );
}

function BusinessIcon(props: SvgIconProps) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 18 }}>
      <path d="M12 7V3H2v18h20V7H12zM6 19H4v-2h2v2zm0-4H4v-2h2v2zm0-4H4V9h2v2zm0-4H4V5h2v2zm4 12H8v-2h2v2zm0-4H8v-2h2v2zm0-4H8V9h2v2zm0-4H8V5h2v2zm10 12h-8v-2h2v-2h-2v-2h2v-2h-2V9h8v10zm-2-8h-2v2h2v-2zm0 4h-2v2h2v-2z" />
    </SvgIcon>
  );
}

function ModelIcon(props: SvgIconProps) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 18 }}>
      <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" fill="none" stroke="currentColor" strokeWidth="2" />
      <polyline points="3.27 6.96 12 12.01 20.73 6.96" fill="none" stroke="currentColor" strokeWidth="2" />
      <line x1="12" y1="22.08" x2="12" y2="12" stroke="currentColor" strokeWidth="2" />
    </SvgIcon>
  );
}

function CalculatorIcon(props: SvgIconProps) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 18 }}>
      <path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-5 14H7v-2h7v2zm3-4H7v-2h10v2zm0-4H7V7h10v2z" />
    </SvgIcon>
  );
}

function BoltIcon(props: SvgIconProps) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 17 }}>
      <path d="M11 21h-1l1-7H7.5c-.88 0-.33-.75-.31-.78C8.48 10.94 10.42 7.54 13.01 3h1l-1 7h3.51c.4 0 .62.19.4.66C12.97 17.55 11 21 11 21z" />
    </SvgIcon>
  );
}

function VerifiedDocIcon(props: SvgIconProps) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 17 }}>
      <path d="M14 2H6c-1.1 0-1.99.9-1.99 2L4 20c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8l-6-6zm-3.06 16L7.4 14.46l1.41-1.41 2.12 2.12 4.24-4.24 1.41 1.41L10.94 18zM13 9V3.5L18.5 9H13z" />
    </SvgIcon>
  );
}

function PreviewEyeIcon(props: SvgIconProps) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 17 }}>
      <path d="M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zM12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z" />
    </SvgIcon>
  );
}

const EMPTY_MODELO_EXCLUSIVO: ModeloExclusivoForm = {
  folioModelo: '',
  matriz: 'AGUAS',
  norma: '',
  modalidad: 'Servicio Exclusivo',
  descripcion: '',
  precioBase: ''
};

const EMPTY_PROSPECTO: ProspectoRapidoData = {
  nombreEmpresa: '',
  whatsapp: '',
  correo: '',
  atencion: ''
};

const EMPTY_FISCALES: DatosFiscalesClienteVEF04 = {
  claveCliente: '',
  razonSocial: '',
  rfc: '',
  direccion: '',
  telefono: '',
  atencion: '',
  correo: ''
};

export default function CotizacionDrawer({
  open,
  onClose,
  onSave,
  catalogoModelos = [],
  loadingModelos = false,
  siguienteFolio = 'COT-0001',
  user = null,
  totalCotizaciones = 0,
  cotizacionInicial = null,
  modoInicial = 'FORMAL_VEF04',
  onAbrirVistaPrevia
}: CotizacionDrawerProps) {
  const [tipoEmision, setTipoEmision] = useState<TipoEmisionCotizacion>(modoInicial);
  const [usarProspectoRapido, setUsarProspectoRapido] = useState<boolean>(false);
  const [prospectoRapido, setProspectoRapido] = useState<ProspectoRapidoData>(EMPTY_PROSPECTO);

  // Cliente elegido (objeto completo que devuelve la búsqueda en el servidor o el de la cotización a editar)
  const [clienteSeleccionado, setClienteSeleccionado] = useState<ClienteOption | null>(null);
  const selectedClienteId = clienteSeleccionado ? String(clienteSeleccionado.id) : '';
  const [datosFiscales, setDatosFiscales] = useState<DatosFiscalesClienteVEF04>(EMPTY_FISCALES);

  const [selectedModeloId, setSelectedModeloId] = useState<string>('');
  const [esModeloExclusivo, setEsModeloExclusivo] = useState<boolean>(false);
  const [modeloExclusivo, setModeloExclusivo] = useState<ModeloExclusivoForm>(EMPTY_MODELO_EXCLUSIVO);

  const [puntosMuestreo, setPuntosMuestreo] = useState<string>('1');
  const [descuentoPorcentaje, setDescuentoPorcentaje] = useState<string>('0');
  const [vigenciaDias, setVigenciaDias] = useState<string>('1');

  const [datosOperativos, setDatosOperativos] = useState<DatosOperativosVEF04>(DEFAULT_DATOS_OPERATIVOS);
  const [condicionEspecial, setCondicionEspecial] = useState<CondicionEspecialData>(DEFAULT_CONDICION_ESPECIAL);
  const [incluirInformeImpreso, setIncluirInformeImpreso] = useState<boolean>(false);

  const [notasOperativas, setNotasOperativas] = useState<NotaOperativaItem[]>([]);
  const [nuevaNotaManual, setNuevaNotaManual] = useState<string>('');

  const [errorForm, setErrorForm] = useState<string | null>(null);
  const [guardando, setGuardando] = useState<boolean>(false);

  const esClienteUnico = clienteSeleccionado?.estatus === 'UNICO';

  const modeloSeleccionado = useMemo(() => {
    return catalogoModelos.find((m) => String(m.id) === String(selectedModeloId)) || null;
  }, [catalogoModelos, selectedModeloId]);

  const matrizActiva = useMemo(() => {
    return (
      (esModeloExclusivo ? modeloExclusivo.matriz : modeloSeleccionado?.matriz) ||
      cotizacionInicial?.modelo?.matriz ||
      'AGUAS'
    ).toUpperCase();
  }, [esModeloExclusivo, modeloExclusivo.matriz, modeloSeleccionado?.matriz, cotizacionInicial?.modelo?.matriz]);

  const normaActiva = useMemo(() => {
    return (
      (esModeloExclusivo ? modeloExclusivo.norma : modeloSeleccionado?.norma) ||
      cotizacionInicial?.modelo?.norma ||
      ''
    );
  }, [esModeloExclusivo, modeloExclusivo.norma, modeloSeleccionado?.norma, cotizacionInicial?.modelo?.norma]);

  const parametrosModelo = useMemo(() => {
    return obtenerParametrosPorModelo(
      esModeloExclusivo ? null : modeloSeleccionado,
      matrizActiva,
      normaActiva
    );
  }, [esModeloExclusivo, modeloSeleccionado, matrizActiva, normaActiva]);

  // Inicializar o resetear cuando abre/cierra o llega una cotización a formalizar
  useEffect(() => {
    if (!open) {
      setErrorForm(null);
      setGuardando(false);
      return;
    }

    if (cotizacionInicial) {
      const meta = obtenerMetaVEF04(cotizacionInicial.id, cotizacionInicial.folio);
      setTipoEmision(modoInicial || meta?.tipoEmision || 'FORMAL_VEF04');
      const cliEncontrado = cotizacionInicial.cliente?.id != null ? cotizacionInicial.cliente : null;
      setClienteSeleccionado(cliEncontrado);
      setUsarProspectoRapido(false);

      setDatosFiscales(meta?.datosFiscales || extraerDatosFiscalesDeCliente(cliEncontrado));
      setProspectoRapido(
        meta?.prospectoRapido || {
          nombreEmpresa: cliEncontrado?.razonSocial || cliEncontrado?.razon_social || '',
          whatsapp: cliEncontrado?.telefono || cliEncontrado?.telefonoContacto || '',
          correo: cliEncontrado?.correo || cliEncontrado?.email || '',
          atencion: cliEncontrado?.atencion || cliEncontrado?.contacto || ''
        }
      );

      const modId = cotizacionInicial.modelo?.id ?? cotizacionInicial.modeloId ?? '';
      if (modId) {
        setSelectedModeloId(String(modId));
        setEsModeloExclusivo(false);
      } else {
        setSelectedModeloId('');
        setEsModeloExclusivo(true);
        setModeloExclusivo({
          folioModelo: cotizacionInicial.modelo?.folioModelo || `MOD-UNI-${totalCotizaciones + 15}`,
          matriz: cotizacionInicial.modelo?.matriz || 'AGUAS',
          norma: cotizacionInicial.modelo?.norma || 'A LA MEDIDA',
          modalidad: cotizacionInicial.modelo?.modalidad || 'Servicio Exclusivo',
          descripcion: cotizacionInicial.modelo?.descripcion || 'Servicio analítico a la medida',
          precioBase: String(cotizacionInicial.modelo?.precioBase || cotizacionInicial.subtotal || '')
        });
      }

      setPuntosMuestreo(String(cotizacionInicial.puntosMuestreo || 1));
      setDescuentoPorcentaje(String(cotizacionInicial.descuentoPorcentaje || 0));
      setVigenciaDias('1');
      setDatosOperativos(meta?.datosOperativos || DEFAULT_DATOS_OPERATIVOS);
      setCondicionEspecial(meta?.condicionEspecial || DEFAULT_CONDICION_ESPECIAL);
      setIncluirInformeImpreso(Boolean(meta?.incluirInformeImpreso));
      if (meta?.notasOperativas && meta.notasOperativas.length > 0) {
        setNotasOperativas(meta.notasOperativas);
      }
    } else {
      setTipoEmision(modoInicial);
      setUsarProspectoRapido(modoInicial === 'RAPIDA');
      setProspectoRapido(EMPTY_PROSPECTO);
      setClienteSeleccionado(null);
      setDatosFiscales(EMPTY_FISCALES);
      setSelectedModeloId('');
      setEsModeloExclusivo(false);
      setModeloExclusivo(EMPTY_MODELO_EXCLUSIVO);
      setPuntosMuestreo('1');
      setDescuentoPorcentaje('0');
      setVigenciaDias('1');
      setDatosOperativos(DEFAULT_DATOS_OPERATIVOS);
      setCondicionEspecial(DEFAULT_CONDICION_ESPECIAL);
      setIncluirInformeImpreso(false);
      setNotasOperativas([]);
      setNuevaNotaManual('');
    }
    setErrorForm(null);
  }, [open, cotizacionInicial, modoInicial, totalCotizaciones]);

  // Sincronizar datos fiscales al elegir un cliente del catálogo
  useEffect(() => {
    if (clienteSeleccionado) {
      const fiscales = extraerDatosFiscalesDeCliente(clienteSeleccionado);
      setDatosFiscales(fiscales);
      setProspectoRapido((prev) => ({
        nombreEmpresa: fiscales.razonSocial || prev.nombreEmpresa,
        whatsapp: fiscales.telefono || prev.whatsapp,
        correo: fiscales.correo || prev.correo,
        atencion: fiscales.atencion || prev.atencion
      }));
    }
  }, [clienteSeleccionado]);

  // Si el cliente es ÚNICO, activar automáticamente Modelo Exclusivo
  useEffect(() => {
    if (esClienteUnico) {
      setEsModeloExclusivo(true);
      setModeloExclusivo((prev) => ({
        ...prev,
        folioModelo: prev.folioModelo || `MOD-UNI-${totalCotizaciones + 15}`,
        descripcion:
          prev.descripcion ||
          `Servicio analítico específico para ${clienteSeleccionado?.razonSocial || 'Cliente Único'}`
      }));
    }
  }, [esClienteUnico, clienteSeleccionado, totalCotizaciones]);

  // Regenerar notas operativas inteligentes al cambiar condiciones
  useEffect(() => {
    setNotasOperativas((prev) =>
      construirNotasInteligentes({
        responsableMuestreo: datosOperativos.responsableMuestreo,
        matriz: matrizActiva,
        tiempoEntrega: datosOperativos.tiempoEntrega,
        condicionEspecialActiva: condicionEspecial.activa,
        incluirInformeImpreso,
        notasPrevias: prev
      })
    );
  }, [
    datosOperativos.responsableMuestreo,
    matrizActiva,
    datosOperativos.tiempoEntrega,
    condicionEspecial.activa,
    incluirInformeImpreso
  ]);

  const precioUnitarioBase = useMemo(() => {
    if (esModeloExclusivo) {
      return parseFloat(modeloExclusivo.precioBase) || 0;
    }
    return modeloSeleccionado ? Number(modeloSeleccionado.precioBase || 0) : 0;
  }, [esModeloExclusivo, modeloExclusivo.precioBase, modeloSeleccionado]);

  const calculos = useMemo(() => {
    const puntosNum = Math.max(1, parseInt(puntosMuestreo, 10) || 1);
    const descNum = Math.min(100, Math.max(0, parseFloat(descuentoPorcentaje) || 0));
    return calcularTotalesCotizacion({
      precioUnitarioBase,
      puntosMuestreo: puntosNum,
      descuentoPorcentaje: descNum,
      condicionEspecial
    });
  }, [precioUnitarioBase, puntosMuestreo, descuentoPorcentaje, condicionEspecial]);

  const toggleMotivoEspecial = (motivo: MotivoCondicionEspecial) => {
    setCondicionEspecial((prev) => {
      const existe = prev.motivos.includes(motivo);
      const nuevosMotivos = existe
        ? prev.motivos.filter((m) => m !== motivo)
        : [...prev.motivos, motivo];

      let nuevoPct = prev.recargoPorcentaje;
      if (!existe && prev.recargoPorcentaje === 0) {
        const opt = MOTIVO_ESPECIAL_OPTIONS.find((o) => o.value === motivo);
        if (opt?.recargoSugeridoPct) {
          nuevoPct = opt.recargoSugeridoPct;
        }
      }

      return {
        ...prev,
        motivos: nuevosMotivos,
        recargoPorcentaje: nuevoPct
      };
    });

    if (motivo === 'ENTREGA_URGENTE') {
      setDatosOperativos((prev) => ({
        ...prev,
        tiempoEntrega: 'URGENTE'
      }));
    }
  };

  const handleToggleNota = (notaId: string) => {
    setNotasOperativas((prev) =>
      prev.map((n) => (n.id === notaId && !n.obligatoria ? { ...n, activa: !n.activa } : n))
    );
  };

  const handleAgregarNotaManual = () => {
    const texto = nuevaNotaManual.trim();
    if (!texto) return;
    setNotasOperativas((prev) => [
      ...prev,
      {
        id: `nota-man-${Date.now()}`,
        descripcion: texto,
        esPredefinida: false,
        obligatoria: false,
        activa: true,
        orden: prev.length + 1,
        categoria: 'MANUAL'
      }
    ]);
    setNuevaNotaManual('');
  };

  const handleEliminarNotaManual = (notaId: string) => {
    setNotasOperativas((prev) => prev.filter((n) => n.id !== notaId));
  };

  const construirMetaActual = (): CotizacionVEF04Metadata => ({
    cotizacionId: cotizacionInicial?.id,
    folio: cotizacionInicial?.folio || siguienteFolio,
    tipoEmision,
    prospectoRapido: usarProspectoRapido || tipoEmision === 'RAPIDA' ? prospectoRapido : undefined,
    datosFiscales: tipoEmision === 'FORMAL_VEF04' ? datosFiscales : undefined,
    datosOperativos,
    condicionEspecial,
    parametrosModelo,
    notasOperativas,
    incluirInformeImpreso,
    updatedAt: new Date().toISOString()
  });

  const handleVistaPreviaBorrador = () => {
    if (!onAbrirVistaPrevia) return;
    const meta = construirMetaActual();
    const fechaHoy = new Date().toISOString().slice(0, 10);
    const vigenciaNum = Math.max(1, parseInt(vigenciaDias, 10) || 1);
    const fechaVig = new Date(Date.now() + vigenciaNum * 86400000).toISOString().slice(0, 10);

    const borrador: CotizacionRecord = {
      id: cotizacionInicial?.id || `preview-${Date.now()}`,
      folio: cotizacionInicial?.folio || siguienteFolio || 'COT-BORRADOR',
      clienteId: selectedClienteId || undefined,
      cliente: clienteSeleccionado || {
        id: 'prospecto-temp',
        claveCliente: datosFiscales.claveCliente || 'PROSPECTO',
        razonSocial:
          (tipoEmision === 'FORMAL_VEF04' ? datosFiscales.razonSocial : prospectoRapido.nombreEmpresa) ||
          'Prospecto Comercial',
        rfc: datosFiscales.rfc,
        direccion: datosFiscales.direccion,
        telefono: tipoEmision === 'FORMAL_VEF04' ? datosFiscales.telefono : prospectoRapido.whatsapp,
        correo: tipoEmision === 'FORMAL_VEF04' ? datosFiscales.correo : prospectoRapido.correo,
        atencion: tipoEmision === 'FORMAL_VEF04' ? datosFiscales.atencion : prospectoRapido.atencion
      },
      modelo: esModeloExclusivo
        ? {
            id: 'mod-exclusivo',
            folioModelo: modeloExclusivo.folioModelo || 'A LA MEDIDA',
            matriz: modeloExclusivo.matriz || 'AGUAS',
            norma: modeloExclusivo.norma || 'A LA MEDIDA',
            modalidad: modeloExclusivo.modalidad || 'Servicio Exclusivo',
            descripcion: modeloExclusivo.descripcion || 'Servicio analítico personalizado',
            precioBase: precioUnitarioBase
          }
        : modeloSeleccionado,
      ejecutiva: user,
      puntosMuestreo: calculos.puntosMuestreo,
      subtotal: calculos.subtotalNeto,
      descuentoPorcentaje: calculos.descuentoPorcentaje,
      iva: calculos.iva,
      montoTotal: calculos.total,
      fechaEmision: cotizacionInicial?.fechaEmision || fechaHoy,
      fechaVigencia: fechaVig,
      estatus: condicionEspecial.activa ? 'PENDIENTE' : 'PENDIENTE',
      notas: notasOperativas
        .filter((n) => n.activa)
        .map((n, idx) => ({
          descripcion: n.descripcion,
          esPredefinida: n.esPredefinida,
          orden: idx + 1
        }))
    };

    onAbrirVistaPrevia(borrador, meta);
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorForm(null);

    // Validaciones por modo
    if (tipoEmision === 'RAPIDA') {
      if (!selectedClienteId && !prospectoRapido.nombreEmpresa.trim()) {
        setErrorForm('Ingresa el nombre o empresa del prospecto, o selecciona un cliente del catálogo.');
        return;
      }
      if (!selectedClienteId && !prospectoRapido.whatsapp.trim() && !prospectoRapido.correo.trim()) {
        setErrorForm('Captura al menos WhatsApp o correo electrónico para enviar la cotización rápida.');
        return;
      }
    } else {
      if (!selectedClienteId) {
        setErrorForm('Para emitir una Cotización Oficial VEF-04 selecciona un cliente del catálogo.');
        return;
      }
      if (!datosFiscales.razonSocial.trim() || !datosFiscales.rfc.trim()) {
        setErrorForm('En modo Formal VEF-04 se requiere Razón Social y RFC del cliente.');
        return;
      }
      if (!datosFiscales.direccion.trim() || !datosFiscales.telefono.trim() || !datosFiscales.atencion.trim()) {
        setErrorForm('Completa Dirección fiscal, Teléfono y Atención (contacto) para el formato VEF-04.');
        return;
      }
      if (!datosOperativos.capacidadInstaladaLAF124) {
        setErrorForm('Confirma la verificación de Capacidad Instalada (LAF-124) vigente antes de emitir.');
        return;
      }
    }

    if (!esModeloExclusivo && !selectedModeloId) {
      setErrorForm('Selecciona un paquete analítico del catálogo o activa Servicio Personalizado / Exclusivo.');
      return;
    }

    if (esModeloExclusivo && precioUnitarioBase <= 0) {
      setErrorForm('Indica un precio unitario válido mayor a $0.00 para el servicio personalizado.');
      return;
    }

    const notasActivasPayload = notasOperativas
      .filter((n) => n.activa && n.descripcion.trim().length > 0)
      .map((n, index) => ({
        descripcion: n.descripcion.trim(),
        esPredefinida: n.esPredefinida,
        orden: index + 1
      }));

    if (tipoEmision === 'RAPIDA') {
      notasActivasPayload.push({
        descripcion: 'Cotización informativa sujeta a bases comerciales VEF-04.',
        esPredefinida: true,
        orden: notasActivasPayload.length + 1
      });
    }

    const meta = construirMetaActual();

    // Si hay recargo especial, asegurar que el backend reciba el monto final reflejado en subtotal
    const precioUnitarioEfectivo =
      condicionEspecial.activa && calculos.montoRecargo > 0
        ? calculos.precioUnitarioBase + calculos.montoRecargo / calculos.puntosMuestreo
        : precioUnitarioBase;

    const payload: CotizacionCreatePayload = {
      clienteId: selectedClienteId || null,
      modeloId: esModeloExclusivo ? null : selectedModeloId,
      modeloExclusivo: esModeloExclusivo
        ? {
            folioModelo: modeloExclusivo.folioModelo?.trim() || undefined,
            matriz: modeloExclusivo.matriz || 'AGUAS',
            norma: modeloExclusivo.norma?.trim() || 'A LA MEDIDA',
            modalidad: modeloExclusivo.modalidad || 'Servicio Exclusivo',
            descripcion:
              modeloExclusivo.descripcion?.trim() || 'Servicio analítico específico para propuesta comercial',
            precioBase: Number(precioUnitarioEfectivo.toFixed(2))
          }
        : null,
      puntosMuestreo: calculos.puntosMuestreo,
      descuentoPorcentaje: calculos.descuentoPorcentaje,
      subtotal: calculos.subtotalNeto,
      vigenciaDias: Math.max(1, parseInt(vigenciaDias, 10) || 1),
      matriz: matrizActiva,
      estatus: 'PENDIENTE',
      notas: notasActivasPayload,
      _vef04Meta: meta,
      _prospectoNuevo: !selectedClienteId && tipoEmision === 'RAPIDA' ? prospectoRapido : null,
      _formalizarCotizacionId: cotizacionInicial?.id || null
    };

    try {
      setGuardando(true);
      await onSave(payload);
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error en el servidor';
      console.error('Error al generar cotización:', err);
      setErrorForm(`Error al guardar la cotización: ${msg}`);
    } finally {
      setGuardando(false);
    }
  };

  const folioMostrado = cotizacionInicial?.folio || siguienteFolio || 'COT-0001';
  const esFormalizacion = Boolean(cotizacionInicial);

  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={() => !guardando && onClose()}
      slotProps={{
        paper: {
          className: 'drawer-paper',
          sx: { width: { xs: '100%', sm: 680, md: 760 }, maxWidth: '100vw' }
        }
      }}
    >
      {/* 1. ENCABEZADO FIJO */}
      <header className="drawer-header">
        <div>
          <h2 className="drawer-title">
            {esFormalizacion
              ? `Formalizar Cotización ${folioMostrado} → VEF-04`
              : `Plantilla Unificada de Cotización (${folioMostrado})`}
          </h2>
          <p className="drawer-subtitle">
            {tipoEmision === 'RAPIDA'
              ? 'Modo Rápido: propuesta ejecutiva de 1 página para prospectos y envío inmediato por WhatsApp'
              : 'Modo Formal VEF-04: cotización oficial ICAYS con cumplimiento SGC / EMA y control LAF-124'}
          </p>
        </div>
        <IconButton
          size="small"
          onClick={onClose}
          disabled={guardando}
          className="drawer-close-btn"
          title="Cerrar panel"
        >
          <CloseIcon />
        </IconButton>
      </header>

      {/* 2. FORMULARIO CON SCROLL */}
      <form onSubmit={handleSubmit} className="drawer-body">
        {/* SELECTOR SUPERIOR DE TIPO DE EMISIÓN */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '10px',
            marginBottom: '18px',
            backgroundColor: '#f1f5f9',
            padding: '6px',
            borderRadius: '10px',
            border: '1px solid #e2e8f0'
          }}
        >
          <button
            type="button"
            onClick={() => {
              setTipoEmision('RAPIDA');
              setErrorForm(null);
            }}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              padding: '10px 12px',
              borderRadius: '8px',
              border: tipoEmision === 'RAPIDA' ? '1.5px solid #0284c7' : '1.5px solid transparent',
              backgroundColor: tipoEmision === 'RAPIDA' ? '#ffffff' : 'transparent',
              color: tipoEmision === 'RAPIDA' ? '#0369a1' : '#475569',
              fontWeight: 700,
              fontSize: '13px',
              cursor: 'pointer',
              boxShadow: tipoEmision === 'RAPIDA' ? '0 2px 6px rgba(2,132,199,0.14)' : 'none',
              transition: 'all 0.15s ease'
            }}
          >
            <BoltIcon />
            <div style={{ textAlign: 'left' }}>
              <div>Cotización Rápida</div>
              <div style={{ fontSize: '10.5px', fontWeight: 500, color: '#64748b' }}>
                "Solo pregunta" · 1 pág. + WhatsApp
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setTipoEmision('FORMAL_VEF04');
              setUsarProspectoRapido(false);
              setErrorForm(null);
            }}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              padding: '10px 12px',
              borderRadius: '8px',
              border: tipoEmision === 'FORMAL_VEF04' ? '1.5px solid #0f2a4a' : '1.5px solid transparent',
              backgroundColor: tipoEmision === 'FORMAL_VEF04' ? '#ffffff' : 'transparent',
              color: tipoEmision === 'FORMAL_VEF04' ? '#0f2a4a' : '#475569',
              fontWeight: 700,
              fontSize: '13px',
              cursor: 'pointer',
              boxShadow: tipoEmision === 'FORMAL_VEF04' ? '0 2px 6px rgba(15,42,74,0.14)' : 'none',
              transition: 'all 0.15s ease'
            }}
          >
            <VerifiedDocIcon />
            <div style={{ textAlign: 'left' }}>
              <div>Cotización Formal VEF-04</div>
              <div style={{ fontSize: '10.5px', fontWeight: 500, color: '#64748b' }}>
                Oficial ICAYS · SGC / EMA / LAF-124
              </div>
            </div>
          </button>
        </div>

        {errorForm && (
          <Alert severity="error" sx={{ mb: 2, borderRadius: '8px', fontSize: '12.5px' }}>
            {errorForm}
          </Alert>
        )}

        {/* SECCIÓN 1: CLIENTE / PROSPECTO */}
        <section className="form-section">
          <div className="section-header" style={{ justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span className="section-icon"><BusinessIcon /></span>
              <h3 className="section-title">
                {tipoEmision === 'RAPIDA' ? '1. Prospecto o Cliente (Sin fricción)' : '1. Datos Fiscales del Cliente (VEF-04)'}
              </h3>
            </div>
            {tipoEmision === 'RAPIDA' && (
              <FormControlLabel
                control={
                  <Switch
                    size="small"
                    checked={usarProspectoRapido}
                    onChange={(e) => {
                      setUsarProspectoRapido(e.target.checked);
                      if (e.target.checked) setClienteSeleccionado(null);
                    }}
                  />
                }
                label={<span style={{ fontSize: '11.5px', fontWeight: 600, color: '#0369a1' }}>Prospecto nuevo</span>}
              />
            )}
          </div>

          {tipoEmision === 'RAPIDA' && usarProspectoRapido ? (
            <>
              <div className="form-row full-width">
                <TextField
                  label="Nombre o Empresa del Prospecto *"
                  placeholder="Ej. Alimentos del Bajío S.A. / Ing. Sofía Luna"
                  value={prospectoRapido.nombreEmpresa}
                  onChange={(e) => setProspectoRapido((prev) => ({ ...prev, nombreEmpresa: e.target.value }))}
                  size="small"
                  fullWidth
                />
              </div>
              <div className="form-row">
                <TextField
                  label="WhatsApp (10 dígitos)"
                  placeholder="Ej. 2221234567"
                  value={prospectoRapido.whatsapp}
                  onChange={(e) => setProspectoRapido((prev) => ({ ...prev, whatsapp: e.target.value }))}
                  size="small"
                  fullWidth
                />
                <TextField
                  label="Correo electrónico"
                  placeholder="contacto@empresa.com"
                  value={prospectoRapido.correo}
                  onChange={(e) => setProspectoRapido((prev) => ({ ...prev, correo: e.target.value }))}
                  size="small"
                  fullWidth
                />
              </div>
              <div style={{ fontSize: '11px', color: '#64748b', marginTop: '4px' }}>
                No requiere RFC ni domicilio fiscal. Podrás convertirla a <strong>VEF-04</strong> con 1 clic cuando el prospecto acepte.
              </div>
            </>
          ) : (
            <>
              <div className="form-row full-width">
                <AutocompleteClienteServidor
                  id="cotizacion-cliente-catalogo"
                  value={clienteSeleccionado}
                  onChange={(nuevo: ClienteOption | null) => setClienteSeleccionado(nuevo)}
                  name="cliente"
                  label={tipoEmision === 'FORMAL_VEF04' ? 'Cliente del Catálogo *' : 'Cliente del Catálogo'}
                  className="drawer-textfield"
                />
              </div>

              {tipoEmision === 'FORMAL_VEF04' && (
                <div
                  style={{
                    marginTop: '10px',
                    padding: '12px',
                    backgroundColor: '#f8fafc',
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '10px'
                  }}
                >
                  <div style={{ fontSize: '11.5px', fontWeight: 700, color: '#0f2a4a' }}>
                    Verificación Fiscal para Carátula VEF-04
                  </div>
                  <div className="form-row">
                    <TextField
                      label="Clave Cliente *"
                      size="small"
                      value={datosFiscales.claveCliente}
                      onChange={(e) => setDatosFiscales((p) => ({ ...p, claveCliente: e.target.value }))}
                      fullWidth
                    />
                    <TextField
                      label="RFC *"
                      size="small"
                      value={datosFiscales.rfc}
                      onChange={(e) => setDatosFiscales((p) => ({ ...p, rfc: e.target.value.toUpperCase() }))}
                      fullWidth
                    />
                  </div>
                  <div className="form-row full-width">
                    <TextField
                      label="Razón Social *"
                      size="small"
                      value={datosFiscales.razonSocial}
                      onChange={(e) => setDatosFiscales((p) => ({ ...p, razonSocial: e.target.value }))}
                      fullWidth
                    />
                  </div>
                  <div className="form-row full-width">
                    <TextField
                      label="Dirección Fiscal Completa *"
                      size="small"
                      value={datosFiscales.direccion}
                      onChange={(e) => setDatosFiscales((p) => ({ ...p, direccion: e.target.value }))}
                      fullWidth
                    />
                  </div>
                  <div className="form-row">
                    <TextField
                      label="Teléfono / WhatsApp *"
                      size="small"
                      value={datosFiscales.telefono}
                      onChange={(e) => setDatosFiscales((p) => ({ ...p, telefono: e.target.value }))}
                      fullWidth
                    />
                    <TextField
                      label="Atención a (Contacto) *"
                      placeholder="Ej. Ing. Roberto Méndez"
                      size="small"
                      value={datosFiscales.atencion}
                      onChange={(e) => setDatosFiscales((p) => ({ ...p, atencion: e.target.value }))}
                      fullWidth
                    />
                  </div>
                </div>
              )}
            </>
          )}
        </section>

        {/* SECCIÓN 2: PARTIDA / MODELO ANALÍTICO Y PARÁMETROS */}
        <section className="form-section">
          <div className="section-header" style={{ justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span className="section-icon"><ModelIcon /></span>
              <h3 className="section-title">2. Partida / Modelo Analítico y Parámetros NMX</h3>
            </div>
            <FormControlLabel
              control={
                <Switch
                  size="small"
                  checked={esModeloExclusivo}
                  onChange={(e) => setEsModeloExclusivo(e.target.checked)}
                />
              }
              label={<span style={{ fontSize: '11.5px', fontWeight: 600, color: '#475569' }}>Personalizado</span>}
            />
          </div>

          {!esModeloExclusivo ? (
            <div className="form-row full-width">
              <Autocomplete<ModeloOption, false, false, false>
                id="cotizacion-modelo-catalogo"
                options={catalogoModelos}
                value={modeloSeleccionado}
                onChange={(_event: SyntheticEvent, newValue: ModeloOption | null) => {
                  setSelectedModeloId(newValue ? String(newValue.id) : '');
                }}
                filterOptions={filtrarModelosCatalogo}
                getOptionLabel={etiquetaModeloCatalogo}
                getOptionKey={claveOpcionCatalogo}
                isOptionEqualToValue={mismaOpcionCatalogo}
                renderOption={(props, option: ModeloOption) => {
                  const { key, ...liProps } = props;
                  return <OpcionModeloCatalogo key={key} liProps={liProps} modelo={option} />;
                }}
                noOptionsText={TEXTO_SIN_MODELOS}
                loading={loadingModelos}
                loadingText="Cargando modelos..."
                autoHighlight
                fullWidth
                size="small"
                slotProps={SLOT_PROPS_AUTOCOMPLETE_CATALOGO}
                renderInput={(params: AutocompleteRenderInputParams) => (
                  <TextField
                    {...params}
                    label={loadingModelos ? 'Cargando modelos...' : 'Modelo del Catálogo ICAYS *'}
                    placeholder="Busca por folio, matriz, norma, modalidad o descripción"
                  />
                )}
              />
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div className="form-row">
                <TextField
                  label="Folio / Clave Servicio"
                  placeholder="Ej. MOD-ESP-01"
                  value={modeloExclusivo.folioModelo}
                  onChange={(e) => setModeloExclusivo((p) => ({ ...p, folioModelo: e.target.value }))}
                  size="small"
                  fullWidth
                />
                <TextField
                  select
                  label="Matriz *"
                  value={modeloExclusivo.matriz}
                  onChange={(e) => setModeloExclusivo((p) => ({ ...p, matriz: e.target.value }))}
                  size="small"
                  fullWidth
                >
                  <MenuItem value="AGUAS">AGUAS</MenuItem>
                  <MenuItem value="ALIMENTOS">ALIMENTOS</MenuItem>
                  <MenuItem value="EMISIONES">EMISIONES (Fuentes Fijas)</MenuItem>
                  <MenuItem value="LABORALES">AMBIENTE LABORAL</MenuItem>
                  <MenuItem value="SUELOS">SUELOS / RESIDUOS</MenuItem>
                </TextField>
              </div>
              <div className="form-row">
                <TextField
                  label="Norma Oficial (NOM / NMX)"
                  placeholder="Ej. NOM-001-SEMARNAT-2021"
                  value={modeloExclusivo.norma}
                  onChange={(e) => setModeloExclusivo((p) => ({ ...p, norma: e.target.value }))}
                  size="small"
                  fullWidth
                />
                <TextField
                  label="Precio Unitario Base (MXN) *"
                  type="number"
                  slotProps={{ htmlInput: { min: 0, step: '0.01' } }}
                  value={modeloExclusivo.precioBase}
                  onChange={(e) => setModeloExclusivo((p) => ({ ...p, precioBase: e.target.value }))}
                  size="small"
                  fullWidth
                />
              </div>
              <div className="form-row full-width">
                <TextField
                  label="Descripción del Servicio"
                  value={modeloExclusivo.descripcion}
                  onChange={(e) => setModeloExclusivo((p) => ({ ...p, descripcion: e.target.value }))}
                  size="small"
                  multiline
                  rows={2}
                  fullWidth
                />
              </div>
            </div>
          )}

          {/* TABLA DE PARÁMETROS DEL MODELO CON BADGES *S */}
          {(modeloSeleccionado || esModeloExclusivo) && (
            <div style={{ marginTop: '12px', border: '1px solid #e2e8f0', borderRadius: '8px', overflow: 'hidden' }}>
              <div
                style={{
                  backgroundColor: '#f8fafc',
                  padding: '8px 12px',
                  borderBottom: '1px solid #e2e8f0',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '6px'
                }}
              >
                <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#0f2a4a' }}>
                  Parámetros incluidos ({matrizActiva})
                </span>
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                  {(['A', 'NA', 'SE', 'SENA'] as const).map((code) => {
                    const st = ESTATUS_S_META[code];
                    return (
                      <span
                        key={code}
                        title={st.description}
                        style={{
                          fontSize: '10px',
                          fontWeight: 700,
                          padding: '1px 6px',
                          borderRadius: '999px',
                          backgroundColor: st.bg,
                          color: st.color,
                          border: `1px solid ${st.border}`
                        }}
                      >
                        {st.label}: {st.description.split(' ')[0]}
                      </span>
                    );
                  })}
                </div>
              </div>
              <div style={{ maxHeight: '165px', overflowY: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11.5px' }}>
                  <thead>
                    <tr style={{ backgroundColor: '#ffffff', borderBottom: '1px solid #e2e8f0', color: '#475569' }}>
                      <th style={{ textAlign: 'left', padding: '6px 10px' }}>Parámetro</th>
                      <th style={{ textAlign: 'left', padding: '6px 8px' }}>Unidad</th>
                      <th style={{ textAlign: 'left', padding: '6px 8px' }}>Método / NMX</th>
                      <th style={{ textAlign: 'center', padding: '6px 8px' }}>*S</th>
                    </tr>
                  </thead>
                  <tbody>
                    {parametrosModelo.map((p) => {
                      const st = ESTATUS_S_META[p.estatusS];
                      return (
                        <tr key={p.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                          <td style={{ padding: '5px 10px', color: '#0f172a', fontWeight: 500 }}>{p.parametro}</td>
                          <td style={{ padding: '5px 8px', color: '#64748b' }}>{p.unidad}</td>
                          <td style={{ padding: '5px 8px', color: '#475569', fontFamily: 'monospace', fontSize: '11px' }}>
                            {p.normaNmx}
                          </td>
                          <td style={{ padding: '5px 8px', textAlign: 'center' }}>
                            <span
                              title={st.description}
                              style={{
                                display: 'inline-block',
                                fontSize: '10px',
                                fontWeight: 800,
                                padding: '2px 7px',
                                borderRadius: '999px',
                                backgroundColor: st.bg,
                                color: st.color,
                                border: `1px solid ${st.border}`
                              }}
                            >
                              {st.label}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>

        {/* SECCIÓN 3: PARÁMETROS ECONÓMICOS Y OPERATIVOS VEF-04 */}
        <section className="form-section">
          <div className="section-header">
            <span className="section-icon"><CalculatorIcon /></span>
            <h3 className="section-title">
              3. Alcance Operativo, Vigencia y Precios
            </h3>
          </div>

          <div className="form-row">
            <TextField
              type="number"
              label="Puntos de Muestreo *"
              slotProps={{ htmlInput: { min: 1, max: 10000 } }}
              value={puntosMuestreo}
              onChange={(e) => setPuntosMuestreo(e.target.value)}
              onBlur={() => {
                const parsed = parseInt(puntosMuestreo, 10);
                setPuntosMuestreo(String(Number.isFinite(parsed) && parsed >= 1 ? Math.min(10000, parsed) : 1));
              }}
              size="small"
              fullWidth
            />
            <TextField
              select
              label="Responsable de Muestreo"
              value={datosOperativos.responsableMuestreo}
              onChange={(e) =>
                setDatosOperativos((p) => ({
                  ...p,
                  responsableMuestreo: e.target.value as ResponsableMuestreo
                }))
              }
              size="small"
              fullWidth
            >
              {(Object.keys(RESPONSABLE_MUESTREO_LABELS) as ResponsableMuestreo[]).map((key) => (
                <MenuItem key={key} value={key}>
                  {RESPONSABLE_MUESTREO_LABELS[key]}
                </MenuItem>
              ))}
            </TextField>
          </div>

          <div className="form-row">
            <TextField
              type="number"
              label="Descuento (%)"
              slotProps={{ htmlInput: { min: 0, max: 100, step: '0.5' } }}
              value={descuentoPorcentaje}
              onChange={(e) => setDescuentoPorcentaje(e.target.value)}
              onBlur={() => {
                const parsed = parseFloat(descuentoPorcentaje);
                setDescuentoPorcentaje(String(Number.isFinite(parsed) ? Math.min(100, Math.max(0, parsed)) : 0));
              }}
              size="small"
              fullWidth
            />
            <TextField
              type="number"
              label="Vigencia (Días)"
              slotProps={{ htmlInput: { min: 1, max: 365 } }}
              value={vigenciaDias}
              onChange={(e) => setVigenciaDias(e.target.value)}
              onBlur={() => {
                const parsed = parseInt(vigenciaDias, 10);
                setVigenciaDias(String(Number.isFinite(parsed) && parsed >= 1 ? Math.min(365, parsed) : 1));
              }}
              size="small"
              fullWidth
            />
          </div>

          {/* CAMPOS OPERATIVOS EXCLUSIVOS DE FORMAL VEF-04 */}
          {tipoEmision === 'FORMAL_VEF04' && (
            <div
              style={{
                marginTop: '10px',
                padding: '12px',
                backgroundColor: '#f8fafc',
                borderRadius: '8px',
                border: '1px solid #e2e8f0',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px'
              }}
            >
              <div style={{ fontSize: '11.5px', fontWeight: 700, color: '#0f2a4a' }}>
                Condiciones Operativas del Formato Oficial VEF-04
              </div>

              <div className="form-row">
                <TextField
                  select
                  label="Frecuencia del Servicio"
                  value={datosOperativos.frecuenciaServicio}
                  onChange={(e) =>
                    setDatosOperativos((p) => ({
                      ...p,
                      frecuenciaServicio: e.target.value as FrecuenciaServicio
                    }))
                  }
                  size="small"
                  fullWidth
                >
                  {(Object.keys(FRECUENCIA_SERVICIO_LABELS) as FrecuenciaServicio[]).map((k) => (
                    <MenuItem key={k} value={k}>
                      {FRECUENCIA_SERVICIO_LABELS[k]}
                    </MenuItem>
                  ))}
                </TextField>

                <TextField
                  select
                  label="Frecuencia de Muestreo"
                  value={datosOperativos.frecuenciaMuestreo}
                  onChange={(e) =>
                    setDatosOperativos((p) => ({
                      ...p,
                      frecuenciaMuestreo: e.target.value as FrecuenciaMuestreo
                    }))
                  }
                  size="small"
                  fullWidth
                >
                  {(Object.keys(FRECUENCIA_MUESTREO_LABELS) as FrecuenciaMuestreo[]).map((k) => (
                    <MenuItem key={k} value={k}>
                      {FRECUENCIA_MUESTREO_LABELS[k]}
                    </MenuItem>
                  ))}
                </TextField>
              </div>

              <div className="form-row full-width">
                <TextField
                  label="Identificación del Punto de Muestreo"
                  value={datosOperativos.puntoMuestreo}
                  onChange={(e) => setDatosOperativos((p) => ({ ...p, puntoMuestreo: e.target.value }))}
                  size="small"
                  fullWidth
                />
              </div>

              <div className="form-row">
                <TextField
                  select
                  label="Forma de Pago"
                  value={datosOperativos.formaPago}
                  onChange={(e) =>
                    setDatosOperativos((p) => ({
                      ...p,
                      formaPago: e.target.value as FormaPagoVEF04
                    }))
                  }
                  size="small"
                  fullWidth
                >
                  {(Object.keys(FORMA_PAGO_LABELS) as FormaPagoVEF04[]).map((k) => (
                    <MenuItem key={k} value={k}>
                      {FORMA_PAGO_LABELS[k]}
                    </MenuItem>
                  ))}
                </TextField>

                <TextField
                  select
                  label="Tiempo de Entrega de Informes"
                  value={datosOperativos.tiempoEntrega}
                  onChange={(e) =>
                    setDatosOperativos((p) => ({
                      ...p,
                      tiempoEntrega: e.target.value as TiempoEntregaVEF04
                    }))
                  }
                  size="small"
                  fullWidth
                >
                  {(Object.keys(TIEMPO_ENTREGA_LABELS) as TiempoEntregaVEF04[]).map((k) => (
                    <MenuItem key={k} value={k}>
                      {TIEMPO_ENTREGA_LABELS[k]}
                    </MenuItem>
                  ))}
                </TextField>
              </div>

              <FormControlLabel
                control={
                  <Checkbox
                    size="small"
                    checked={datosOperativos.capacidadInstaladaLAF124}
                    onChange={(e) =>
                      setDatosOperativos((p) => ({
                        ...p,
                        capacidadInstaladaLAF124: e.target.checked
                      }))
                    }
                  />
                }
                label={
                  <span style={{ fontSize: '12px', color: '#0f2a4a', fontWeight: 600 }}>
                    Capacidad Instalada <strong>LAF-124</strong> verificada y vigente al día previo
                  </span>
                }
              />
            </div>
          )}
        </section>

        {/* SECCIÓN 4: BLOQUE COLAPSABLE DE SERVICIO ESPECIAL / FUERA DE ESTÁNDAR */}
        <section
          className="form-section"
          style={{
            border: condicionEspecial.activa ? '1.5px solid #f59e0b' : '1px solid #e2e8f0',
            backgroundColor: condicionEspecial.activa ? '#fffbeb' : '#ffffff',
            borderRadius: '10px',
            padding: '12px 14px'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
            <div>
              <div style={{ fontSize: '13px', fontWeight: 700, color: '#0f2a4a' }}>
                4. Servicio Especial / Fuera de Estándar
              </div>
              <div style={{ fontSize: '11px', color: '#64748b' }}>
                {condicionEspecial.activa
                  ? 'Recargo operativo activo · Requiere validación LAF-124 y autorización de Jefatura'
                  : 'Estándar activo: 0% recargo · Horario hábil L–V 08:30–17:00'}
              </div>
            </div>
            <Switch
              checked={condicionEspecial.activa}
              color="warning"
              onChange={(e) => {
                const activo = e.target.checked;
                setCondicionEspecial((prev) => ({
                  ...prev,
                  activa: activo,
                  motivos: activo ? prev.motivos : [],
                  recargoPorcentaje: activo ? prev.recargoPorcentaje : 0,
                  recargoMontoFijo: activo ? prev.recargoMontoFijo : 0
                }));
              }}
            />
          </div>

          <Collapse in={condicionEspecial.activa}>
            <div style={{ marginTop: '12px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <Alert severity="warning" sx={{ fontSize: '11.5px', py: 0.5, borderRadius: '8px' }}>
                <strong>Regla SGC / Comercial:</strong> Al activar condiciones especiales se requiere verificación de{' '}
                <strong>Capacidad Instalada (LAF-124)</strong> y aprobación de{' '}
                <strong>Jefa de Ventas / Jefatura de Laboratorio</strong> (estatus inicial: <code>PENDIENTE</code>).
              </Alert>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                {MOTIVO_ESPECIAL_OPTIONS.map((opt) => {
                  const checked = condicionEspecial.motivos.includes(opt.value);
                  return (
                    <label
                      key={opt.value}
                      style={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: '6px',
                        padding: '8px',
                        borderRadius: '8px',
                        border: checked ? '1.5px solid #d97706' : '1px solid #e2e8f0',
                        backgroundColor: checked ? '#fef3c7' : '#ffffff',
                        cursor: 'pointer'
                      }}
                    >
                      <Checkbox
                        size="small"
                        checked={checked}
                        onChange={() => toggleMotivoEspecial(opt.value)}
                        sx={{ p: 0.25 }}
                      />
                      <div>
                        <div style={{ fontSize: '11.5px', fontWeight: 700, color: '#0f172a' }}>{opt.label}</div>
                        <div style={{ fontSize: '10.5px', color: '#64748b' }}>{opt.helper}</div>
                      </div>
                    </label>
                  );
                })}
              </div>

              <div className="form-row">
                <TextField
                  type="number"
                  label="Recargo Porcentual (%)"
                  placeholder="Ej. 50 o 100"
                  slotProps={{ htmlInput: { min: 0, max: 300, step: '5' } }}
                  value={condicionEspecial.recargoPorcentaje}
                  onChange={(e) =>
                    setCondicionEspecial((p) => ({
                      ...p,
                      recargoPorcentaje: Math.max(0, parseFloat(e.target.value) || 0)
                    }))
                  }
                  size="small"
                  fullWidth
                />
                <TextField
                  type="number"
                  label="Recargo Monto Fijo (MXN)"
                  placeholder="Ej. 1500.00"
                  slotProps={{ htmlInput: { min: 0, step: '50' } }}
                  value={condicionEspecial.recargoMontoFijo}
                  onChange={(e) =>
                    setCondicionEspecial((p) => ({
                      ...p,
                      recargoMontoFijo: Math.max(0, parseFloat(e.target.value) || 0)
                    }))
                  }
                  size="small"
                  fullWidth
                />
              </div>

              <div className="form-row full-width">
                <TextField
                  select
                  label="Presentación del recargo en vista del cliente"
                  value={condicionEspecial.visualizacion}
                  onChange={(e) =>
                    setCondicionEspecial((p) => ({
                      ...p,
                      visualizacion: e.target.value as 'DESGLOSADO' | 'INTEGRADO'
                    }))
                  }
                  size="small"
                  fullWidth
                >
                  <MenuItem value="DESGLOSADO">Mostrar desglosado como partida/renglón aparte</MenuItem>
                  <MenuItem value="INTEGRADO">Integrar proporcionalmente al precio unitario</MenuItem>
                </TextField>
              </div>
            </div>
          </Collapse>
        </section>

        {/* SECCIÓN 5: NOTAS OPERATIVAS INTELIGENTES */}
        <section className="form-section">
          <div className="section-header" style={{ justifyContent: 'space-between' }}>
            <h3 className="section-title">5. Notas Operativas Inteligentes</h3>
            {(matrizActiva.includes('AGUA') || matrizActiva.includes('ALIMENT')) && (
              <FormControlLabel
                control={
                  <Checkbox
                    size="small"
                    checked={incluirInformeImpreso}
                    onChange={(e) => setIncluirInformeImpreso(e.target.checked)}
                  />
                }
                label={<span style={{ fontSize: '11px', color: '#475569' }}>Incluir 1 informe impreso</span>}
              />
            )}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {notasOperativas.map((nota) => (
              <div
                key={nota.id}
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '8px',
                  padding: '7px 10px',
                  borderRadius: '7px',
                  border: '1px solid #e2e8f0',
                  backgroundColor: nota.activa ? '#f8fafc' : '#ffffff',
                  opacity: nota.activa ? 1 : 0.65
                }}
              >
                <Checkbox
                  size="small"
                  checked={nota.activa}
                  disabled={Boolean(nota.obligatoria)}
                  onChange={() => handleToggleNota(nota.id)}
                  sx={{ p: 0.25 }}
                />
                <div style={{ flex: 1, fontSize: '11.5px', color: '#334155', lineHeight: 1.4 }}>
                  {nota.obligatoria && (
                    <span
                      style={{
                        display: 'inline-block',
                        fontSize: '9.5px',
                        fontWeight: 800,
                        color: '#0369a1',
                        backgroundColor: '#e0f2fe',
                        padding: '1px 5px',
                        borderRadius: '4px',
                        marginRight: '6px'
                      }}
                    >
                      OBLIGATORIA
                    </span>
                  )}
                  {nota.descripcion}
                </div>
                {!nota.esPredefinida && (
                  <Button
                    size="small"
                    color="error"
                    onClick={() => handleEliminarNotaManual(nota.id)}
                    sx={{ minWidth: 'auto', px: 1, fontSize: '11px', textTransform: 'none' }}
                  >
                    Quitar
                  </Button>
                )}
              </div>
            ))}
          </div>

          <div style={{ display: 'flex', gap: '8px', marginTop: '10px' }}>
            <TextField
              size="small"
              placeholder="Agregar nota operativa manual adicional..."
              value={nuevaNotaManual}
              onChange={(e) => setNuevaNotaManual(e.target.value)}
              fullWidth
            />
            <Button
              type="button"
              variant="outlined"
              size="small"
              onClick={handleAgregarNotaManual}
              sx={{ textTransform: 'none', fontWeight: 600, whiteSpace: 'nowrap' }}
            >
              + Agregar nota
            </Button>
          </div>
        </section>

        {/* RESUMEN FINANCIERO EN VIVO */}
        <section
          style={{
            backgroundColor: '#0f2a4a',
            color: '#ffffff',
            borderRadius: '10px',
            padding: '14px 16px',
            marginBottom: '8px'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', opacity: 0.9, marginBottom: '4px' }}>
            <span>
              Subtotal ({calculos.puntosMuestreo} {calculos.puntosMuestreo === 1 ? 'punto' : 'puntos'} × {formatMoneyMXN(calculos.precioUnitarioMostrado)})
            </span>
            <strong>{formatMoneyMXN(calculos.subtotalBruto)}</strong>
          </div>
          {calculos.montoDescuento > 0 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: '#86efac', marginBottom: '4px' }}>
              <span>Descuento ({calculos.descuentoPorcentaje}%)</span>
              <strong>-{formatMoneyMXN(calculos.montoDescuento)}</strong>
            </div>
          )}
          {condicionEspecial.activa && calculos.montoRecargo > 0 && condicionEspecial.visualizacion === 'DESGLOSADO' && (
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: '#fde68a', marginBottom: '4px' }}>
              <span>Recargo Servicio Especial</span>
              <strong>+{formatMoneyMXN(calculos.montoRecargo)}</strong>
            </div>
          )}
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', opacity: 0.9, marginBottom: '6px' }}>
            <span>IVA (16%)</span>
            <strong>{formatMoneyMXN(calculos.iva)}</strong>
          </div>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'baseline',
              borderTop: '1px solid rgba(255,255,255,0.2)',
              paddingTop: '8px'
            }}
          >
            <span style={{ fontSize: '13px', fontWeight: 700 }}>TOTAL ESTIMADO (MXN)</span>
            <span style={{ fontSize: '20px', fontWeight: 800, color: '#38bdf8' }}>
              {formatMoneyMXN(calculos.total)}
            </span>
          </div>
          <div style={{ fontSize: '10.5px', opacity: 0.78, marginTop: '4px', textAlign: 'right' }}>
            ({numeroALetrasMXN(calculos.total)})
          </div>
        </section>

        {/* ACCIONES DEL PIE */}
        <footer className="drawer-footer" style={{ padding: '12px 0 4px', display: 'flex', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', gap: '8px' }}>
            <Button
              type="button"
              variant="outlined"
              size="small"
              onClick={onClose}
              disabled={guardando}
              sx={{ textTransform: 'none', fontWeight: 600 }}
            >
              Cancelar
            </Button>
            {onAbrirVistaPrevia && (
              <Button
                type="button"
                variant="outlined"
                size="small"
                startIcon={<PreviewEyeIcon />}
                onClick={handleVistaPreviaBorrador}
                disabled={guardando}
                sx={{ textTransform: 'none', fontWeight: 600, color: '#0f2a4a', borderColor: '#94a3b8' }}
              >
                Vista Previa {tipoEmision === 'RAPIDA' ? 'Rápida' : 'VEF-04'}
              </Button>
            )}
          </div>

          <Button
            type="submit"
            variant="contained"
            size="small"
            disabled={guardando}
            sx={{
              textTransform: 'none',
              fontWeight: 700,
              backgroundColor: tipoEmision === 'RAPIDA' ? '#0284c7' : '#0f2a4a',
              borderRadius: '8px',
              px: 2.5,
              '&:hover': { backgroundColor: tipoEmision === 'RAPIDA' ? '#0369a1' : '#1e3a5f' }
            }}
          >
            {guardando
              ? 'Emitiendo...'
              : esFormalizacion
                ? 'Guardar Formalización VEF-04'
                : tipoEmision === 'RAPIDA'
                  ? 'Emitir Cotización Rápida'
                  : 'Emitir Cotización Oficial VEF-04'}
          </Button>
        </footer>
      </form>
    </Drawer>
  );
}
