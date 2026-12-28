import { lazy, useState, useMemo } from 'react';
import JefaVentasNav from './JefaVentasNav';
import JefaResumenComercial from './JefaResumenComercial';
import CargaDiferida from '../comun/CargaDiferida';
import { hayResultadoCallbackGoogle } from '../../services/googleCalendarService';
import { useCotizaciones } from '../../hooks/useCotizaciones';
import { useClientes } from '../../hooks/useClientes';
import '../../css/EjecutivaDashboard.css';
import '../../css/core_control.css';
import '../../css/Cotizaciones.css';

// Vistas secundarias: se descargan solo al abrir su pestaña (el Resumen se carga directo)
const JefaCotizacionesAutorizacion = lazy(() => import('./JefaCotizacionesAutorizacion'));
const JefaClientesGlobal = lazy(() => import('./JefaClientesGlobal'));
const JefaEjecutivasManager = lazy(() => import('./JefaEjecutivasManager'));
const ModelosEjecutiva = lazy(() => import('../ejecutiva/ModelosEjecutiva'));
const SupervisionEjecutiva = lazy(() => import('../ejecutiva/SupervisionEjecutiva'));
const JefaCanalesWhatsApp = lazy(() => import('./JefaCanalesWhatsApp'));
const GuiaTecnicaComercial = lazy(() => import('../ejecutiva/GuiaTecnicaComercial'));
const SeguimientoCrm = lazy(() => import('../ejecutiva/SeguimientoCrm'));
const FormatosSheets = lazy(() => import('../ejecutiva/FormatosSheets'));
const TonitoAsistenteFlotante = lazy(() => import('../asistente_ai/TonitoAsistenteFlotante'));

/**
 * Shell principal para el rol JEFA_VENTAS (Dirección Comercial).
 * Centraliza el resumen ejecutivo, autorización Firma 2 de cotizaciones y cartera global.
 */
export default function JefaVentasShell({ user, onLogout, onUserUpdated }) {
  // De regreso del OAuth2 de Google Calendar se abre directo Radar de clientes (ahí se confirma)
  const [activeTab, setActiveTab] = useState(() => (hayResultadoCallbackGoogle() ? 'crm' : 'resumen'));

  const cotizacionesState = useCotizaciones();
  const clientesState = useClientes();

  const pendientesCount = useMemo(
    () =>
      cotizacionesState.cotizaciones.filter(
        (c) => (c.estatus || '').toUpperCase() === 'PENDIENTE'
      ).length,
    [cotizacionesState.cotizaciones]
  );

  return (
    <div className="ejecutiva-layout">
      <JefaVentasNav
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        user={user}
        onLogout={onLogout}
        onUserUpdated={onUserUpdated}
        pendientesCount={pendientesCount}
      />

      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        <main className="ejecutiva-main" style={{ flex: 1 }}>
          <CargaDiferida resetKey={activeTab}>
            {activeTab === 'cotizaciones' ? (
              <JefaCotizacionesAutorizacion
                user={user}
                cotizacionesState={cotizacionesState}
              />
            ) : activeTab === 'clientes' ? (
              <JefaClientesGlobal clientesState={clientesState} />
            ) : activeTab === 'ejecutivas' ? (
              <JefaEjecutivasManager />
            ) : activeTab === 'modelos' ? (
              <ModelosEjecutiva
                user={user}
                onLogout={onLogout}
                activeTab={activeTab}
                setActiveTab={setActiveTab}
                embedded
              />
            ) : activeTab === 'crm' ? (
              <SeguimientoCrm
                user={user}
                onLogout={onLogout}
                activeTab={activeTab}
                setActiveTab={setActiveTab}
                embedded
              />
            ) : activeTab === 'supervision' ? (
              <SupervisionEjecutiva
                user={user}
                onLogout={onLogout}
                activeTab={activeTab}
                setActiveTab={setActiveTab}
                embedded
              />
            ) : activeTab === 'canales-whatsapp' ? (
              <JefaCanalesWhatsApp isSuperAdmin={false} />
            ) : activeTab === 'guia-tecnica' ? (
              <GuiaTecnicaComercial
                user={user}
                onLogout={onLogout}
                activeTab={activeTab}
                setActiveTab={setActiveTab}
                embedded
              />
            ) : activeTab === 'formatos' ? (
              <FormatosSheets
                user={user}
                onLogout={onLogout}
                activeTab={activeTab}
                setActiveTab={setActiveTab}
                embedded
                puedeGestionarColaborativo
              />
            ) : (
              <JefaResumenComercial
                cotizacionesState={cotizacionesState}
                clientesState={clientesState}
                onIrAutorizar={() => setActiveTab('cotizaciones')}
                onIrClientes={() => setActiveTab('clientes')}
              />
            )}
          </CargaDiferida>
        </main>
      </div>

      {/* Toñito (asistente IA flotante) con la pestaña activa del shell; se conserva al cambiar de pestaña */}
      <div className="tonito-carga">
        <CargaDiferida>
          <TonitoAsistenteFlotante activeTab={activeTab} user={user} entorno="JEFA_VENTAS" />
        </CargaDiferida>
      </div>
    </div>
  );
}
