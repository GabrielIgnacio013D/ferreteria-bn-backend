// Especificación OpenAPI 3 de la API de la Ferretería BN (se muestra con Swagger UI en /api/docs)
const respuestaError = (descripcion) => ({
  description: descripcion,
  content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } }
});

const seguridad = [{ bearerAuth: [] }];
const idParam = {
  name: 'id',
  in: 'path',
  required: true,
  description: 'Identificador numérico del usuario',
  schema: { type: 'integer', minimum: 1, example: 1 }
};

module.exports = {
  openapi: '3.0.3',
  info: {
    title: 'API Ferretería BN',
    version: '1.0.0',
    description:
      'Backend REST de la Ferretería BN (DSY1104). Para probar rutas protegidas: ejecuta `POST /auth/login`, ' +
      'copia el `accessToken`, pulsa **Authorize** y pégalo (sin la palabra Bearer). Los datos de los ejemplos son ficticios.'
  },
  servers: [{ url: '/api', description: 'Este servidor' }],
  tags: [
    { name: 'Salud', description: 'Estado del servicio' },
    { name: 'Autenticación', description: 'Registro, inicio de sesión y perfil' },
    { name: 'Usuarios', description: 'Gestión de usuarios (solo ADMIN)' },
    { name: 'Categorías', description: 'Categorías del catálogo: lectura pública, escritura solo ADMIN' },
    { name: 'Productos', description: 'Catálogo: lectura pública, escritura solo ADMIN' },
    { name: 'Solicitudes', description: 'Flujo principal: solicitudes de compra y cambio de estado (requiere sesión)' },
    { name: 'Cobertura', description: 'Zona de despacho de la tienda (La Serena): consulta pública' },
    { name: 'Cuenta corriente', description: 'Saldo pendiente e historial a crédito: el cliente ve la suya; ADMIN y VENDEDOR ven todas' },
    { name: 'Reportes', description: 'Productos críticos, más vendidos y compras por cliente (ADMIN y VENDEDOR)' }
  ],
  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' }
    },
    schemas: {
      Error: {
        type: 'object',
        properties: { error: { type: 'string', example: 'Descripción del problema' } }
      },
      RegistroRequest: {
        type: 'object',
        required: ['nombre', 'correo', 'password'],
        properties: {
          nombre: { type: 'string', maxLength: 100, example: 'Ana Prueba' },
          correo: { type: 'string', format: 'email', example: 'ana@example.com' },
          password: { type: 'string', minLength: 8, maxLength: 72, example: 'ClaveDePrueba123' }
        }
      },
      LoginRequest: {
        type: 'object',
        required: ['correo', 'password'],
        properties: {
          correo: { type: 'string', format: 'email', example: 'ana@example.com' },
          password: { type: 'string', example: 'ClaveDePrueba123' }
        }
      },
      TokenResponse: {
        type: 'object',
        properties: {
          accessToken: { type: 'string', example: 'eyJhbGciOiJIUzI1NiIs...' },
          tokenType: { type: 'string', example: 'Bearer' },
          expiresIn: { type: 'string', example: '15m' }
        }
      },
      UsuarioAutenticado: {
        type: 'object',
        properties: {
          id: { type: 'integer', example: 1 },
          nombre: { type: 'string', example: 'Ana Prueba' },
          correo: { type: 'string', example: 'ana@example.com' },
          rol: { type: 'string', enum: ['ADMIN', 'CLIENTE'], example: 'CLIENTE' }
        }
      },
      Usuario: {
        type: 'object',
        description: 'Usuario tal como lo devuelve la API (nunca incluye contraseña ni hash)',
        properties: {
          id: { type: 'integer', example: 2 },
          nombre: { type: 'string', example: 'Pedro Ejemplo' },
          correo: { type: 'string', example: 'pedro@example.com' },
          activo: { type: 'boolean', example: true },
          rol: { type: 'string', enum: ['ADMIN', 'VENDEDOR', 'CLIENTE'], example: 'CLIENTE' },
          telefono: { type: 'string', nullable: true, example: '+56 9 1234 5678' },
          direccion: { type: 'string', nullable: true, example: 'Av. del Mar 1500, La Serena' },
          cuenta_corriente: { type: 'boolean', example: false },
          limite_credito: { type: 'integer', description: 'Pesos', example: 0 },
          creado_en: { type: 'string', format: 'date-time', example: '2026-11-21T19:30:00.000Z' }
        }
      },
      UsuarioCrear: {
        type: 'object',
        required: ['nombre', 'correo', 'password'],
        properties: {
          nombre: { type: 'string', maxLength: 100, example: 'Pedro Ejemplo' },
          correo: { type: 'string', format: 'email', example: 'pedro@example.com' },
          password: { type: 'string', minLength: 8, maxLength: 72, example: 'OtraClave12345' },
          rol: { type: 'string', enum: ['ADMIN', 'VENDEDOR', 'CLIENTE'], default: 'CLIENTE', example: 'CLIENTE' },
          cuenta_corriente: { type: 'boolean', default: false, description: 'Solo ADMIN la habilita' },
          limite_credito: { type: 'integer', minimum: 0, default: 0, example: 500000 }
        }
      },
      UsuarioActualizar: {
        type: 'object',
        required: ['nombre', 'correo', 'rol'],
        description: 'Reemplaza nombre, correo, rol y estado. La contraseña solo se cambia si se envía el campo password.',
        properties: {
          nombre: { type: 'string', maxLength: 100, example: 'Pedro Ejemplo Actualizado' },
          correo: { type: 'string', format: 'email', example: 'pedro@example.com' },
          rol: { type: 'string', enum: ['ADMIN', 'VENDEDOR', 'CLIENTE'], example: 'CLIENTE' },
          activo: { type: 'boolean', example: true },
          cuenta_corriente: { type: 'boolean', example: true },
          limite_credito: { type: 'integer', minimum: 0, example: 500000 },
          password: { type: 'string', minLength: 8, maxLength: 72, description: 'Opcional: nueva contraseña', example: 'NuevaClave12345' }
        }
      },
      Producto: {
        type: 'object',
        properties: {
          id: { type: 'integer', example: 1 },
          nombre: { type: 'string', example: 'Martillo carpintero' },
          descripcion: { type: 'string', nullable: true, example: 'Martillo de acero con mango de fibra' },
          precio: { type: 'integer', example: 8990 },
          stock: { type: 'integer', example: 25 },
          stock_critico: { type: 'integer', example: 5 },
          imagen_url: { type: 'string', nullable: true, example: null },
          oferta: { type: 'boolean', example: false, description: 'Producto en oferta (se muestra en /ofertas del frontend)' },
          categoria_id: { type: 'integer', example: 1 },
          categoria: { type: 'string', example: 'Herramientas manuales' }
        }
      },
      ProductoEntrada: {
        type: 'object',
        required: ['nombre', 'precio', 'stock', 'categoria_id'],
        properties: {
          nombre: { type: 'string', maxLength: 120, example: 'Cinta métrica 5 m' },
          descripcion: { type: 'string', nullable: true, example: 'Cinta métrica con freno' },
          precio: { type: 'integer', minimum: 1, example: 2990 },
          stock: { type: 'integer', minimum: 0, example: 30 },
          stock_critico: { type: 'integer', minimum: 0, default: 5, example: 5 },
          imagen_url: { type: 'string', nullable: true, maxLength: 255, example: null },
          oferta: { type: 'boolean', default: false, description: 'Si se omite, el producto queda fuera de oferta', example: false },
          categoria_id: { type: 'integer', minimum: 1, example: 1 }
        }
      },
      StockEntrada: {
        type: 'object',
        required: ['stock'],
        properties: { stock: { type: 'integer', minimum: 0, example: 40 } }
      },
      Categoria: {
        type: 'object',
        properties: {
          id: { type: 'integer', example: 1 },
          nombre: { type: 'string', example: 'Herramientas manuales' },
          descripcion: { type: 'string', nullable: true, example: 'Martillos, alicates, destornilladores' },
          padre_id: { type: 'integer', nullable: true, description: 'Categoría padre (subcategoría de un nivel)', example: null },
          padre_nombre: { type: 'string', nullable: true, example: null },
          productos: { type: 'integer', description: 'Cantidad de productos activos', example: 2 }
        }
      },
      CategoriaEntrada: {
        type: 'object',
        required: ['nombre'],
        properties: {
          nombre: { type: 'string', maxLength: 80, example: 'Jardinería' },
          descripcion: { type: 'string', nullable: true, maxLength: 255, example: 'Palas, mangueras y tijeras' },
          padre_id: { type: 'integer', nullable: true, description: 'Opcional: id de la categoría raíz que la contiene', example: 1 }
        }
      },
      ClienteSolicitud: {
        type: 'object',
        properties: {
          id: { type: 'integer', example: 3 },
          nombre: { type: 'string', example: 'Ana Prueba' },
          correo: { type: 'string', example: 'ana@example.com' }
        }
      },
      ItemSolicitud: {
        type: 'object',
        properties: {
          producto_id: { type: 'integer', example: 1 },
          nombre: { type: 'string', example: 'Martillo carpintero' },
          cantidad: { type: 'integer', example: 2 },
          precio_unitario: { type: 'integer', description: 'Precio al momento de la compra', example: 8990 },
          subtotal: { type: 'integer', example: 17980 }
        }
      },
      SolicitudResumen: {
        type: 'object',
        properties: {
          id: { type: 'integer', example: 12 },
          estado: { type: 'string', enum: ['PENDIENTE', 'CONFIRMADA', 'ENVIADA', 'ENTREGADA', 'CANCELADA'], example: 'PENDIENTE' },
          total: { type: 'integer', example: 22480 },
          direccion: { type: 'string', example: 'Av. Siempre Viva 742, Buin' },
          creado_en: { type: 'string', format: 'date-time', example: '2026-11-28T15:00:00.000Z' },
          cliente: { $ref: '#/components/schemas/ClienteSolicitud' }
        }
      },
      Solicitud: {
        type: 'object',
        description: 'Solicitud con su detalle. El total y los precios los calcula el servidor.',
        properties: {
          id: { type: 'integer', example: 12 },
          estado: { type: 'string', enum: ['PENDIENTE', 'CONFIRMADA', 'ENVIADA', 'ENTREGADA', 'CANCELADA'], example: 'PENDIENTE' },
          total: { type: 'integer', example: 22480 },
          direccion: { type: 'string', example: 'Av. Siempre Viva 742, Buin' },
          creado_en: { type: 'string', format: 'date-time', example: '2026-11-28T15:00:00.000Z' },
          cliente: { $ref: '#/components/schemas/ClienteSolicitud' },
          items: { type: 'array', items: { $ref: '#/components/schemas/ItemSolicitud' } }
        }
      },
      SolicitudCrear: {
        type: 'object',
        required: ['items'],
        description: 'El cliente envía solo qué productos y cuántos. No se aceptan precios, total ni usuario. Con modalidad DESPACHO la dirección y las coordenadas son obligatorias y deben estar dentro de la zona de cobertura (409 si no).',
        properties: {
          modalidad: { type: 'string', enum: ['RETIRO', 'DESPACHO'], default: 'RETIRO', example: 'DESPACHO' },
          forma_pago: { type: 'string', enum: ['CONTADO', 'CUENTA_CORRIENTE'], default: 'CONTADO', description: 'CUENTA_CORRIENTE solo para clientes habilitados y dentro de su límite de crédito' },
          direccion: { type: 'string', minLength: 3, maxLength: 255, example: 'Av. del Mar 1500, La Serena' },
          latitud: { type: 'number', example: -29.9 },
          longitud: { type: 'number', example: -71.25 },
          items: {
            type: 'array',
            minItems: 1,
            items: {
              type: 'object',
              required: ['producto_id', 'cantidad'],
              properties: {
                producto_id: { type: 'integer', minimum: 1, example: 1 },
                cantidad: { type: 'integer', minimum: 1, maximum: 1000, example: 2 }
              }
            }
          }
        }
      },
      EstadoEntrada: {
        type: 'object',
        required: ['estado'],
        properties: {
          estado: { type: 'string', enum: ['PENDIENTE', 'CONFIRMADA', 'ENVIADA', 'ENTREGADA', 'CANCELADA'], example: 'CONFIRMADA' }
        }
      }
    }
  },
  paths: {
    '/cobertura': {
      get: {
        tags: ['Cobertura'],
        summary: 'Zona de despacho o comprobación de una dirección',
        description: 'Sin parámetros devuelve la tienda y el radio. Con lat y lng indica si el punto está dentro de la zona y a qué distancia.',
        parameters: [
          { name: 'lat', in: 'query', schema: { type: 'number' }, example: -29.9 },
          { name: 'lng', in: 'query', schema: { type: 'number' }, example: -71.25 }
        ],
        responses: {
          200: {
            description: 'Zona de cobertura (y, si se enviaron coordenadas, dentro, distancia_km y radio_km)',
            content: { 'application/json': { schema: { type: 'object' } } }
          },
          400: respuestaError('Coordenadas inválidas')
        }
      }
    },
    '/cuenta-corriente/me': {
      get: {
        tags: ['Cuenta corriente'],
        summary: 'Mi cuenta corriente',
        description: 'Saldo pendiente, límite, disponible y pedidos a crédito del usuario autenticado.',
        security: seguridad,
        responses: {
          200: { description: 'Resumen de la cuenta', content: { 'application/json': { schema: { type: 'object' } } } },
          401: respuestaError('Token ausente, inválido o vencido')
        }
      }
    },
    '/cuenta-corriente': {
      get: {
        tags: ['Cuenta corriente'],
        summary: 'Clientes con cuenta corriente y su saldo (ADMIN, VENDEDOR)',
        security: seguridad,
        responses: {
          200: { description: 'Lista de cuentas', content: { 'application/json': { schema: { type: 'array', items: { type: 'object' } } } } },
          401: respuestaError('Token ausente, inválido o vencido'),
          403: respuestaError('Rol sin permiso')
        }
      }
    },
    '/cuenta-corriente/{usuarioId}': {
      get: {
        tags: ['Cuenta corriente'],
        summary: 'Cuenta corriente de un cliente (ADMIN, VENDEDOR)',
        security: seguridad,
        parameters: [{ name: 'usuarioId', in: 'path', required: true, schema: { type: 'integer', minimum: 1 } }],
        responses: {
          200: { description: 'Resumen de la cuenta', content: { 'application/json': { schema: { type: 'object' } } } },
          401: respuestaError('Token ausente, inválido o vencido'),
          403: respuestaError('Rol sin permiso'),
          404: respuestaError('Usuario no encontrado')
        }
      }
    },
    '/solicitudes/{id}/pago': {
      patch: {
        tags: ['Solicitudes'],
        summary: 'Registrar el pago de una solicitud a cuenta corriente (ADMIN, VENDEDOR)',
        description: 'Marca la solicitud como pagada y baja el saldo pendiente del cliente.',
        security: seguridad,
        parameters: [{ ...idParam, description: 'Identificador numérico de la solicitud' }],
        responses: {
          200: { description: 'Solicitud actualizada', content: { 'application/json': { schema: { $ref: '#/components/schemas/Solicitud' } } } },
          401: respuestaError('Token ausente, inválido o vencido'),
          403: respuestaError('Rol sin permiso'),
          404: respuestaError('Solicitud no encontrada'),
          409: respuestaError('No es a cuenta corriente, está cancelada o ya estaba pagada')
        }
      }
    },
    '/reportes/criticos': {
      get: {
        tags: ['Reportes'],
        summary: 'Productos bajo su umbral de reposición',
        security: seguridad,
        responses: {
          200: { description: 'Productos críticos', content: { 'application/json': { schema: { type: 'array', items: { type: 'object' } } } } },
          401: respuestaError('Token ausente, inválido o vencido'),
          403: respuestaError('Rol sin permiso')
        }
      }
    },
    '/reportes/mas-vendidos': {
      get: {
        tags: ['Reportes'],
        summary: 'Productos más vendidos (sin solicitudes canceladas)',
        security: seguridad,
        parameters: [{ name: 'limite', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 100, default: 10 } }],
        responses: {
          200: { description: 'Ranking por unidades', content: { 'application/json': { schema: { type: 'array', items: { type: 'object' } } } } },
          400: respuestaError('Límite inválido'),
          401: respuestaError('Token ausente, inválido o vencido'),
          403: respuestaError('Rol sin permiso')
        }
      }
    },
    '/reportes/compras-por-cliente': {
      get: {
        tags: ['Reportes'],
        summary: 'Pedidos y monto comprado por cliente',
        security: seguridad,
        responses: {
          200: { description: 'Compras por cliente', content: { 'application/json': { schema: { type: 'array', items: { type: 'object' } } } } },
          401: respuestaError('Token ausente, inválido o vencido'),
          403: respuestaError('Rol sin permiso')
        }
      }
    },
    '/health': {
      get: {
        tags: ['Salud'],
        summary: 'Estado del servicio y de la base de datos',
        responses: {
          200: {
            description: 'Servicio activo',
            content: {
              'application/json': {
                example: { estado: 'ok', servicio: 'ferreteria-bn-backend', baseDeDatos: 'ok' }
              }
            }
          }
        }
      }
    },
    '/auth/register': {
      post: {
        tags: ['Autenticación'],
        summary: 'Registro público de un cliente',
        description: 'El rol lo asigna el servidor (CLIENTE). Nadie puede registrarse como administrador.',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/RegistroRequest' } } }
        },
        responses: {
          201: {
            description: 'Usuario creado',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/UsuarioAutenticado' } } }
          },
          400: respuestaError('Datos inválidos'),
          409: respuestaError('El correo ya está registrado')
        }
      }
    },
    '/auth/login': {
      post: {
        tags: ['Autenticación'],
        summary: 'Inicio de sesión: entrega un JWT',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/LoginRequest' } } }
        },
        responses: {
          200: {
            description: 'Acceso correcto',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/TokenResponse' } } }
          },
          400: respuestaError('Faltan el correo o la contraseña'),
          401: respuestaError('Credenciales inválidas (mensaje genérico)')
        }
      }
    },
    '/auth/me': {
      patch: {
        tags: ['Autenticación'],
        summary: 'Editar mi perfil',
        description: 'El usuario edita solo su nombre, teléfono y dirección (nunca rol, correo ni cuenta corriente).',
        security: seguridad,
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  nombre: { type: 'string', maxLength: 100, example: 'Ana Prueba' },
                  telefono: { type: 'string', example: '+56 9 1234 5678' },
                  direccion: { type: 'string', maxLength: 255, example: 'Av. del Mar 1500, La Serena' }
                }
              }
            }
          }
        },
        responses: {
          200: { description: 'Perfil actualizado', content: { 'application/json': { schema: { $ref: '#/components/schemas/Usuario' } } } },
          400: respuestaError('Datos inválidos'),
          401: respuestaError('Token ausente, inválido o vencido')
        }
      },
      get: {
        tags: ['Autenticación'],
        summary: 'Datos del usuario autenticado',
        description: 'Requiere JWT. El usuario sale del token validado, nunca de un id enviado por el cliente.',
        security: seguridad,
        responses: {
          200: {
            description: 'Usuario autenticado',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/UsuarioAutenticado' } } }
          },
          401: respuestaError('Token ausente, inválido o vencido')
        }
      }
    },
    '/usuarios': {
      get: {
        tags: ['Usuarios'],
        summary: 'Listar usuarios',
        description: 'Requiere JWT con rol ADMIN.',
        security: seguridad,
        responses: {
          200: {
            description: 'Lista de usuarios',
            content: {
              'application/json': { schema: { type: 'array', items: { $ref: '#/components/schemas/Usuario' } } }
            }
          },
          401: respuestaError('Token ausente, inválido o vencido'),
          403: respuestaError('El rol no tiene permiso')
        }
      },
      post: {
        tags: ['Usuarios'],
        summary: 'Crear un usuario eligiendo su rol',
        description: 'Requiere JWT con rol ADMIN. La contraseña se guarda como hash bcrypt.',
        security: seguridad,
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/UsuarioCrear' } } }
        },
        responses: {
          201: {
            description: 'Usuario creado',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/Usuario' } } }
          },
          400: respuestaError('Datos inválidos'),
          401: respuestaError('Token ausente, inválido o vencido'),
          403: respuestaError('El rol no tiene permiso'),
          409: respuestaError('El correo ya está registrado')
        }
      }
    },
    '/usuarios/{id}': {
      get: {
        tags: ['Usuarios'],
        summary: 'Consultar un usuario',
        description: 'Requiere JWT con rol ADMIN.',
        security: seguridad,
        parameters: [idParam],
        responses: {
          200: {
            description: 'Usuario encontrado',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/Usuario' } } }
          },
          400: respuestaError('Id inválido'),
          401: respuestaError('Token ausente, inválido o vencido'),
          403: respuestaError('El rol no tiene permiso'),
          404: respuestaError('Usuario no encontrado')
        }
      },
      put: {
        tags: ['Usuarios'],
        summary: 'Actualizar un usuario',
        description:
          'Requiere JWT con rol ADMIN. Un administrador no puede desactivar su propia cuenta ni cambiar su propio rol.',
        security: seguridad,
        parameters: [idParam],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/UsuarioActualizar' } } }
        },
        responses: {
          200: {
            description: 'Usuario actualizado',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/Usuario' } } }
          },
          400: respuestaError('Datos inválidos o acción sobre la propia cuenta'),
          401: respuestaError('Token ausente, inválido o vencido'),
          403: respuestaError('El rol no tiene permiso'),
          404: respuestaError('Usuario no encontrado'),
          409: respuestaError('El correo ya está registrado')
        }
      },
      delete: {
        tags: ['Usuarios'],
        summary: 'Desactivar un usuario',
        description:
          'Requiere JWT con rol ADMIN. No borra el registro: lo desactiva (activo = false) para conservar su historial.',
        security: seguridad,
        parameters: [idParam],
        responses: {
          204: { description: 'Usuario desactivado (sin cuerpo)' },
          400: respuestaError('Id inválido o intento de desactivar la propia cuenta'),
          401: respuestaError('Token ausente, inválido o vencido'),
          403: respuestaError('El rol no tiene permiso'),
          404: respuestaError('Usuario no encontrado')
        }
      }
    },
    '/categorias': {
      get: {
        tags: ['Categorías'],
        summary: 'Listar categorías',
        description: 'Público. Incluye cuántos productos activos tiene cada una.',
        responses: {
          200: {
            description: 'Categorías',
            content: { 'application/json': { schema: { type: 'array', items: { $ref: '#/components/schemas/Categoria' } } } }
          }
        }
      },
      post: {
        tags: ['Categorías'],
        summary: 'Crear una categoría',
        description: 'Requiere JWT con rol ADMIN.',
        security: seguridad,
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/CategoriaEntrada' } } }
        },
        responses: {
          201: { description: 'Categoría creada', content: { 'application/json': { schema: { $ref: '#/components/schemas/Categoria' } } } },
          400: respuestaError('Datos inválidos'),
          401: respuestaError('Token ausente, inválido o vencido'),
          403: respuestaError('El rol no tiene permiso'),
          409: respuestaError('Ya existe una categoría con ese nombre')
        }
      }
    },
    '/categorias/{id}': {
      get: {
        tags: ['Categorías'],
        summary: 'Consultar una categoría',
        parameters: [{ ...idParam, description: 'Identificador numérico de la categoría' }],
        responses: {
          200: { description: 'Categoría', content: { 'application/json': { schema: { $ref: '#/components/schemas/Categoria' } } } },
          400: respuestaError('Id inválido'),
          404: respuestaError('Categoría no encontrada')
        }
      },
      put: {
        tags: ['Categorías'],
        summary: 'Actualizar una categoría',
        description: 'Requiere JWT con rol ADMIN. Reemplaza nombre y descripción.',
        security: seguridad,
        parameters: [{ ...idParam, description: 'Identificador numérico de la categoría' }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/CategoriaEntrada' } } }
        },
        responses: {
          200: { description: 'Categoría actualizada', content: { 'application/json': { schema: { $ref: '#/components/schemas/Categoria' } } } },
          400: respuestaError('Datos inválidos'),
          401: respuestaError('Token ausente, inválido o vencido'),
          403: respuestaError('El rol no tiene permiso'),
          404: respuestaError('Categoría no encontrada'),
          409: respuestaError('Ya existe una categoría con ese nombre')
        }
      },
      delete: {
        tags: ['Categorías'],
        summary: 'Eliminar una categoría',
        description: 'Requiere JWT con rol ADMIN. No se puede eliminar una categoría que tenga productos.',
        security: seguridad,
        parameters: [{ ...idParam, description: 'Identificador numérico de la categoría' }],
        responses: {
          204: { description: 'Categoría eliminada (sin cuerpo)' },
          400: respuestaError('Id inválido'),
          401: respuestaError('Token ausente, inválido o vencido'),
          403: respuestaError('El rol no tiene permiso'),
          404: respuestaError('Categoría no encontrada'),
          409: respuestaError('La categoría tiene productos asociados')
        }
      }
    },
    '/productos': {
      get: {
        tags: ['Productos'],
        summary: 'Listar productos activos',
        responses: {
          200: {
            description: 'Catálogo',
            content: {
              'application/json': { schema: { type: 'array', items: { $ref: '#/components/schemas/Producto' } } }
            }
          }
        }
      },
      post: {
        tags: ['Productos'],
        summary: 'Crear un producto',
        description: 'Requiere JWT con rol ADMIN.',
        security: seguridad,
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/ProductoEntrada' } } }
        },
        responses: {
          201: { description: 'Producto creado', content: { 'application/json': { schema: { $ref: '#/components/schemas/Producto' } } } },
          400: respuestaError('Datos inválidos o categoría inexistente'),
          401: respuestaError('Token ausente, inválido o vencido'),
          403: respuestaError('El rol no tiene permiso')
        }
      }
    },
    '/productos/{id}': {
      get: {
        tags: ['Productos'],
        summary: 'Detalle de un producto',
        parameters: [{ ...idParam, description: 'Identificador numérico del producto' }],
        responses: {
          200: {
            description: 'Producto',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/Producto' } } }
          },
          400: respuestaError('Id inválido'),
          404: respuestaError('Producto no encontrado')
        }
      },
      put: {
        tags: ['Productos'],
        summary: 'Actualizar un producto',
        description: 'Requiere JWT con rol ADMIN. Reemplaza todos los datos del producto.',
        security: seguridad,
        parameters: [{ ...idParam, description: 'Identificador numérico del producto' }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/ProductoEntrada' } } }
        },
        responses: {
          200: { description: 'Producto actualizado', content: { 'application/json': { schema: { $ref: '#/components/schemas/Producto' } } } },
          400: respuestaError('Datos inválidos o categoría inexistente'),
          401: respuestaError('Token ausente, inválido o vencido'),
          403: respuestaError('El rol no tiene permiso'),
          404: respuestaError('Producto no encontrado')
        }
      },
      delete: {
        tags: ['Productos'],
        summary: 'Desactivar un producto',
        description:
          'Requiere JWT con rol ADMIN. No borra el registro: lo desactiva (activo = false) para conservar el historial de solicitudes.',
        security: seguridad,
        parameters: [{ ...idParam, description: 'Identificador numérico del producto' }],
        responses: {
          204: { description: 'Producto desactivado (sin cuerpo)' },
          400: respuestaError('Id inválido'),
          401: respuestaError('Token ausente, inválido o vencido'),
          403: respuestaError('El rol no tiene permiso'),
          404: respuestaError('Producto no encontrado')
        }
      }
    },
    '/productos/{id}/stock': {
      patch: {
        tags: ['Productos'],
        summary: 'Actualizar solo el stock (reposición)',
        description: 'Requiere JWT con rol ADMIN.',
        security: seguridad,
        parameters: [{ ...idParam, description: 'Identificador numérico del producto' }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/StockEntrada' } } }
        },
        responses: {
          200: { description: 'Producto con el stock actualizado', content: { 'application/json': { schema: { $ref: '#/components/schemas/Producto' } } } },
          400: respuestaError('Stock inválido'),
          401: respuestaError('Token ausente, inválido o vencido'),
          403: respuestaError('El rol no tiene permiso'),
          404: respuestaError('Producto no encontrado')
        }
      }
    },
    '/solicitudes': {
      post: {
        tags: ['Solicitudes'],
        summary: 'Crear una solicitud de compra',
        description:
          'Requiere JWT (cualquier rol). El servidor toma los precios desde la base, calcula el total, valida que haya stock ' +
          'y asigna la solicitud al usuario del token. Queda en estado PENDIENTE; el stock se descuenta al confirmarla.',
        security: seguridad,
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/SolicitudCrear' } } }
        },
        responses: {
          201: { description: 'Solicitud creada', content: { 'application/json': { schema: { $ref: '#/components/schemas/Solicitud' } } } },
          400: respuestaError('Datos inválidos o producto inexistente'),
          401: respuestaError('Token ausente, inválido o vencido'),
          409: respuestaError('Stock insuficiente')
        }
      },
      get: {
        tags: ['Solicitudes'],
        summary: 'Listar solicitudes',
        description: 'Requiere JWT. El ADMIN ve todas; el CLIENTE solo las suyas. Se puede filtrar por estado.',
        security: seguridad,
        parameters: [
          {
            name: 'estado',
            in: 'query',
            required: false,
            description: 'Filtra por estado',
            schema: { type: 'string', enum: ['PENDIENTE', 'CONFIRMADA', 'ENVIADA', 'ENTREGADA', 'CANCELADA'] }
          }
        ],
        responses: {
          200: {
            description: 'Solicitudes (más recientes primero)',
            content: { 'application/json': { schema: { type: 'array', items: { $ref: '#/components/schemas/SolicitudResumen' } } } }
          },
          400: respuestaError('Estado inválido'),
          401: respuestaError('Token ausente, inválido o vencido')
        }
      }
    },
    '/solicitudes/{id}': {
      get: {
        tags: ['Solicitudes'],
        summary: 'Detalle de una solicitud',
        description: 'Requiere JWT. Un CLIENTE solo puede ver las suyas; el ADMIN, todas.',
        security: seguridad,
        parameters: [{ ...idParam, description: 'Identificador numérico de la solicitud' }],
        responses: {
          200: { description: 'Solicitud con su detalle', content: { 'application/json': { schema: { $ref: '#/components/schemas/Solicitud' } } } },
          400: respuestaError('Id inválido'),
          401: respuestaError('Token ausente, inválido o vencido'),
          403: respuestaError('La solicitud pertenece a otro usuario'),
          404: respuestaError('Solicitud no encontrada')
        }
      }
    },
    '/solicitudes/{id}/estado': {
      patch: {
        tags: ['Solicitudes'],
        summary: 'Cambiar el estado de una solicitud',
        description:
          'Requiere JWT. Flujo: PENDIENTE → CONFIRMADA → ENVIADA → ENTREGADA; se puede CANCELAR desde PENDIENTE o CONFIRMADA. ' +
          'Solo el ADMIN avanza el estado; un CLIENTE solo puede cancelar su solicitud PENDIENTE. ' +
          'Al confirmar se descuenta el stock (si no alcanza, 409); al cancelar una solicitud confirmada se devuelve.',
        security: seguridad,
        parameters: [{ ...idParam, description: 'Identificador numérico de la solicitud' }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/EstadoEntrada' } } }
        },
        responses: {
          200: { description: 'Solicitud actualizada', content: { 'application/json': { schema: { $ref: '#/components/schemas/Solicitud' } } } },
          400: respuestaError('Estado inválido'),
          401: respuestaError('Token ausente, inválido o vencido'),
          403: respuestaError('Sin permiso para ese cambio o solicitud de otro usuario'),
          404: respuestaError('Solicitud no encontrada'),
          409: respuestaError('Transición no permitida o stock insuficiente')
        }
      }
    }
  }
};
