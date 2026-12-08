# Ferretería BN · Backend

Backend REST del proyecto semestral **Ferretería BN** · DSY1104 Desarrollo Fullstack II · Sección 005D · Duoc UC · 2026.

> **Estado: borrador inicial.** Este README distingue lo que está **propuesto**, **diseñado**, **implementado** y **probado**. Solo se marca como probado lo que se ejecutó de verdad.

## 1. Identificación y alcance

- **Proyecto:** Ferretería BN (tienda en línea de productos de ferretería).
- **Integrante:** Gabriel Fuentes (trabajo individual).
- **Alcance del backend:** autenticación (registro, login, JWT), catálogo de productos y categorías, solicitudes/compras, administración y reportes, según el ERS del proyecto.

## 2. Frontend

- Repositorio del frontend (React + Vite): https://github.com/GabrielIgnacio013D/FerreteriaBn
- El README del frontend enlaza de vuelta a este repositorio.

## 3. Decisiones técnicas

| Tema | Decisión | Justificación (resumen) | Estado |
|---|---|---|---|
| Lenguaje y framework | Node.js + Express | Mismo lenguaje que el frontend; ya trabajado en la guía 18 | Implementado |
| Ejecución | EC2 (proceso Node iniciado con `npm start`) | Más simple de depurar que Lambda con API Gateway; ya se usó en la guía 18 | Probado (inicio manual) |
| Base de datos | PostgreSQL en Amazon RDS | Datos relacionales (usuarios, productos, solicitudes); RDS sin acceso público | Probado |
| Acceso a datos | `pg` con consultas parametrizadas | Evita inyección SQL | Probado |
| Contraseñas | Hash con bcrypt, usando la biblioteca `bcryptjs` | Ver sección 7 | Probado |
| Autenticación | JWT firmado (HS256) con `jsonwebtoken`, vigencia de 15 minutos | Ver sección 7 | Probado |
| Documentación de API | OpenAPI 3 + Swagger UI (`swagger-ui-express`) en `/api/docs` | Documentación viva que se prueba desde el navegador, con soporte de JWT | Implementado (por probar) |

## 4. Diseño de datos

- **Diagrama entidad-relación:** `docs/diagrama-er.png` en este repositorio. _[Pendiente: subirlo a Drive y pegar aquí el enlace con acceso de lectura para el docente]_
- **Script SQL:** `docs/schema.sql` (tablas, restricciones y datos iniciales de prueba). Ejecutado en RDS, en la base `ferreteria_bn`: se crearon las 6 tablas y los datos iniciales, verificados con una consulta.
- **Entidades:** `roles`, `usuarios`, `categorias`, `productos`, `solicitudes` y `detalle_solicitud`. Salen de los módulos del frontend: catálogo, administración de productos y categorías, ítems críticos, usuarios y solicitudes.

### Relaciones y cardinalidades

- Un rol tiene muchos usuarios; cada usuario tiene un solo rol (1:N).
- Un usuario realiza muchas solicitudes (1:N).
- Una solicitud contiene muchos detalles, y cada detalle pertenece a una sola solicitud (1:N).
- Una categoría agrupa muchos productos (1:N).
- Un producto aparece en muchos detalles de solicitud (1:N). La relación entre solicitudes y productos es de muchos a muchos y se resuelve con la tabla `detalle_solicitud`.

### Reglas de integridad

- **No duplicados:** correo de usuario, nombre de rol, nombre de categoría y un mismo producto dentro de una misma solicitud.
- **Valores válidos:** `precio > 0`, `stock >= 0`, `stock_critico >= 0`, `cantidad > 0`, `precio_unitario > 0`, `total >= 0` y `estado` solo con los valores PENDIENTE, CONFIRMADA, ENVIADA, ENTREGADA o CANCELADA.
- **Relaciones obligatorias:** todo producto tiene categoría, todo usuario tiene rol, toda solicitud tiene usuario.
- **Al eliminar:** una categoría con productos, un producto ya vendido y un usuario con solicitudes no se pueden borrar (`RESTRICT`); se desactivan con el campo `activo`, para no perder el historial. Si se elimina una solicitud, sus detalles se eliminan con ella (`CASCADE`).
- **Precio del detalle:** `precio_unitario` guarda el precio al momento de la compra, para que cambios posteriores del precio del producto no alteren solicitudes antiguas.
- **Calculado por el servidor:** `precio_unitario`, `total`, `estado` inicial, rol inicial del usuario y fechas. El cliente solo envía producto y cantidad.

### Del frontend simulado a datos iniciales

Los productos y categorías simulados del frontend pasan a `INSERT` iniciales en `schema.sql`. Los usuarios no se cargan por SQL: se crean desde la API para guardar la contraseña con hash. Todo lo guardado en la base persiste cuando se reinicia el backend.

- **Estado:** implementado y probado en RDS.

## 5. Organización y responsabilidades

```
server.js                      -> arranque del servidor (exige JWT_SECRET)
src/app.js                     -> Express, CORS, JSON y rutas
src/config/db.js               -> conexión a PostgreSQL (pool)
src/routes/                    -> rutas HTTP (health, auth, productos)
src/controllers/               -> reciben la solicitud y devuelven el estado HTTP
src/services/auth.service.js   -> reglas de registro y login, hash y emisión del JWT
src/repositories/              -> acceso a datos (consultas SQL parametrizadas)
src/middlewares/               -> autenticar (valida el JWT) y requerirRol (permisos)
docs/                          -> diagramas y script SQL
```

Responsabilidades: Gabriel Fuentes asume todas las capas (backend, base de datos, seguridad y documentación).

## 6. API y documentación

Leyenda: Propuesto → Diseñado → Implementado → Probado.

| Método y ruta | Uso | Permiso | Pantalla del frontend | Estado |
|---|---|---|---|---|
| `GET /api/health` | Estado del servicio y de la base | Público | — | Probado |
| `POST /api/auth/register` | Registro de cliente (rol asignado por el servidor) | Público | Registro | Probado |
| `POST /api/auth/login` | Inicio de sesión, entrega JWT | Público | Login | Probado |
| `GET /api/auth/me` | Datos del usuario autenticado | Autenticado (Bearer JWT) | Perfil | Probado |
| `GET /api/productos` | Catálogo (solo productos activos) | Público | Inicio, Categorías | Probado |
| `GET /api/productos/:id` | Detalle de producto | Público | Detalle de producto | Probado |
| `GET /api/usuarios` | Listar usuarios | ADMIN | Admin de usuarios | Implementado (por probar) |
| `POST /api/usuarios` | Crear usuario eligiendo su rol | ADMIN | Admin de usuarios | Implementado (por probar) |
| `GET /api/usuarios/:id` | Consultar un usuario | ADMIN | Admin de usuarios | Implementado (por probar) |
| `PUT /api/usuarios/:id` | Actualizar nombre, correo, rol y estado (y la contraseña, si se envía) | ADMIN | Admin de usuarios | Implementado (por probar) |
| `DELETE /api/usuarios/:id` | Desactivar un usuario (no se borra el registro) | ADMIN | Admin de usuarios | Implementado (por probar) |
| `GET /api/docs` | Swagger UI | Público | — | Implementado (por probar) |
| `POST/PUT/DELETE /api/productos` | Administración de productos | ADMIN | Admin de productos | Propuesto |
| `/api/categorias`, `/api/solicitudes` | Categorías y solicitudes | Según rol | Admin y checkout | Propuesto |

**Contrato de ejemplo (datos ficticios).**

`POST /api/auth/register` · el cliente envía `nombre`, `correo` y `password`. El servidor genera `id` y `rol` y no devuelve la contraseña ni su hash.

```json
{ "nombre": "Ana Prueba", "correo": "ana@example.com", "password": "ClaveDePrueba123" }
```
Respuesta `201`: `{ "id": 1, "nombre": "Ana Prueba", "correo": "ana@example.com", "rol": "CLIENTE" }`. Errores: `400` datos inválidos, `409` correo ya registrado.

`POST /api/auth/login` · entrada `correo` y `password`. Respuesta `200`: `{ "accessToken": "<jwt>", "tokenType": "Bearer", "expiresIn": "15m" }`. Error `401` con mensaje genérico "Credenciales inválidas".

`GET /api/auth/me` · cabecera `Authorization: Bearer <jwt>`. Respuesta `200`: id, nombre, correo y rol. Errores: `401` token ausente, inválido o vencido.

- **Swagger UI / OpenAPI:** `http://<IP-pública-de-EC2>:3000/api/docs` (en local, `http://localhost:3000/api/docs`). Implementado, por probar. Para probar una ruta protegida: ejecutar `POST /api/auth/login`, copiar el `accessToken`, pulsar **Authorize** y pegarlo sin la palabra Bearer. La especificación está en `src/docs/openapi.js`.
- **Administrador inicial:** `npm run crear-admin -- <correo> "<nombre>"` con la variable `ADMIN_PASSWORD` definida (crea la cuenta o promueve una existente). El registro público nunca crea administradores.

## 7. Seguridad

### Contraseñas

- Se guarda solo el **hash bcrypt** (biblioteca `bcryptjs`, costo 10, configurable con `BCRYPT_ROUNDS`). Nunca se guarda ni se devuelve la contraseña en texto plano.
- **Por qué bcrypt:** es un algoritmo diseñado para contraseñas, con sal aleatoria incorporada en cada hash y un costo ajustable que lo hace deliberadamente lento, a diferencia de SHA-256, pensado para ser rápido. Se usa `bcryptjs`, implementación en JavaScript puro, para evitar compilar módulos nativos en EC2. Limitación conocida: bcrypt solo considera los primeros 72 bytes, por eso se acepta un máximo de 72 caracteres.
- **Fuentes de referencia:** OWASP Password Storage Cheat Sheet; Provos y Mazières, "A Future-Adaptable Password Scheme" (1999). _Pendiente: ampliar con las versiones consultadas._

### JWT

- **Quién emite y verifica:** el propio backend. Algoritmo permitido: HS256, con secreto `JWT_SECRET` (mínimo 32 caracteres) guardado en el `.env`, fuera del repositorio y de React. El servidor no arranca si falta.
- **Campos del token:** `sub` (id del usuario), `exp` (15 minutos), `iss` (`ferreteria-bn-backend`) y `aud` (`ferreteria-bn-frontend`). No lleva contraseñas, rol ni datos sensibles.
- **Validación:** en cada ruta protegida se comprueba firma, algoritmo permitido, expiración, emisor y destinatario; luego se consulta al usuario en la base.
- **Rol fuera del token:** el rol se lee de la base en cada solicitud. Así, un cambio de rol o la desactivación de una cuenta surten efecto de inmediato.
- **Vigencia y cierre de sesión:** 15 minutos y sin refresh token; al vencer, se vuelve a iniciar sesión. Un token ya emitido no se puede revocar antes de su expiración; la mitigación es su vida corta y la verificación del estado `activo` en cada solicitud.
- **En el frontend (decisión para la EP3):** la sesión debe sobrevivir a una recarga de la página. El `accessToken` se guarda en `sessionStorage` (se borra al cerrar la pestaña, a diferencia de `localStorage`) y se envía en `Authorization: Bearer`. Riesgo asumido: un ataque XSS podría leer el token; se mitiga con la vigencia corta (15 minutos) y con que React escapa el contenido. Una alternativa más segura (cookie HttpOnly con renovación) queda como mejora futura. Si el backend responde 401, el frontend borra la sesión y vuelve al login.

### Roles y permisos (propuesto)

| Operación | ADMIN | CLIENTE | Sin sesión |
|---|---|---|---|
| Ver catálogo y detalle | Sí | Sí | Sí |
| Registrarse e iniciar sesión | — | — | Sí |
| Ver su perfil | Sí | Sí | No |
| Crear, editar y desactivar productos y categorías | Sí | No | No |
| Crear una solicitud | Sí | Sí | No |
| Ver solicitudes | Todas | Solo las propias | No |
| Gestionar usuarios y asignar roles | Sí | No | No |

El backend comprueba rol y propiedad del registro en cada solicitud (`requerirRol` ya implementado); la regla de propiedad por id en URL se aplicará con los endpoints de solicitudes. Solo un ADMIN podrá asignar roles. El registro público siempre crea usuarios con rol CLIENTE.

### Controles previstos (pendientes)

HTTPS delante de la API, límite de intentos de login, validación más estricta de entrada, CORS restringido al origen del frontend (variable `CORS_ORIGINS` del `.env`; al desplegar debe ser la dirección pública exacta del frontend, con protocolo y puerto) y registros que excluyan contraseñas y tokens.

- **Diagrama de secuencia (login y ruta protegida, con casos de rechazo):** `docs/diagrama-secuencia-jwt.png`. _[Pendiente: subirlo a Drive y pegar aquí el enlace]_

## 8. Cómo ejecutar y comprobar

Requisitos: Node.js 20.6 o superior y una base PostgreSQL con el esquema de `docs/schema.sql` aplicado.

### En local o en EC2

```bash
git clone https://github.com/GabrielIgnacio013D/ferreteria-bn-backend.git
cd ferreteria-bn-backend
npm install
cp .env.example .env      # completar valores (sin subir el .env)
npm start                 # http://localhost:3000
```

### Preparar la base en RDS (una sola vez)

```bash
psql -h <endpoint-rds> -U postgres -d postgres -c "CREATE DATABASE ferreteria_bn;"
psql -h <endpoint-rds> -U postgres -d ferreteria_bn -f docs/schema.sql
```

Ejecutar el esquema una sola vez: si se repite, los productos iniciales se duplican (ver dificultades). El `.env` se arma a partir de `.env.example`; el `JWT_SECRET` debe tener al menos 32 caracteres. La RDS no tiene acceso público: el backend debe ejecutarse en la misma VPC (EC2), y los secretos nunca se suben al repositorio.

### Pruebas realizadas

Ejecutadas el 21-11-2026 con `curl` desde la instancia EC2 `lab-node` contra el backend iniciado con `npm start` y la base `ferreteria_bn` en RDS.

| # | Caso | Resultado esperado | Resultado obtenido |
|---|---|---|---|
| 1 | Registro válido | 201 | 201: usuario creado con rol CLIENTE, sin contraseña ni hash en la respuesta |
| 2 | Registro con correo repetido | 409 | 409: "El correo ya está registrado" |
| 3 | Registro con datos inválidos | 400 | 400: mensaje de validación |
| 4 | Login con contraseña incorrecta | 401 genérico | 401: "Credenciales inválidas" |
| 5 | `/api/auth/me` sin token | 401 | 401: "Token ausente o inválido" |
| 6 | `/api/auth/me` con token alterado | 401 | 401: "Token ausente o inválido" |
| 7 | Login válido | 200 con accessToken | 200: accessToken, tokenType Bearer, expiresIn 15m |
| 8 | `/api/auth/me` con token válido | 200 con los datos del usuario | 200: id, nombre, correo y rol CLIENTE |
| 9 | `GET /api/productos/999` | 404 | 404: "Producto no encontrado" |
| 10 | `GET /api/productos/1` | 200 con el detalle | 200: Martillo carpintero, categoría Herramientas manuales |
| 11 | `GET /api/health` | 200 con la base disponible | 200: `baseDeDatos: ok` |
| 12 | `GET /api/productos` | 200 con la lista | 200: 6 productos |

**No probado todavía:** token vencido (la vigencia es de 15 minutos), rol insuficiente (no existen aún rutas de administración), acceso a registros ajenos, comportamiento ante la desactivación de una cuenta e integración con el frontend en el navegador. Las pruebas de la API fueron por línea de comandos; no se ha usado Postman ni Swagger UI.

## 9. Estado del trabajo

- **Hecho y probado:** estructura del proyecto, conexión a RDS, esquema aplicado, `health`, registro, login con JWT, `me`, catálogo de lectura, middlewares de autenticación y de roles (el de roles aún sin rutas que lo usen), modelo de datos y diagrama de secuencia.
- **Escrito, por probar (21-11-2026):** CRUD de usuarios solo para ADMIN, Swagger UI en `/api/docs`, CORS configurable y script `crear-admin`.
- **Pendiente:** endpoints de administración de productos y categorías, solicitudes, límite de intentos de login, mantener el proceso activo en EC2 (hoy se inicia a mano con `npm start`), HTTPS, prueba de token vencido, integración con el frontend y sus pruebas.
- **Dificultades:** el esquema SQL se ejecutó dos veces por error y duplicó los 6 productos iniciales; se eliminaron los repetidos y se reinició la secuencia de ids. Antes de usar la clave de la base en el `.env` hubo que repetir el paso de guardarla, porque un pegado doble de comandos pudo haberla alterado.
- **Próximos pasos (dos semanas):** 1) endpoints de administración de productos y categorías con `requerirRol('ADMIN')`; 2) solicitudes y su detalle, con el total y el precio calculados por el servidor; 3) Swagger UI con OpenAPI; 4) conectar el login y el catálogo del frontend a la API; 5) pruebas de roles, token vencido y registros ajenos; 6) mantener el proceso activo y revisar HTTPS.

## 10. Checklist

- [x] Repositorio nuevo para el backend, separado del frontend
- [x] README con proyecto, caso, alcance e integrantes
- [ ] README del backend enlaza al frontend y viceversa
- [x] Tecnología y ejecución (EC2 o Lambda) justificadas
- [x] Base de datos definida y diagrama actualizado (sin diccionario de datos)
- [ ] Diagramas en Drive con acceso de lectura para el docente
- [x] Responsabilidades del backend y de los integrantes explicadas
- [x] Estructura, conexión a datos y primeros endpoints, con su estado real
- [ ] API documentada con OpenAPI/Swagger
- [x] Operaciones de la API relacionadas con el frontend
- [ ] Protección de contraseñas investigada y justificada, sin credenciales reales
- [x] Flujo JWT y permisos diseñados; implementado vs pendiente
- [ ] Diagrama de secuencia propio con casos de rechazo
- [x] Pruebas reales registradas
- [x] README explica cómo ejecutar o desplegar
- [x] Trabajo organizado para dos semanas, con próximos pasos
- [ ] Todos pueden explicar decisiones, código y avance

## EFT · Forma E (Ferretería Los Maestros)

Roles: **ADMIN** (catálogo, categorías, usuarios, reportes), **VENDEDOR** (inventario y pedidos; recibe 403 en usuarios) y **CLIENTE** (solo sus pedidos y su cuenta).

- **Migración:** aplicar una vez `docs/migracion-eft.sql` sobre la base existente (agrega rol VENDEDOR, perfil, cuenta corriente, subcategorías, modalidad, forma de pago y coordenadas). Es segura de repetir.
- **Subcategorías:** `padre_id` en `/categorias` (un solo nivel).
- **Perfil:** `PATCH /auth/me` (nombre, teléfono y dirección).
- **Retiro o despacho:** `modalidad` en `POST /solicitudes`. El despacho exige dirección y coordenadas dentro de la zona (409 si está fuera). Consulta pública: `GET /cobertura` y `GET /cobertura?lat=..&lng=..`.
- **Cuenta corriente:** la habilita el ADMIN con un límite de crédito. `forma_pago: CUENTA_CORRIENTE` registra el pedido como pago pendiente; supera el límite → 409. Consultas en `/cuenta-corriente/me`, `/cuenta-corriente` y `/cuenta-corriente/{usuarioId}`; el personal registra el pago con `PATCH /solicitudes/{id}/pago`.
- **Reportes (ADMIN y VENDEDOR):** `/reportes/criticos`, `/reportes/mas-vendidos` y `/reportes/compras-por-cliente`.
- **Pruebas de integración:** `scripts/pruebas-integracion.js` cubre estos casos (grupos 7 a 10).
- **Swagger:** `/api/docs`, versión 1.0.0.
