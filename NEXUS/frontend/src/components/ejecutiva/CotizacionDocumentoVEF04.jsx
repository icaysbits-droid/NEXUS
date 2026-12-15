import logoIcaysOficial from '../../assets/iconos/icays_logo_oficial.png';
import selloConfidencialIcays from '../../assets/iconos/icays_documento_confidencial.png';
import {
  ACREDITACIONES_EMA_ICAYS,
  APROBACIONES_OFICIALES_ICAYS,
  DATOS_BANCARIOS_ICAYS,
  DATOS_CONTACTO_ICAYS,
  ESTATUS_S_META,
  FORMA_PAGO_LABELS,
  formatMoneyMXN,
  FRECUENCIA_MUESTREO_LABELS,
  FRECUENCIA_SERVICIO_LABELS,
  MOTIVO_ESPECIAL_OPTIONS,
  numeroALetrasMXN,
  RESPONSABLE_MUESTREO_LABELS,
  TIEMPO_ENTREGA_LABELS
} from '../../utils/cotizacionVef04';
import '../../css/CotizacionVEF04.css';

function EncabezadoCorporativoVEF04({ folio, pagina, totalPaginas, claveDocumento }) {
  return (
    <header className="vef04-header">
      <div className="vef04-brand-block">
        <img src={logoIcaysOficial} alt="ICAYS Logo Oficial" className="vef04-logo-img" />
        <div>
          <div className="vef04-brand-name">ICAYS · LABORATORIO DE ENSAYOS</div>
          <div className="vef04-brand-sub">{DATOS_CONTACTO_ICAYS.razonSocial}</div>
          <div className="vef04-brand-contact">
            {DATOS_CONTACTO_ICAYS.direccion} · {DATOS_CONTACTO_ICAYS.correo} · Tel. {DATOS_CONTACTO_ICAYS.telefono}
          </div>
        </div>
      </div>

      <div className="vef04-sgc-box">
        <img
          src={selloConfidencialIcays}
          alt="ICAYS Documento Confidencial"
          className="vef04-confidential-img"
        />
        <table className="vef04-sgc-table">
          <tbody>
            <tr>
              <td className="vef04-sgc-label">Clave SGC</td>
              <td className="vef04-sgc-val">{claveDocumento}</td>
            </tr>
            <tr>
              <td className="vef04-sgc-label">Folio</td>
              <td className="vef04-sgc-val">{folio}</td>
            </tr>
            <tr>
              <td className="vef04-sgc-label">Paginación</td>
              <td className="vef04-sgc-val">
                Pág. {pagina} de {totalPaginas}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </header>
  );
}

function PieCorporativoVEF04({ folio }) {
  return (
    <footer className="vef04-footer">
      <span>ICAYS NEXUS · Sistema de Gestión de Calidad (NMX-EC-17025-IMNC-2018)</span>
      <span>Folio: {folio} · {DATOS_CONTACTO_ICAYS.correo}</span>
    </footer>
  );
}

/**
 * Documento de cotización (Rápida 1 pág. o Formal VEF-04 4 págs.).
 * Lo usan la vista previa (CotizacionPreviewModal) y el PDF de WhatsApp
 * (services/cotizacionPdfService.ts). Recibe los datos ya resueltos por
 * construirDocumentoVEF04 (services/cotizacionDocumentoService.ts).
 */
export default function CotizacionDocumentoVEF04({ doc }) {
  const {
    esRapida,
    esBorradorLocal,
    meta: metaResuelta,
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
    fechaRevisoAutorizo
  } = doc;

  return (
    <>
    {esBorradorLocal && (
      <div
        style={{
          backgroundColor: '#fef3c7',
          border: '1px solid #f59e0b',
          color: '#92400e',
          fontSize: '11px',
          fontWeight: 700,
          padding: '6px 12px',
          borderRadius: '6px',
          textAlign: 'center',
          marginBottom: '10px'
        }}
      >
        Vista previa — sin firmas
      </div>
    )}
    {esRapida ? (
      /* ============================================================
         MODO RÁPIDO: 1 SOLA PÁGINA EJECUTIVA
         ============================================================ */
      <article className="vef04-page vef04-page-rapida">
        <div>
          <EncabezadoCorporativoVEF04
            folio={folio}
            pagina={1}
            totalPaginas={1}
            claveDocumento="VEF-04 (RÁPIDA)"
          />

          <div className="vef04-hero-grid">
            <div className="vef04-card">
              <div className="vef04-card-title">Datos del Prospecto</div>
              <div className="vef04-kv-list">
                <div className="vef04-kv-row">
                  <span className="vef04-kv-label">Nombre / Empresa:</span>
                  <span className="vef04-kv-value">{nombreClienteMostrado}</span>
                </div>
                <div className="vef04-kv-row">
                  <span className="vef04-kv-label">WhatsApp / Tel.:</span>
                  <span className="vef04-kv-value">{telefonoMostrado}</span>
                </div>
                <div className="vef04-kv-row">
                  <span className="vef04-kv-label">Correo:</span>
                  <span className="vef04-kv-value">{correoMostrado}</span>
                </div>
                <div className="vef04-kv-row">
                  <span className="vef04-kv-label">Muestreo a cargo de:</span>
                  <span className="vef04-kv-value">
                    {RESPONSABLE_MUESTREO_LABELS[metaResuelta.datosOperativos.responsableMuestreo]}
                  </span>
                </div>
              </div>
            </div>

            <div className="vef04-card vef04-card-accent">
              <div className="vef04-card-title">Resumen Ejecutivo</div>
              <div className="vef04-kv-list">
                <div className="vef04-kv-row">
                  <span className="vef04-kv-label">Fecha de emisión:</span>
                  <span className="vef04-kv-value">{fechaEmision}</span>
                </div>
                <div className="vef04-kv-row">
                  <span className="vef04-kv-label">Vigencia:</span>
                  <span className="vef04-kv-value">{fechaVigencia}</span>
                </div>
                <div className="vef04-kv-row">
                  <span className="vef04-kv-label">Ejecutiva comercial:</span>
                  <span className="vef04-kv-value">{nombreEjecutiva}</span>
                </div>
              </div>
              <div className="vef04-total-highlight">
                <span style={{ fontSize: '10.5px', fontWeight: 700 }}>TOTAL ESTIMADO</span>
                <span style={{ fontSize: '16px', fontWeight: 800, color: '#38bdf8' }}>
                  {formatMoneyMXN(totalMostrar)} MXN
                </span>
              </div>
            </div>
          </div>

          {/* Tabla Resumen Económico */}
          <table className="vef04-table">
            <thead>
              <tr>
                <th style={{ width: '14%' }}>Clave</th>
                <th style={{ width: '44%' }}>Descripción del Análisis / Servicio</th>
                <th style={{ width: '10%', textAlign: 'center' }}>Puntos</th>
                <th style={{ width: '16%', textAlign: 'right' }}>P. Unitario</th>
                <th style={{ width: '16%', textAlign: 'right' }}>Importe</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style={{ fontFamily: 'monospace', fontWeight: 700 }}>
                  {modeloResuelto?.folioModelo || modeloResuelto?.folio_modelo || 'SERV-01'}
                </td>
                <td>
                  <strong>[{modeloResuelto?.matriz || 'AGUAS'}] {modeloResuelto?.norma || 'Servicio Analítico'}</strong>
                  <div style={{ fontSize: '9.8px', color: '#475569', marginTop: '2px' }}>
                    {modeloResuelto?.descripcion || 'Análisis de laboratorio conforme a normatividad aplicable.'}
                  </div>
                </td>
                <td style={{ textAlign: 'center', fontWeight: 700 }}>{puntos}</td>
                <td style={{ textAlign: 'right' }}>{formatMoneyMXN(calculos.precioUnitarioMostrado)}</td>
                <td style={{ textAlign: 'right', fontWeight: 700 }}>{formatMoneyMXN(subtotalMostrar)}</td>
              </tr>
              {metaResuelta.condicionEspecial.activa &&
                calculos.montoRecargo > 0 &&
                metaResuelta.condicionEspecial.visualizacion === 'DESGLOSADO' && (
                  <tr>
                    <td style={{ fontFamily: 'monospace', fontWeight: 700, color: '#b45309' }}>ESP-4.4</td>
                    <td>
                      <strong>Cargo por Servicio Especial / Fuera de Estándar</strong>
                      <div style={{ fontSize: '9.5px', color: '#64748b' }}>
                        {metaResuelta.condicionEspecial.motivos
                          .map((m) => MOTIVO_ESPECIAL_OPTIONS.find((o) => o.value === m)?.label || m)
                          .join(' · ')}
                      </div>
                    </td>
                    <td style={{ textAlign: 'center' }}>1</td>
                    <td style={{ textAlign: 'right' }}>{formatMoneyMXN(calculos.montoRecargo)}</td>
                    <td style={{ textAlign: 'right', fontWeight: 700 }}>{formatMoneyMXN(calculos.montoRecargo)}</td>
                  </tr>
                )}
            </tbody>
          </table>

          <div className="vef04-totals-wrapper">
            <div className="vef04-totals-card">
              <div className="vef04-totals-row">
                <span>Subtotal:</span>
                <strong>{formatMoneyMXN(subtotalMostrar)}</strong>
              </div>
              {calculos.montoDescuento > 0 && (
                <div className="vef04-totals-row" style={{ color: '#15803d' }}>
                  <span>Descuento ({descuentoPct}%):</span>
                  <strong>-{formatMoneyMXN(calculos.montoDescuento)}</strong>
                </div>
              )}
              {metaResuelta.condicionEspecial.activa &&
                calculos.montoRecargo > 0 &&
                metaResuelta.condicionEspecial.visualizacion === 'DESGLOSADO' && (
                  <div className="vef04-totals-row" style={{ color: '#b45309' }}>
                    <span>Recargo Especial:</span>
                    <strong>+{formatMoneyMXN(calculos.montoRecargo)}</strong>
                  </div>
                )}
              <div className="vef04-totals-row">
                <span>IVA (16%):</span>
                <strong>{formatMoneyMXN(ivaMostrar)}</strong>
              </div>
              <div className="vef04-totals-grand">
                <span>TOTAL MXN:</span>
                <span>{formatMoneyMXN(totalMostrar)}</span>
              </div>
              <div className="vef04-amount-words">({numeroALetrasMXN(totalMostrar)})</div>
            </div>
          </div>

          <div className="vef04-notes-box">
            <div style={{ fontSize: '10px', fontWeight: 800, color: '#0f2a4a' }}>
              Nota Informativa (Modo Cotización Rápida)
            </div>
            <p style={{ margin: '4px 0 0', fontSize: '10px', color: '#334155', lineHeight: 1.45 }}>
              <strong>Cotización informativa sujeta a bases comerciales VEF-04.</strong> Para programar el
              servicio y emitir la propuesta oficial formal se requerirán los datos fiscales completos del
              cliente, confirmación de Capacidad Instalada (LAF-124) y aceptación mediante formato VEF-20.
            </p>
          </div>
        </div>

        <PieCorporativoVEF04 folio={folio} />
      </article>
    ) : (
      /* ============================================================
         MODO FORMAL VEF-04: 4 PÁGINAS MODERNAS CORPORATIVAS
         ============================================================ */
      <>
        {/* PÁGINA 1: CARÁTULA EJECUTIVA */}
        <article className="vef04-page">
          <div>
            <EncabezadoCorporativoVEF04
              folio={folio}
              pagina={1}
              totalPaginas={4}
              claveDocumento="VEF-04"
            />

            <div style={{ textAlign: 'center', marginBottom: '12px' }}>
              <div style={{ fontSize: '15px', fontWeight: 800, color: '#0f2a4a', letterSpacing: '0.5px' }}>
                PROPUESTA TÉCNICO-ECONÓMICA DE SERVICIOS ANALÍTICOS
              </div>
              <div style={{ fontSize: '10.5px', color: '#64748b' }}>
                Laboratorio de Ensayos Acreditado ante EMA conforme a NMX-EC-17025-IMNC-2018
              </div>
            </div>

            {/* Grid de 2 tarjetas: Datos del Cliente vs Resumen de Propuesta */}
            <div className="vef04-hero-grid">
              <div className="vef04-card">
                <div className="vef04-card-title">Datos del Cliente</div>
                <div className="vef04-kv-list">
                  <div className="vef04-kv-row">
                    <span className="vef04-kv-label">Clave Cliente:</span>
                    <span className="vef04-kv-value">{datosFiscales.claveCliente || 'CLI'}</span>
                  </div>
                  <div className="vef04-kv-row">
                    <span className="vef04-kv-label">Razón Social:</span>
                    <span className="vef04-kv-value">{nombreClienteMostrado}</span>
                  </div>
                  <div className="vef04-kv-row">
                    <span className="vef04-kv-label">RFC:</span>
                    <span className="vef04-kv-value" style={{ fontFamily: 'monospace' }}>
                      {datosFiscales.rfc || 'Por confirmar'}
                    </span>
                  </div>
                  <div className="vef04-kv-row">
                    <span className="vef04-kv-label">Atención a:</span>
                    <span className="vef04-kv-value">{datosFiscales.atencion || 'Departamento de Calidad / Compras'}</span>
                  </div>
                  <div className="vef04-kv-row">
                    <span className="vef04-kv-label">Teléfono:</span>
                    <span className="vef04-kv-value">{telefonoMostrado}</span>
                  </div>
                  <div className="vef04-kv-row">
                    <span className="vef04-kv-label">Domicilio:</span>
                    <span className="vef04-kv-value" style={{ maxWidth: '68%' }}>
                      {datosFiscales.direccion || 'Registrado en expediente fiscal'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="vef04-card vef04-card-accent">
                <div className="vef04-card-title">Resumen de Propuesta</div>
                <div className="vef04-kv-list">
                  <div className="vef04-kv-row">
                    <span className="vef04-kv-label">Folio Oficial:</span>
                    <span className="vef04-kv-value">{folio}</span>
                  </div>
                  <div className="vef04-kv-row">
                    <span className="vef04-kv-label">Fecha de Emisión:</span>
                    <span className="vef04-kv-value">{fechaEmision}</span>
                  </div>
                  <div className="vef04-kv-row">
                    <span className="vef04-kv-label">Vigencia:</span>
                    <span className="vef04-kv-value">{fechaVigencia}</span>
                  </div>
                  <div className="vef04-kv-row">
                    <span className="vef04-kv-label">Forma de Pago:</span>
                    <span className="vef04-kv-value">
                      {FORMA_PAGO_LABELS[metaResuelta.datosOperativos.formaPago]}
                    </span>
                  </div>
                  <div className="vef04-kv-row">
                    <span className="vef04-kv-label">Tiempo de Entrega:</span>
                    <span className="vef04-kv-value">
                      {TIEMPO_ENTREGA_LABELS[metaResuelta.datosOperativos.tiempoEntrega]}
                    </span>
                  </div>
                </div>
                <div className="vef04-total-highlight">
                  <span style={{ fontSize: '10px', fontWeight: 700 }}>IMPORTE TOTAL (IVA INCL.)</span>
                  <span style={{ fontSize: '16px', fontWeight: 800, color: '#38bdf8' }}>
                    {formatMoneyMXN(totalMostrar)} MXN
                  </span>
                </div>
              </div>
            </div>

            {/* Condiciones Operativas VEF-04 */}
            <div className="vef04-ops-grid">
              <div className="vef04-ops-item">
                <div className="vef04-ops-label">Frecuencia del Servicio</div>
                <div className="vef04-ops-value">
                  {FRECUENCIA_SERVICIO_LABELS[metaResuelta.datosOperativos.frecuenciaServicio]}
                </div>
              </div>
              <div className="vef04-ops-item">
                <div className="vef04-ops-label">Frecuencia de Muestreo</div>
                <div className="vef04-ops-value">
                  {FRECUENCIA_MUESTREO_LABELS[metaResuelta.datosOperativos.frecuenciaMuestreo]}
                </div>
              </div>
              <div className="vef04-ops-item">
                <div className="vef04-ops-label">Responsable de Muestreo</div>
                <div className="vef04-ops-value">
                  {RESPONSABLE_MUESTREO_LABELS[metaResuelta.datosOperativos.responsableMuestreo]}
                </div>
              </div>
            </div>

            {/* Acreditaciones EMA y Aprobaciones en 2 columnas */}
            <div className="vef04-accred-section">
              <h4 className="vef04-section-heading">
                Acreditaciones EMA Vigentes y Aprobaciones Institucionales
              </h4>
              <div className="vef04-accred-grid">
                {ACREDITACIONES_EMA_ICAYS.map((acc) => (
                  <div key={acc.codigo} className="vef04-accred-card">
                    <div>
                      <div className="vef04-accred-code">{acc.codigo}</div>
                      <div className="vef04-accred-area">{acc.area}</div>
                    </div>
                    <span className="vef04-accred-pill ema">{acc.organismo}</span>
                  </div>
                ))}
                {APROBACIONES_OFICIALES_ICAYS.map((ap) => (
                  <div key={ap.codigo} className="vef04-accred-card">
                    <div>
                      <div className="vef04-accred-code">{ap.codigo}</div>
                      <div className="vef04-accred-area">{ap.area}</div>
                    </div>
                    <span className="vef04-accred-pill aprobacion">{ap.organismo}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Firmas y Control LAF-124 */}
            <div className="vef04-signatures-grid">
              <div className="vef04-signature-box">
                <div style={{ fontSize: '9.5px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
                  Elaboró
                </div>
                <div className="vef04-signature-canvas-slot">
                  {firmaEjecutivaUrl && (
                    <img src={firmaEjecutivaUrl} alt="Firma Elaboró" className="vef04-signature-img" />
                  )}
                </div>
                <div style={{ fontSize: '10.5px', fontWeight: 800, color: '#0f2a4a' }}>{nombreEjecutiva}</div>
                {cargoEjecutiva && (
                  <div style={{ fontSize: '9px', color: '#64748b', marginTop: '1px' }}>{cargoEjecutiva}</div>
                )}
              </div>

              <div className="vef04-signature-box">
                <div style={{ fontSize: '9.5px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
                  Revisó y Autorizó
                </div>
                <div className="vef04-signature-canvas-slot">
                  {revisoAutorizo ? (
                    revisoAutorizo.firma ? (
                      <img src={revisoAutorizo.firma} alt="Firma Autorizó" className="vef04-signature-img" />
                    ) : null
                  ) : (
                    <span style={{ fontSize: '10px', fontWeight: 700, color: '#b45309' }}>
                      Pendiente de autorización
                    </span>
                  )}
                </div>
                {revisoAutorizo ? (
                  <>
                    <div style={{ fontSize: '10.5px', fontWeight: 800, color: '#0f2a4a' }}>
                      {revisoAutorizo.nombreCompleto}
                    </div>
                    {revisoAutorizo.tituloCargo && (
                      <div style={{ fontSize: '9px', color: '#64748b', marginTop: '1px' }}>
                        {revisoAutorizo.tituloCargo}
                      </div>
                    )}
                    <div style={{ fontSize: '8.8px', color: '#64748b', marginTop: '2px' }}>
                      {fechaRevisoAutorizo}
                    </div>
                  </>
                ) : (
                  <div style={{ fontSize: '10px', fontWeight: 600, color: '#94a3b8' }}>
                    Pendiente de autorización
                  </div>
                )}
              </div>
            </div>

            <div style={{ textAlign: 'center' }}>
              <span
                className="vef04-laf-badge"
                style={{
                  backgroundColor: metaResuelta.datosOperativos.capacidadInstaladaLAF124 ? '#dcfce7' : '#fef3c7',
                  color: metaResuelta.datosOperativos.capacidadInstaladaLAF124 ? '#15803d' : '#b45309',
                  border: metaResuelta.datosOperativos.capacidadInstaladaLAF124
                    ? '1px solid #86efac'
                    : '1px solid #fcd34d'
                }}
              >
                {metaResuelta.datosOperativos.capacidadInstaladaLAF124
                  ? '✔ Capacidad Instalada LAF-124 Verificada (Vigente al día previo)'
                  : '⚠ Capacidad Instalada LAF-124 Pendiente de Confirmación'}
              </span>
            </div>
          </div>

          <PieCorporativoVEF04 folio={folio} />
        </article>

        {/* PÁGINA 2: DETALLE TÉCNICO-ECONÓMICO */}
        <article className="vef04-page">
          <div>
            <EncabezadoCorporativoVEF04
              folio={folio}
              pagina={2}
              totalPaginas={4}
              claveDocumento="VEF-04"
            />

            <h4 className="vef04-section-heading">Detalle Técnico-Económico de la Propuesta</h4>

            <table className="vef04-table">
              <thead>
                <tr>
                  <th style={{ width: '13%' }}>Clave</th>
                  <th style={{ width: '47%' }}>Concepto / Matriz / Norma</th>
                  <th style={{ width: '10%', textAlign: 'center' }}>Puntos</th>
                  <th style={{ width: '15%', textAlign: 'right' }}>Precio Unit.</th>
                  <th style={{ width: '15%', textAlign: 'right' }}>Importe</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td style={{ fontFamily: 'monospace', fontWeight: 700 }}>
                    {modeloResuelto?.folioModelo || modeloResuelto?.folio_modelo || 'MOD-01'}
                  </td>
                  <td>
                    <strong>
                      [{modeloResuelto?.matriz || 'AGUAS'}] {modeloResuelto?.norma || 'Servicio Analítico'}
                    </strong>
                    <div style={{ fontSize: '9.8px', color: '#475569', marginTop: '2px' }}>
                      {modeloResuelto?.descripcion || 'Servicio analítico conforme a norma oficial.'}
                    </div>
                    <div style={{ fontSize: '9.2px', color: '#64748b', marginTop: '2px' }}>
                      Punto de muestreo: {metaResuelta.datosOperativos.puntoMuestreo}
                    </div>
                  </td>
                  <td style={{ textAlign: 'center', fontWeight: 700 }}>{puntos}</td>
                  <td style={{ textAlign: 'right' }}>{formatMoneyMXN(calculos.precioUnitarioMostrado)}</td>
                  <td style={{ textAlign: 'right', fontWeight: 700 }}>{formatMoneyMXN(subtotalMostrar)}</td>
                </tr>

                {metaResuelta.condicionEspecial.activa &&
                  calculos.montoRecargo > 0 &&
                  metaResuelta.condicionEspecial.visualizacion === 'DESGLOSADO' && (
                    <tr>
                      <td style={{ fontFamily: 'monospace', fontWeight: 700, color: '#b45309' }}>ESP-4.4</td>
                      <td>
                        <strong>Recargo por Servicio Especial / Fuera de Estándar</strong>
                        <div style={{ fontSize: '9.3px', color: '#64748b', marginTop: '2px' }}>
                          {metaResuelta.condicionEspecial.motivos
                            .map((m) => MOTIVO_ESPECIAL_OPTIONS.find((o) => o.value === m)?.label || m)
                            .join(' · ')}
                        </div>
                      </td>
                      <td style={{ textAlign: 'center' }}>1</td>
                      <td style={{ textAlign: 'right' }}>{formatMoneyMXN(calculos.montoRecargo)}</td>
                      <td style={{ textAlign: 'right', fontWeight: 700 }}>
                        {formatMoneyMXN(calculos.montoRecargo)}
                      </td>
                    </tr>
                  )}
              </tbody>
            </table>

            {/* Sub-tabla de Parámetros NMX con pills *S */}
            <h4 className="vef04-section-heading" style={{ marginTop: '8px' }}>
              Desglose de Parámetros y Métodos NMX (*S: A=Acreditado, NA=No Acreditado, SE=Ext. Acreditado, SENA=Ext. No Acreditado)
            </h4>
            <table className="vef04-subtable">
              <thead>
                <tr>
                  <th style={{ width: '40%' }}>Parámetro</th>
                  <th style={{ width: '16%' }}>Unidad</th>
                  <th style={{ width: '32%' }}>Método / Norma NMX</th>
                  <th style={{ width: '12%', textAlign: 'center' }}>*S</th>
                </tr>
              </thead>
              <tbody>
                {parametros.map((p) => {
                  const st = ESTATUS_S_META[p.estatusS];
                  return (
                    <tr key={p.id}>
                      <td style={{ fontWeight: 600, color: '#0f172a' }}>{p.parametro}</td>
                      <td style={{ color: '#475569' }}>{p.unidad}</td>
                      <td style={{ fontFamily: 'monospace', fontSize: '9.3px', color: '#334155' }}>
                        {p.normaNmx}
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <span
                          style={{
                            display: 'inline-block',
                            fontSize: '8.8px',
                            fontWeight: 800,
                            padding: '1px 7px',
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

            {/* Tarjeta de Totales alineada a la derecha */}
            <div className="vef04-totals-wrapper">
              <div className="vef04-totals-card">
                <div className="vef04-totals-row">
                  <span>Subtotal:</span>
                  <strong>{formatMoneyMXN(subtotalMostrar)}</strong>
                </div>
                {calculos.montoDescuento > 0 && (
                  <div className="vef04-totals-row" style={{ color: '#15803d' }}>
                    <span>Descuento ({descuentoPct}%):</span>
                    <strong>-{formatMoneyMXN(calculos.montoDescuento)}</strong>
                  </div>
                )}
                {metaResuelta.condicionEspecial.activa &&
                  calculos.montoRecargo > 0 &&
                  metaResuelta.condicionEspecial.visualizacion === 'DESGLOSADO' && (
                    <div className="vef04-totals-row" style={{ color: '#b45309' }}>
                      <span>Recargo Especial:</span>
                      <strong>+{formatMoneyMXN(calculos.montoRecargo)}</strong>
                    </div>
                  )}
                <div className="vef04-totals-row">
                  <span>IVA (16%):</span>
                  <strong>{formatMoneyMXN(ivaMostrar)}</strong>
                </div>
                <div className="vef04-totals-grand">
                  <span>TOTAL MXN:</span>
                  <span>{formatMoneyMXN(totalMostrar)}</span>
                </div>
                <div className="vef04-amount-words">({numeroALetrasMXN(totalMostrar)})</div>
              </div>
            </div>

            {/* Caja agrupada de Notas Operativas */}
            <div className="vef04-notes-box">
              <div style={{ fontSize: '10.2px', fontWeight: 800, color: '#0f2a4a' }}>
                Notas Operativas y Condiciones Específicas
              </div>
              <ul className="vef04-notes-list">
                {notasActivas.map((n) => (
                  <li key={n.id}>{n.descripcion}</li>
                ))}
              </ul>
            </div>
          </div>

          <PieCorporativoVEF04 folio={folio} />
        </article>

        {/* PÁGINA 3: BASES COMERCIALES (CLÁUSULAS 1.0 A 3.0) */}
        <article className="vef04-page">
          <div>
            <EncabezadoCorporativoVEF04
              folio={folio}
              pagina={3}
              totalPaginas={4}
              claveDocumento="VEF-04"
            />

            <h4 className="vef04-section-heading">Bases Comerciales y Condiciones Generales del Servicio</h4>

            <div className="vef04-clauses-grid">
              <div>
                <div className="vef04-clause-block">
                  <h5 className="vef04-clause-title">1.0 Características del Servicio</h5>
                  <p>
                    <strong>1.1 Alcance técnico:</strong> Los análisis se ejecutan conforme a las normas oficiales
                    mexicanas (NOM/NMX) vigentes y bajo el Sistema de Gestión de Calidad acreditado por EMA
                    conforme a la norma NMX-EC-17025-IMNC-2018.
                  </p>
                  <p>
                    <strong>1.2 Estatus de acreditación (*S):</strong> Los parámetros marcados con <strong>A</strong>{' '}
                    cuentan con acreditación EMA vigente; <strong>NA</strong> corresponde a pruebas internas no
                    acreditadas; <strong>SE</strong> y <strong>SENA</strong> corresponden a servicios
                    subcontratados en laboratorios evaluados y aprobados por ICAYS.
                  </p>
                  <p>
                    <strong>1.3 Confidencialidad:</strong> Toda la información generada y los resultados son
                    estrictamente confidenciales entre el cliente e ICAYS, salvo requerimiento expreso de
                    autoridad competente con previa notificación al cliente.
                  </p>
                </div>

                <div className="vef04-clause-block">
                  <h5 className="vef04-clause-title">2.0 Monitoreo, Muestreo y Horarios</h5>
                  <p>
                    <strong>2.1 Horario hábil estándar:</strong> De lunes a viernes de <strong>08:30 a 17:00 horas</strong>.
                    Cualquier servicio fuera de este horario, en fines de semana, días festivos o periodos
                    vacacionales se cotiza como Servicio Especial sujeto a disponibilidad de Capacidad Instalada
                    (LAF-124).
                  </p>
                  <p>
                    <strong>2.2 Acceso y seguridad:</strong> Cuando el muestreo sea realizado por personal de
                    ICAYS, el cliente deberá garantizar acceso seguro a los puntos de muestreo, equipo de
                    protección específico de planta y acompañamiento de personal autorizado.
                  </p>
                  <p>
                    <strong>2.3 Cancelaciones o reprogramaciones:</strong> Deberán notificarse por escrito con al
                    menos <strong>24 horas hábiles</strong> de anticipación; de lo contrario, se aplicará un cargo
                    del <strong>30%</strong> por movilización, preparación de envases y reactivos.
                  </p>
                </div>
              </div>

              <div>
                <div className="vef04-clause-block">
                  <h5 className="vef04-clause-title">3.0 Bases Comerciales, Pagos y Facturación</h5>
                  <p>
                    <strong>3.1 Aceptación formal:</strong> Para agendar el servicio es indispensable enviar el
                    Formato de Aceptación <strong>VEF-20</strong> firmado, Orden de Compra (cuando aplique) y
                    comprobante de pago o anticipo acordado.
                  </p>
                  <p>
                    <strong>3.2 Restricción de efectivo y CSF:</strong> El límite máximo de pago en efectivo es de{' '}
                    <strong>$1,999.00 MXN</strong>. Todo pago superior deberá realizarse por transferencia
                    bancaria adjuntando Constancia de Situación Fiscal (CSF) vigente para la emisión del CFDI.
                  </p>
                  <p>
                    <strong>3.3 Mensajería de informes impresos:</strong> Los informes digitales con Código QR se
                    entregan sin costo por correo electrónico. El envío de ejemplares impresos por paquetería
                    externa tiene un cargo adicional de <strong>$250.00 MXN + IVA</strong> por envío nacional.
                  </p>
                </div>

                <div className="vef04-bank-card">
                  <div className="vef04-bank-title">Datos Bancarios Oficiales — BBVA México</div>
                  <div className="vef04-kv-list" style={{ fontSize: '9.8px' }}>
                    <div className="vef04-kv-row">
                      <span className="vef04-kv-label">Beneficiario:</span>
                      <span className="vef04-kv-value">{DATOS_BANCARIOS_ICAYS.razonSocial}</span>
                    </div>
                    <div className="vef04-kv-row">
                      <span className="vef04-kv-label">Institución:</span>
                      <span className="vef04-kv-value">{DATOS_BANCARIOS_ICAYS.banco}</span>
                    </div>
                    <div className="vef04-kv-row">
                      <span className="vef04-kv-label">Cuenta:</span>
                      <span className="vef04-kv-value" style={{ fontFamily: 'monospace' }}>
                        {DATOS_BANCARIOS_ICAYS.cuenta}
                      </span>
                    </div>
                    <div className="vef04-kv-row">
                      <span className="vef04-kv-label">CLABE Interbancaria:</span>
                      <span className="vef04-kv-value" style={{ fontFamily: 'monospace' }}>
                        {DATOS_BANCARIOS_ICAYS.clabe}
                      </span>
                    </div>
                    <div className="vef04-kv-row">
                      <span className="vef04-kv-label">Enviar comprobante a:</span>
                      <span className="vef04-kv-value">{DATOS_BANCARIOS_ICAYS.correoPagos}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <PieCorporativoVEF04 folio={folio} />
        </article>

        {/* PÁGINA 4: BASES COMERCIALES (CLÁUSULAS 4.0 A 6.0) */}
        <article className="vef04-page">
          <div>
            <EncabezadoCorporativoVEF04
              folio={folio}
              pagina={4}
              totalPaginas={4}
              claveDocumento="VEF-04"
            />

            <h4 className="vef04-section-heading">Entrega de Informes, Devoluciones y Vigencia</h4>

            <div className="vef04-clauses-grid">
              <div>
                <div className="vef04-clause-block">
                  <h5 className="vef04-clause-title">4.0 Informe de Resultados</h5>
                  <p>
                    <strong>4.1 Tiempos estándar:</strong> Los informes de ensayos internos se entregan en un
                    plazo normal de <strong>10 días hábiles</strong> (o <strong>10 a 15 días hábiles</strong>{' '}
                    según complejidad analítica) contados a partir del día hábil siguiente a la recepción completa
                    de muestras y validación administrativa.
                  </p>
                  <p>
                    <strong>4.2 Servicios subcontratados (SE / SENA):</strong> Para determinaciones ejecutadas en
                    laboratorios externos aprobados, el plazo de entrega es de hasta{' '}
                    <strong>25 días hábiles</strong>.
                  </p>
                  <p>
                    <strong>4.3 Formato electrónico seguro:</strong> En matrices de Agua y Alimentos los informes
                    se emiten en PDF protegido con Código QR verificable. Para entrega de informes se requiere
                    tener cubierto el pago conforme a la condición pactada.
                  </p>
                  <p>
                    <strong>4.4 Entregas urgentes:</strong> Cuando el cliente solicite emisión prioritaria o al
                    día siguiente, se evaluará la viabilidad técnica del método y se aplicará un cargo adicional
                    del <strong>+50% al +100%</strong> sobre el importe de los parámetros solicitados.
                  </p>
                </div>
              </div>

              <div>
                <div className="vef04-clause-block">
                  <h5 className="vef04-clause-title">5.0 Política de Devoluciones y Reclamaciones</h5>
                  <p>
                    <strong>5.1 Garantía de calidad:</strong> En caso de inconformidad o solicitud de aclaración
                    sobre un informe de resultados, el cliente cuenta con <strong>10 días hábiles</strong>{' '}
                    posteriores a la entrega para presentar su queja formal al área de Calidad ICAYS.
                  </p>
                  <p>
                    <strong>5.2 Devoluciones:</strong> Una vez iniciados los ensayos o realizada la movilización
                    de muestreo no proceden devoluciones económicas, salvo incumplimiento técnico atribuible
                    directamente a ICAYS debidamente dictaminado por la Dirección Técnica.
                  </p>
                </div>

                <div className="vef04-clause-block">
                  <h5 className="vef04-clause-title">6.0 Vigencia de la Cotización</h5>
                  <p>
                    <strong>6.1 Plazo de validez:</strong> La presente propuesta técnico-económica tiene una
                    vigencia de <strong>30 días naturales</strong> (o la fecha límite indicada en la carátula:
                    <strong> {fechaVigencia}</strong>). Transcurrido este plazo, precios, alcances y
                    disponibilidad deberán reconfirmarse por escrito con su ejecutiva comercial.
                  </p>
                </div>

                <div
                  style={{
                    marginTop: '14px',
                    padding: '10px 12px',
                    borderRadius: '8px',
                    border: '1px dashed #64748b',
                    backgroundColor: '#f8fafc'
                  }}
                >
                  <div style={{ fontSize: '10px', fontWeight: 800, color: '#0f2a4a', marginBottom: '4px' }}>
                    Referencia de Aceptación del Cliente (Formato VEF-20)
                  </div>
                  <p style={{ margin: 0, fontSize: '9.3px', color: '#475569' }}>
                    Al confirmar esta cotización <strong>{folio}</strong> mediante el formato <strong>VEF-20</strong>{' '}
                    o la emisión de Orden de Compra, el cliente acepta las Bases Comerciales (Cláusulas 1.0 a 6.0)
                    y las notas operativas descritas en este documento.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <PieCorporativoVEF04 folio={folio} />
        </article>
      </>
    )}
    </>
  );
}
