/**
 * Cliente HTTP centralizado con Axios para Boreal Libros.
 *
 * - Apunta a VITE_API_URL (Render en producción o localhost en desarrollo).
 * - Inyecta automáticamente Authorization: Bearer <token> en cada petición.
 * - Si recibe HTTP 401 intenta renovar el token con /auth/refresh/.
 * - Provee formateador de precios en pesos chilenos (CLP) y extractor de errores.
 */

import axios from 'axios';

export const API_BASE_URL =
  (import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1').replace(/\/+$/, '');

const TOKEN_STORAGE_KEY = 'boreal_access_token';
const REFRESH_STORAGE_KEY = 'boreal_refresh_token';
const USER_STORAGE_KEY = 'boreal_user';

/**
 * Formatea un monto numérico a pesos chilenos (ej. $17.990).
 */
export function formatearCLP(valor) {
  const numero = Number(valor) || 0;
  return new Intl.NumberFormat('es-CL', {
    style: 'currency',
    currency: 'CLP',
    maximumFractionDigits: 0,
  }).format(numero);
}

/**
 * Utilidad para almacenar y limpiar tokens JWT y perfil en localStorage.
 */
export const tokenStorage = {
  getAccess: () => localStorage.getItem(TOKEN_STORAGE_KEY),
  getRefresh: () => localStorage.getItem(REFRESH_STORAGE_KEY),
  getUser: () => {
    try {
      const raw = localStorage.getItem(USER_STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },
  saveSession: ({ access, refresh, user }) => {
    if (access) localStorage.setItem(TOKEN_STORAGE_KEY, access);
    if (refresh) localStorage.setItem(REFRESH_STORAGE_KEY, refresh);
    if (user) localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
  },
  clearSession: () => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem(REFRESH_STORAGE_KEY);
    localStorage.removeItem(USER_STORAGE_KEY);
  },
};

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

/**
 * Interceptor de salida: adjunta el token Bearer JWT si el usuario inició sesión.
 */
apiClient.interceptors.request.use(
  (config) => {
    const token = tokenStorage.getAccess();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

/**
 * Traduce respuestas de error del backend o fallas de red a mensajes claros en español.
 */
export function extractApiErrorMessage(error) {
  if (!error) return 'Error desconocido al comunicarse con el servidor.';

  if (error.response) {
    const { status, data } = error.response;
    if (data && typeof data === 'object') {
      if (data.detail) return `${data.detail} (HTTP ${status})`;
      if (data.error) return `${data.error} (HTTP ${status})`;
    }
    return `El servidor respondió con código HTTP ${status}.`;
  }

  if (error.request) {
    return (
      'No se pudo conectar con la API de Boreal Libros. ' +
      `Verifica que el backend esté corriendo en ${API_BASE_URL}.`
    );
  }

  return error.message || 'Ocurrió un error al preparar la solicitud HTTP.';
}

let refreshPromise = null;

/**
 * Interceptor de entrada: si expira el token (401), intenta renovarlo una vez.
 */
apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const status = error.response?.status;
    const isAuthEndpoint =
      originalRequest?.url?.includes('/auth/login/') ||
      originalRequest?.url?.includes('/auth/refresh/');

    if (status === 401 && !originalRequest?._retry && !isAuthEndpoint) {
      const refreshToken = tokenStorage.getRefresh();
      if (refreshToken) {
        originalRequest._retry = true;
        try {
          if (!refreshPromise) {
            refreshPromise = axios
              .post(`${API_BASE_URL}/auth/refresh/`, { refresh: refreshToken })
              .finally(() => {
                refreshPromise = null;
              });
          }
          const refreshRes = await refreshPromise;
          const newAccess = refreshRes.data?.access;
          if (newAccess) {
            tokenStorage.saveSession({ access: newAccess });
            originalRequest.headers.Authorization = `Bearer ${newAccess}`;
            return apiClient(originalRequest);
          }
        } catch {
          tokenStorage.clearSession();
          window.dispatchEvent(new CustomEvent('boreal:session-expired'));
        }
      }
    }

    return Promise.reject(error);
  }
);
