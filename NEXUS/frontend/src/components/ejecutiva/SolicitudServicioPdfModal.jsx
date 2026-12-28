import { useRef } from 'react';
import SvgIcon from '@mui/material/SvgIcon';
import logoIcaysOficial from '../../assets/iconos/icays_logo_oficial.png';
import { numeroALetrasMXN } from '../../utils/cotizacionVef04';
import { formatearDireccionClienteSs } from '../../services/solicitudServicioService';

function PdfFileIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 18 }}>
      <path d="M14 2H6c-1.1 0-1.99.9-1.99 2L4 20c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8l-6-6zm2 16H8v-2h8v2zm0-4H8v-2h8v2zm-3-5V3.5L18.5 9H13z" />
    </SvgIcon>
  );
}

function PrintIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 16 }}>
      <path d="M19 8H5c-1.66 0-3 1.34-3 3v6h4v4h12v-4h4v-6c0-1.66-1.34-3-3-3zm-3 11H8v-5h8v5zm3-7c-.55 0-1-.45-1-1s.45-1 1-1 1 .45 1 1-.45 1-1 1zm-1-9H6v4h12V3z" />
    </SvgIcon>
  );
}

const escapeHtml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const formatCurrency = (amount, decimals = 2) =>
  Number(amount || 0).toLocaleString('es-MX', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

const formatFechaMx = (iso) => {
  if (!iso) return '—';
  const parts = String(iso).split('T')[0].split('-');
  if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
  return String(iso);
};

/**
 * Visor / Impresión PDF del Formato Oficial VEF-01 (Solicitud de Servicios).
 * Soporta tanto la entidad persistida `solicitud` (PostgreSQL) como la firma heredada (`carpeta` + `servicio`).
 */
export default function SolicitudServicioPdfModal({ open, onClose, solicitud, carpeta, servicio }) {
  const sheetRef = useRef(null);

  if (!open) return null;
  if (!solicitud && (!carpeta || !servicio)) return null;

  // Normalizar datos para soportar ambos orígenes sin romper pantallas existentes
  const folioSS = solicitud?.folioSs || servicio?.folio_ss || 'SS-PENDIENTE';
  const fechaEmision = formatFechaMx(solicitud?.fechaEmision || servicio?.fecha_emision || new Date().toISOString().slice(0, 10));
  const claveCliente = solicitud?.cliente?.claveCliente || carpeta?.clave_cliente || '—';
  const razonSocial = solicitud?.cliente?.razonSocial || carpeta?.razon_social || 'Cliente';
  const direccion = solicitud?.cliente
    ? formatearDireccionClienteSs(solicitud.cliente)
    : (carpeta?.direccion || 'Sin dirección registrada');
  const rfc = solicitud?.cliente?.rfc || carpeta?.rfc || '—';
  const telefono = solicitud?.cliente?.telefono || carpeta?.telefono || '—';
  const atencion = solicitud?.atencion || '—';
  const giro = solicitud?.giro || '—';
  const facturarTexto = solicitud ? (solicitud.facturar ? 'SI' : 'NO') : 'SI';
  const formaPago = solicitud?.formaPago || 'CONTADO';
  const tiempoEntregaDias = solicitud?.tiempoEntregaDias || 10;

  const claveSgc = solicitud?.claveSgc || 'VEF-01';
  const revisionSgc = solicitud?.revisionSgc || '14';
  const fechaSgc = solicitud?.fechaSgc || '23/07/23';
  const actualizacionSgc = solicitud?.actualizacionSgc || '00';

  const partidas = Array.isArray(solicitud?.partidas) && solicitud.partidas.length > 0
    ? solicitud.partidas
    : [
        {
          cantidad: 1,
          clave: servicio?.modelo || 'SERV',
          descripcion: servicio?.descripcion || servicio?.modelo || 'Servicio analítico',
          norma: '',
          precioUnitario: Number(servicio?.monto || 0),
          importe: Number(servicio?.monto || 0),
        },
      ];

  const subtotal = solicitud ? Number(solicitud.subtotal || 0) : Number(servicio?.monto || 0);
  const descuento = solicitud ? Number(solicitud.descuento || 0) : 0;
  const impuesto = solicitud ? Number(solicitud.impuesto || 0) : Math.max(0, subtotal - descuento) * 0.16;
  const total = solicitud ? Number(solicitud.total || 0) : Math.max(0, subtotal - descuento) + impuesto;
  const totalEnLetras = numeroALetrasMXN(total);

  const fileName = `VEF-01_SS_${folioSS}_${claveCliente}.pdf`;

  const handlePrintPdf = () => {
    if (!sheetRef.current) return;
    const printWindow = window.open('', '_blank', 'width=960,height=820');
    if (!printWindow) {
      window.print();
      return;
    }

    printWindow.document.open();
    printWindow.document.write(`<!doctype html>
<html lang="es">
  <head>
    <meta charset="UTF-8" />
    <title>${escapeHtml(fileName)}</title>
    <style>
      @page { size: letter portrait; margin: 12mm; }
      body { margin: 0; padding: 0; font-family: Arial, Helvetica, sans-serif; color: #000; background: #fff; font-size: 11px; }
      .vef01-sheet { width: 100%; max-width: 780px; margin: 0 auto; }
      table { border-collapse: collapse; width: 100%; }
    </style>
  </head>
  <body>
    ${sheetRef.current.outerHTML}
    <script>
      window.onload = function() {
        setTimeout(function() { window.focus(); window.print(); }, 250);
      };
    </script>
  </body>
</html>`);
    printWindow.document.close();
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1400,
        backgroundColor: 'rgba(15, 23, 42, 0.65)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '20px',
      }}
      onClick={onClose}
    >
      <div
        style={{
          backgroundColor: '#f1f5f9',
          borderRadius: '14px',
          width: '100%',
          maxWidth: '900px',
          maxHeight: '92vh',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          boxShadow: '0 24px 60px rgba(0, 0, 0, 0.35)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Barra superior de acciones */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '12px 18px',
            backgroundColor: '#0f2a4a',
            color: '#ffffff',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700, fontSize: '14px' }}>
            <PdfFileIcon />
            <span>Solicitud de Servicios ({claveSgc}) — No. {folioSS}</span>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              type="button"
              onClick={handlePrintPdf}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 14px',
                borderRadius: '8px',
                border: 'none',
                backgroundColor: '#0284c7',
                color: '#ffffff',
                fontWeight: 700,
                fontSize: '12.5px',
                cursor: 'pointer',
              }}
            >
              <PrintIcon />
              Imprimir / Guardar PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              style={{
                padding: '6px 12px',
                borderRadius: '8px',
                border: '1px solid rgba(255,255,255,0.3)',
                backgroundColor: 'transparent',
                color: '#ffffff',
                fontWeight: 600,
                fontSize: '12.5px',
                cursor: 'pointer',
              }}
            >
              Cerrar
            </button>
          </div>
        </div>

        {/* Hoja oficial VEF-01 */}
        <div style={{ overflowY: 'auto', padding: '24px' }}>
          <div
            ref={sheetRef}
            className="vef01-sheet"
            style={{
              backgroundColor: '#ffffff',
              color: '#000000',
              padding: '26px 30px',
              margin: '0 auto',
              maxWidth: '790px',
              minHeight: '980px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              boxShadow: '0 4px 20px rgba(0,0,0,0.12)',
              fontFamily: 'Arial, Helvetica, sans-serif',
              fontSize: '11px',
              lineHeight: 1.35,
            }}
          >
            <div>
              {/* 1. Encabezado Corporativo VEF-01 */}
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px', marginBottom: '10px' }}>
                <img
                  src={logoIcaysOficial}
                  alt="ICAYS"
                  style={{ width: '98px', height: 'auto', objectFit: 'contain' }}
                />

                <div style={{ flex: 1, textAlign: 'center', paddingTop: '2px' }}>
                  <div style={{ fontSize: '12.5px', fontWeight: 700, letterSpacing: '0.2px' }}>
                    INGENIERIA DE CONTROL AMBIENTAL Y SANEAMIENTO, S.A. DE C.V.
                  </div>
                  <div style={{ fontSize: '18px', fontWeight: 800, marginTop: '2px' }}>
                    Laboratorio de Calidad Ambiental
                  </div>
                  <div style={{ fontSize: '17px', fontWeight: 800, marginTop: '2px' }}>
                    Solicitud de Servicios
                  </div>
                </div>

                <div style={{ textAlign: 'left', fontSize: '9.5px', fontWeight: 700, minWidth: '108px', lineHeight: 1.45 }}>
                  <div>Clave: {claveSgc}</div>
                  <div>Revisión: {revisionSgc}</div>
                  <div style={{ color: '#dc2626' }}>Fecha: {fechaSgc}</div>
                  <div style={{ color: '#dc2626' }}>Actualizacion: {actualizacionSgc}</div>
                </div>
              </div>

              {/* 2. Número de Solicitud */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: '36px', marginBottom: '8px', fontSize: '12.5px', fontWeight: 800 }}>
                <span>Solicitud de Servicio No.:</span>
                <span style={{ fontSize: '14px' }}>{folioSS}</span>
              </div>

              {/* 3. Datos del Cliente y Condiciones */}
              <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '8px', fontSize: '10.5px' }}>
                <tbody>
                  <tr>
                    <td style={{ width: '11%', fontWeight: 700, padding: '2px 4px 2px 0' }}>Cliente:</td>
                    <td style={{ width: '53%', padding: '2px 4px' }}>
                      {claveCliente} &nbsp;&nbsp; {razonSocial}
                    </td>
                    <td style={{ width: '16%', textAlign: 'center', padding: '2px 4px' }}>
                      ( &nbsp;&nbsp; {claveCliente} &nbsp;&nbsp; )
                    </td>
                    <td style={{ width: '20%', textAlign: 'right', padding: '2px 0' }}>
                      <strong>Fecha:</strong> &nbsp; {fechaEmision}
                    </td>
                  </tr>
                  <tr>
                    <td style={{ fontWeight: 700, padding: '2px 4px 2px 0', verticalAlign: 'top' }}>Dirección:</td>
                    <td colSpan={3} style={{ padding: '2px 4px' }}>{direccion}</td>
                  </tr>
                  <tr>
                    <td style={{ fontWeight: 700, padding: '2px 4px 2px 0' }}>R.F.C.:</td>
                    <td style={{ padding: '2px 4px' }}>{rfc}</td>
                    <td style={{ fontWeight: 700, padding: '2px 4px' }}>Facturar:</td>
                    <td style={{ padding: '2px 0' }}>{facturarTexto}</td>
                  </tr>
                  <tr>
                    <td style={{ fontWeight: 700, padding: '2px 4px 2px 0' }}>Teléfono:</td>
                    <td style={{ padding: '2px 4px' }}>{telefono}</td>
                    <td style={{ fontWeight: 700, padding: '2px 4px' }}>Forma de Pago:</td>
                    <td style={{ padding: '2px 0' }}>{formaPago}</td>
                  </tr>
                  <tr>
                    <td style={{ fontWeight: 700, padding: '2px 4px 2px 0' }}>Atención:</td>
                    <td colSpan={3} style={{ padding: '2px 4px' }}>{atencion}</td>
                  </tr>
                  <tr>
                    <td style={{ fontWeight: 700, padding: '2px 4px 2px 0' }}>Giro:</td>
                    <td colSpan={3} style={{ padding: '2px 4px' }}>{giro}</td>
                  </tr>
                </tbody>
              </table>

              {/* 4. Tiempo de Entrega */}
              <div style={{ margin: '6px 0 10px', fontSize: '10.5px' }}>
                <strong>Tiempo de Entrega de Resultado:</strong> &nbsp;&nbsp;
                <span>{tiempoEntregaDias}</span> &nbsp;&nbsp;&nbsp;&nbsp;
                <strong>días hábiles a partir de la Fecha de Muestreo o Recepción de la Muestra.</strong>
              </div>

              {/* 5. Tabla de Partidas (6 columnas exactas VEF-01) */}
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '10px' }}>
                <thead>
                  <tr style={{ borderTop: '1px solid #000', borderBottom: '1px solid #000' }}>
                    <th style={{ width: '9%', textAlign: 'left', padding: '5px 4px' }}>CANTIDAD</th>
                    <th style={{ width: '11%', textAlign: 'left', padding: '5px 4px' }}>CLAVE</th>
                    <th style={{ width: '42%', textAlign: 'left', padding: '5px 4px' }}>DESCRIPCIÓN</th>
                    <th style={{ width: '18%', textAlign: 'left', padding: '5px 4px' }}>NORMA</th>
                    <th style={{ width: '10%', textAlign: 'right', padding: '5px 4px' }}>PRECIO U</th>
                    <th style={{ width: '10%', textAlign: 'right', padding: '5px 4px' }}>IMPORTE</th>
                  </tr>
                </thead>
                <tbody>
                  {partidas.map((p, idx) => {
                    const cantNum = Number(p.cantidad || 0);
                    const puNum = Number(p.precioUnitario || 0);
                    const impNum = p.importe != null ? Number(p.importe) : cantNum * puNum;
                    return (
                      <tr key={p.id || idx} style={{ verticalAlign: 'top' }}>
                        <td style={{ padding: '4px 4px' }}>
                          {Number.isInteger(cantNum) ? cantNum : cantNum.toFixed(2)}
                        </td>
                        <td style={{ padding: '4px 4px' }}>{p.clave || ''}</td>
                        <td style={{ padding: '4px 4px', whiteSpace: 'pre-wrap' }}>{p.descripcion || ''}</td>
                        <td style={{ padding: '4px 4px', fontSize: '9.5px' }}>{p.norma || ''}</td>
                        <td style={{ padding: '4px 4px', textAlign: 'right' }}>{formatCurrency(puNum, 3)}</td>
                        <td style={{ padding: '4px 4px', textAlign: 'right' }}>{formatCurrency(impNum, 2)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* 6. Pie de Totales e Importe con Letra */}
            <div style={{ marginTop: '24px', borderTop: '1px solid #cbd5e1', paddingTop: '10px' }}>
              <div style={{ fontSize: '10px', fontWeight: 600, marginBottom: '8px' }}>
                {totalEnLetras}
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <table style={{ width: '240px', borderCollapse: 'collapse', fontSize: '11px' }}>
                  <tbody>
                    <tr>
                      <td style={{ fontWeight: 700, padding: '2px 8px' }}>Subtotal</td>
                      <td style={{ textAlign: 'right', fontWeight: 700, padding: '2px 4px' }}>
                        {formatCurrency(subtotal, 2)}
                      </td>
                    </tr>
                    <tr>
                      <td style={{ fontWeight: 700, padding: '2px 8px' }}>Descuento</td>
                      <td style={{ textAlign: 'right', fontWeight: 700, padding: '2px 4px' }}>
                        {formatCurrency(descuento, 2)}
                      </td>
                    </tr>
                    <tr>
                      <td style={{ fontWeight: 700, padding: '2px 8px' }}>Impuesto</td>
                      <td style={{ textAlign: 'right', fontWeight: 700, padding: '2px 4px' }}>
                        {formatCurrency(impuesto, 2)}
                      </td>
                    </tr>
                    <tr style={{ borderTop: '1.5px solid #000' }}>
                      <td style={{ fontWeight: 800, padding: '4px 8px' }}>Total &nbsp;&nbsp;&nbsp;&nbsp; $</td>
                      <td style={{ textAlign: 'right', fontWeight: 800, padding: '4px 4px' }}>
                        {formatCurrency(total, 2)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
