const express = require('express');
const router = express.Router();
const cuentaController = require('../controllers/cuenta.controller');
const { autenticar, requerirRol } = require('../middlewares/auth.middleware');

router.use(autenticar);
router.get('/me', cuentaController.propia);
router.get('/', requerirRol('ADMIN', 'VENDEDOR'), cuentaController.listar);
router.get('/:usuarioId', requerirRol('ADMIN', 'VENDEDOR'), cuentaController.detalle);

module.exports = router;
