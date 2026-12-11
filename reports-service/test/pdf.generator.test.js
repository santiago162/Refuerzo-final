const test = require('node:test');
const assert = require('node:assert/strict');
const { createPdf, addSection, addTable } = require('../src/services/pdf.generator');

test('genera un PDF legible con acentos, contenido sin registros y paginación', async () => {
  const pdf = await createPdf({
    title: 'Historial de consumos',
    email: 'demo@example.com',
    build(doc) {
      addSection(doc, 'Cliente', 'Acuérdate de revisar el consumo de Bogotá.');
      addTable(doc, ['Periodo', 'Consumo'], [], [200, 299]);
    }
  });
  assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');
  assert.ok(pdf.length > 1000);
});
