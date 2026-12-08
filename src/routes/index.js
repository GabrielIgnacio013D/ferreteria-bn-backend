const express = require('express');
const router = express.Router();
const healthRoutes = require('./health.routes');
const authRoutes = require('./auth.routes');
const usuariosRoutes = require('./usuarios.routes');
const categoriasRoutes = require('./categorias.routes');
const productosRoutes = require('./productos.routes');
const solicitudesRoutes = require('./solicitudes.routes');
const coberturaRoutes = require('./cobertura.routes');
const cuentaRoutes = require('./cuenta.routes');
const reportesRoutes = require('./reportes.routes');

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/usuarios', usuariosRoutes);
router.use('/categorias', categoriasRoutes);
router.use('/productos', productosRoutes);
router.use('/solicitudes', solicitudesRoutes);
router.use('/cobertura', coberturaRoutes);
router.use('/cuenta-corriente', cuentaRoutes);
router.use('/reportes', reportesRoutes);

module.exports = router;
