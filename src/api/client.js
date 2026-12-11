const authUrl = import.meta.env.VITE_AUTH_API_URL || 'http://localhost:3001';
const servicesUrl = import.meta.env.VITE_SERVICES_API_URL || 'http://localhost:3000';
const reportsUrl = import.meta.env.VITE_REPORTS_API_URL || 'http://localhost:3002';

async function request(base, path, { token, method = 'GET', body, responseType = 'json' } = {}) {
  let response;
  try {
    response = await fetch(`${base}${path}`, {
      method,
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      },
      ...(body ? { body: JSON.stringify(body) } : {})
    });
  } catch {
    throw new Error('No fue posible conectar con el servicio. Verifica que esté disponible.');
  }
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.error || `La solicitud falló (${response.status})`);
  }
  return responseType === 'blob' ? response.blob() : response.json();
}

export const authApi = {
  exchange: (codigo) => request(authUrl, '/api/auth/oauth/token', { method: 'POST', body: { codigo } }),
  profile: (token) => request(authUrl, '/api/auth/perfil', { token })
};

export const api = {
  listClients: (token) => request(servicesUrl, '/api/clientes', { token }),
  saveClient: (token, value) => request(servicesUrl, value.id ? `/api/clientes/${value.id}` : '/api/clientes', {
    token, method: value.id ? 'PUT' : 'POST', body: value
  }),
  deleteClient: (token, id) => request(servicesUrl, `/api/clientes/${id}`, { token, method: 'DELETE' }),
  listServices: (token) => request(servicesUrl, '/api/servicios', { token }),
  saveService: (token, value) => request(servicesUrl, value.id ? `/api/servicios/${value.id}` : '/api/servicios', {
    token, method: value.id ? 'PUT' : 'POST', body: value
  }),
  deleteService: (token, id) => request(servicesUrl, `/api/servicios/${id}`, { token, method: 'DELETE' }),
  listPqrs: (token) => request(servicesUrl, '/api/pqrs', { token }),
  savePqrs: (token, value) => request(servicesUrl, value.id ? `/api/pqrs/${value.id}` : '/api/pqrs', {
    token, method: value.id ? 'PUT' : 'POST', body: value
  }),
  deletePqrs: (token, id) => request(servicesUrl, `/api/pqrs/${id}`, { token, method: 'DELETE' }),
  respondPqrs: (token, id, respuesta) => request(servicesUrl, `/api/pqrs/${id}/responder`, {
    token, method: 'PUT', body: { respuesta }
  }),
  createConsumption: (token, body) => request(servicesUrl, '/api/consumos', { token, method: 'POST', body }),
  listConsumptions: (token, serviceId) => request(servicesUrl, `/api/consumos/servicio/${serviceId}`, { token }),
  listBills: (token, clientId) => request(servicesUrl, `/api/facturas/cliente/${clientId}`, { token }),
  payBill: (token, id) => request(servicesUrl, `/api/facturas/${id}/pagar`, { token, method: 'PUT' }),
  download: async (token, path, filename) => {
    const blob = await request(reportsUrl, path, { token, responseType: 'blob' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    link.click();
    URL.revokeObjectURL(link.href);
  }
};
