import { useState } from 'react';
import { api } from '../api/client.js';

export default function ConsumptionForm({ token, services, refresh }) {
  const [form, setForm] = useState({ servicio_id: '', periodo: '', lectura_fecha: '', cantidad: '' });
  const [created, setCreated] = useState(null);
  const [error, setError] = useState('');
  async function submit(event) {
    event.preventDefault();
    setError('');
    setCreated(null);
    try {
      const result = await api.createConsumption(token, {
        ...form, servicio_id: Number(form.servicio_id), cantidad: Number(form.cantidad)
      });
      setCreated(result);
      setForm({ servicio_id: '', periodo: '', lectura_fecha: '', cantidad: '' });
      await refresh();
    } catch (issue) { setError(issue.message); }
  }
  return (
    <section className="panel">
      <div className="panel-heading"><div><p className="eyebrow">LECTURAS</p><h2>Registrar consumo</h2></div></div>
      <form className="resource-form compact" onSubmit={submit}>
        <label>Servicio<select required value={form.servicio_id} onChange={(event) => setForm({ ...form, servicio_id: event.target.value })}>
          <option value="">Selecciona…</option>
          {services.map((item) => <option key={item.id} value={item.id}>#{item.id} · {item.cliente} · {item.tipo}</option>)}
        </select></label>
        <label>Periodo<input required type="date" value={form.periodo} onChange={(event) => setForm({ ...form, periodo: event.target.value })} /></label>
        <label>Fecha de lectura<input required type="date" value={form.lectura_fecha} onChange={(event) => setForm({ ...form, lectura_fecha: event.target.value })} /></label>
        <label>Consumo<input required type="number" min="0.001" step="0.001" value={form.cantidad} onChange={(event) => setForm({ ...form, cantidad: event.target.value })} /></label>
        <button className="button primary" type="submit">Registrar consumo y factura</button>
      </form>
      {error && <p className="inline-error">{error}</p>}
      {created && <div className="success-card"><strong>Consumo guardado.</strong> Factura #{created.factura.id} por ${Number(created.factura.valor_total).toLocaleString('es-CO')}. Temperatura media: {created.consumo.temperatura_c ?? 'No disponible'} °C.</div>}
    </section>
  );
}
