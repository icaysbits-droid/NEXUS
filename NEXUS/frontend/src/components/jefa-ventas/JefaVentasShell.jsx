import { useState, useMemo } from 'react';
import JefaVentasNav from './JefaVentasNav';
import JefaResumenComercial from './JefaResumenComercial';
import JefaCotizacionesAutorizacion from './JefaCotizacionesAutorizacion';
import JefaClientesGlobal from './JefaClientesGlobal';
import ModelosEjecutiva from '../ejecutiva/ModelosEjecutiva';
import SupervisionEjecutiva from '../ejecutiva/SupervisionEjecutiva';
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
        {/* Barra superior de contexto comercial */}
        <header
          style={{
            height: '50px',
            backgroundColor: '#ffffff',
            borderBottom: '1px solid #e2e8f0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '0 24px',
            boxSizing: 'border-box',
            flexShrink: 0
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '11.5px',
                fontWeight: 700,
                color: '#0369a1',
                backgroundColor: '#e0f2fe',
                padding: '3px 10px',
                borderRadius: '6px'
              }}
            >
              <span style={{ width: '7px', height: '7px', borderRadius: '50%', backgroundColor: '#0284c7' }} />
              DIRECCIÓN COMERCIAL • VISIÓN GLOBAL
            </span>
            {pendientesCount > 0 && (
              <span style={{ fontSize: '12px', color: '#b45309', fontWeight: 600 }}>
                {pendientesCount} cotización{pendientesCount === 1 ? '' : 'es'} pendiente{pendientesCount === 1 ? '' : 's'} de Firma 2
              </span>
            )}
          </div>

          <span style={{ fontSize: '12px', color: '#475569' }}>
            Sesión: <strong style={{ color: '#0284c7' }}>{user?.email || 'jefa@nexus.com'}</strong>
          </span>
        </header>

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
          ) : activeTab === 'supervision' ? (
            <SupervisionEjecutiva
              user={user}
              onLogout={onLogout}
              activeTab={activeTab}
              setActiveTab={setActiveTab}
              embedded
            />
          ) : activeTab === 'canales-whatsapp' ? (
            <JefaCanalesWhatsApp />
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
