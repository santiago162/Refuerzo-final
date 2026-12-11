const businessApi = require('./business-api.client');
const gemini = require('../integrations/gemini.adapter');
const { createPdf, addSection, addTable } = require('./pdf.generator');

const noRecords = (items) => Array.isArray(items) && items.length > 0;

async function generateInvoice({ id, token, email }) {
  const bill = await businessApi.get(`/api/report-data/factura/${encodeURIComponent(id)}`, token);
  return createPdf({
    title: 'Factura de servicios públicos',
    email,
    filename: `factura-${id}.pdf`,
    build(doc) {
      addSection(doc, 'Factura', `N.º ${bill.factura_id}`);
      addSection(doc, 'Cliente', bill.nombre);
      addSection(doc, 'Correo', bill.correo);
      addSection(doc, 'Dirección', bill.direccion);
      addSection(doc, 'Servicio', bill.servicio);
      addSection(doc, 'Periodo', String(bill.periodo).slice(0, 10));
      addSection(doc, 'Consumo', bill.consumo);
      addSection(doc, 'Tarifa por unidad', `$${Number(bill.tarifa).toLocaleString('es-CO')}`);
      addSection(doc, 'Valor total', `$${Number(bill.valor_total).toLocaleString('es-CO')}`);
      addSection(doc, 'Estado de pago', bill.pagada ? 'Pagada' : 'Pendiente');
    }
  });
}

async function generateConsumptionHistory({ id, token, email }) {
  const [client, consumptions] = await Promise.all([
    businessApi.get(`/api/clientes/${encodeURIComponent(id)}`, token),
    businessApi.get(`/api/report-data/consumos/${encodeURIComponent(id)}`, token)
  ]);
  const prompt = [
    'Eres un asistente de servicios públicos. En español, escribe una explicación breve y prudente de la tendencia de consumo y una recomendación de ahorro.',
    'Usa únicamente estos datos; no inventes causas ni afirmes causalidad climática.',
    `Cliente: ${client.nombre}`,
    `Consumos (servicio, periodo, cantidad, temperatura media °C): ${JSON.stringify(consumptions)}`
  ].join('\n');
  const suggestion = await gemini.suggest(
    prompt,
    'Sugerencia no disponible: revise los periodos y compare los consumos para identificar oportunidades de ahorro.'
  );
  return createPdf({
    title: `Historial de consumos — ${client.nombre}`,
    email,
    filename: `historial-consumos-${id}.pdf`,
    build(doc) {
      addSection(doc, 'Cliente', client.nombre);
      addSection(doc, 'Explicación sugerida por IA — requiere revisión humana', suggestion);
      addTable(doc,
        ['Periodo', 'Servicio', 'Consumo', 'Temperatura media (°C)'],
        noRecords(consumptions)
          ? consumptions.map((item) => [
            String(item.periodo).slice(0, 10), item.servicio, item.cantidad,
            item.temperatura_c === null ? 'No disponible' : item.temperatura_c
          ])
          : [],
        [100, 105, 105, 189]
      );
    }
  });
}

async function generatePqrsReport({ token, email }) {
  const items = await businessApi.get('/api/report-data/pqrs', token);
  const openItems = items.filter((item) => item.estado === 'abierta');
  const suggestionById = new Map();
  await Promise.all(openItems.map(async (item) => {
    const suggestion = await gemini.suggest(
      [
        'Redacta un borrador breve, respetuoso y neutral en español para que un funcionario responda esta PQRS.',
        'No afirmes que la solicitud fue aprobada ni inventes acciones o plazos.',
        `Tipo: ${item.tipo}`,
        `Descripción: ${item.descripcion}`
      ].join('\n'),
      'Borrador no disponible: redacte una respuesta después de revisar el caso.'
    );
    suggestionById.set(item.id, suggestion);
  }));
  return createPdf({
    title: 'Listado de peticiones, quejas, reclamos y sugerencias',
    email,
    filename: 'reporte-pqrs.pdf',
    build(doc) {
      if (!items.length) return addSection(doc, 'PQRS', 'Sin registros');
      addTable(doc, ['ID', 'Cliente', 'Tipo', 'Estado', 'Fecha'], items.map((item) => [
        item.id, item.cliente, item.tipo, item.estado, new Date(item.created_at).toLocaleDateString('es-CO')
      ]), [35, 155, 110, 75, 124]);
      for (const item of openItems) {
        addSection(doc, `Borrador sugerido por IA para PQRS ${item.id} — requiere revisión humana`,
          suggestionById.get(item.id));
      }
    }
  });
}

module.exports = { generateInvoice, generateConsumptionHistory, generatePqrsReport };
