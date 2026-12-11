import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, authApi } from './api/client.js';
import ResourceManager from './components/ResourceManager.jsx';
import ConsumptionForm from './components/ConsumptionForm.jsx';
import ReportsPanel from './components/ReportsPanel.jsx';

const authUrl = import.meta.env.VITE_AUTH_API_URL || 'http://localhost:3001';
const clientFields = [
  { name: 'nombre', label: 'Nombre', maxLength: 120 },
  { name: 'correo', label: 'Correo', type: 'email', maxLength: 254 },
  { name: 'direccion', label: 'Dirección', maxLength: 200 },
  { name: 'ciudad', label: 'Ciudad', maxLength: 100 },
  { name: 'latitud', label: 'Latitud', type: 'number', step: 'any', required: false },
  { name: 'longitud', label: 'Longitud', type: 'number', step: 'any', required: false }
];
const pqrsFields = (clients) => [
  { name: 'cliente_id', label: 'Cliente', options: clients.map((client) => String(client.id)), optionLabels: clients.map((client) => `${client.id} · ${client.nombre}`) },
  { name: 'tipo', label: 'Tipo', options: ['Petición', 'Queja', 'Reclamo', 'Sugerencia'] },
  { name: 'descripcion', label: 'Descripción', maxLength: 2000 }
];

export default function App() {
  const [token, setToken] = useState(() => localStorage.getItem('session_token') || '');
  const [profile, setProfile] = useState(null);
  const [tab, setTab] = useState('Resumen');
  const [clients, setClients] = useState([]);
  const [services, setServices] = useState([]);
  const [pqrs, setPqrs] = useState([]);
  const [bills, setBills] = useState([]);
  const [selectedClient, setSelectedClient] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('oauth_code');
    if (!code) return;
    window.history.replaceState({}, document.title, window.location.pathname);
    authApi.exchange(code)
      .then((result) => {
        localStorage.setItem('session_token', result.token);
        setToken(result.token);
      })
      .catch((issue) => setError(issue.message));
  }, []);

  const refresh = useCallback(async () => {
    if (!token) return;
    setError('');
    try {
      const [clientList, serviceList, pqrsList] = await Promise.all([
        api.listClients(token), api.listServices(token), api.listPqrs(token)
      ]);
      setClients(clientList);
      setServices(serviceList);
      setPqrs(pqrsList);
      if (clientList.length) {
        const clientId = Number(selectedClient) || clientList[0].id;
        const existing = clientList.some((item) => item.id === clientId);
        const nextId = existing ? clientId : clientList[0].id;
        setSelectedClient(String(nextId));
        setBills(await api.listBills(token, nextId));
      } else {
        setBills([]);
      }
    } catch (issue) { setError(issue.message); }
  }, [token, selectedClient]);

  useEffect(() => {
    if (!token) { setProfile(null); return; }
    authApi.profile(token)
      .then(setProfile)
      .catch((issue) => {
        localStorage.removeItem('session_token');
        setToken('');
        setError(issue.message);
      });
    refresh();
  }, [token, refresh]);

  const serviceFieldsWithIds = useMemo(() => [
    { name: 'cliente_id', label: 'Cliente', options: clients.map((client) => String(client.id)), optionLabels: clients.map((client) => `${client.id} · ${client.nombre}`) },
    { name: 'tipo', label: 'Tipo', options: ['Acueducto', 'Energía', 'Gas'] }
  ], [clients]);

  async function run(action) {
    setError('');
    try { await action(); await refresh(); }
    catch (issue) { setError(issue.message); }
  }
  async function remove(resource, item) {
    if (!window.confirm(`¿Eliminar ${resource} ${item.nombre || `#${item.id}`}?`)) return;
    const deleteAction = resource === 'cliente' ? api.deleteClient : resource === 'servicio' ? api.deleteService : api.deletePqrs;
    await run(() => deleteAction(token, item.id));
  }
  function signOut() {
    localStorage.removeItem('session_token');
    setToken('');
    setProfile(null);
  }

  if (!token) {
    return (
      <main className="login-shell">
        <div className="login-card">
          <div className="brand-mark">SP</div>
          <p className="eyebrow">PORTAL DE SERVICIOS</p>
          <h1>Tu hogar, al día.</h1>
          <p>Administra clientes, consumos, facturas y solicitudes desde un solo lugar.</p>
          {error && <p className="inline-error">{error}</p>}
          <a className="button primary login-button" href={`${authUrl}/api/auth/google`}>Continuar con Google</a>
          <small>Acceso seguro mediante Google OAuth 2.0</small>
        </div>
      </main>
    );
  }

  const nav = ['Resumen', 'Clientes', 'Servicios', 'Consumos', 'Facturas', 'PQRS', 'Reportes'];
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#"><span className="brand-mark small">SP</span><span>Servicios<span className="brand-light"> públicos</span></span></a>
        <p className="nav-caption">PLATAFORMA</p>
        <nav>{nav.map((item, index) => (
          <button key={item} className={`nav-link ${tab === item ? 'active' : ''}`} onClick={() => setTab(item)}>
            <span className="nav-number">0{index + 1}</span>{item}
          </button>
        ))}</nav>
        <div className="sidebar-bottom"><span className="status-dot" /> Servicios operativos</div>
      </aside>
      <main className="main-content">
        <header className="topbar">
          <div><span className="breadcrumb">Panel de control</span><span className="separator">/</span><strong>{tab}</strong></div>
          <div className="user-area"><span className="user-avatar">{profile?.nombre?.[0] || 'U'}</span><div><strong>{profile?.nombre || 'Usuario'}</strong><small>{profile?.correo}</small></div><button className="text-button" onClick={signOut}>Salir</button></div>
        </header>
        {error && <div className="error-banner" role="alert">{error}<button onClick={() => setError('')}>Cerrar</button></div>}
        <section className="page-intro"><div><p className="eyebrow">GESTIÓN INTEGRAL · SERVICIOS DOMICILIARIOS</p><h1>{tab === 'Resumen' ? 'Buenos días' : tab}</h1><p>Una vista clara de la operación y la atención a tus clientes.</p></div><button className="button subtle" onClick={refresh}>Actualizar datos</button></section>

        {tab === 'Resumen' && (
          <>
            <div className="stat-grid">
              <article className="stat-card"><span>Clientes activos</span><strong>{clients.length.toString().padStart(2, '0')}</strong><small>Registros en plataforma</small></article>
              <article className="stat-card"><span>Servicios activos</span><strong>{services.length.toString().padStart(2, '0')}</strong><small>Acueducto, energía y gas</small></article>
              <article className="stat-card"><span>PQRS abiertas</span><strong>{pqrs.filter((item) => item.estado === 'abierta').length.toString().padStart(2, '0')}</strong><small>Requieren atención</small></article>
              <article className="stat-card accent"><span>Facturas</span><strong>{bills.length.toString().padStart(2, '0')}</strong><small>Del cliente seleccionado</small></article>
            </div>
            <section className="panel welcome-panel"><p className="eyebrow">OPERACIÓN</p><h2>Todo en un mismo lugar</h2><p>Gestiona tus clientes, registra lecturas y prepara respuestas con asistencia de IA. Los borradores de PQRS siempre requieren revisión humana.</p><div className="feature-chips"><span>Clientes</span><span>Consumos + clima</span><span>Facturación</span><span>PQRS</span><span>Reportes PDF</span></div></section>
          </>
        )}

        {tab === 'Clientes' && <ResourceManager title="Clientes" rows={clients} fields={clientFields}
          columns={['nombre', 'correo', 'ciudad', 'direccion']} renderCell={(row, col) => row[col]}
          onSave={(value) => run(() => api.saveClient(token, { ...value, latitud: value.latitud === '' ? null : Number(value.latitud), longitud: value.longitud === '' ? null : Number(value.longitud) }))}
          onDelete={(item) => remove('cliente', item)} />}
        {tab === 'Servicios' && <ResourceManager title="Servicios contratados" rows={services}
          fields={serviceFieldsWithIds}
          columns={['cliente', 'tipo', 'activo']} renderCell={(row, col) => col === 'activo' ? (row.activo ? 'Activo' : 'Inactivo') : row[col]}
          onSave={(value) => run(() => api.saveService(token, { ...value, cliente_id: Number(value.cliente_id), activo: value.activo === undefined ? true : value.activo === 'true' || value.activo === true }))}
          onDelete={(item) => remove('servicio', item)} />}
        {tab === 'Consumos' && <ConsumptionForm token={token} services={services} refresh={refresh} />}
        {tab === 'Facturas' && (
          <section className="panel">
            <div className="panel-heading"><div><p className="eyebrow">COBROS</p><h2>Facturas</h2></div>
              <select value={selectedClient} onChange={async (event) => {
                setSelectedClient(event.target.value);
                try { setBills(await api.listBills(token, event.target.value)); } catch (issue) { setError(issue.message); }
              }}><option value="">Selecciona cliente…</option>{clients.map((client) => <option key={client.id} value={client.id}>{client.nombre}</option>)}</select>
            </div>
            {!bills.length ? <p className="empty">Sin facturas para este cliente.</p> : <div className="table-scroll"><table><thead><tr><th>Cliente</th><th>Servicio</th><th>Periodo</th><th>Consumo</th><th>Total</th><th>Estado</th><th>Acciones</th></tr></thead>
              <tbody>{bills.map((bill) => <tr key={bill.id}><td>{bill.cliente}</td><td>{bill.servicio}</td><td>{String(bill.periodo).slice(0, 10)}</td><td>{bill.consumo}</td><td>${Number(bill.valor_total).toLocaleString('es-CO')}</td><td><span className={`pill ${bill.pagada ? 'paid' : ''}`}>{bill.pagada ? 'Pagada' : 'Pendiente'}</span></td><td>{!bill.pagada && <button className="text-button" onClick={() => run(() => api.payBill(token, bill.id))}>Marcar pagada</button>}</td></tr>)}</tbody></table></div>}
          </section>
        )}
        {tab === 'PQRS' && <ResourceManager title="Peticiones, quejas, reclamos y sugerencias"
          rows={pqrs} fields={pqrsFields(clients)}
          columns={['cliente', 'tipo', 'descripcion', 'estado']} renderCell={(row, col) => row[col]}
          onSave={(value) => run(() => api.savePqrs(token, { ...value, cliente_id: Number(value.cliente_id) }))}
          onRespond={(item) => {
            const respuesta = window.prompt(`Borrador de respuesta para PQRS #${item.id}. Revísalo antes de enviar:`);
            if (respuesta?.trim()) run(() => api.respondPqrs(token, item.id, respuesta.trim()));
          }}
          onDelete={(item) => remove('PQRS', item)} />}
        {tab === 'Reportes' && <ReportsPanel token={token} clients={clients} bills={bills} />}
      </main>
    </div>
  );
}
