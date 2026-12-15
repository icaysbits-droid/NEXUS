import { useState } from 'react';
import CoreAccessGuard from './CoreAccessGuard';
import CoreNav from './CoreNav';
import CoreOverview from './CoreOverview';
import CoreUserManager from './CoreUserManager';
import CoreRoleAreaManager from './CoreRoleAreaManager';
import CoreGlobalClients from './CoreGlobalClients';
import CoreLicencias from './CoreLicencias';
import CoreHistorial from './CoreHistorial';
import CoreSystemHealth from './CoreSystemHealth';
import JefaCanalesWhatsApp from '../jefa-ventas/JefaCanalesWhatsApp';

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
          </main>
        </div>
      </div>
    </CoreAccessGuard>
  );
}
