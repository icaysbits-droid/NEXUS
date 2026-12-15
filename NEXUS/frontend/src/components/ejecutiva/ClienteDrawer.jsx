import { useState, useRef, useEffect } from 'react';
import Drawer from '@mui/material/Drawer';
import IconButton from '@mui/material/IconButton';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import MenuItem from '@mui/material/MenuItem';
import SvgIcon from '@mui/material/SvgIcon';
import CircularProgress from '@mui/material/CircularProgress';
import Alert from '@mui/material/Alert';
import { extraerDatosCsf, getSiguienteClave } from '../../services/clientService';
import {
  FORMULARIO_CLIENTE_VACIO,
  describirCamposActualizados,
  fusionarDatosCsf,
  unirCamposActualizados,
  validarArchivoCsf,
} from '../../services/csfClienteMapper';
import '../../css/ClienteDrawer.css';

// Icono Cerrar (X)
function CloseIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 20 }}>
      <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" />
    </SvgIcon>
  );
}

// Icono Cargar PDF
function UploadPdfIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 18 }}>
      <path d="M14 2H6c-1.1 0-1.99.9-1.99 2L4 20c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8l-6-6zm2 16H8v-2h8v2zm0-4H8v-2h8v2zm-3-5V3.5L18.5 9H13z" />
    </SvgIcon>
  );
}

// Icono Sección: Edificio / Empresa
function BusinessIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 18 }}>
      <path d="M12 7V3H2v18h20V7H12zM6 19H4v-2h2v2zm0-4H4v-2h2v2zm0-4H4V9h2v2zm0-4H4V5h2v2zm4 12H8v-2h2v2zm0-4H8v-2h2v2zm0-4H8V9h2v2zm0-4H8V5h2v2zm10 12h-8v-2h2v-2h-2v-2h2v-2h-2V9h8v10zm-2-8h-2v2h2v-2zm0 4h-2v2h2v-2z" />
    </SvgIcon>
  );
}

// Icono Sección: SAT / Documento Fiscal
function ReceiptIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 18 }}>
      <path d="M18 17H6v-2h12v2zm0-4H6v-2h12v2zm0-4H6V7h12v2zM3 22l1.5-1.5L6 22l1.5-1.5L9 22l1.5-1.5L12 22l1.5-1.5L15 22l1.5-1.5L18 22l1.5-1.5L21 22V2l-1.5 1.5L18 2l-1.5 1.5L15 2l-1.5 1.5L12 2l-1.5 1.5L9 2 7.5 3.5 6 2 4.5 3.5 3 2v20z" />
    </SvgIcon>
  );
}

// Icono Sección: Ubicación / Domicilio
function LocationIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 18 }}>
      <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z" />
    </SvgIcon>
  );
}

// Icono Sección: Contacto / Teléfono
function ContactIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 18 }}>
      <path d="M20 15.5c-1.25 0-2.45-.2-3.57-.57-.35-.11-.74-.03-1.02.24l-2.2 2.2c-2.83-1.44-5.15-3.75-6.59-6.58l2.2-2.21c.28-.27.36-.66.25-1.01C8.7 6.45 8.5 5.25 8.5 4c0-.55-.45-1-1-1H4c-.55 0-1 .45-1 1 0 9.39 7.61 17 17 17 .55 0 1-.45 1-1v-3.5c0-.55-.45-1-1-1z" />
    </SvgIcon>
  );
}

const REGIMENES_FISCALES = [
  { value: '601', label: '601 - General de Ley Personas Morales' },
  { value: '603', label: '603 - Personas Morales con Fines no Lucrativos' },
  { value: '605', label: '605 - Sueldos y Salarios' },
  { value: '606', label: '606 - Arrendamiento' },
  { value: '612', label: '612 - Personas Físicas con Actividades Empresariales' },
  { value: '621', label: '621 - Incorporación Fiscal (RIF)' },
  { value: '626', label: '626 - Régimen Simplificado de Confianza (RESICO)' },
];

const MENSAJE_BANNER_CSF =
  'Datos fiscales extraídos automáticamente de la Constancia de Situación Fiscal (SAT). Verifica los campos marcados y haz clic en Guardar para actualizar el expediente.';

// Referencias estables: un literal [] en cada render reiniciaría el formulario abierto.
const SIN_CAMPOS_CSF = [];

/**
 * Drawer de alta y edición del expediente del cliente.
 * - Alta: `initialData = null`.
 * - Edición (p. ej. desde el ícono de CSF de la tabla): `initialData` es el formulario ya fusionado,
 *   `camposCsfIniciales` los campos que llenó la CSF y `avisoRfcCsf` el aviso de RFC distinto.
 * `onSave` debe devolver una promesa: si falla, el drawer sigue abierto y muestra el error.
 */
export default function ClienteDrawer({
  open,
  onClose,
  onSave,
  initialData = null,
  clientesExistentes = [],
  camposCsfIniciales = SIN_CAMPOS_CSF,
  avisoRfcCsf = null,
  rfcSoloLectura = false,
}) {
  const [formData, setFormData] = useState(FORMULARIO_CLIENTE_VACIO);
  const [cargandoCsf, setCargandoCsf] = useState(false);
  const [camposCsf, setCamposCsf] = useState(SIN_CAMPOS_CSF);
  const [csfCargada, setCsfCargada] = useState(false);
  const [avisoRfc, setAvisoRfc] = useState(null);
  const [errorDrawer, setErrorDrawer] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const fileInputRef = useRef(null);

  const esEdicion = Boolean(initialData);

  // Calcula el respaldo local de siguiente clave a partir de los clientes ya cargados en tabla
  const calcularClaveLocal = (lista = []) => {
    let maxNum = Array.isArray(lista) ? lista.length : 0;
    if (Array.isArray(lista)) {
      lista.forEach((c) => {
        const raw = c?.claveCliente || c?.clave_cliente || '';
        const digitos = String(raw).replace(/[^0-9]/g, '');
        if (digitos) {
          const n = parseInt(digitos, 10);
          if (!isNaN(n) && n > maxNum) maxNum = n;
        }
      });
    }
    return `CLI-${String(maxNum + 1).padStart(4, '0')}`;
  };

  // Al abrir el drawer: en edición se carga el expediente (ya fusionado con la CSF si aplica);
  // en alta se consulta la siguiente clave correlativa automática desde la BD.
  useEffect(() => {
    if (open) {
      setErrorDrawer(null);
      setGuardando(false);
      if (initialData) {
        setFormData({ ...FORMULARIO_CLIENTE_VACIO, ...initialData });
        setCamposCsf(camposCsfIniciales);
        setCsfCargada(camposCsfIniciales.length > 0 || Boolean(avisoRfcCsf));
        setAvisoRfc(avisoRfcCsf);
      } else {
        const claveRespaldo = calcularClaveLocal(clientesExistentes);
        setFormData({
          ...FORMULARIO_CLIENTE_VACIO,
          claveCliente: claveRespaldo,
        });
        setCamposCsf(SIN_CAMPOS_CSF);
        setCsfCargada(false);
        setAvisoRfc(null);
        getSiguienteClave().then((siguiente) => {
          const numBackend = parseInt(String(siguiente || '').replace(/[^0-9]/g, ''), 10) || 1;
          const numLocal = parseInt(claveRespaldo.replace(/[^0-9]/g, ''), 10) || 1;
          const numFinal = Math.max(numBackend, numLocal);
          setFormData((prev) => ({
            ...prev,
            claveCliente: `CLI-${String(numFinal).padStart(4, '0')}`,
          }));
        });
      }
    } else {
      setFormData(FORMULARIO_CLIENTE_VACIO);
      setCamposCsf(SIN_CAMPOS_CSF);
      setCsfCargada(false);
      setAvisoRfc(null);
      setErrorDrawer(null);
    }
  }, [initialData, open, clientesExistentes, camposCsfIniciales, avisoRfcCsf]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  // Carga de la CSF desde el propio drawer: misma fusión segura que el ícono de la tabla
  // (solo datos fiscales y de domicilio; estatus, tipo de empresa y clave no se tocan).
  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (!file) return;

    const errorArchivo = validarArchivoCsf(file);
    if (errorArchivo) {
      setErrorDrawer(errorArchivo);
      return;
    }

    setErrorDrawer(null);
    setCargandoCsf(true);
    try {
      const datosExtraidos = await extraerDatosCsf(file);
      const fusion = fusionarDatosCsf(formData, datosExtraidos, {
        puedeCambiarRfc: !rfcSoloLectura,
      });
      setFormData(fusion.formulario);
      setCamposCsf((prev) => unirCamposActualizados(prev, fusion.camposActualizados));
      setCsfCargada(true);
      setAvisoRfc(
        fusion.rfcNoCoincide
          ? { rfcCsf: fusion.rfcNoCoincide, rfcExpediente: formData.rfc, conservado: fusion.rfcConservado }
          : null
      );
    } catch (err) {
      // 401: el aviso global de sesión expirada ya se encarga.
      if (err?.status !== 401) {
        setErrorDrawer(err?.message || 'No se pudo procesar la Constancia de Situación Fiscal.');
      }
    } finally {
      setCargandoCsf(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const dataAguardar = {
      ...formData,
      razonSocial: formData.razonSocial?.trim() || 'PROSPECTO PENDIENTE',
      rfc: formData.rfc?.trim() || '',
      estatus: formData.estatus || 'ACTIVO',
    };
    if (!onSave) {
      onClose();
      return;
    }
    setErrorDrawer(null);
    setGuardando(true);
    try {
      await onSave(dataAguardar);
      onClose();
    } catch (err) {
      if (err?.status !== 401) {
        setErrorDrawer(err?.message || 'No se pudo guardar el expediente del cliente.');
      }
    } finally {
      setGuardando(false);
    }
  };

  // Resaltado de los campos que completó o modificó la CSF.
  const propsCampo = (nombre, helperTextBase) => {
    const marcado = camposCsf.includes(nombre);
    return {
      className: `drawer-textfield${marcado ? ' campo-csf-actualizado' : ''}`,
      helperText: marcado ? (
        <span className="badge-csf-actualizado">Actualizado desde CSF</span>
      ) : (
        helperTextBase
      ),
    };
  };

  const resumenCampos = describirCamposActualizados(camposCsf);

  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={guardando ? undefined : onClose}
      classes={{ paper: 'drawer-paper' }}
    >
      {/* Input oculto para carga de PDF */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        accept=".pdf,application/pdf"
        style={{ display: 'none' }}
      />

      {/* 1. ENCABEZADO FIJO */}
      <header className="drawer-header">
        <div>
          <h2 className="drawer-title">
            {esEdicion ? 'Actualizar expediente del cliente' : 'Alta de Nuevo Cliente'}
          </h2>
          <p className="drawer-subtitle">
            {esEdicion
              ? `${formData.claveCliente || 'Cliente'} · Verifica los datos fiscales y de domicilio antes de guardar`
              : 'Ingresa los datos generales, fiscales y de localización'}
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
        {errorDrawer && (
          <Alert severity="error" onClose={() => setErrorDrawer(null)} sx={{ borderRadius: '8px' }}>
            {errorDrawer}
          </Alert>
        )}

        {esEdicion && csfCargada && (
          <Alert severity="info" className="drawer-csf-resultado" sx={{ borderRadius: '8px' }}>
            {MENSAJE_BANNER_CSF}
            <div className="drawer-csf-resultado-campos">
              {camposCsf.length > 0
                ? `Campos actualizados: ${resumenCampos}.`
                : 'La constancia coincide con el expediente: no hubo cambios en los datos fiscales.'}
            </div>
          </Alert>
        )}

        {avisoRfc && (
          <Alert severity="warning" sx={{ borderRadius: '8px' }}>
            El RFC de la constancia (<strong>{avisoRfc.rfcCsf}</strong>) no coincide con el RFC
            registrado en el expediente (<strong>{avisoRfc.rfcExpediente || '—'}</strong>). Verifica
            que el PDF corresponda a este cliente antes de guardar.
            {avisoRfc.conservado
              ? ' El RFC registrado se conserva: solo la Jefa de Ventas puede cambiarlo.'
              : ' Al guardar, el RFC se actualizará con el de la constancia.'}
          </Alert>
        )}

        {/* Banner de acceso rápido para cargar CSF (PDF) */}
        <div className="drawer-csf-banner">
          <div className="csf-banner-text">
            <span className="csf-banner-title">
              {csfCargada ? '¿Cargaste el PDF equivocado?' : '¿Tienes la Constancia Fiscal?'}
            </span>
            <span className="csf-banner-desc">
              {csfCargada
                ? 'Puedes subir otra CSF (PDF, máx. 5 MB)'
                : 'Carga el PDF (máx. 5 MB) para auto-completar los datos fiscales'}
            </span>
          </div>
          <Button
            size="small"
            variant="outlined"
            disabled={cargandoCsf || guardando}
            onClick={() => fileInputRef.current?.click()}
            startIcon={cargandoCsf ? <CircularProgress size={16} /> : <UploadPdfIcon />}
            sx={{
              textTransform: 'none',
              fontWeight: 600,
              fontSize: '12px',
              borderRadius: '6px',
              backgroundColor: '#ffffff',
            }}
          >
            {cargandoCsf ? 'Analizando...' : csfCargada ? 'Subir otra CSF' : 'Subir CSF'}
          </Button>
        </div>

        {/* SECCIÓN 1: DATOS GENERALES */}
        <section className="form-section">
          <div className="section-header">
            <span className="section-icon"><BusinessIcon /></span>
            <h3 className="section-title">1. Datos Generales</h3>
          </div>

          <TextField
            name="razonSocial"
            label="Razón Social / Nombre Comercial"
            placeholder="Ej: Constructora del Valle S.A. de C.V. (o dejar vacío para Prospecto)"
            value={formData.razonSocial}
            onChange={handleChange}
            fullWidth
            size="small"
            variant="outlined"
            {...propsCampo('razonSocial')}
          />

          <div className="form-row">
            <TextField
              name="claveCliente"
              label="Clave Cliente (Automática)"
              value={formData.claveCliente || 'CLI-0001'}
              slotProps={{ input: { readOnly: true } }}
              size="small"
              variant="outlined"
              className="drawer-textfield"
              helperText="Generada automáticamente por NEXUS (No modificable)"
              sx={{
                '& .MuiInputBase-root': {
                  backgroundColor: '#f8fafc',
                  fontWeight: 700,
                  color: '#0033a0',
                },
              }}
            />

            <TextField
              select
              name="tipoEmpresa"
              label="Tipo de Empresa"
              value={formData.tipoEmpresa}
              onChange={handleChange}
              size="small"
              variant="outlined"
              className="drawer-textfield"
            >
              <MenuItem value="MATRIZ">MATRIZ</MenuItem>
              <MenuItem value="SUCURSAL">SUCURSAL</MenuItem>
            </TextField>
          </div>

          <TextField
            select
            name="estatus"
            label={esEdicion ? 'Estatus' : 'Estatus Inicial'}
            value={formData.estatus}
            onChange={handleChange}
            fullWidth
            size="small"
            variant="outlined"
            className="drawer-textfield"
          >
            <MenuItem value="ACTIVO">Activo</MenuItem>
            <MenuItem value="SEGUIMIENTO">Seguimiento</MenuItem>
            <MenuItem value="UNICO">Único</MenuItem>
          </TextField>
        </section>

        {/* SECCIÓN 2: INFORMACIÓN FISCAL (SAT) */}
        <section className="form-section">
          <div className="section-header">
            <span className="section-icon"><ReceiptIcon /></span>
            <h3 className="section-title">2. Información Fiscal (SAT)</h3>
          </div>

          <div className="form-row">
            <TextField
              name="rfc"
              label="RFC (Opcional)"
              placeholder="CVA080312AB1"
              value={formData.rfc}
              onChange={handleChange}
              size="small"
              variant="outlined"
              slotProps={{
                input: { readOnly: rfcSoloLectura },
                htmlInput: { maxLength: 13 },
              }}
              {...propsCampo(
                'rfc',
                rfcSoloLectura ? 'RFC registrado: solo la Jefa de Ventas puede cambiarlo' : undefined
              )}
            />

            <TextField
              name="curp"
              label="CURP (Opcional)"
              placeholder="18 caracteres"
              value={formData.curp}
              onChange={handleChange}
              size="small"
              variant="outlined"
              slotProps={{ htmlInput: { maxLength: 18 } }}
              {...propsCampo('curp')}
            />
          </div>

          <TextField
            select
            name="regimenFiscal"
            label="Régimen Fiscal (SAT)"
            value={formData.regimenFiscal}
            onChange={handleChange}
            fullWidth
            size="small"
            variant="outlined"
            {...propsCampo('regimenFiscal')}
          >
            {REGIMENES_FISCALES.map((r) => (
              <MenuItem key={r.value} value={r.value}>
                {r.label}
              </MenuItem>
            ))}
          </TextField>
        </section>

        {/* SECCIÓN 3: DOMICILIO FISCAL */}
        <section className="form-section">
          <div className="section-header">
            <span className="section-icon"><LocationIcon /></span>
            <h3 className="section-title">3. Domicilio Fiscal</h3>
          </div>

          <div className="form-row">
            <TextField
              name="codigoPostal"
              label="Código Postal (C.P.)"
              placeholder="03920"
              value={formData.codigoPostal}
              onChange={handleChange}
              size="small"
              variant="outlined"
              slotProps={{ htmlInput: { maxLength: 5 } }}
              {...propsCampo('codigoPostal')}
            />

            <TextField
              name="estado"
              label="Estado"
              placeholder="Ciudad de México"
              value={formData.estado}
              onChange={handleChange}
              size="small"
              variant="outlined"
              {...propsCampo('estado')}
            />
          </div>

          <TextField
            name="calle"
            label="Calle"
            placeholder="Av. Insurgentes Sur"
            value={formData.calle}
            onChange={handleChange}
            fullWidth
            size="small"
            variant="outlined"
            {...propsCampo('calle')}
          />

          <div className="form-row">
            <TextField
              name="numExterior"
              label="Núm. Exterior"
              placeholder="1450"
              value={formData.numExterior}
              onChange={handleChange}
              size="small"
              variant="outlined"
              {...propsCampo('numExterior')}
            />

            <TextField
              name="numInterior"
              label="Núm. Interior"
              placeholder="Piso 4"
              value={formData.numInterior}
              onChange={handleChange}
              size="small"
              variant="outlined"
              {...propsCampo('numInterior')}
            />
          </div>

          <div className="form-row">
            <TextField
              name="colonia"
              label="Colonia"
              placeholder="Actipan"
              value={formData.colonia}
              onChange={handleChange}
              size="small"
              variant="outlined"
              {...propsCampo('colonia')}
            />

            <TextField
              name="municipio"
              label="Municipio / Alcaldía"
              placeholder="Benito Juárez"
              value={formData.municipio}
              onChange={handleChange}
              size="small"
              variant="outlined"
              {...propsCampo('municipio')}
            />
          </div>
        </section>

        {/* SECCIÓN 4: CONTACTO Y LOCALIZACIÓN */}
        <section className="form-section">
          <div className="section-header">
            <span className="section-icon"><ContactIcon /></span>
            <h3 className="section-title">4. Contacto</h3>
          </div>

          <div className="form-row">
            <TextField
              name="telefono"
              label="Teléfono"
              placeholder="55 1234 5678"
              value={formData.telefono}
              onChange={handleChange}
              size="small"
              variant="outlined"
              {...propsCampo('telefono')}
            />

            <TextField
              name="paginaWeb"
              label="Página Web / Correo"
              placeholder="contacto@empresa.mx"
              value={formData.paginaWeb}
              onChange={handleChange}
              size="small"
              variant="outlined"
              {...propsCampo('paginaWeb')}
            />
          </div>
        </section>

        {/* 3. PIE FIJO CON ACCIONES */}
        <footer className="drawer-footer">
          <Button
            type="button"
            variant="outlined"
            onClick={onClose}
            disabled={guardando}
            className="btn-drawer-cancel"
          >
            Cancelar
          </Button>

          <Button
            type="submit"
            variant="contained"
            disabled={guardando || cargandoCsf}
            startIcon={guardando ? <CircularProgress size={16} color="inherit" /> : null}
            className="btn-drawer-submit"
          >
            {guardando ? 'Guardando...' : esEdicion ? 'Guardar cambios' : 'Guardar Cliente'}
          </Button>
        </footer>
      </form>
    </Drawer>
  );
}
