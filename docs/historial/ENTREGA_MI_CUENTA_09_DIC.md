# Panda Bobba | Entrega final: Mi cuenta y panel administrativo

**Versión:** 9 de diciembre de 2026. Base: `PandaBobba_Proyecto_Actualizado_09Dic.zip` con corrección adicional de `PedidoIntegrationTests.java` incluida.

## Qué se corrigió

- El cliente tiene **Mi cuenta** visible en el menú de la carta Angular y en la navegación de Inicio y Nosotros cuando ya inició sesión.
- `GET /mi-cuenta` muestra un espacio personal con nombre de la cuenta, número de pedidos, pendientes, último pedido, hasta tres pedidos recientes, enlaces a Carta, Carrito y Mis pedidos, y edición de perfil. Se utilizan los servicios existentes.
- El cliente que escribe `/panel` es redirigido por la interfaz a `/mi-cuenta`; el administrador que escribe `/mi-cuenta` es enviado a `/panel`. Si no existe sesión se solicita iniciar sesión.
- El perfil existente se conserva: nombre completo y cambio de contraseña. No se duplicó su controlador ni se creó un login adicional.
- El panel del administrador conserva Resumen, Productos, Pedidos, Precios, Disponibilidad, Usuarios y Mi perfil, sin los enlaces exclusivos del cliente.
- Los clientes **no cargan indicadores administrativos** ni el catálogo duplicado de gestión. Los pedidos personales se consultan mediante `GET /api/pedidos/mios`, filtrado por la identidad JWT.
- `frontend/src/app/register.ts` respeta el retorno `/mi-cuenta` tras el registro. También se corrige el retorno del login para ambas cuentas.
- Se incorpora la corrección de datos de prueba del teléfono peruano en `PedidoIntegrationTests.java` para evitar fallos previos por formatos antiguos.

## Instalación sin tocar Git

1. Detén Spring Boot con `Ctrl + C`.
2. Descarga y descomprime el **ZIP incremental** de esta entrega.
3. Copia **el contenido** del ZIP (carpetas `frontend`, `src` y `docs`) dentro de `C:\Users\LENOVO\Downloads\PandaBobba_Final` y acepta reemplazar archivos.
4. **No borres** `.git`, `.data`, la base local ni cambios ajenos; no copies el ZIP dentro de un segundo subdirectorio `PandaBobba_Final`.
5. En CMD: `scripts\compilar-windows.cmd`. Debe mostrar `BUILD SUCCESS`, pruebas sin fallos.
6. Luego: `scripts\iniciar-demo.cmd`. Fuerza recarga en Chrome con `Ctrl + F5`.
7. Si Visual Studio Code muestra errores temporales, reinicia `TypeScript: Restart TS Server` y confirma con el build real.

## Rutas que deben verificarse

| Sesión | URL o acción | Resultado esperado |
|---|---|---|
| Visitante | `/mi-cuenta` | Redirige al acceso Angular (necesita sesión). |
| Cliente | Carta Angular | Cabecera con Carta, Carrito, Mis pedidos y **Mi cuenta**. |
| Cliente | `/mi-cuenta` | Panel personal con pedidos y perfil. |
| Cliente | `/panel` | Redirige a `/mi-cuenta`; no muestra módulos administrativos. |
| Cliente | «Mi perfil» | Editar nombre; cambio de contraseña con validaciones existentes. |
| Cliente | «Actualizar» | Vuelve a consultar sus propios pedidos. |
| Administrador | `/panel` | Panel administrativo completo. |
| Administrador | `/mi-cuenta` | Redirige a `/panel`. |
| Usuario USER | `POST /api/productos` | Respuesta HTTP 403, sin modificar productos. |
| Sin JWT | `GET /api/pedidos/mios` | Respuesta HTTP 401. |

Prueba adicional: abre dos cuentas de cliente diferentes. Los pedidos de una no deben aparecer en la otra. Verifica la persistencia al reiniciar la aplicación local.

## Validación realizada y límites

- Revisión del código HTML, rutas Java, navegación Angular y uso del endpoint existente de pedidos del cliente.
- `node --check` de los dos scripts JavaScript modificados: correcto.
- Prueba visual **Chromium con API simulada**, anchos 390 px, 768 px y 1440 px: cero errores de JavaScript, cero desbordamientos y navegación de Mi cuenta a Mi perfil comprobada.
- Prueba simulada de panel ADMIN a 390 px y 1440 px: módulos administrativos visibles; Mi cuenta de cliente oculta.
- **Pendiente en laptop:** build Angular + Maven, pruebas de integración completas, persistencia H2 y despliegue en Supabase. El entorno de creación no permitió instalar todas las dependencias Angular y no dispone de Maven para ejecutar Spring Boot. Las pruebas simuladas no sustituyen esas comprobaciones.
- **No se modificaron** tablas, entidades JPA, migraciones SQL, servicios de pedidos, permisos administrativos del API, configuración de producción ni datos Supabase.

## Limpieza de código

El código de catálogo Angular sigue siendo relevante para la rúbrica; la vista `gestion.html` se reutiliza entre la administración y Mi cuenta evitando duplicar el perfil. Algunas plantillas históricas pueden seguir presentes, pero no se eliminaron a pocas horas de la exposición sin comprobar todas sus posibles dependencias. No deben borrarse archivos de pruebas ni el CRUD Angular solo por parecer similares a otras vistas.
