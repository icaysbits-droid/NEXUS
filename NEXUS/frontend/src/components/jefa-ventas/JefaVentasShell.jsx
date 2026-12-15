import { useState, useMemo } from 'react';
import JefaVentasNav from './JefaVentasNav';
import JefaResumenComercial from './JefaResumenComercial';
import JefaCotizacionesAutorizacion from './JefaCotizacionesAutorizacion';
import JefaClientesGlobal from './JefaClientesGlobal';
import ModelosEjecutiva from '../ejecutiva/ModelosEjecutiva';
import SupervisionEjecutiva from '../ejecutiva/SupervisionEjecutiva';
import SeguimientoCrm from '../ejecutiva/SeguimientoCrm';
import GuiaTecnicaComercial from '../ejecutiva/GuiaTecnicaComercial';
import JefaCanalesWhatsApp from './JefaCanalesWhatsApp';
import JefaEjecutivasManager from './JefaEjecutivasManager';
import { useCotizaciones } from '../../hooks/useCotizaciones';
import { useClientes } from '../../hooks/useClientes';
import '../../css/EjecutivaDashboard.css';
import '../../css/core_control.css';
import '../../css/Cotizaciones.css';

/**
 * Shell principal para el rol JEFA_VENTAS (Dirección Comercial).
 * Centraliza el resumen ejecutivo, autorización Firma 2 de cotizaciones y cartera global.
 */
export default function JefaVentasShell({ user, onLogout, onUserUpdated }) {
  const [activeTab, setActiveTab] = useState('resumen');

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
          ) : (
            <JefaResumenComercial
              cotizacionesState={cotizacionesState}
              clientesState={clientesState}
              onIrAutorizar={() => setActiveTab('cotizaciones')}
              onIrClientes={() => setActiveTab('clientes')}
            />
          )}
        </main>
      </div>
    </div>
  );
}
