# Panda Bobba - Separacion de roles (9 de diciembre de 2026)

## Criterio de negocio

Panda Bobba permite a un **cliente (ROLE_USER)** consultar la carta, agregar bebidas, enviar un pedido para recojo y consultar su propio historial. El **administrador (ROLE_ADMIN)** puede supervisar la carta y gestionar productos, precios, disponibilidad, usuarios y pedidos recibidos, pero **no crea pedidos desde su cuenta administrativa**.

## Defensa por capas

- `frontend/src/app/app.ts`: el menu de Angular solo muestra `Carrito` y `Mis pedidos` al visitante o cliente; ADMIN ve `Panel administrativo` y `Carta`.
- `frontend/src/app/detail.html`: en la carta, ADMIN ve una nota de supervision en vez de `Agregar al carrito`.
- `frontend/src/app/auth.ts` y `routes.ts`: ADMIN es redirigido desde las rutas `/carrito` y `/mis-pedidos` hacia `/carta`. Los visitantes aun pueden preparar el carrito e iniciar sesion al confirmar.
- `frontend/src/app/cart.ts`: controles adicionales impiden agregar y enviar pedidos cuando la cuenta tiene ROLE_ADMIN.
- `src/main/java/.../config/ApiSecurityConfig.java`: `POST /api/pedidos` y `GET /api/pedidos/mios` requieren ROLE_USER. `GET /api/pedidos` y `PATCH /api/pedidos/{id}` siguen requiriendo ROLE_ADMIN.
- `PedidoIntegrationTests.java`: comprueba que ADMIN recibe 403 al comprar, USER puede confirmar y consultar, y ADMIN puede listar y entregar pedidos.

**La proteccion real ocurre en Spring Security**; ocultar botones o redirigir rutas solo mejora la experiencia de usuario. No se agregaron tablas ni migraciones.

## Pruebas finales en Windows

1. En `PandaBobba_Final` ejecutar `scripts\compilar-windows.cmd`. Requiere `BUILD SUCCESS` sin fallos.
2. Ejecutar `scripts\iniciar-demo.cmd`.
3. Iniciar sesion como admin. Abrir `/gestion-catalogo/carta` y un detalle: ver la bebida, pero no el boton de compra, ni `Carrito` ni `Mis pedidos` en el menu.
4. Escribir `/gestion-catalogo/carrito` o `/gestion-catalogo/mis-pedidos` como admin: debe regresar a la carta.
5. En DevTools, confirmar que `POST /api/pedidos` con JWT admin responde 403 y `GET /api/pedidos` con JWT admin responde 200. No copiar ni compartir tokens.
6. Iniciar sesion como cliente; agregar una bebida, confirmar el pedido, verificar `/mis-pedidos` y comprobar que admin puede actualizar su estado.
7. Confirmar que el admin sigue accediendo al CRUD Angular desde `/gestion-catalogo/productos`.

## Integracion final

Mantener la arquitectura hibrida. No ejecutar cambios en Supabase para esta separacion de roles. Antes del despliegue, revisar la configuracion de claves JWT y las migraciones preexistentes; no incluir secretos, `.data`, `target` ni `node_modules` en Git.
