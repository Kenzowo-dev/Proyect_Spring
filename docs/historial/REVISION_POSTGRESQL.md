# Verificación de PostgreSQL / Supabase (solo para el responsable del despliegue)

En la nueva funcionalidad **Mis pedidos** y al permitir quitar el límite de porciones NO se agrega ninguna columna ni tabla nueva respecto de la última versión refinada. La relación pedido → usuario utiliza la columna `pedidos.usuario` ya existente y el límite opcional reutiliza `productos.stock_actual`/`stock_minimo`.

**Columnas que deben existir tras integrar la versión refinada:**
- `productos.stock_actual` INTEGER NULL
- `productos.stock_minimo` INTEGER NULL
- `users.nombre_completo` VARCHAR(100) NULL

Verificar primero en el SQL Editor (consulta de solo lectura):

```sql
SELECT table_name, column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_schema = 'public'
  AND ((table_name = 'productos' AND column_name IN ('stock_actual','stock_minimo'))
    OR (table_name = 'users' AND column_name = 'nombre_completo')
    OR (table_name = 'pedidos' AND column_name = 'usuario'))
ORDER BY table_name, column_name;
```

Si faltan columnas, consultar y revisar el archivo opcional `db/2026-12-09_compatibilidad.sql`. El script no borra datos y no se debe ejecutar sin respaldo y autorización del compañero. Recomendar migraciones versionadas (Flyway/Liquibase) para despliegue serio; Hibernate `ddl-auto=update` puede servir en desarrollo, no sustituye un control de cambios.

Para test funcional, registrar un pedido con cliente A, entrar con cliente B y verificar que `GET /api/pedidos/mios` devuelve **solo** pedidos de B. Reiniciar la aplicación y comprobar persistencia con la misma base. No compartir credenciales de Supabase.
