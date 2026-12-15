import { useState, useEffect } from 'react';
import './App.css';
import AuthForm from './components/AuthForm.jsx';
import ClientesEjecutiva from './components/ejecutiva/ClientesEjecutiva.jsx';
import ListaGeneralEjecutiva from './components/ejecutiva/ListaGeneralEjecutiva.jsx';
import CotizacionEjecutiva from './components/ejecutiva/CotizacionEjecutiva.jsx';
import GenerarSsEjecutiva from './components/ejecutiva/GenerarSsEjecutiva.jsx';
import SupervisionEjecutiva from './components/ejecutiva/SupervisionEjecutiva';
import SeguimientoCrm from './components/ejecutiva/SeguimientoCrm.jsx';
import ModelosEjecutiva from './components/ejecutiva/ModelosEjecutiva.jsx';
import GuiaTecnicaComercial from './components/ejecutiva/GuiaTecnicaComercial.jsx';
import CoreControlShell from './components/core-control/CoreControlShell.jsx';
import JefaVentasShell from './components/jefa-ventas/JefaVentasShell.jsx';
import { getActiveSession, clearAuthSession, parseJwt } from './services/auth.js';
import { purgarCacheFirmasLocal } from './services/firmaService';
import { SESION_EXPIRADA_EVENT, MENSAJE_SESION_EXPIRADA_DEFAULT } from './services/sesionService';
import { reiniciarBandejaSupervision } from './services/supervisionBandejaService';

function App() {
  const [session, setSession] = useState({ token: null, user: null });
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('clientes');
  const [expiredNotice, setExpiredNotice] = useState('');

  // Al cargar la app, purgamos cualquier caché local heredado de firmas, escuchamos expiración y validamos el token vigente
  useEffect(() => {
    const handleSesionExpirada = (event) => {
      clearAuthSession();
      reiniciarBandejaSupervision();
      setSession({ token: null, user: null });
      setExpiredNotice(event?.detail?.mensaje || MENSAJE_SESION_EXPIRADA_DEFAULT);
    };

    window.addEventListener(SESION_EXPIRADA_EVENT, handleSesionExpirada);
    purgarCacheFirmasLocal();
    const currentSession = getActiveSession();
    setSession(currentSession);
    setLoading(false);

    return () => {
      window.removeEventListener(SESION_EXPIRADA_EVENT, handleSesionExpirada);
    };
  }, []);

  // Callback cuando el login fue exitoso en AuthForm
  const handleLoginSuccess = (userData, jwtToken) => {
    // Un nuevo usuario (posiblemente con otro rol) no hereda la bandeja de Supervisión anterior
    reiniciarBandejaSupervision();
    setExpiredNotice('');
    setSession({ token: jwtToken, user: userData });
  };

  // Actualiza atributos parciales del usuario en sesión (ej. tieneFirmaRegistrada)
  const handleUserUpdated = (partialUser) => {
    setSession((prev) => ({
      ...prev,
      user: prev.user ? { ...prev.user, ...partialUser } : prev.user
    }));
  };

  // Cierre de sesión (Logout)
  const handleLogout = () => {
    clearAuthSession();
    reiniciarBandejaSupervision();
    setSession({ token: null, user: null });
  };

  if (loading) {
    return null;
  }

  // Verificar si el usuario autenticado es SUPER_ADMIN (Nivel 1)
  const decodedToken = session.token ? parseJwt(session.token) : null;
  const rolUsuario = (
    session.user?.rol ||
    session.user?.role ||
    decodedToken?.rol ||
    decodedToken?.role ||
    ''
  ).toUpperCase();
  const esSuperAdmin =
    rolUsuario === 'SUPER_ADMIN' ||
    session.user?.superUsuario === true ||
    decodedToken?.super_usuario === true;
  const esJefaVentas = !esSuperAdmin && (rolUsuario === 'JEFA_VENTAS' || rolUsuario === 'ADMIN');

  return (
    <div className="app-root">
      {!session.token ? (
        // 1. Pantalla de Login si no hay sesión o expiró el token
        <AuthForm onLoginSuccess={handleLoginSuccess} initialError={expiredNotice} />
      ) : esSuperAdmin ? (
        // 2. Entorno 100% Exclusivo del Super Administrador (Gobierno, Monitoreo y Auditoría)
        <CoreControlShell
          user={session.user}
          onLogout={handleLogout}
        />
      ) : esJefaVentas ? (
        // 3. Panel Exclusivo de la Jefa de Ventas (Dirección Comercial y Autorizaciones Firma 2)
        <JefaVentasShell
          user={session.user}
          onLogout={handleLogout}
          onUserUpdated={handleUserUpdated}
        />
      ) : (
        // 4. Entorno de Ejecutiva de Ventas (Comercial)
        <>
          {activeTab === 'lista-general' ? (
            <ListaGeneralEjecutiva
              user={session.user}
              onLogout={handleLogout}
              activeTab={activeTab}
              setActiveTab={setActiveTab}
            />
          ) : activeTab === 'cotizaciones' ? (
            <CotizacionEjecutiva
              user={session.user}
              onLogout={handleLogout}
              activeTab={activeTab}
              setActiveTab={setActiveTab}
            />
          ) : activeTab === 'generar-ss' ? (
            <GenerarSsEjecutiva
              user={session.user}
              onLogout={handleLogout}
              activeTab={activeTab}
              setActiveTab={setActiveTab}
            />
          ) : activeTab === 'crm' ? (
            <SeguimientoCrm
              user={session.user}
              onLogout={handleLogout}
              activeTab={activeTab}
              setActiveTab={setActiveTab}
            />
          ) : activeTab === 'supervision' ? (
            <SupervisionEjecutiva
              user={session.user}
              onLogout={handleLogout}
              activeTab={activeTab}
              setActiveTab={setActiveTab}
            />
          ) : activeTab === 'modelos' ? (
            <ModelosEjecutiva
              user={session.user}
              onLogout={handleLogout}
              activeTab={activeTab}
              setActiveTab={setActiveTab}
            />
          ) : activeTab === 'guia-tecnica' ? (
            <GuiaTecnicaComercial
              user={session.user}
              onLogout={handleLogout}
              activeTab={activeTab}
              setActiveTab={setActiveTab}
            />
          ) : (
            <ClientesEjecutiva
              user={session.user}
              onLogout={handleLogout}
              activeTab={activeTab}
              setActiveTab={setActiveTab}
            />
          )}
        </>
      )}
    </div>
  );
}

export default App;
