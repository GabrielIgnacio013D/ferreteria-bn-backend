const express = require('express');
const router = express.Router();
const productosController = require('../controllers/productos.controller');
const { autenticar, requerirRol } = require('../middlewares/auth.middleware');

// Lectura pública; escritura solo para ADMIN
router.get('/', productosController.listar);
router.get('/:id', productosController.detalle);
router.post('/', autenticar, requerirRol('ADMIN'), productosController.crear);
router.put('/:id', autenticar, requerirRol('ADMIN'), productosController.actualizar);
router.patch('/:id/stock', autenticar, requerirRol('ADMIN'), productosController.actualizarStock);
router.delete('/:id', autenticar, requerirRol('ADMIN'), productosController.desactivar);

module.exports = router;
