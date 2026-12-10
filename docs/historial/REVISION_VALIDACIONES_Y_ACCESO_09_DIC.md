# Panda Bobba — Calidad de formularios y acceso (9 diciembre 2026)

## Problema resuelto

En la revisión de aceptación se observó que la interfaz ofrecía dos formularios de login (`/login` y `/gestion-catalogo/acceso`), que un pedido aceptaba un teléfono de ocho dígitos, que los nombres de personas aceptaban símbolos arbitrarios y que el acceso al panel no era visible desde la navegación pública cuando el administrador tenía sesión activa.

## Decisiones implementadas

1. **Un único formulario visible de autenticación, en Angular.** La ruta antigua `GET /login` se conserva como redirección a `/gestion-catalogo/acceso?volver=/panel`, preservando enlaces antiguos. El botón «Cerrar sesión» del panel y la actualización de contraseña también usan este formulario.
2. **Redirección por contexto y rol.** Si un administrador inicia sesión desde el acceso al panel, entra a `/panel`; un cliente va a `/carta`. Un administrador que explora la carta también dispone de «Panel administrativo» en el encabezado, no solo al final de la página. En Inicio/Nosotros, el enlace de cuenta apunta directamente al panel para el administrador, o a «Mis pedidos» para un cliente.
3. **Validación del celular de contacto.** Para el retiro se solicita **celular peruano**, exactamente **9 dígitos que empiezan en 9**. Se controla tanto en Angular como en el DTO de Spring Boot; se rechazan letras, símbolos y números de ocho dígitos. Este campo no pretende registrar teléfonos fijos o internacionales.
4. **Validación de nombres de personas.** En pedido, registro y perfil se aceptan letras Unicode (incluyendo tildes/ñ), espacios simples, guiones y apóstrofes. Se rechazan números, `?`, `*` y otros símbolos. No se aplica esa restricción al nombre de **productos**, donde nombres como «Oreo 2x1» sí son correctos.
5. **Cuenta suspendida.** Después de una autenticación fallida, el backend solo muestra «Tu cuenta está suspendida» si el nombre de usuario existe, está deshabilitado **y la contraseña es correcta**. Cuando se introduce una contraseña incorrecta se mantiene el error genérico (401), evitando revelar cuentas mediante simples intentos con contraseñas arbitrarias. Una cuenta deshabilitada sigue teniendo su JWT anterior revocado por la verificación de estado actual en cada solicitud protegida.
6. **Sin cambios de esquema.** No se agregan tablas ni columnas: Supabase no requiere una migración adicional por este paquete.

## Archivo y endpoint

| Funcionalidad | Interfaz | Backend |
|---|---|---|
| Login único | `frontend/src/app/login.ts` | `AuthController.java`, `ApiAuthController.java` |
| Redirección y panel | `frontend/src/app/app.ts`, `brand.js`, `gestion.js` | `/panel` y `/gestion-catalogo/acceso` |
| Celular y nombre del pedido | `checkout.ts`, `checkout.html` | `PedidoService.Solicitud` |
| Nombre en registro | `register.ts` | `ApiAuthController.Register` |
| Nombre en perfil | `gestion.js`, `gestion.html` | `PerfilApiController`, `PerfilService` |
| Patrones compartidos | `frontend/src/app/validaciones.ts` | `ValidacionCampos.java` |

## Pruebas manuales de aceptación

- En `/inicio` pulsar «Iniciar sesión»: debe abrir el formulario Angular. Abrir directamente `/login`: debe redirigir al **mismo formulario**, no mostrar otro diseño.
- Iniciar sesión como administrador desde `/login`: debe abrir `/panel`. Iniciar sesión como cliente desde el mismo acceso: debe ir a la carta.
- Como administrador, abrir la carta y mirar el encabezado: **Panel administrativo** debe aparecer sin desplazarse al pie. Desde `/inicio` y `/nosotros`, el enlace de cuenta debe permitir volver al panel.
- Cerrar sesión desde el panel: debe abrir el acceso Angular y mostrar confirmación de cierre.
- En un pedido intentar celular `12345678`, `9876543210`, `187654321`, letras: se deben rechazar. `987654321` debe ser válido.
- En nombre para retiro, registro y perfil intentar `Ana??` o `Luis 123`: no deben guardarse. `María-José O'Connor` debe ser válido.
- Suspender **una cuenta de prueba**. Con su contraseña correcta, el login debe mostrar el mensaje de suspensión; con contraseña incorrecta debe responder de forma genérica. Rehabilitarla y verificar login nuevamente.
- Confirmar un pedido, consultar «Mis pedidos» y comprobar que el administrador lo recibe; completar la entrega y revisar el estado del cliente.
- Verificar las respuestas HTTP 400 en campos inválidos, 401 por falta de JWT, 403 por roles, y respuesta de suspensión.

## Comprobación técnica antes de commit

Ejecutar en Windows desde la raíz del proyecto: `scripts\compilar-windows.cmd`. Se espera `BUILD SUCCESS` y cero fallos de pruebas. Para inspeccionar primero Angular: `cd frontend` y `npm run build -- --base-href /gestion-catalogo/ --output-path dist/package-build`.

**Nota:** esta entrega se ha revisado con análisis estático de código y comprobaciones de patrones; la compilación integrada y pruebas de la aplicación con base de datos deben ejecutarse en la laptop Windows. No declarar aprobado el paquete final hasta hacerlo.
