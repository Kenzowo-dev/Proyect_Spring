# Guía para la demostración final

Este guion recorre la lista de verificación de la Semana 18 en el orden en que conviene mostrarla, unos 12 minutos en total. Antes de empezar, abre DevTools (F12), entra a la pestaña Network, marca "Preserve log" y deja el filtro en "Fetch/XHR". Usa una ventana normal para el cliente y otra en modo incógnito para el administrador, así las dos sesiones no se mezclan.

Si la presentación es con la demo local, arranca con la base limpia (borra `.data/`) para que los códigos de pedido empiecen en PB-0001.

## 1. La aplicación abre y navega (ítems 1 y 2)

Abre `/`. Recorre Inicio, Menú y una bebida. En Network se ven `GET /api/carta`, `GET /api/carta/categorias` y `GET /api/carta/opciones` con estado 200: es la API de Spring Boot respondiendo al frontend. Recarga la página estando en `/menu/5` para mostrar que la ruta funciona aunque se abra directo.

## 2. Registro y validaciones (ítems 3 y 7)

En "Crear cuenta", pulsa el botón con el formulario vacío: cada campo muestra su error y no sale ninguna petición. Escribe una contraseña corta para ver la regla de 12 caracteres. Luego completa el registro. En Network, abre `POST /api/auth/register`: en Payload está el usuario y en Response el `accessToken` (no muestres el token completo en la diapositiva), con estado 201.

Para mostrar que el servidor también valida, intenta registrar el mismo usuario otra vez: la API responde 409 y el mensaje aparece debajo del campo Usuario.

## 3. Interceptor y token (ítems 9 y 10)

Con la sesión abierta, entra a "Mis pedidos". En la petición `GET /api/pedidos/mios`, pestaña Headers, se ve `Authorization: Bearer eyJ...`. Esa cabecera la agrega `tokenInterceptor` (archivo `frontend/src/app/core/interceptores.ts`). Las peticiones públicas como `/api/carta` no la llevan.

## 4. Pedido con personalización y pago (ítems 3, 4 y 13)

En una bebida elige Grande, 50 % de azúcar y un topping. El precio cambia en pantalla. Agrégala, abre la bolsa y pulsa "Ir a pagar". Primero usa la tarjeta 4000 0000 0000 0002: la API responde 402 y el mensaje "El banco rechazó la tarjeta" aparece junto al formulario. Después usa 4111 1111 1111 1111 y paga.

En Network abre `POST /api/pedidos`. En Payload se ve el `solicitudId`, los productos con su personalización y `"pago": {"metodo": "TARJETA", "token": "tok_test_visa_..."}`. El número de la tarjeta no viaja. En Response está el pedido con su código PB-000X y el pago aprobado, y el estado es 201 con la cabecera `Location`.

La pantalla de seguimiento muestra el vaso con las perlas (etapa "Recibido").

## 5. Actualización PUT/PATCH (ítem 5)

En la ventana del administrador, entra a `/admin/pedidos`. El pedido aparece en "Recibidos". Pulsa "Empezar a preparar" y luego "Marcar como listo". Cada clic es un `PATCH /api/pedidos/{id}` con `{"estado":"PREPARANDO"}` y responde 200.

Vuelve a la ventana del cliente: en menos de 15 segundos el vaso se llena y le aparece la tapa, sin recargar la página.

Para el PUT, entra a Productos, edita una bebida (por ejemplo, cambia la descripción) y guarda. Se ve `PUT /api/productos/{id}` con el Payload completo y la respuesta 200. La edición de precios en lote envía `PATCH /api/productos/precios`.

## 6. Creación y eliminación (ítems 3 y 6)

En Productos, pulsa "Nuevo producto", sube una foto y guarda. Se ven dos peticiones: `POST /api/admin/imagenes` (multipart) y `POST /api/productos` con 201. La bebida aparece en el menú de la tienda.

Elimínala desde la tabla. El diálogo pide confirmación y luego sale `DELETE /api/productos/{id}` con 204. Si buscas esa bebida en la tienda, ya no está.

En Categorías, intenta eliminar una categoría que tiene productos: el botón está desactivado, y si se llama a la API directamente responde 409.

## 7. Persistencia (ítem 13)

Detén el servidor y vuelve a iniciarlo con el mismo comando. Ingresa de nuevo (la llave del JWT cambia al reiniciar) y muestra que los pedidos, la bebida editada y las porciones siguen ahí. En PostgreSQL se puede mostrar con:

```sql
select id, estado, total, pago_metodo, pago_estado from pedidos order by id desc limit 5;
select nombre, cantidad, detalle from pedido_items where pedido_id = 1;
```

## 8. Seguridad: guard, 401 y 403 (ítems 8, 11 y 12)

Cierra sesión y escribe `/pedidos` en la barra: el guard te manda a "Ingresar" y, al ingresar, vuelves a Mis pedidos.

Para el 401, en la consola de DevTools corre `fetch('/api/pedidos/mios').then(r => r.status)`: devuelve 401 porque la petición no lleva token. En Network también se ve la cabecera `WWW-Authenticate: Bearer`.

Para el 403, ingresa como cliente y en la consola corre:

```js
fetch('/api/admin/usuarios', { headers: { Authorization: 'Bearer ' + JSON.parse(sessionStorage.getItem('panda-bobba.sesion')).token } }).then(r => r.status)
```

Devuelve 403: el backend revisa el rol aunque alguien salte las pantallas de Angular. En la interfaz, si un cliente escribe `/admin`, ve la página "Esta sección no es para tu cuenta".

Otro caso que suele preguntar el docente: suspende al cliente desde Usuarios mientras su sesión sigue abierta. Su siguiente acción recibe 401 y Angular lo lleva a Ingresar con el aviso "Tu sesión terminó".

## 9. Despliegue (ítem 14)

Muestra la aplicación en Dokploy con la misma secuencia corta: menú, pedido y panel. Si el despliegue falla el día de la presentación, el JAR de la demo local (`node scripts/package-demo.mjs`) cumple como "entorno demostrable".

## 10. Informe y preguntas (ítems 15 y 16)

Para el informe sirven `docs/SISTEMA.md` (arquitectura, API, modelo de datos y seguridad) y la salida de `mvn -B test`, que corre 32 pruebas de integración. Preguntas que conviene llevar preparadas:

| Pregunta | Dónde está la respuesta |
|---|---|
| ¿Qué pasa si el cliente pulsa "Pagar" dos veces? | `PedidoService.crear`: mismo `solicitudId`, mismo pedido, sin segundo cobro |
| ¿Cómo evitan vender más porciones de las que hay? | Bloqueo pesimista en `ProductoRepository.bloquearParaPedido` y descuento en la misma transacción |
| ¿Por qué el precio se calcula dos veces? | Angular lo muestra; el servidor no confía en el navegador y lo recalcula en `Personalizacion` |
| ¿Dónde se guarda la tarjeta? | En ningún lado: solo el token viaja y se guardan marca, últimos 4 dígitos y referencia |
| ¿Qué cambia para cobrar de verdad? | Una clase nueva que implemente `PasarelaPago` con el SDK del proveedor |
| ¿Cómo protegen las rutas? | Guards en Angular para la navegación y reglas por rol en `ApiSecurityConfig` |

## Lista rápida

| N.º | Acción | Dónde se ve |
|---|---|---|
| 1 | Angular abre y navega | Inicio, Menú, bebida |
| 2 | API responde desde el frontend | Network: `GET /api/carta` 200 |
| 3 | POST con Payload y respuesta | Registro o pedido: `POST /api/pedidos` 201 |
| 4 | GET con datos en la interfaz | Menú y Mis pedidos |
| 5 | PUT/PATCH con persistencia | Etapas del pedido (`PATCH`) y edición de producto (`PUT`) |
| 6 | DELETE con persistencia | Eliminar producto: 204 |
| 7 | Formularios rechazan datos inválidos | Registro, pago y producto vacíos |
| 8 | Errores HTTP claros | Tarjeta rechazada (402), usuario repetido (409), sesión vencida (401) |
| 9 | Login con token real | `POST /api/auth/login` |
| 10 | Interceptor con Bearer | Headers de `GET /api/pedidos/mios` |
| 11 | Guard sin sesión | `/pedidos` lleva a Ingresar |
| 12 | Backend rechaza 401/403 | `fetch` sin token y con token de cliente |
| 13 | La base refleja las operaciones | Reinicio y consultas SQL |
| 14 | Despliegue | Dokploy o JAR local |
| 15 | Informe | `docs/SISTEMA.md` y pruebas |
| 16 | Explicar decisiones | Tabla de preguntas |
