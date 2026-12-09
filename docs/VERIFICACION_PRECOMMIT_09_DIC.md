# Panda Bobba — verificación final antes del commit

## Decisión arquitectónica

Se conserva arquitectura híbrida: Angular gestiona carta, carrito, registro, pedidos y CRUD de catálogo; Thymeleaf presenta Inicio, Nosotros, Mi cuenta y el panel operativo. Spring Boot expone API REST con validaciones, JWT y persistencia JPA. La rúbrica exige comprobar CRUD **desde Angular**, no que todas las páginas estén desarrolladas con Angular.

## Acceso al CRUD Angular

1. Entra a `/panel` con ADMIN y selecciona **Productos**.
2. Pulsa **Gestionar catálogo** → `/gestion-catalogo/productos`.
3. Crea un producto con **Nuevo producto** (POST `/api/productos`), lee la ficha (GET), edítalo (PUT) y elimínalo (DELETE). Observa F12 → Network → Fetch/XHR. Utiliza exclusivamente un producto de prueba.
4. Desde la gestión Angular, pulsa **Panel administrativo** en la cabecera para regresar.
5. Con USER, intenta POST `/api/productos` y comprueba HTTP 403. Sin JWT, GET `/api/productos` debe responder HTTP 401. Un cliente no debe ver acciones administrativas en la interfaz.

## Pruebas mínimas y puertas de aprobación

- `scripts\compilar-windows.cmd` debe terminar en **BUILD SUCCESS** sin pruebas fallidas (la suite Java tenía 20 casos antes de esta mejora; no omitir tests).
- Hacer login de cliente, añadir bebida, confirmar pedido y encontrarlo en **Mis pedidos** y en el panel del administrador. Confirmar cambio a ENTREGADO.
- Probar validaciones: nombre con signos no permitidos, celular peruano inválido, precio negativo y productos no disponibles. La API debe rechazar entradas inválidas aunque el HTML no lo haga.
- Guardar nombre de perfil y límite de bebida, detener servidor demo, reiniciar y comprobar persistencia local H2.
- Comprobar a 390 px y escritorio: menú, botones, formulario Angular, panel y Mi cuenta.
- En el servidor del compañero, **antes del despliegue**: respaldar Supabase y verificar las columnas `productos.stock_actual`, `productos.stock_minimo`, `users.nombre_completo`; confirmar conexión PostgreSQL, permisos, claves y URLs. La migración en `db/` es para revisión manual, no se ejecuta sola.
- Capturar evidencias de DevTools de GET/POST/PUT/DELETE con payload, status y response; ocultar contraseñas y Bearer tokens.

## Higiene de Git

- No incluir `.data/`, `target/`, `frontend/node_modules/`, `frontend/dist/`, `.env`, claves privadas, `.vscode/` ni secretos del compañero.
- Revisar primero `git status --short`, luego `git diff --check` y `git diff --stat`; confirmar que la rama es `feat/mejora-panel-final`.
- Si el ZIP completo se copió sobre el repositorio, inspeccionar especialmente los archivos marcados como modificados por diferencias LF/CRLF antes de `git add`.
- Evitar un `git push` a `main`; preparar PR de la rama de mejoras para que el responsable revise el despliegue.

## Limitaciones conocidas (no declarar como realizadas)

- Esta copia no incorpora un inventario de ingredientes o recetas; **Disponibilidad** es un cupo opcional de porciones por bebida.
- En producción los JWT RS256 se firman con claves creadas al inicio del proceso. Reiniciar el servidor invalida sesiones; para operación estable deben utilizarse claves persistentes y protegidas.
- Los tests del perfil `test` utilizan H2. No equivalen a verificar Supabase/PostgreSQL.
- El build de Angular valida TypeScript/plantillas; no hay una suite `npm test` propia en `package.json`.
- El HTML de `/panel` puede solicitarse sin token y la navegación se redirige en cliente; **la seguridad está en los endpoints `/api` protegidos en Spring Boot**.

## Evidencia de esta auditoría del código

- ZIP de partida: `PandaBobba_Final_Navegacion_Unificada_Completo.zip`. Integridad del archivo comprobada.
- **Comprobación estática realizada aquí:** 14 archivos `.ts` parseados, 0 errores sintácticos; JavaScript `brand.js`, `gestion.js`, `login-panel.js`, `package-demo.mjs` con `node --check` satisfactorio; 0 ID HTML duplicados detectados; 0 errores de parseo CSS en hojas propias; 12 referencias estáticas `/css`, `/js`, `/images` comprobadas, ninguna inexistente.
- Se agregaron un acceso al CRUD Angular desde el panel, retorno al panel desde Angular y una aserción en la prueba `pantallaDeGestionDisponible`.
- **No comprobado en este entorno:** Angular `ng build` completo, ejecución de la suite Maven y persistencia real con PostgreSQL. Las dependencias de npm y Maven no están disponibles aquí; la ejecución integral queda pendiente en Windows. La captura con navegador automatizado se bloqueó por restricciones de navegación local del entorno.
- **No confundir validaciones:** una comprobación de sintaxis no verifica reglas de negocio, servicios REST, UI Angular compilada ni autorización.
