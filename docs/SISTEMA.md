# Sistema Panda Bobba

## Arquitectura

Hay una sola aplicación web en Angular 21 y una API REST en Spring Boot 3.5. En producción, Spring Boot sirve los archivos de Angular desde `static/` y responde `index.html` en cualquier ruta que no sea un archivo ni empiece con `/api` (lo hace `WebConfig`). Así, una dirección como `/pedidos/12` funciona aunque se abra directo o se recargue la página.

```
Navegador (Angular)
  ├─ guards: ordenan la navegación según la sesión y el rol
  ├─ tokenInterceptor: agrega "Authorization: Bearer <JWT>" a las peticiones protegidas
  └─ erroresInterceptor: 401 cierra la sesión y lleva a Ingresar; 403, 0 y 5xx muestran un aviso
        │ HTTP + JSON
Spring Boot
  ├─ ApiSecurityConfig (/api/**): JWT RS256, sin sesión, permisos por rol en cada ruta
  ├─ SecurityConfig (resto): sitio público con cabeceras de seguridad y Content-Security-Policy
  ├─ Controladores REST → servicios con @Transactional → repositorios Spring Data JPA
  └─ PasarelaPago (interfaz) → PasarelaSimulada en modo de prueba
        │ JPA / Hibernate
PostgreSQL (producción) · H2 en archivo (demo) · H2 en memoria (pruebas)
```

## Pantallas

| Ruta | Pantalla | Acceso |
|---|---|---|
| `/` | Inicio | Público |
| `/menu` | Menú por categorías con buscador | Público |
| `/menu/:id` | Ficha de la bebida y personalización | Público (el administrador no puede agregar al pedido) |
| `/nosotros` | Historia y equipo (datos de la tabla `members_charges`) | Público |
| `/ingresar`, `/registro` | Ingreso y registro | Solo sin sesión |
| `/pagar` | Recojo, datos de contacto y pago | Cliente |
| `/pedidos` | Mis pedidos | Cliente |
| `/pedidos/:id` | Seguimiento del pedido | Cliente dueño del pedido |
| `/cuenta` | Datos y contraseña | Con sesión |
| `/admin` | Resumen | Administrador |
| `/admin/pedidos` | Tablero en curso e historial | Administrador |
| `/admin/productos`, `/admin/productos/nuevo`, `/admin/productos/:id` | CRUD de productos | Administrador |
| `/admin/categorias` | CRUD de categorías | Administrador |
| `/admin/disponibilidad` | Porciones por bebida | Administrador |
| `/admin/usuarios` | Cuentas | Administrador |
| `/admin/perfil` | Datos y contraseña | Administrador |

Si alguien entra a una ruta sin sesión, el guard lo manda a `/ingresar?volver=<ruta>` y después lo regresa. Si el rol no alcanza, ve `/sin-permiso`. Los guards son solo para la navegación: la API vuelve a revisar todo.

## API REST

| Método | Ruta | Acceso | Respuesta |
|---|---|---|---|
| POST | `/api/auth/register` | Público | 201 con JWT y rol `ROLE_USER` |
| POST | `/api/auth/login` | Público | 200 con JWT (30 minutos); 401 si los datos no coinciden; 403 si la cuenta está suspendida |
| GET | `/api/auth/me` | Con sesión | Usuario, roles y nombre |
| PATCH | `/api/auth/profile` | Con sesión | Cambia el nombre completo |
| PATCH | `/api/auth/password` | Con sesión | 204 al cambiar la contraseña |
| GET | `/api/carta` | Público | Bebidas con precio, foto, disponibilidad y temperatura |
| GET | `/api/carta/{id}` | Público | Una bebida; 404 si no existe |
| GET | `/api/carta/categorias` | Público | Secciones del menú con su descripción |
| GET | `/api/carta/opciones` | Público | Tamaños, azúcar, hielo y toppings con sus precios |
| GET | `/api/nosotros` | Público | Integrantes y cargos |
| GET | `/api/imagenes/{id}` | Público | Foto subida desde el panel |
| GET | `/api/categorias` | Público | Nombres de categorías |
| POST | `/api/pedidos` | Cliente | 201 con el pedido y cabecera `Location`; 200 si es un reintento del mismo pedido; 402 si la tarjeta se rechaza; 409 si cambió un precio o no quedan porciones |
| GET | `/api/pedidos/mios` | Cliente | Pedidos de la cuenta |
| GET | `/api/pedidos/{id}` | Cliente dueño o administrador | Un pedido; 404 si es de otra cuenta |
| POST | `/api/pedidos/{id}/cancelacion` | Cliente dueño | Cancela si sigue en RECIBIDO; 409 si ya se está preparando |
| GET | `/api/pedidos` | Administrador | Todos los pedidos |
| PATCH | `/api/pedidos/{id}` | Administrador | Cambia la etapa: `{"estado":"PREPARANDO"}` |
| GET | `/api/productos` | Con sesión | Filtros opcionales `texto`, `categoria`, `minimo`, `maximo` |
| GET | `/api/productos/{id}` | Con sesión | Un producto |
| POST | `/api/productos` | Administrador | 201 con `Location` |
| PUT | `/api/productos/{id}` | Administrador | 200 con el producto |
| DELETE | `/api/productos/{id}` | Administrador | 204 |
| PATCH | `/api/productos/precios` | Administrador | Lote de hasta 50 precios: todos o ninguno |
| GET, POST | `/api/admin/categorias` | Administrador | Lista con número de productos / crea (409 si el nombre ya existe) |
| PUT, DELETE | `/api/admin/categorias/{id}` | Administrador | Renombrar mueve sus productos; borrar una categoría con productos responde 409 |
| GET, POST | `/api/admin/imagenes` | Administrador | Galería / subida multipart (`archivo`), máximo 2 MB |
| GET | `/api/admin/resumen` | Administrador | Ventas de hoy, de los últimos 7 días, ticket promedio y bebidas más pedidas |
| GET | `/api/admin/inventario` | Administrador | Porciones por bebida |
| PATCH | `/api/admin/inventario/{id}` | Administrador | `{"stockActual":20,"stockMinimo":5}` o `{"sinLimite":true}` |
| GET | `/api/admin/usuarios` | Administrador | Cuentas con rol y estado |
| PATCH | `/api/admin/usuarios/{id}` | Administrador | `{"enabled":false}` suspende; nadie puede suspender su propia cuenta (409) |

Todos los errores devuelven JSON con `message`. Los errores de validación (400) también traen `fieldErrors`, con un mensaje por campo, y Angular los muestra debajo de cada campo.

## Pedidos

Una solicitud de pedido lleva un `solicitudId` (UUID) que genera el navegador. Si la red se corta y el cliente reintenta, la API encuentra el mismo `solicitudId` y devuelve el pedido existente con 200, sin crear otro ni cobrar dos veces. Dos solicitudes simultáneas con el mismo identificador también terminan en un solo pedido (lo cubre una prueba con dos hilos).

Al confirmar, el servicio bloquea las bebidas del pedido (`PESSIMISTIC_WRITE`), recalcula cada precio con la personalización, descuenta las porciones y recién al final cobra. Si algo falla, incluido un rechazo de la tarjeta, la transacción se revierte entera y las porciones quedan como estaban.

El precio de una bebida es el precio base más el recargo del tamaño (Grande suma S/ 2.00) y el de cada topping (hasta tres por bebida). Angular muestra el mismo cálculo con los datos de `/api/carta/opciones`, pero el servidor lo vuelve a hacer y rechaza con 409 un precio distinto. En bebidas calientes no se guarda el hielo.

Etapas: RECIBIDO, PREPARANDO, LISTO y ENTREGADO, más CANCELADO. Mientras el pedido está en curso, el personal puede moverlo entre las tres primeras (incluso hacia atrás si se equivocó). ENTREGADO y CANCELADO son finales. Al entregar un pedido que se paga en caja, el pago queda como PAGADO. Al cancelar, se devuelven las porciones y el pago pasa a REEMBOLSADO (tarjeta) o ANULADO (caja).

## Pasarela de pago

`PasarelaPago` es una interfaz con dos operaciones: `cobrar(token, monto, descripcion, claveIdempotencia)` y `reembolsar(referencia, monto)`. La implementación activa es `PasarelaSimulada`, que no mueve dinero y responde según la tarjeta de prueba que se usó.

El flujo imita al de un proveedor real. El SDK de prueba (`frontend/src/app/core/pasarela.ts`) valida la tarjeta en el navegador (algoritmo de Luhn, vencimiento, CVV) y la convierte en un token como `tok_test_visa_1111_k3j...`. La API recibe solo ese token. En la base quedan el método, el estado, la referencia (PB-XXXXXXXXXX), la marca y los últimos cuatro dígitos. Los campos de la tarjeta tienen `autocomplete="off"` para que el navegador no ofrezca tarjetas reales guardadas.

## Seguridad

Las contraseñas se guardan con BCrypt. El JWT se firma con RS256 y una llave que se genera al arrancar (después de reiniciar el servidor hay que volver a ingresar). En cada petición, la API vuelve a leer la cuenta: si el administrador la suspendió, el token deja de servir aunque no haya vencido.

Sin token, una ruta protegida responde 401 con la cabecera `WWW-Authenticate: Bearer`. Con un token de rol insuficiente responde 403. El administrador no puede comprar (403 en `POST /api/pedidos`) y un cliente no puede ver pedidos ajenos (404, para no confirmar que existen).

Las fotos se validan por sus primeros bytes (JPG, PNG o WEBP), no por la extensión, y se sirven con `X-Content-Type-Options: nosniff`. El sitio envía una Content-Security-Policy que solo permite scripts propios y prohíbe que la página se muestre dentro de un iframe.

## Datos

| Tabla | Para qué |
|---|---|
| `productos` | Bebidas: nombre, descripción, categoría, precio, foto, porciones, temperatura y si es destacada |
| `categoria` | Secciones del menú con descripción |
| `pedidos` | Pedido, contacto, etapa, recojo, nota y datos del pago |
| `pedido_items` | Copia de cada bebida al momento de pedir (nombre, foto, precio, personalización) |
| `imagenes` | Fotos subidas desde el panel (bytea en PostgreSQL) |
| `users`, `roles`, `user_roles` | Cuentas y permisos |
| `members`, `charges`, `members_charges` | Equipo que aparece en Nosotros |

`pedido_items` guarda una copia y no una referencia: si mañana cambia el precio o se elimina una bebida, los pedidos anteriores siguen mostrando lo que se cobró.

Los estados se guardan como texto con un conversor JPA (`TextoEnum`). No se usa `@Enumerated` porque Hibernate crea un CHECK con los valores del enum y después no lo actualiza. Para bases creadas con la versión anterior, `EsquemaCompatibilidad` quita ese CHECK al arrancar. Se probó con una base PostgreSQL 16 y con el archivo H2 de la demo creados por la versión anterior: los pedidos antiguos aparecen con su pago en caja y pueden pasar por las etapas nuevas.
