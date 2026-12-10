package com.panda_bobba.spring_bobba.config;

import java.util.Locale;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/**
 * Ajuste para bases creadas con la versión anterior.
 *
 * Hibernate 6 crea un CHECK con los valores del enum cuando la columna usa @Enumerated, por ejemplo
 * check (estado in ('RECIBIDO','ENTREGADO','CANCELADO')). Con ddl-auto=update esa restricción no se
 * actualiza, y los estados nuevos (PREPARANDO, LISTO) fallarían al guardarse. Al arrancar se elimina
 * solo esa restricción; la columna sigue siendo NOT NULL y Java valida los valores con el enum.
 * Funciona igual en PostgreSQL y en H2 porque usa information_schema.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class EsquemaCompatibilidad implements ApplicationRunner {
    private static final Logger log = LoggerFactory.getLogger(EsquemaCompatibilidad.class);
    private final JdbcTemplate jdbc;

    public EsquemaCompatibilidad(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public void run(ApplicationArguments args) {
        try {
            var restricciones = jdbc.query("""
                select tc.constraint_name, cc.check_clause
                from information_schema.table_constraints tc
                join information_schema.check_constraints cc
                  on cc.constraint_name = tc.constraint_name and cc.constraint_schema = tc.constraint_schema
                where lower(tc.table_name) = 'pedidos' and tc.constraint_type = 'CHECK'
                """, (fila, i) -> new String[] {fila.getString(1), fila.getString(2)});
            for (var restriccion : restricciones) {
                var clausula = restriccion[1] == null ? "" : restriccion[1].toUpperCase(Locale.ROOT);
                if (clausula.contains("'RECIBIDO'") && !clausula.contains("'PREPARANDO'")) {
                    var nombre = restriccion[0].replace("\"", "\"\"");
                    jdbc.execute("alter table pedidos drop constraint \"" + nombre + "\"");
                    log.info("Se quitó la restricción {} de pedidos.estado para admitir los estados PREPARANDO y LISTO.", restriccion[0]);
                }
            }
        } catch (DataAccessException ex) {
            log.warn("No se pudo revisar las restricciones de la tabla pedidos: {}", ex.getMessage());
        }
    }
}
