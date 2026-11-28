const express = require('express');
const router = express.Router();
const categoriasController = require('../controllers/categorias.controller');
const { autenticar, requerirRol } = require('../middlewares/auth.middleware');

// Lectura pública; escritura solo para ADMIN
router.get('/', categoriasController.listar);
router.get('/:id', categoriasController.obtener);
router.post('/', autenticar, requerirRol('ADMIN'), categoriasController.crear);
router.put('/:id', autenticar, requerirRol('ADMIN'), categoriasController.actualizar);
router.delete('/:id', autenticar, requerirRol('ADMIN'), categoriasController.eliminar);

module.exports = router;
