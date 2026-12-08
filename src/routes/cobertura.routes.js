const express = require('express');
const router = express.Router();
const coberturaController = require('../controllers/cobertura.controller');

// Público: sirve para dibujar la zona en el mapa y comprobar una dirección
router.get('/', coberturaController.consultar);

module.exports = router;
