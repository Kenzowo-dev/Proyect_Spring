# Panda Bobba

Tienda web de Panda Bobba, una marca de bubble tea, matcha y café de Trujillo. El cliente ve el menú, personaliza su bebida (tamaño, azúcar, hielo y toppings), paga con tarjeta en línea o en caja y recoge su pedido sin hacer cola. Mientras espera, sigue el avance del pedido en una pantalla que se actualiza sola. El personal atiende los pedidos desde un tablero y administra productos, categorías, porciones disponibles y cuentas.

Todo el frontend es una sola aplicación Angular 21. El backend es Spring Boot 3.5 con una API REST protegida con JWT, y los datos se guardan en PostgreSQL (H2 en la demo local y en las pruebas).

## Qué hay en el sistema

La tienda tiene inicio, menú por categorías con buscador, ficha de cada bebida con personalización y un carrito lateral. Para pagar hace falta una cuenta de cliente. El pago acepta dos métodos: tarjeta, con una pasarela en modo de prueba que no cobra dinero real, o pago en caja al recoger. Cada pedido recibe un código corto (PB-0042) y pasa por cuatro etapas: recibido, preparando, listo para recoger y entregado. El cliente puede cancelar mientras el pedido sigue en "recibido"; si pagó con tarjeta, el pago se marca como reembolsado.

El panel de administración (`/admin`) tiene un resumen con las ventas del día y de la semana, un tablero de pedidos en columnas que se actualiza cada 15 segundos, el CRUD de productos (con subida de fotos y edición de precios en lote), el CRUD de categorías, la disponibilidad por porciones, la gestión de cuentas y el perfil.

## Cómo correrlo

Necesitas JDK 17 o superior, Maven 3.9 y Node.js 20.19, 22.12 o 24 con npm.

### Demo en un solo JAR

Desde la carpeta del proyecto:

```sh
node scripts/package-demo.mjs
java -jar target/spring_bobba-0.0.1-SNAPSHOT.jar --spring.profiles.active=demo
```

El script compila Angular, corre las pruebas de Spring Boot y arma el JAR con la web incluida. Abre la tienda en http://127.0.0.1:8080/ y el panel en http://127.0.0.1:8080/admin. En Windows también puedes usar `scripts\compilar-windows.cmd` y luego `scripts\iniciar-demo.cmd`.

El perfil `demo` escucha solo en `127.0.0.1` y guarda una base H2 en `.data/panda-bobba.mv.db`, así que los datos siguen ahí al reiniciar. Para empezar de cero, borra la carpeta `.data`. Si el puerto 8080 está ocupado, agrega `--server.port=8089`.

### Desarrollo con recarga automática

En una terminal, el backend:

```sh
mvn spring-boot:run "-Dspring-boot.run.profiles=demo"
```

En otra, Angular:

```sh
cd frontend
npm ci
npm start
```

Abre http://localhost:4200/. El servidor de Angular reenvía `/api` e `/images` a Spring Boot en el puerto 8080 (ver `frontend/proxy.conf.json`).

## Cuentas y tarjetas de prueba

| Cuenta | Contraseña (solo demo local) | Qué puede hacer |
|---|---|---|
| `admin` | `admin12345678` | Panel completo. No puede comprar. |
| `user` | `user12345678` | Comprar, ver y cancelar sus pedidos. |

También puedes crear clientes nuevos desde "Crear cuenta".

En el pago con tarjeta solo se aceptan estas tarjetas de prueba (vencimiento futuro, por ejemplo 12/30, y cualquier CVV de 3 dígitos, o 4 en American Express). La pantalla de pago tiene un botón "Usar" que las completa.

| Número | Resultado |
|---|---|
| 4111 1111 1111 1111 | Visa, pago aprobado |
| 5555 5555 5555 4444 | Mastercard, pago aprobado |
| 3782 822463 10005 | American Express, pago aprobado |
| 4000 0000 0000 0002 | El banco la rechaza (la API responde 402) |
| 4000 0000 0000 9995 | Sin saldo suficiente (402) |

La tarjeta nunca llega al backend: el navegador la cambia por un token de un solo uso y la API guarda solo la marca, los últimos cuatro dígitos y la referencia de la operación. Para cobrar de verdad hay que escribir otra implementación de `PasarelaPago` para el proveedor elegido (Culqi, Mercado Pago, Izipay) y activarla con la variable `PANDA_PAGOS_PROVEEDOR`.

## Despliegue en Dokploy

El servicio usa la raíz del repositorio como Build Path (`/`) y el tipo Dockerfile. El Dockerfile compila Angular, corre las pruebas de Spring Boot con H2 y arma una imagen con Java 17. La aplicación escucha en `PORT` (8080 por defecto).

Variables que hay que configurar en el servicio:

| Variable | Valor |
|---|---|
| `SPRING_DATASOURCE_URL` | `jdbc:postgresql://<host-interno>:5432/<base>` |
| `SPRING_DATASOURCE_USERNAME` y `SPRING_DATASOURCE_PASSWORD` | Usuario de PostgreSQL con permisos sobre la base |
| `PANDA_BOOTSTRAP_ADMIN_PASSWORD` | Contraseña de 12 caracteres o más para crear `admin` si no existe |
| `PANDA_BOOTSTRAP_USER_PASSWORD` | Opcional, para crear `user` |

Con una base que ya tiene datos de la versión anterior no hay que correr nada a mano: al arrancar, Hibernate agrega las columnas nuevas (todas aceptan NULL) y la clase `EsquemaCompatibilidad` quita el CHECK antiguo de `pedidos.estado` para admitir los estados nuevos. Los cambios están listados en `db/2026-12-10_rediseno.sql` por si quieren revisarlos. Igual, saquen un respaldo antes de actualizar.

Los enlaces de la versión anterior siguen funcionando: `/panel` lleva a `/admin`, `/productos` a `/menu` y `/gestion-catalogo/...` a la pantalla nueva que corresponde.

## Pruebas

```sh
mvn -B test
```

Son 32 pruebas de integración con MockMvc y H2 en memoria. Cubren login y JWT (token vencido o alterado devuelve 401), permisos por rol (403), CRUD de productos y categorías, filtros, precios en lote con transacción, pedidos con personalización, pagos aprobados y rechazados, reintentos que no duplican pedidos ni cobros, etapas del pedido, cancelación con reembolso, porciones, subida de fotos y las rutas de Angular servidas por Spring.

Para revisar solo el frontend: `cd frontend && npm run build`.

## Estructura

```
frontend/                  Angular 21 (componentes standalone, signals, formularios reactivos)
  src/app/core/            sesión JWT, interceptores, guards, servicios de la API, carrito, pasarela de prueba
  src/app/compartido/      componentes reutilizables (íconos, perlas, diálogo, vaso de seguimiento)
  src/app/tienda/          inicio, menú, bebida, pago, seguimiento, mis pedidos, cuenta, ingreso
  src/app/admin/           resumen, pedidos, productos, categorías, disponibilidad, usuarios
src/main/java/.../         Spring Boot: controladores REST, servicios, entidades JPA, seguridad
src/test/java/.../         pruebas de integración
db/                        scripts de revisión para PostgreSQL
docs/                      documentación del sistema y guía para la demostración
```

## Documentación

- [Funcionamiento, API REST, seguridad y datos](docs/SISTEMA.md)
- [Guía para la demostración final (rúbrica y lista de verificación)](docs/GUIA_DEMOSTRACION.md)
- [Notas de la versión anterior](docs/historial/LEEME.md)
