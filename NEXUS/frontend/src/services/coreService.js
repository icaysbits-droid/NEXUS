import { API_AUTH_URL, API_CLIENTES_URL, API_CORE_URL } from './api';
import { manejarErrorHttp } from './sesionService';

export { API_CORE_URL };

const getAuthHeaders = () => {
  const token = localStorage.getItem('nexus_token') || localStorage.getItem('jwt_token');
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

/**
 * Obtiene todos los usuarios registrados en PostgreSQL
 */
export const getCoreUsers = async () => {
  const response = await fetch(`${API_AUTH_URL}/users`, {
    method: 'GET',
    headers: getAuthHeaders(),
  });
  if (!response.ok) {
    await manejarErrorHttp(response, 'Error al obtener la lista de usuarios del sistema');
  }
  return await response.json();
};

/**
 * Registra un nuevo colaborador/usuario desde el panel de Super Admin
 */
export const createCoreUser = async (userData) => {
  const response = await fetch(`${API_AUTH_URL}/register`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(userData),
  });
  if (!response.ok) {
    await manejarErrorHttp(response, 'Error al registrar el usuario');
  }
  return await response.json();
};

/**
 * Obtiene la cartera global 360° de clientes (acceso nivel 1)
 */
export const getCoreGlobalClientes = async () => {
  const response = await fetch(API_CLIENTES_URL, {
    method: 'GET',
    headers: getAuthHeaders(),
  });
  if (!response.ok) {
    await manejarErrorHttp(response, 'Error al obtener la cartera global de clientes');
  }
  return await response.json();
};
/**
 * Obtiene la bitácora de auditoría y telemetría Yauaa (exclusivo Super Admin)
 */
export const getCoreAuditLogs = async () => {
  const response = await fetch(`${API_CORE_URL}/audit-logs`, {
    method: 'GET',
    headers: getAuthHeaders(),
  });
  if (!response.ok) {
    await manejarErrorHttp(response, 'Error al obtener la bitácora de auditoría');
  }
  return await response.json();
};
