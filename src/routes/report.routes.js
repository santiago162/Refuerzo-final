const express = require('express');
const controller = require('../controllers/report.controller');
const router = express.Router();

router.get('/factura/:id', controller.invoice);
router.get('/consumos/:id', controller.consumptions);
router.get('/pqrs', controller.pqrs);

module.exports = router;
