/**
 * Servicios HTTP asíncronos hacia los endpoints REST de Boreal Libros.
 *
 * Incluye métodos completos para Autores, Géneros, Libros, Pedidos,
 * Telemetría (/health/, /dashboard/) y Autenticación JWT.
 */

import { apiClient, tokenStorage } from './client';

/**
 * Construye métodos CRUD estándar para un recurso RESTful de Django.
 */
function createCrudService(resourcePath) {
  return {
    /** Lista registros enviando filtros reales como query params al backend. */
    getAll: async (params = {}) => {
      const cleanParams = Object.fromEntries(
        Object.entries(params).filter(([, v]) => v !== '' && v !== null && v !== undefined)
      );
      const { data } = await apiClient.get(`/${resourcePath}/`, { params: cleanParams });
      return data;
    },

    /** Consulta un registro individual por su ID (GET /recurso/{id}/). */
    getById: async (id) => {
      const { data } = await apiClient.get(`/${resourcePath}/${id}/`);
      return data;
    },

    /** Crea un registro mediante HTTP POST (requiere JWT). */
    create: async (payload) => {
      const { data } = await apiClient.post(`/${resourcePath}/`, payload);
      return data;
    },

    /** Actualiza completamente un registro mediante HTTP PUT (requiere JWT). */
    update: async (id, payload) => {
      const { data } = await apiClient.put(`/${resourcePath}/${id}/`, payload);
      return data;
    },

    /** Actualiza campos específicos mediante HTTP PATCH (requiere JWT). */
    patch: async (id, payload) => {
      const { data } = await apiClient.patch(`/${resourcePath}/${id}/`, payload);
      return data;
    },

    /** Elimina un registro mediante HTTP DELETE y retorna JSON (requiere JWT). */
    remove: async (id) => {
      const { data } = await apiClient.delete(`/${resourcePath}/${id}/`);
      return data;
    },
  };
}

export const autoresService = createCrudService('autores');
export const generosService = createCrudService('generos');
export const librosService = createCrudService('libros');
export const pedidosService = createCrudService('pedidos');

/**
 * Servicios de monitoreo en vivo y KPIs del panel administrativo.
 */
export const telemetryService = {
  /** Consulta /health/ y mide el tiempo de respuesta en milisegundos. */
  getHealth: async () => {
    const start = performance.now();
    const { data } = await apiClient.get('/health/');
    const latencyMs = Math.round(performance.now() - start);
    return { ...data, latencyMs };
  },

  /** Obtiene resumen ejecutivo desde /dashboard/. */
  getDashboard: async () => {
    const { data } = await apiClient.get('/dashboard/');
    return data;
  },
};

/**
 * Servicios de autenticación SimpleJWT.
 */
export const authService = {
  /** Inicia sesión en POST /auth/login/ y guarda tokens + usuario. */
  login: async (username, password) => {
    const { data } = await apiClient.post('/auth/login/', { username, password });
    tokenStorage.saveSession({
      access: data.access,
      refresh: data.refresh,
      user: data.user,
    });
    return data;
  },

  /** Verifica la sesión actual consultando GET /auth/me/. */
  me: async () => {
    const { data } = await apiClient.get('/auth/me/');
    if (data?.user) {
      tokenStorage.saveSession({ user: data.user });
    }
    return data;
  },

  /** Limpia los tokens almacenados al cerrar sesión. */
  logout: () => {
    tokenStorage.clearSession();
  },
};
