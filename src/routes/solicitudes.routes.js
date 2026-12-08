const express = require('express');
const router = express.Router();
const solicitudesController = require('../controllers/solicitudes.controller');
const { autenticar, requerirRol } = require('../middlewares/auth.middleware');

// Todas exigen sesión. Qué registros ve cada rol lo decide el servicio, no el cliente.
router.use(autenticar);
router.post('/', solicitudesController.crear);
router.get('/', solicitudesController.listar);
router.get('/:id', solicitudesController.obtener);
router.patch('/:id/estado', solicitudesController.cambiarEstado);
router.patch('/:id/pago', requerirRol('ADMIN', 'VENDEDOR'), solicitudesController.registrarPago);

module.exports = router;
