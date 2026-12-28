import { useState, useMemo } from 'react';
import EjecutivaNav from './EjecutivaNav';
import SvgIcon from '@mui/material/SvgIcon';
import CircularProgress from '@mui/material/CircularProgress';
import Alert from '@mui/material/Alert';
import { aiAsistenteService } from '../../services/aiAsistenteService';
import {
  GUIA_NORMAS_ANALISIS,
  REGLAS_COMERCIALES_VEF04,
  ACREDITACIONES_ICAYS
} from '../../services/guiaTecnicaData';
import '../../css/EjecutivaDashboard.css';
import '../../css/core_control.css';
import '../../css/Cotizaciones.css';

function BookInfoIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 20 }}>
      <path
        d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20M4 19.5A2.5 2.5 0 0 0 6.5 22H20V2H6.5A2.5 2.5 0 0 0 4 4.5v15z"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </SvgIcon>
  );
}

function ClockIcon(props) {
  return (
    <SvgIcon {...props} sx={{ fontSize: 16 }}>
      <path d="M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67z" />
    </SvgIcon>
  );
}

const MATRIZ_TABS = [
  { id: 'TODAS', label: 'Todas las áreas' },
  { id: 'AGUAS', label: 'Aguas' },
  { id: 'ALIMENTOS', label: 'Alimentos' },
  { id: 'FUENTES_FIJAS', label: 'Fuentes Fijas' },
  { id: 'AMBIENTE_LABORAL', label: 'Ambiente Laboral' },
  { id: 'EXTERNOS', label: 'Externos (SE/SENA)' }
];

const BADGE_MATRIZ_STYLE = {
  AGUAS: { bg: '#e0f2fe', color: '#0369a1', border: '#bae6fd' },
  ALIMENTOS: { bg: '#dcfce7', color: '#15803d', border: '#bbf7d0' },
  FUENTES_FIJAS: { bg: '#fef3c7', color: '#92400e', border: '#fde68a' },
  AMBIENTE_LABORAL: { bg: '#ede9fe', color: '#5b21b6', border: '#ddd6fe' },
  EXTERNOS: { bg: '#f1f5f9', color: '#334155', border: '#cbd5e1' }
};

export default function GuiaTecnicaComercial({
  user,
  onLogout,
  activeTab = 'guia-tecnica',
  setActiveTab,
  embedded = false
}) {
  const [busqueda, setBusqueda] = useState('');
  const [filtroMatriz, setFiltroMatriz] = useState('TODAS');
  const [expandidaId, setExpandidaId] = useState('nom-002-semarnat-1996');
  const [vistaSeccion, setVistaSeccion] = useState('NORMAS'); // 'NORMAS' | 'REGLAS' | 'ACREDITACIONES' | 'ASISTENTE_IA'
  const [preguntaIa, setPreguntaIa] = useState('');
  const [matrizIa, setMatrizIa] = useState('TODAS');
  const [consultandoIa, setConsultandoIa] = useState(false);
  const [errorIa, setErrorIa] = useState('');
  const [historialIa, setHistorialIa] = useState([]);

  const handlePreguntarIa = async (textoOverride = null) => {
    const pregunta = (textoOverride ?? preguntaIa).trim();
    if (!pregunta || consultandoIa) return;
    setErrorIa('');
    setConsultandoIa(true);
    if (!textoOverride) setPreguntaIa('');
    setHistorialIa((prev) => [...prev, { rol: 'usuario', texto: pregunta }]);
    try {
      const res = await aiAsistenteService.consultarGuiaTecnica({
        pregunta,
        matriz: matrizIa,
      });
      setHistorialIa((prev) => [
        ...prev,
        { rol: 'asistente', texto: res.respuesta, modelo: res.modelo },
      ]);
    } catch (err) {
      setErrorIa(err instanceof Error ? err.message : 'No se pudo consultar al asistente IA.');
    } finally {
      setConsultandoIa(false);
    }
  };

  const normasFiltradas = useMemo(() => {
    const q = busqueda.toLowerCase().trim();
    return GUIA_NORMAS_ANALISIS.filter((item) => {
      const matchMatriz = filtroMatriz === 'TODAS' || item.matriz === filtroMatriz;
      if (!matchMatriz) return false;
      if (!q) return true;

      const enParametros = item.parametros.some(
        (p) =>
          p.nombre.toLowerCase().includes(q) ||
          p.metodo.toLowerCase().includes(q)
      );

      return (
        item.norma.toLowerCase().includes(q) ||
        item.titulo.toLowerCase().includes(q) ||
        item.matrizLabel.toLowerCase().includes(q) ||
        item.diasAnalisis.toLowerCase().includes(q) ||
        enParametros
      );
    });
  }, [busqueda, filtroMatriz]);

  const contenido = (
    <div className="cotizaciones-container">
      {/* Encabezado */}
      <header className="cotizaciones-header">
        <div className="cotizaciones-titulo">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ color: '#0284c7', display: 'inline-flex', alignItems: 'center' }}>
              <BookInfoIcon />
            </span>
            <h2>Guía Técnica y Comercial de Análisis</h2>
          </div>
          <p className="cotizaciones-subtitulo">
            Consulta rápida de normas, parámetros, tiempos de entrega, requisitos de muestreo y reglas VEF-04 para ventas
          </p>
        </div>

        {/* Selector de Sub-vista */}
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {[
            { id: 'NORMAS', label: 'Normas y Parámetros' },
            { id: 'REGLAS', label: 'Reglas Comerciales (VEF-04)' },
            { id: 'ACREDITACIONES', label: 'Acreditaciones EMA / Aprobaciones' },
            { id: 'ASISTENTE_IA', label: 'Asistente IA (Gemini)' }
          ].map((tab) => {
            const active = vistaSeccion === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setVistaSeccion(tab.id)}
                style={{
                  padding: '7px 14px',
                  borderRadius: '8px',
                  border: active ? '1px solid #0284c7' : '1px solid #cbd5e1',
                  backgroundColor: active ? '#0284c7' : '#ffffff',
                  color: active ? '#ffffff' : '#334155',
                  fontWeight: 700,
                  fontSize: '12.5px',
                  cursor: 'pointer'
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </header>

      {vistaSeccion === 'NORMAS' && (
        <div className="core-panel-card" style={{ padding: '18px' }}>
          {/* Barra de búsqueda y chips por matriz */}
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '12px',
              marginBottom: '16px'
            }}
          >
            <input
              type="text"
              placeholder="Buscar por norma (ej. NOM-002), parámetro (DBO5, SST, pH) o método NMX..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="core-search-input"
              style={{ minWidth: '340px', flex: '1 1 340px' }}
            />

            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              {MATRIZ_TABS.map((m) => {
                const isSelected = filtroMatriz === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setFiltroMatriz(m.id)}
                    style={{
                      padding: '5px 11px',
                      borderRadius: '999px',
                      border: isSelected ? '1px solid #0284c7' : '1px solid #e2e8f0',
                      backgroundColor: isSelected ? '#e0f2fe' : '#f8fafc',
                      color: isSelected ? '#0369a1' : '#475569',
                      fontWeight: isSelected ? 700 : 600,
                      fontSize: '12px',
                      cursor: 'pointer'
                    }}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Lista de fichas técnicas */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {normasFiltradas.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '36px', color: '#94a3b8' }}>
                No se encontraron normas o parámetros con "{busqueda}".
              </div>
            ) : (
              normasFiltradas.map((item) => {
                const isOpen = expandidaId === item.id;
                const badgeStyle = BADGE_MATRIZ_STYLE[item.matriz] || BADGE_MATRIZ_STYLE.EXTERNOS;

                return (
                  <div
                    key={item.id}
                    style={{
                      border: isOpen ? '1.5px solid #0284c7' : '1px solid #e2e8f0',
                      borderRadius: '12px',
                      backgroundColor: '#ffffff',
                      overflow: 'hidden'
                    }}
                  >
                    {/* Cabecera clickeable de la ficha */}
                    <button
                      type="button"
                      onClick={() => setExpandidaId(isOpen ? '' : item.id)}
                      style={{
                        width: '100%',
                        textAlign: 'left',
                        background: isOpen ? '#f8fafc' : '#ffffff',
                        border: 'none',
                        padding: '14px 18px',
                        cursor: 'pointer',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '14px'
                      }}
                    >
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                          <span
                            style={{
                              fontSize: '11px',
                              fontWeight: 800,
                              padding: '2px 8px',
                              borderRadius: '6px',
                              backgroundColor: badgeStyle.bg,
                              color: badgeStyle.color,
                              border: `1px solid ${badgeStyle.border}`
                            }}
                          >
                            {item.matrizLabel}
                          </span>
                          <span style={{ fontSize: '15px', fontWeight: 800, color: '#0f172a' }}>
                            {item.norma}
                          </span>
                          <span style={{ fontSize: '11.5px', color: '#64748b', fontWeight: 600 }}>
                            • {item.parametros.length} parámetros clave
                          </span>
                        </div>
                        <div style={{ fontSize: '13px', color: '#475569' }}>{item.titulo}</div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexShrink: 0 }}>
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                            fontSize: '12px',
                            fontWeight: 700,
                            color: '#0369a1',
                            backgroundColor: '#f0f9ff',
                            border: '1px solid #bae6fd',
                            padding: '4px 10px',
                            borderRadius: '8px'
                          }}
                        >
                          <ClockIcon />
                          {item.diasAnalisis.split(' desde')[0]}
                        </span>
                        <span style={{ fontSize: '13px', fontWeight: 700, color: '#0284c7' }}>
                          {isOpen ? 'Ocultar ▲' : 'Ver detalle ▼'}
                        </span>
                      </div>
                    </button>

                    {/* Detalle expandido */}
                    {isOpen && (
                      <div style={{ padding: '16px 18px', borderTop: '1px solid #e2e8f0' }}>
                        {/* Tarjetas resumen operativo */}
                        <div
                          style={{
                            display: 'grid',
                            gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
                            gap: '10px',
                            marginBottom: '16px'
                          }}
                        >
                          <div style={{ backgroundColor: '#f8fafc', padding: '10px 12px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                            <div style={{ fontSize: '11px', fontWeight: 800, color: '#64748b', textTransform: 'uppercase' }}>
                              Tiempo de Entrega Normal
                            </div>
                            <div style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a', marginTop: '3px' }}>
                              {item.diasAnalisis}
                            </div>
                          </div>

                          <div style={{ backgroundColor: '#fffbeb', padding: '10px 12px', borderRadius: '8px', border: '1px solid #fde68a' }}>
                            <div style={{ fontSize: '11px', fontWeight: 800, color: '#92400e', textTransform: 'uppercase' }}>
                              Servicio Urgente
                            </div>
                            <div style={{ fontSize: '12.5px', fontWeight: 600, color: '#78350f', marginTop: '3px' }}>
                              {item.diasUrgente}
                            </div>
                          </div>

                          <div style={{ backgroundColor: '#f8fafc', padding: '10px 12px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                            <div style={{ fontSize: '11px', fontWeight: 800, color: '#64748b', textTransform: 'uppercase' }}>
                              Muestreo y Responsable
                            </div>
                            <div style={{ fontSize: '12.5px', fontWeight: 600, color: '#0f172a', marginTop: '3px' }}>
                              {item.muestreo}
                            </div>
                            <div style={{ fontSize: '11.5px', color: '#475569', marginTop: '2px' }}>
                              Responsable: <strong>{item.responsableMuestreo}</strong>
                            </div>
                          </div>

                          <div style={{ backgroundColor: '#f8fafc', padding: '10px 12px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                            <div style={{ fontSize: '11px', fontWeight: 800, color: '#64748b', textTransform: 'uppercase' }}>
                              Entrega de Informe
                            </div>
                            <div style={{ fontSize: '12.5px', fontWeight: 600, color: '#0f172a', marginTop: '3px' }}>
                              {item.formatoEntrega}
                            </div>
                          </div>
                        </div>

                        {/* Requisitos y tips para la ejecutiva */}
                        <div
                          style={{
                            display: 'grid',
                            gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
                            gap: '12px',
                            marginBottom: '16px'
                          }}
                        >
                          <div style={{ backgroundColor: '#f0f9ff', padding: '12px 14px', borderRadius: '8px', border: '1px solid #bae6fd' }}>
                            <div style={{ fontSize: '12px', fontWeight: 800, color: '#0369a1', marginBottom: '6px' }}>
                              Requisitos Previos / Campo (Qué decirle al cliente)
                            </div>
                            <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '12.5px', color: '#0f172a', lineHeight: 1.55 }}>
                              {item.requisitosCampo.map((req, idx) => (
                                <li key={idx}>{req}</li>
                              ))}
                            </ul>
                          </div>

                          <div style={{ backgroundColor: '#f8fafc', padding: '12px 14px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                            <div style={{ fontSize: '12px', fontWeight: 800, color: '#334155', marginBottom: '6px' }}>
                              Notas Clave para Ejecutivas de Ventas
                            </div>
                            <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '12.5px', color: '#334155', lineHeight: 1.55 }}>
                              {item.notasEjecutiva.map((nota, idx) => (
                                <li key={idx}>{nota}</li>
                              ))}
                            </ul>
                          </div>
                        </div>

                        {/* Tabla de parámetros */}
                        <div className="core-table-wrap">
                          <table className="core-table">
                            <thead>
                              <tr>
                                <th>Parámetro</th>
                                <th>Unidad</th>
                                <th>Método / Norma NMX</th>
                                <th style={{ textAlign: 'center' }}>Estatus S*</th>
                                <th>Observación</th>
                              </tr>
                            </thead>
                            <tbody>
                              {item.parametros.map((p, idx) => (
                                <tr key={idx}>
                                  <td style={{ fontWeight: 700, color: '#0f172a' }}>{p.nombre}</td>
                                  <td>{p.unidad}</td>
                                  <td>
                                    <code style={{ fontSize: '12px', backgroundColor: '#f1f5f9', padding: '2px 6px', borderRadius: '4px' }}>
                                      {p.metodo}
                                    </code>
                                  </td>
                                  <td style={{ textAlign: 'center' }}>
                                    <span
                                      style={{
                                        fontSize: '11px',
                                        fontWeight: 800,
                                        padding: '2px 8px',
                                        borderRadius: '6px',
                                        backgroundColor: p.estatus === 'A' ? '#dcfce7' : '#fef3c7',
                                        color: p.estatus === 'A' ? '#15803d' : '#92400e'
                                      }}
                                    >
                                      {p.estatus || 'A'}
                                    </span>
                                  </td>
                                  <td style={{ fontSize: '12px', color: '#64748b' }}>{p.nota || '—'}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {vistaSeccion === 'REGLAS' && (
        <div className="core-panel-card" style={{ padding: '20px' }}>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
              gap: '14px'
            }}
          >
            {REGLAS_COMERCIALES_VEF04.map((regla) => (
              <div
                key={regla.id}
                style={{
                  border: '1px solid #e2e8f0',
                  borderRadius: '10px',
                  padding: '14px 16px',
                  backgroundColor: '#f8fafc'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                  <span style={{ fontWeight: 800, fontSize: '13.5px', color: '#0f172a' }}>
                    {regla.titulo}
                  </span>
                  {regla.destacado && (
                    <span
                      style={{
                        fontSize: '11px',
                        fontWeight: 800,
                        backgroundColor: '#e0f2fe',
                        color: '#0369a1',
                        padding: '2px 8px',
                        borderRadius: '6px',
                        whiteSpace: 'nowrap'
                      }}
                    >
                      {regla.destacado}
                    </span>
                  )}
                </div>
                <p style={{ margin: 0, fontSize: '12.5px', color: '#475569', lineHeight: 1.55 }}>
                  {regla.detalle}
                </p>
              </div>
            ))}
          </div>

          <div
            style={{
              marginTop: '16px',
              padding: '14px 16px',
              borderRadius: '10px',
              backgroundColor: '#f0f9ff',
              border: '1px solid #bae6fd',
              fontSize: '12.5px',
              color: '#0c4a6e'
            }}
          >
            <strong>Datos Bancarios Oficiales ICAYS (Depósito o Transferencia):</strong> Ingeniería de Control Ambiental y Saneamiento, S.A. de C.V. • <strong>BBVA Bancomer</strong> • Cuenta: <code>0447172893</code> • CLABE: <code>012650004471728931</code>
          </div>
        </div>
      )}

      {vistaSeccion === 'ACREDITACIONES' && (
        <div className="core-panel-card" style={{ padding: '20px' }}>
          <div className="core-table-wrap">
            <table className="core-table">
              <thead>
                <tr>
                  <th>Organismo</th>
                  <th>No. de Acreditación / Aprobación</th>
                  <th>Alcance y Vigencia</th>
                </tr>
              </thead>
              <tbody>
                {ACREDITACIONES_ICAYS.map((acr, idx) => (
                  <tr key={idx}>
                    <td>
                      <span
                        style={{
                          fontWeight: 800,
                          fontSize: '11.5px',
                          padding: '2px 8px',
                          borderRadius: '6px',
                          backgroundColor: acr.tipo === 'EMA' ? '#dcfce7' : '#e0f2fe',
                          color: acr.tipo === 'EMA' ? '#15803d' : '#0369a1'
                        }}
                      >
                        {acr.tipo}
                      </span>
                    </td>
                    <td>
                      <code style={{ fontWeight: 700, color: '#0f172a' }}>{acr.clave}</code>
                    </td>
                    <td style={{ color: '#334155' }}>{acr.alcance}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {vistaSeccion === 'ASISTENTE_IA' && (
        <div className="core-panel-card" style={{ padding: '18px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '15px', color: '#0f2a4a', fontWeight: 800 }}>
                Asistente Técnico Comercial (Gemini · Vertex AI)
              </h3>
              <p style={{ margin: '2px 0 0', fontSize: '12.5px', color: '#64748b' }}>
                Consulta dudas sobre normas, matrices, modelos analíticos activos en catálogo y recomendaciones comerciales.
              </p>
            </div>
            <select
              value={matrizIa}
              onChange={(e) => setMatrizIa(e.target.value)}
              style={{
                padding: '6px 10px',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                fontSize: '12.5px',
                fontWeight: 600,
                color: '#334155',
              }}
            >
              {MATRIZ_TABS.map((m) => (
                <option key={m.id} value={m.id}>
                  Contexto: {m.label}
                </option>
              ))}
            </select>
          </div>

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {[
              '¿Qué modelos tenemos para descarga de aguas residuales (NOM-001 o NOM-002)?',
              '¿Qué análisis manejamos para alimentos y cuál es su precio base?',
              '¿Qué diferencia hay entre muestreo puntual y compuesto de 24h?',
            ].map((ej) => (
              <button
                key={ej}
                type="button"
                disabled={consultandoIa}
                onClick={() => void handlePreguntarIa(ej)}
                style={{
                  padding: '5px 10px',
                  borderRadius: '999px',
                  border: '1px solid #bae6fd',
                  backgroundColor: '#f0f9ff',
                  color: '#0369a1',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                {ej}
              </button>
            ))}
          </div>

          {errorIa && (
            <Alert severity="error" onClose={() => setErrorIa('')}>
              {errorIa}
            </Alert>
          )}

          <div
            style={{
              minHeight: '220px',
              maxHeight: '420px',
              overflowY: 'auto',
              backgroundColor: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: '10px',
              padding: '14px',
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
            }}
          >
            {historialIa.length === 0 ? (
              <div style={{ color: '#64748b', fontSize: '13px', textAlign: 'center', marginTop: '60px' }}>
                Escribe una pregunta técnica o elige un ejemplo rápido arriba para probar el agente.
              </div>
            ) : (
              historialIa.map((item, idx) => (
                <div
                  key={idx}
                  style={{
                    alignSelf: item.rol === 'usuario' ? 'flex-end' : 'flex-start',
                    maxWidth: '85%',
                    padding: '10px 14px',
                    borderRadius: '10px',
                    backgroundColor: item.rol === 'usuario' ? '#0284c7' : '#ffffff',
                    color: item.rol === 'usuario' ? '#ffffff' : '#0f172a',
                    border: item.rol === 'usuario' ? 'none' : '1px solid #e2e8f0',
                    fontSize: '13px',
                    lineHeight: 1.5,
                    whiteSpace: 'pre-wrap',
                  }}
                >
                  {item.texto}
                </div>
              ))
            )}
            {consultandoIa && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#64748b', fontSize: '12.5px' }}>
                <CircularProgress size={16} />
                Consultando a Gemini...
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handlePreguntarIa();
            }}
            style={{ display: 'flex', gap: '10px' }}
          >
            <input
              type="text"
              value={preguntaIa}
              onChange={(e) => setPreguntaIa(e.target.value)}
              placeholder="Pregunta sobre normas, parámetros, tiempos o modelos de ICAYS..."
              className="core-search-input"
              style={{ flex: 1 }}
              disabled={consultandoIa}
            />
            <button
              type="submit"
              disabled={consultandoIa || !preguntaIa.trim()}
              style={{
                padding: '9px 18px',
                borderRadius: '8px',
                border: 'none',
                backgroundColor: consultandoIa || !preguntaIa.trim() ? '#94a3b8' : '#0f2a4a',
                color: '#ffffff',
                fontWeight: 700,
                fontSize: '13px',
                cursor: consultandoIa || !preguntaIa.trim() ? 'not-allowed' : 'pointer',
              }}
            >
              {consultandoIa ? 'Consultando...' : 'Preguntar'}
            </button>
          </form>
        </div>
      )}
    </div>
  );

  if (embedded) {
    return contenido;
  }

  return (
    <div className="ejecutiva-layout">
      <EjecutivaNav
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        user={user}
        onLogout={onLogout}
      />
      <main className="ejecutiva-main">{contenido}</main>
    </div>
  );
}
