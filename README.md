# Panda Bobba

Panda Bobba ofrece una carta pública para consultar bebidas. Los clientes pueden crear una cuenta y hacer pedidos para recojo con pago en tienda. El panel de administración permite actualizar productos, gestionar pedidos, controlar existencias, consultar y suspender cuentas, y cambiar la contraseña del perfil. Spring Boot y JPA guardan el catálogo y los pedidos en PostgreSQL.

## Demostración local

Para construir el JAR necesitas un JDK 17 o superior, Maven 3.9 y Node.js 24 con npm disponibles en la terminal. Desde la carpeta `Proyect_Spring` ejecuta:

```sh
node scripts/package-demo.mjs
java -jar target/spring_bobba-0.0.1-SNAPSHOT.jar --spring.profiles.active=demo
```

Abre [la carta pública](http://127.0.0.1:8080/productos) para ver las fichas. Agrega una bebida al carrito y selecciona **Crear cuenta** o **Iniciar sesión** para confirmar el pedido. Para administrar la tienda, abre [el panel](http://127.0.0.1:8080/panel) e inicia sesión con una cuenta de demostración.

| Cuenta | Contraseña local | Permisos |
|---|---|---|
| `admin` | `admin12345678` | Administrar productos, precios y pedidos |
| `user` | `user12345678` | Hacer pedidos para recojo |

El perfil `demo` escucha en `127.0.0.1` y guarda la base H2 en `.data/panda-bobba.mv.db`. Reinicia el mismo JAR desde la misma carpeta para volver a abrir la base. Puedes aislar otra ejecución con `PANDA_DEMO_DB_PATH` (ruta sin extensión). Si el puerto 8080 está ocupado, añade `--server.port=8089` al comando de Java.

## Panel operativo final (ampliación de la rúbrica)

Además del CRUD y los pedidos anteriores, en `/panel` hay módulos **Disponibilidad de bebidas** (cupo opcional por producto), **Usuarios** y **Mi perfil**. En la carta Angular, el cliente autenticado también cuenta con **Mis pedidos** para consultar su historial y estado.
El inventario se guarda en dos columnas opcionales (`stock_actual` y `stock_minimo`) de la entidad `ProductoJPA`:

- **Sin límite configurado:** conserva el comportamiento previo: se aceptan pedidos sin un cupo numérico. Es adecuado para bebidas preparadas al instante cuando no se establece un límite temporal. No representa inventario físico de insumos.
- **Disponible / pocas porciones / agotada:** si se configuró un límite de porciones, cada pedido confirmado descuenta unidades dentro de la transacción. Una solicitud con cantidades superiores al stock responde `409`; la cancelación devuelve unidades al stock. El reintento idempotente de un pedido no las descuenta dos veces.
- El administrador puede quitar un límite mediante `{"sinLimite":true}`, volviendo ambos campos a NULL. El catálogo Angular indica cuando una bebida está agotada y deshabilita su botón de compra. La API vuelve a verificar el stock, incluso si la interfaz quedó abierta con datos anteriores.
- **Mis pedidos:** `GET /api/pedidos/mios` recupera solo el historial del usuario autenticado y evita exponer pedidos ajenos.
- **Usuarios:** el ADMIN lista cuentas y habilita/suspende accesos; nunca puede desactivar su propia sesión. El backend verifica el estado de la cuenta en cada solicitud JWT.
- **Mi perfil:** cualquier cuenta autenticada puede cambiar su contraseña validando la clave anterior. El panel cierra su sesión al guardar; los demás JWT previamente emitidos siguen siendo válidos hasta su vencimiento (máximo 30 minutos) si la cuenta continúa habilitada.
- **Resumen:** indicadores reales (pedidos pendientes, bebidas sin límite configurado, alertas de cupos y cuentas habilitadas).

Endpoints adicionales: `GET /api/admin/resumen`, `GET /api/admin/inventario`, `PATCH /api/admin/inventario/{id}`,
`GET /api/admin/usuarios`, `PATCH /api/admin/usuarios/{id}` (ADMIN) y `PATCH /api/auth/password` (USER/ADMIN).
Los JSON de disponibilidad incluyen `stockActual` y `stockMinimo` (enteros entre 0 y 999999), o `sinLimite:true` para eliminar el cupo; usuarios permiten cambiar únicamente `enabled`. No se incluyeron ingredientes ni receta automática.

El proyecto **no almacena pagos ni representa un inventario contable**. Las existencias anteriores sin configurar no se inventan; se muestran explícitamente. Antes de desplegar en PostgreSQL respalda la base y valida la migración del esquema, y nunca publiques las contraseñas de demostración.

## Desarrollo

Ejecuta el backend con `mvn spring-boot:run "-Dspring-boot.run.profiles=demo"`. En otra terminal, entra a `frontend/` y ejecuta `npm ci` y `npm start`. Abre `http://localhost:4200/gestion-catalogo/carta` para trabajar en la carta con recarga en vivo. El proxy de Angular envía `/api/` y `/images/` a Spring Boot en el puerto 8080. Para probar todos los enlaces del sitio en un solo puerto, usa el JAR de demostración.

- `mvn -B test` ejecuta las pruebas de integración con H2 en memoria.
- `npm run build` dentro de `frontend/` genera una compilación de producción de Angular.
- `node scripts/package-demo.mjs` incluye esa compilación en el JAR y ejecuta las pruebas Maven.

## Despliegue en Dokploy

El servicio debe usar la raíz del repositorio como **Build Path** (`/`) y el tipo **Dockerfile**. El Dockerfile compila Angular y Spring Boot y ejecuta las pruebas Maven durante el build. La aplicación escucha en `PORT` (8080 por defecto).

Crea primero una base de datos PostgreSQL accesible desde la red Docker y configura estos secretos/variables en el servicio `frontend` de Dokploy:

- `SPRING_DATASOURCE_URL`: `jdbc:postgresql://<host-interno-postgres>:5432/<base>`.
- `SPRING_DATASOURCE_USERNAME` y `SPRING_DATASOURCE_PASSWORD`: usuario de PostgreSQL con permisos sobre la base.
- `PANDA_BOOTSTRAP_ADMIN_PASSWORD`: contraseña de al menos 12 caracteres para crear el usuario inicial `admin` si aún no existe.
- `PANDA_BOOTSTRAP_USER_PASSWORD`: contraseña de al menos 12 caracteres para crear el usuario inicial `user` si aún no existe; es opcional.

No hay credenciales de base de datos predeterminadas. Si la base ya contiene cuentas creadas con contraseñas de demostración antiguas, cámbialas antes de hacer pública la aplicación. Hibernate actualiza el esquema (`ddl-auto=update`); respalda la base antes de actualizar una instalación existente.

## Documentación del sistema

- [Funcionalidades, API REST, seguridad y persistencia](docs/SISTEMA.md)
- [Auditoría de negocio y comprobación final](docs/AUDITORIA_FINAL_2026-12-08.md)
- [Verificación de PostgreSQL para el compañero que despliega](docs/REVISION_POSTGRESQL.md)

## Verificación antes de entregar

Consulta [la lista de comprobación final](docs/VALIDACION_FINAL.md). Los controles de stock y cuentas cuentan con pruebas en `PanelOperativoIntegrationTests`; deben ejecutarse en el entorno del equipo antes de afirmar que pasaron.

En Windows puedes ejecutar `scripts\compilar-windows.cmd` y luego `scripts\iniciar-demo.cmd` desde CMD, o usar los comandos Maven / Node del inicio.
