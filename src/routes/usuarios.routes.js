const express = require('express');
const router = express.Router();
const usuariosController = require('../controllers/usuarios.controller');
const { autenticar, requerirRol } = require('../middlewares/auth.middleware');

// Toda la gestión de usuarios es solo para administradores
router.use(autenticar, requerirRol('ADMIN'));

router.get('/', usuariosController.listar);
router.post('/', usuariosController.crear);
router.get('/:id', usuariosController.obtener);
router.put('/:id', usuariosController.actualizar);
router.delete('/:id', usuariosController.desactivar);

module.exports = router;
