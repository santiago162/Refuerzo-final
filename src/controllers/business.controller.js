const service = require('../services/business.service');

function handler(action, status = 200) {
  return async (req, res, next) => {
    try {
      const result = await action(req);
      if (result === undefined) return res.status(status).json({ mensaje: 'Operación completada' });
      return res.status(status).json(result);
    } catch (error) {
      return next(error);
    }
  };
}

module.exports = {
  listClients: handler(() => service.listClients()),
  getClient: handler((req) => service.getClient(req.params.id)),
  createClient: handler((req) => service.createClient(req.body), 201),
  updateClient: handler((req) => service.updateClient(req.params.id, req.body)),
  deleteClient: handler((req) => service.deleteClient(req.params.id)),
  listServices: handler(() => service.listServices()),
  listServicesForClient: handler((req) => service.listServicesForClient(req.params.clienteId)),
  createService: handler((req) => service.createService(req.body), 201),
  updateService: handler((req) => service.updateService(req.params.id, req.body)),
  deleteService: handler((req) => service.deleteService(req.params.id)),
  listConsumptions: handler((req) => service.listConsumptions(req.params.servicioId)),
  createConsumption: handler((req) => service.createConsumption(req.body), 201),
  updateConsumption: handler((req) => service.updateConsumption(req.params.id, req.body)),
  deleteConsumption: handler((req) => service.deleteConsumption(req.params.id)),
  listBills: handler((req) => service.listBills(req.params.clienteId)),
  markBillPaid: handler((req) => service.markBillPaid(req.params.id)),
  listPqrs: handler(() => service.listPqrs()),
  getPqrs: handler((req) => service.getPqrs(req.params.id)),
  createPqrs: handler((req) => service.createPqrs(req.body), 201),
  updatePqrs: handler((req) => service.updatePqrs(req.params.id, req.body)),
  deletePqrs: handler((req) => service.deletePqrs(req.params.id)),
  respondPqrs: handler((req) => service.respondPqrs(req.params.id, req.body)),
  reportBill: handler((req) => service.getBill(req.params.facturaId)),
  reportConsumptions: handler((req) => service.listClientConsumptions(req.params.clienteId)),
  reportPqrs: handler(() => service.listPqrs())
};
