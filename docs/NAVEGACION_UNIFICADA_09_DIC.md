# Panda Bobba — Navegación coherente entre carta y paneles

## Objetivo

La carta Angular, el panel «Mi cuenta» (Spring/Thymeleaf) y el panel administrativo comparten la misma identidad visual: tipografía Manrope, verde institucional, marca, pestañas claras, accesos de sesión y diseño adaptativo. Se conservan los dos motores de presentación existentes para evitar reimplementar procesos que ya funcionan.

## Qué se modificó

- `frontend/src/app/app.ts`: menú de cliente en el mismo orden que Mi cuenta (Mi cuenta, Carta, Carrito, Mis pedidos, Mi perfil); el administrador tiene enlace visible «Panel administrativo» desde la carta; muestra etiqueta de rol y subtítulo de marca.
- `frontend/src/styles.css`: cabecera y contenedor visual compatibles con paneles, ajustes responsive (390/768/1440 px).
- `src/main/resources/templates/gestion.html`: acceso «Ver carta» a mano en la cabecera del administrador; carga CSS coherente.
- `src/main/resources/static/js/gestion.js`: presenta «Ver carta» solo a administradores; las autorizaciones siguen estando en el backend.
- `src/main/resources/static/css/navegacion-unificada.css`: aplica el mismo aspecto de cabecera, botones y navegación al panel.

## Pruebas de aceptación recomendadas

1. Inicia como cliente: abre `http://localhost:8080/mi-cuenta`; deben aparecer «Mi cuenta», «Carta», «Carrito», «Mis pedidos» y «Mi perfil». La carta debe conservar ese menú y el enlace de perfil debe llevar a `/mi-cuenta#perfil`.
2. Inicia como administrador: abre `/panel`; arriba debe aparecer «Ver carta». Haz clic; en la carta deberá estar visible «Panel administrativo» para regresar sin bajar al pie.
3. Abre Inicio o Nosotros como ADMIN: el enlace de la cuenta debe llevar al panel; como cliente, a Mi cuenta.
4. Prueba con DevTools los tamaños 390, 768 y 1440 px: sin botones cortados ni desplazamiento horizontal de toda la página. En panel admin con muchos módulos se permite desplazamiento horizontal *de las pestañas*.
5. Verifica el flujo de pedidos completo (cliente y administrador), la actualización del perfil y el cierre de sesión.
6. Ejecuta `scripts\compilar-windows.cmd`: requiere `BUILD SUCCESS` y **cero** pruebas fallidas.

## Seguridad y base de datos

Esta actualización solo toca enlaces y estilos de interfaz. No altera API REST, roles JWT, entidades, relaciones, tablas ni migraciones SQL. Los endpoints administrativos siguen exigiendo `ROLE_ADMIN` en Spring Boot.

## Nota de alcance

La diferencia de motores permanece (Angular y Thymeleaf), pero sus cabeceras y navegación se uniformizan visualmente. Si se quisiera eliminar completamente esa diferencia técnica, haría falta migrar el panel de cuenta a Angular, proyecto distinto y con una regresión más amplia.
