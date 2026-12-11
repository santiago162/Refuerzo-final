const express = require('express');
const controller = require('../controllers/business.controller');
const router = express.Router();

router.get('/clientes', controller.listClients);
router.get('/clientes/:id', controller.getClient);
router.post('/clientes', controller.createClient);
router.put('/clientes/:id', controller.updateClient);
router.delete('/clientes/:id', controller.deleteClient);

router.get('/servicios', controller.listServices);
router.get('/servicios/cliente/:clienteId', controller.listServicesForClient);
router.post('/servicios', controller.createService);
router.put('/servicios/:id', controller.updateService);
router.delete('/servicios/:id', controller.deleteService);

router.get('/consumos/servicio/:servicioId', controller.listConsumptions);
router.post('/consumos', controller.createConsumption);
router.put('/consumos/:id', controller.updateConsumption);
router.delete('/consumos/:id', controller.deleteConsumption);

router.get('/facturas/cliente/:clienteId', controller.listBills);
router.put('/facturas/:id/pagar', controller.markBillPaid);

router.get('/pqrs', controller.listPqrs);
router.get('/pqrs/:id', controller.getPqrs);
router.post('/pqrs', controller.createPqrs);
router.put('/pqrs/:id', controller.updatePqrs);
router.delete('/pqrs/:id', controller.deletePqrs);
router.put('/pqrs/:id/responder', controller.respondPqrs);

router.get('/report-data/factura/:facturaId', controller.reportBill);
router.get('/report-data/consumos/:clienteId', controller.reportConsumptions);
router.get('/report-data/pqrs', controller.reportPqrs);

module.exports = router;
