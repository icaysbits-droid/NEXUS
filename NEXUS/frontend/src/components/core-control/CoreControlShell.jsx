import { lazy, useState } from 'react';
import CoreAccessGuard from './CoreAccessGuard';
import CoreNav from './CoreNav';
import CoreOverview from './CoreOverview';
import CargaDiferida from '../comun/CargaDiferida';

// Paneles pesados: se descargan solo al abrir su pestaña (el Resumen se carga directo)
const CoreUserManager = lazy(() => import('./CoreUserManager'));
const CoreRoleAreaManager = lazy(() => import('./CoreRoleAreaManager'));
const CoreGlobalClients = lazy(() => import('./CoreGlobalClients'));
const CoreLicencias = lazy(() => import('./CoreLicencias'));
const CoreHistorial = lazy(() => import('./CoreHistorial'));
const CoreSystemHealth = lazy(() => import('./CoreSystemHealth'));
const JefaCanalesWhatsApp = lazy(() => import('../jefa-ventas/JefaCanalesWhatsApp'));

export default function CoreControlShell({ user, onLogout }) {
  const [activeCoreTab, setActiveCoreTab] = useState('resumen');

  return (
    <CoreAccessGuard user={user}>
      <div className="core-layout">
        <CoreNav
          activeCoreTab={activeCoreTab}
          setActiveCoreTab={setActiveCoreTab}
          user={user}
          onLogout={onLogout}
        />

        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
          <main className="core-main">
            <CargaDiferida resetKey={activeCoreTab}>
              {activeCoreTab === 'usuarios' ? (
                <CoreUserManager />
              ) : activeCoreTab === 'canales-whatsapp' ? (
                <JefaCanalesWhatsApp isSuperAdmin={true} />
              ) : activeCoreTab === 'licencias' ? (
                <CoreLicencias />
              ) : activeCoreTab === 'historial' ? (
                <CoreHistorial user={user} />
              ) : activeCoreTab === 'roles-areas' ? (
                <CoreRoleAreaManager />
              ) : activeCoreTab === 'cartera-global' ? (
                <CoreGlobalClients />
              ) : activeCoreTab === 'salud' ? (
                <CoreSystemHealth />
              ) : (
                <CoreOverview setActiveCoreTab={setActiveCoreTab} />
              )}
            </CargaDiferida>
          </main>
        </div>
      </div>
    </CoreAccessGuard>
  );
}
