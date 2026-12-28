import { useState, useEffect, useCallback, lazy, startTransition } from 'react';
import './App.css';
// El login se carga directo: es lo primero que se ve sin sesión
import AuthForm from './components/AuthForm.jsx';
// Orden fijo de las hojas de estilo: con las pantallas bajo demanda (React.lazy), cada hoja se
// inyectaría al abrir su pantalla y la cascada cambiaría según la navegación. Se importan aquí,
// en el mismo orden que tenían antes del code splitting; una hoja nueva va al final.
import './css/EjecutivaDashboard.css';
import './css/ClienteDrawer.css';
import './css/clientes_eject.css';
import './css/ListaGeneral.css';
import './css/AutocompleteCatalogo.css';
import './css/Cotizaciones.css';
import './css/CotizacionVEF04.css';
import './css/core_control.css';
import './css/SupervisionBandejas.css';
import './css/SeguimientoCrm.css';
import './css/FormatosSheets.css';
import './css/FormatoCanvaEditor.css';
import './components/asistente_ai/TonitoAsistenteFlotante.css';
import CargaDiferida from './components/comun/CargaDiferida.jsx';
import { getActiveSession, clearAuthSession, parseJwt } from './services/auth.js';
import { purgarCacheFirmasLocal } from './services/firmaService';
import { SESION_EXPIRADA_EVENT, MENSAJE_SESION_EXPIRADA_DEFAULT } from './services/sesionService';
import { reiniciarBandejaSupervision } from './services/supervisionBandejaService';
import { hayResultadoCallbackGoogle } from './services/googleCalendarService';

// Code splitting por rol y pantalla: cada entorno y cada pestaña se descarga solo al abrirse
// (una Ejecutiva nunca baja el código de Core Control ni de la Jefa de Ventas).
const CoreControlShell = lazy(() => import('./components/core-control/CoreControlShell.jsx'));
const JefaVentasShell = lazy(() => import('./components/jefa-ventas/JefaVentasShell.jsx'));
const ClientesEjecutiva = lazy(() => import('./components/ejecutiva/ClientesEjecutiva.jsx'));
const ListaGeneralEjecutiva = lazy(() => import('./components/ejecutiva/ListaGeneralEjecutiva.jsx'));
const CotizacionEjecutiva = lazy(() => import('./components/ejecutiva/CotizacionEjecutiva.jsx'));
const GenerarSsEjecutiva = lazy(() => import('./components/ejecutiva/GenerarSsEjecutiva.jsx'));
const SupervisionEjecutiva = lazy(() => import('./components/ejecutiva/SupervisionEjecutiva'));
const SeguimientoCrm = lazy(() => import('./components/ejecutiva/SeguimientoCrm.jsx'));
const ModelosEjecutiva = lazy(() => import('./components/ejecutiva/ModelosEjecutiva.jsx'));
const GuiaTecnicaComercial = lazy(() => import('./components/ejecutiva/GuiaTecnicaComercial.jsx'));
const FormatosSheets = lazy(() => import('./components/ejecutiva/FormatosSheets.jsx'));
// Toñito (asistente IA flotante) de la Ejecutiva; la Jefa de Ventas lo monta en su propio shell
const TonitoAsistenteFlotante = lazy(() => import('./components/asistente_ai/TonitoAsistenteFlotante.jsx'));

function App() {
  const [session, setSession] = useState({ token: null, user: null });
  const [loading, setLoading] = useState(true);
  // De regreso del OAuth2 de Google Calendar se abre directo Radar de clientes (ahí se confirma)
  const [activeTab, setActiveTabInmediato] = useState(() => (hayResultadoCallbackGoogle() ? 'crm' : 'clientes'));
  const [expiredNotice, setExpiredNotice] = useState('');

  // Cada pantalla de la Ejecutiva trae su propio menú lateral: el cambio de pestaña va en
  // transición para conservar la pantalla actual mientras llega el código de la siguiente,
  // en vez de reemplazarla por el loader de pantalla completa.
  const setActiveTab = useCallback((tab) => {
    startTransition(() => setActiveTabInmediato(tab));
  }, []);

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
        <CargaDiferida pantallaCompleta>
          <CoreControlShell
            user={session.user}
            onLogout={handleLogout}
          />
        </CargaDiferida>
      ) : esJefaVentas ? (
        // 3. Panel Exclusivo de la Jefa de Ventas (Dirección Comercial y Autorizaciones Firma 2)
        <CargaDiferida pantallaCompleta>
          <JefaVentasShell
            user={session.user}
            onLogout={handleLogout}
            onUserUpdated={handleUserUpdated}
          />
        </CargaDiferida>
      ) : (
        // 4. Entorno de Ejecutiva de Ventas (Comercial)
        <>
          <CargaDiferida pantallaCompleta resetKey={activeTab}>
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
            ) : activeTab === 'formatos' ? (
              <FormatosSheets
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
          </CargaDiferida>
          {/* Fuera del CargaDiferida de la pantalla: la conversación se conserva al cambiar de pestaña */}
          <div className="tonito-carga">
            <CargaDiferida>
              <TonitoAsistenteFlotante activeTab={activeTab} user={session.user} />
            </CargaDiferida>
          </div>
        </>
      )}
    </div>
  );
}

export default App;
