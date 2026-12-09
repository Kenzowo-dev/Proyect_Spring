# Panda Bobba — auditoría funcional y decisiones de alcance

**Base revisada:** `PandaBobba_Proyecto_Refinado_Profesional.zip` (evolución del commit `34981b6`).
**Fecha:** 8 de diciembre de 2026. **Entrega docente:** jueves 10 de diciembre de 2026.

## Criterio de negocio

Panda Bobba vende bebidas que se preparan al recibir el pedido. No debemos mostrar como “inventario de bebidas preparadas” los cupos de producción. El panel se denomina **Disponibilidad de bebidas** y permite administrar un **límite opcional de porciones** para bebidas temporalmente restringidas. `stock_actual` conserva unidades pendientes de aceptar; `stock_minimo` es un umbral de aviso. `NULL` indica que no se configuró un límite, no que exista inventario físico ilimitado. No hay control de recetas ni ingredientes.

El pedido para recojo se confirma con un identificador, total y productos. El cobro se realiza presencialmente. **Mis pedidos** ahora consulta el servidor mediante `/api/pedidos/mios`, usando el JWT para filtrar exclusivamente por propietario. Un cliente que vuelve al sitio puede consultar el estado RECIBIDO, ENTREGADO o CANCELADO. No inventar estados de preparación sin flujo real del equipo.

## Nuevas operaciones que deben probarse

| Operación | Cuenta | Esperado |
|---|---|---|
| GET /api/pedidos/mios sin JWT | pública | 401 |
| GET /api/pedidos/mios con cliente A | A | 200, solo pedidos de A |
| GET /api/pedidos/mios con cliente B | B | 200, sin pedidos de A |
| PATCH /api/admin/inventario/{id} con `{"stockActual":3,"stockMinimo":1}` | ADMIN | 200, cupo de 3 |
| PATCH /api/admin/inventario/{id} con `{"sinLimite":true}` | ADMIN | 200, ambos campos a NULL |
| PATCH /api/admin/inventario/{id} con campos incompletos | ADMIN | 400 |
| GET /gestion-catalogo/mis-pedidos recarga directa | navegador con sesión | carga Angular |
| POST pedido | cliente | 201, persiste con su dueño y se lista en Mis pedidos |

## Estado de la rúbrica

- Integración: comprobar Angular → REST → JPA → base H2 local y PostgreSQL en el entorno del compañero.
- CRUD: mostrar GET/POST/PUT/DELETE; validaciones en Angular y backend.
- Seguridad: 401 sin token, 403 con rol equivocado; distinguir guard/interceptor de autorización backend.
- DevTools: F12 → Network; Payload, Response, Headers sin exponer JWT completo.
- Informe: agregar nuevo alcance del cliente, disponibilidad opcional, pruebas de privacidad y capturas actuales.

## Decisiones para no ampliar innecesariamente el proyecto

- No crear insumos, recetas, proveedores, facturación ni pasarela de pagos antes de la entrega: requerirían otro modelo de datos y controles.
- No inventar horarios de recojo ni tiempos garantizados; se muestra el número de pedido y el pago en tienda.
- No modificar bases de Supabase desde esta copia. El encargado de la infraestructura debe verificar columnas y backups antes de desplegar.
- `Usuario.nombreCompleto` puede estar vacío en cuentas antiguas; el perfil permite completarlo.

## Revisión de despliegue del miércoles

1. Revisar `docs/REVISION_POSTGRESQL.md` y confirmar columnas. No se ejecutan migraciones automáticamente desde este documento.
2. Configurar secretos de base de datos y credenciales de arranque fuera del código.
3. Ejecutar las pruebas en Windows y probar una cuenta de cliente nueva distinta de ADMIN.
4. Verificar que `/gestion-catalogo/mis-pedidos` funcione al entrar directamente y al recargar.
5. Revisar rutas `/productos`, `/panel`, `/api/pedidos/mios` y actualización del catálogo desde otra sesión.
6. Tomar capturas DevTools antes de la exposición; ocultar bearer token, contraseñas y datos personales.

## Referencias de prácticas comparadas

- Starbucks Perú: https://www.starbucks.pe/empresa/politicas/terminos-y-condiciones-canales
- Lightspeed Restaurant, disponibilidad: https://o-series-support.lightspeedhq.com/hc/en-us/articles/31329314792987-Setting-up-Product-Availability-on-the-POS
- Square, recetas e ingredientes: https://squareup.com/help/us/en/article/8629-beta-track-ingredient-costs-with-square-recipes
- W3C WCAG, errores y campos: https://www.w3.org/TR/WCAG22/#input-assistance
