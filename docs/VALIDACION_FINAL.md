# Validación final - Panda Bobba (base 34981b6)

**Estado del paquete:** la versión refinada anterior tuvo 16 pruebas aprobadas en Windows según el registro del equipo. Las mejoras del 8 de diciembre (Mis pedidos y cupos opcionales) requieren una nueva ejecución; no han sido comprobadas aún con Maven/Angular en este entorno.

## Criterios de la rúbrica y demostraciones

| Criterio (4 puntos) | Comprobación desde el navegador / API |
| --- | --- |
| Angular + Spring Boot + base de datos | Abrir `/productos` y `/gestion-catalogo/productos` desde un mismo JAR; crear una ficha, reiniciar con la misma H2 en disco y volver a verla. |
| CRUD, formularios y validación | Usar el editor Angular con POST, GET, PUT y DELETE; probar precio negativo (400) y nombre vacío (no permite enviar). |
| Seguridad JWT y roles | Hacer login; confirmar `Authorization: Bearer` en Network sin mostrar el token completo; `401` sin token, `403` de USER al intentar POST; guard Angular para rutas administrativas. |
| DevTools / despliegue | F12 > Network > Fetch/XHR, revisar **Payload, Response, Headers, Status** de POST/GET/PUT/DELETE. Probar en JAR demo o en dominio de despliegue validado. |
| Informe y sustentación | Actualizar el informe anterior: el inventario, cuentas y perfil son ampliaciones; presentar evidencias nuevas, versiones de tecnologías, pruebas reales y aclarar H2 local vs PostgreSQL publicado. |

## Antes del despliegue

1. Trabajar en `feat/mejora-panel-final`, no subir directamente a `main`; revisar el diff y abrir un pull request.
2. Ejecutar `scripts\compilar-windows.cmd` desde CMD con JDK 17+, Node 24 y Maven 3.9; exigir `BUILD SUCCESS`.
3. Ejecutar `scripts\iniciar-demo.cmd`, iniciar como `admin`/`admin12345678` SOLO en local, abrir `/panel` y revisar cada pestaña.
4. En Disponibilidad, registrar un cupo de 2 y un aviso de 1 para una bebida especial. Intentar pedir 3 unidades: 409. Pedir 2: queda 0; cancelar: vuelve a 2. Quitar el cupo: comprobar que los dos campos queden NULL. Reiniciar y verificar persistencia.
5. En Mis pedidos, crear una orden con cliente A, verificar que sigue visible tras volver a entrar. Ingresar con cliente B y comprobar que no aparece el pedido de A (sin filtrar por ID en el cliente).
6. En Usuarios, crear cliente desde el registro público; verificar que USER recibe 403 en `/api/admin/usuarios`. Suspender la cuenta y comprobar que un JWT emitido anteriormente recibe 401. No usar cuentas reales como pruebas.
7. En Mi perfil, cambiar la contraseña de un usuario de prueba e iniciar sesión con la nueva. La clave anterior debe fallar.
8. Confirmar que una nueva entrega afecta únicamente el código previsto; respaldar PostgreSQL antes de aplicar `ddl-auto=update` y revisar claves y contraseñas de producción.
9. Repetir todas las capturas de la rúbrica (sin credenciales ni JWT completo) y ajustar el informe, PPT y link del repositorio al commit entregado.

## Limitaciones conocidas y decisiones

- Los productos con `stock_actual IS NULL` no tienen un cupo numérico configurado (sin inventar ingredientes o bebidas ya preparadas). ADMIN puede fijar o quitar el límite cuando lo necesite.
- Solo ADMIN puede cambiar stock y habilitar/suspender cuentas; nadie puede desactivar su propia cuenta en el panel. No se implementa una pantalla para otorgar roles ADMIN desde la UI, por seguridad y porque no lo pide la rúbrica.
- El cambio de contraseña exige contraseña actual, nueva de al menos 12 caracteres y confirmación en la interfaz; la API valida de forma independiente. Un cambio no revoca otros JWT anteriores hasta su expiración de 30 minutos; requiere un mecanismo adicional si el sistema se usa públicamente a escala.
- No se implementaron pagos online, movimientos contables de inventario, auditoría de roles ni reportes de ingresos. No afirmar que existen.
- La versión online necesita revisión independiente de Docker, PostgreSQL, URL pública y servicios; el ZIP no permite verificar el hosting.
- La suite nueva verifica inventario/stock, rol ADMIN/USER, desactivación de cuentas, autenticación y cambio de contraseña, pero las pruebas no se ejecutaron dentro de este entorno.
