const express = require('express');
const controller = require('../controllers/auth.controller');
const requireAuth = require('../middleware/auth');
const router = express.Router();

router.get('/google', controller.google);
router.get('/google/callback', controller.callback);
router.post('/oauth/token', controller.exchange);
router.get('/oauth/resultado', controller.result);
router.get('/perfil', requireAuth, controller.profile);

module.exports = router;
