import { useState } from 'react';
import { api } from '../api/client.js';

export default function ReportsPanel({ token, clients, bills }) {
  const [clientId, setClientId] = useState('');
  const [billId, setBillId] = useState('');
  const [error, setError] = useState('');
  async function download(path, filename) {
    setError('');
    try { await api.download(token, path, filename); }
    catch (issue) { setError(issue.message); }
  }
  return (
    <section className="panel">
      <div className="panel-heading"><div><p className="eyebrow">DOCUMENTOS</p><h2>Reportes PDF</h2></div></div>
      <div className="report-grid">
        <article className="report-card">
          <h3>Factura</h3><p>Detalle de consumo, tarifa y estado de pago.</p>
          <select value={billId} onChange={(event) => setBillId(event.target.value)}><option value="">Selecciona factura…</option>
            {bills.map((bill) => <option key={bill.id} value={bill.id}>#{bill.id} · {bill.cliente} · ${Number(bill.valor_total).toLocaleString('es-CO')}</option>)}
          </select>
          <button className="button primary" disabled={!billId} onClick={() => download(`/api/reportes/factura/${billId}`, `factura-${billId}.pdf`)}>Descargar</button>
        </article>
        <article className="report-card">
          <h3>Historial de consumos</h3><p>Incluye clima y recomendación sugerida por IA.</p>
          <select value={clientId} onChange={(event) => setClientId(event.target.value)}><option value="">Selecciona cliente…</option>
            {clients.map((client) => <option key={client.id} value={client.id}>{client.nombre}</option>)}
          </select>
          <button className="button primary" disabled={!clientId} onClick={() => download(`/api/reportes/consumos/${clientId}`, `historial-consumos-${clientId}.pdf`)}>Descargar</button>
        </article>
        <article className="report-card">
          <h3>PQRS</h3><p>Listado y borradores para solicitudes abiertas.</p>
          <button className="button primary" onClick={() => download('/api/reportes/pqrs', 'reporte-pqrs.pdf')}>Descargar</button>
        </article>
      </div>
      {error && <p className="inline-error">{error}</p>}
    </section>
  );
}
