const express = require('express');
const router = express.Router();
const reportesController = require('../controllers/reportes.controller');
const { autenticar, requerirRol } = require('../middlewares/auth.middleware');

// Reportes solo para el personal de la tienda
router.use(autenticar, requerirRol('ADMIN', 'VENDEDOR'));
router.get('/criticos', reportesController.criticos);
router.get('/mas-vendidos', reportesController.masVendidos);
router.get('/compras-por-cliente', reportesController.comprasPorCliente);

module.exports = router;
