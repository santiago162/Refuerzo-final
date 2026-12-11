const repository = require('../repositories/business.repository');
const Client = require('../models/client');
const Pqrs = require('../models/pqrs');
const rates = require('./rates/rate.strategy');
const climate = require('../integrations/openMeteo.adapter');

function positiveId(value, field = 'id') {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id < 1) {
    throw Object.assign(new Error(`El campo ${field} debe ser un entero positivo`), { status: 400 });
  }
  return id;
}

function coordinates(body) {
  const latitude = body.latitud === '' || body.latitud === undefined ? null : Number(body.latitud);
  const longitude = body.longitud === '' || body.longitud === undefined ? null : Number(body.longitud);
  if ((latitude === null) !== (longitude === null)
    || (latitude !== null && (!Number.isFinite(latitude) || latitude < -90 || latitude > 90))
    || (longitude !== null && (!Number.isFinite(longitude) || longitude < -180 || longitude > 180))) {
    throw Object.assign(new Error('Latitud y longitud deben ser válidas y enviarse juntas'), { status: 400 });
  }
  return { latitude, longitude };
}

function clientInput(body) {
  const model = new Client(body || {});
  const { latitude, longitude } = coordinates(body || {});
  return { ...model.toJSON(), latitud: latitude, longitud: longitude };
}

function serviceType(value) {
  if (!['Acueducto', 'Energía', 'Gas'].includes(value)) {
    throw Object.assign(new Error('El campo tipo debe ser Acueducto, Energía o Gas'), { status: 400 });
  }
  return value;
}

function validDate(value, field, allowFuture = false) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw Object.assign(new Error(`El campo ${field} debe tener formato YYYY-MM-DD`), { status: 400 });
  }
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw Object.assign(new Error(`El campo ${field} no es una fecha válida`), { status: 400 });
  }
  if (!allowFuture && date > new Date(new Date().toISOString().slice(0, 10) + 'T00:00:00Z')) {
    throw Object.assign(new Error(`El campo ${field} no puede ser futuro`), { status: 400 });
  }
  return value;
}

function quantityValue(value) {
  const quantity = Number(value);
  if (!Number.isFinite(quantity) || quantity <= 0 || quantity > 999_999_999.999) {
    throw Object.assign(new Error('El campo cantidad debe ser un número positivo'), { status: 400 });
  }
  return quantity;
}

function billValues(quantity, type) {
  const rate = rates.calculateRate(type);
  const rawTotal = quantity * rate;
  if (!Number.isFinite(rawTotal) || rawTotal > 999_999_999_999.99) {
    throw Object.assign(new Error('El valor calculado supera el límite permitido para la factura'), { status: 400 });
  }
  return { rate, total: Number(rawTotal.toFixed(2)) };
}

const service = {
  positiveId,
  listClients: () => repository.listClients(),
  getClient: async (id) => {
    const result = await repository.getClient(positiveId(id));
    if (!result) throw Object.assign(new Error('Cliente no encontrado'), { status: 404 });
    return result;
  },
  createClient: (body) => repository.createClient(clientInput(body)),
  updateClient: async (id, body) => {
    const result = await repository.updateClient(positiveId(id), clientInput(body));
    if (!result) throw Object.assign(new Error('Cliente no encontrado'), { status: 404 });
    return result;
  },
  deleteClient: async (id) => {
    if (!(await repository.deleteClient(positiveId(id)))) {
      throw Object.assign(new Error('Cliente no encontrado'), { status: 404 });
    }
  },
  listServices: () => repository.listServices(),
  listServicesForClient: async (clientId) => {
    const id = positiveId(clientId, 'clienteId');
    const client = await repository.getClient(id);
    if (!client) throw Object.assign(new Error('Cliente no encontrado'), { status: 404 });
    return repository.listServicesForClient(id);
  },
  createService: async (body) => {
    const clientId = positiveId(body?.cliente_id, 'cliente_id');
    const type = serviceType(body?.tipo);
    const result = await repository.createService(clientId, type);
    if (!result) throw Object.assign(new Error('Cliente no encontrado o inactivo'), { status: 400 });
    return result;
  },
  updateService: async (id, body) => {
    const clientId = positiveId(body?.cliente_id, 'cliente_id');
    const type = serviceType(body?.tipo);
    if (typeof body.activo !== 'boolean') {
      throw Object.assign(new Error('El campo activo debe ser booleano'), { status: 400 });
    }
    const result = await repository.updateService(positiveId(id), clientId, type, body.activo);
    if (!result) throw Object.assign(new Error('Servicio contratado no encontrado'), { status: 404 });
    return result;
  },
  deleteService: async (id) => {
    const serviceId = positiveId(id);
    if (await repository.serviceHasRecords(serviceId)) {
      throw Object.assign(new Error('No se puede eliminar un servicio con consumos o facturas'), { status: 409 });
    }
    if (!(await repository.deleteService(serviceId))) {
      throw Object.assign(new Error('Servicio contratado no encontrado'), { status: 404 });
    }
  },
  createConsumption: async (body) => {
    const serviceId = positiveId(body?.servicio_id, 'servicio_id');
    const period = validDate(body?.periodo, 'periodo');
    const readDate = validDate(body?.lectura_fecha, 'lectura_fecha');
    const quantity = quantityValue(body?.cantidad);
    const linkedService = await repository.getServiceLocation(serviceId);
    if (!linkedService) throw Object.assign(new Error('Servicio contratado no encontrado o inactivo'), { status: 400 });
    const climateResult = await climate.getClimate({
      latitude: linkedService.latitud,
      longitude: linkedService.longitud,
      date: period
    });
    const { rate, total } = billValues(quantity, linkedService.tipo);
    return repository.createConsumptionAndBill({
      service: linkedService,
      period,
      readDate,
      quantity,
      temperature: climateResult.temperature,
      rate,
      total
    });
  },
  listConsumptions: async (serviceId) => {
    const id = positiveId(serviceId, 'servicioId');
    if (!(await repository.getServiceLocation(id))) {
      throw Object.assign(new Error('Servicio contratado no encontrado o inactivo'), { status: 404 });
    }
    return repository.listConsumptions(id);
  },
  updateConsumption: async (id, body) => {
    const consumptionId = positiveId(id);
    const quantity = quantityValue(body?.cantidad);
    const readDate = validDate(body?.lectura_fecha, 'lectura_fecha');
    const context = await repository.getConsumptionContext(consumptionId);
    if (!context) throw Object.assign(new Error('Consumo no encontrado'), { status: 404 });
    const { rate, total } = billValues(quantity, context.tipo);
    const result = await repository.updateConsumptionAndBill(consumptionId, quantity, readDate, rate, total);
    if (!result) throw Object.assign(new Error('Consumo no encontrado'), { status: 404 });
    return result;
  },
  deleteConsumption: async (id) => {
    if (!(await repository.deleteConsumption(positiveId(id)))) {
      throw Object.assign(new Error('Consumo no encontrado'), { status: 404 });
    }
  },
  listBills: async (clientId) => {
    const id = positiveId(clientId, 'clienteId');
    if (!(await repository.getClient(id))) throw Object.assign(new Error('Cliente no encontrado'), { status: 404 });
    return repository.listBillsForClient(id);
  },
  markBillPaid: async (id) => {
    const result = await repository.markBillPaid(positiveId(id));
    if (!result) throw Object.assign(new Error('Factura no encontrada'), { status: 404 });
    return result;
  },
  getBill: async (id) => {
    const result = await repository.getBill(positiveId(id, 'facturaId'));
    if (!result) throw Object.assign(new Error('Factura no encontrada'), { status: 404 });
    return result;
  },
  listClientConsumptions: async (id) => {
    const clientId = positiveId(id, 'clienteId');
    if (!(await repository.getClient(clientId))) throw Object.assign(new Error('Cliente no encontrado'), { status: 404 });
    return repository.listConsumptionsForClient(clientId);
  },
  listPqrs: () => repository.listPqrs(),
  getPqrs: async (id) => {
    const result = await repository.getPqrs(positiveId(id));
    if (!result) throw Object.assign(new Error('PQRS no encontrada'), { status: 404 });
    return result;
  },
  createPqrs: async (body) => {
    const clientId = positiveId(body?.cliente_id, 'cliente_id');
    const model = new Pqrs(body || {});
    const result = await repository.createPqrs(clientId, model.tipo, model.descripcion);
    if (!result) throw Object.assign(new Error('Cliente no encontrado o inactivo'), { status: 400 });
    return result;
  },
  respondPqrs: async (id, body) => {
    const answer = body?.respuesta;
    if (typeof answer !== 'string' || !answer.trim() || answer.trim().length > 2000) {
      throw Object.assign(new Error('El campo respuesta es obligatorio y admite máximo 2000 caracteres'), { status: 400 });
    }
    const result = await repository.respondPqrs(positiveId(id), answer.trim());
    if (!result) throw Object.assign(new Error('PQRS no encontrada o ya respondida'), { status: 409 });
    return result;
  },
  updatePqrs: async (id, body) => {
    const pqrsId = positiveId(id);
    const existing = await repository.getPqrs(pqrsId);
    if (!existing) throw Object.assign(new Error('PQRS no encontrada'), { status: 404 });
    if (existing.estado !== 'abierta') {
      throw Object.assign(new Error('No se puede editar una PQRS respondida'), { status: 409 });
    }
    const clientId = positiveId(body?.cliente_id, 'cliente_id');
    const model = new Pqrs(body || {});
    const result = await repository.updatePqrs(pqrsId, clientId, model.tipo, model.descripcion);
    if (!result) throw Object.assign(new Error('PQRS no encontrada o ya respondida'), { status: 409 });
    return result;
  },
  deletePqrs: async (id) => {
    const pqrsId = positiveId(id);
    const existing = await repository.getPqrs(pqrsId);
    if (!existing) throw Object.assign(new Error('PQRS no encontrada'), { status: 404 });
    if (existing.estado !== 'abierta') {
      throw Object.assign(new Error('No se puede eliminar una PQRS respondida'), { status: 409 });
    }
    if (!(await repository.deletePqrs(pqrsId))) throw Object.assign(new Error('PQRS no encontrada'), { status: 404 });
  }
};

module.exports = service;
