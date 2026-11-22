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
    version: '0.3.0',
    description:
      'Backend REST de la Ferretería BN (DSY1104). Para probar rutas protegidas: ejecuta `POST /auth/login`, ' +
      'copia el `accessToken`, pulsa **Authorize** y pégalo (sin la palabra Bearer). Los datos de los ejemplos son ficticios.'
  },
  servers: [{ url: '/api', description: 'Este servidor' }],
  tags: [
    { name: 'Salud', description: 'Estado del servicio' },
    { name: 'Autenticación', description: 'Registro, inicio de sesión y perfil' },
    { name: 'Usuarios', description: 'Gestión de usuarios (solo ADMIN)' },
    { name: 'Productos', description: 'Catálogo (lectura pública)' }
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
          rol: { type: 'string', enum: ['ADMIN', 'CLIENTE'], example: 'CLIENTE' },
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
          rol: { type: 'string', enum: ['ADMIN', 'CLIENTE'], default: 'CLIENTE', example: 'CLIENTE' }
        }
      },
      UsuarioActualizar: {
        type: 'object',
        required: ['nombre', 'correo', 'rol'],
        description: 'Reemplaza nombre, correo, rol y estado. La contraseña solo se cambia si se envía el campo password.',
        properties: {
          nombre: { type: 'string', maxLength: 100, example: 'Pedro Ejemplo Actualizado' },
          correo: { type: 'string', format: 'email', example: 'pedro@example.com' },
          rol: { type: 'string', enum: ['ADMIN', 'CLIENTE'], example: 'CLIENTE' },
          activo: { type: 'boolean', example: true },
          password: { type: 'string', minLength: 8, maxLength: 72, description: 'Opcional: nueva contraseña', example: 'NuevaClave12345' }
        }
      },
      Producto: {
        type: 'object',
        properties: {
          id: { type: 'integer', example: 1 },
          nombre: { type: 'string', example: 'Martillo carpintero' },
          descripcion: { type: 'string', example: 'Martillo de acero con mango de fibra' },
          precio: { type: 'integer', example: 8990 },
          stock: { type: 'integer', example: 25 },
          imagen_url: { type: 'string', nullable: true, example: null },
          categoria: { type: 'string', example: 'Herramientas manuales' }
        }
      }
    }
  },
  paths: {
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
      }
    }
  }
};
