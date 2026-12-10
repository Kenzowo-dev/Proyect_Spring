package com.panda_bobba.spring_bobba.services.pagos;

import java.math.BigDecimal;
import java.security.SecureRandom;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.regex.Pattern;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

/**
 * Pasarela en modo de prueba: no mueve dinero. Responde como lo haría un proveedor real
 * según la tarjeta de prueba que se usó en el formulario (aprobada, rechazada o sin fondos).
 *
 * Formato del token que genera el SDK de prueba de Angular:
 * tok_test_{escenario}_{últimos 4 dígitos}_{aleatorio}
 */
@Component
@ConditionalOnProperty(name = "panda.pagos.proveedor", havingValue = "simulado", matchIfMissing = true)
public class PasarelaSimulada implements PasarelaPago {
    private static final Logger log = LoggerFactory.getLogger(PasarelaSimulada.class);
    private static final Pattern TOKEN = Pattern.compile(
        "tok_test_(visa|mastercard|amex|rechazada|fondos)_(\\d{4})_[a-z0-9]{8,32}");
    private static final String ALFABETO = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

    private final SecureRandom aleatorio = new SecureRandom();
    // Resultado por clave de idempotencia y token: un reintento del mismo intento recibe la misma
    // respuesta y no se cobra dos veces. Se guardan los últimos 1000 intentos.
    private final Map<String, Cobro> procesados = Collections.synchronizedMap(new LinkedHashMap<>(64, 0.75f, false) {
        @Override
        protected boolean removeEldestEntry(Map.Entry<String, Cobro> mayor) {
            return size() > 1000;
        }
    });

    @Override
    public Cobro cobrar(String token, BigDecimal monto, String descripcion, String claveIdempotencia) {
        var datos = TOKEN.matcher(token == null ? "" : token);
        if (!datos.matches()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                "No pudimos leer los datos de la tarjeta. Vuelve a ingresarlos.");
        }
        if (monto == null || monto.signum() <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "El monto a cobrar no es válido.");
        }
        return procesados.computeIfAbsent(claveIdempotencia + "|" + token, clave -> {
            var ultimos4 = datos.group(2);
            var cobro = switch (datos.group(1)) {
                case "rechazada" -> Cobro.rechazado("El banco rechazó la tarjeta. Prueba con otra tarjeta o paga al recoger.");
                case "fondos" -> Cobro.rechazado("La tarjeta no tiene saldo suficiente. Prueba con otra tarjeta o paga al recoger.");
                case "mastercard" -> Cobro.aprobado(referencia(), "MASTERCARD", ultimos4);
                case "amex" -> Cobro.aprobado(referencia(), "AMEX", ultimos4);
                default -> Cobro.aprobado(referencia(), "VISA", ultimos4);
            };
            log.info("Pago de prueba {} por S/ {} ({})", cobro.aprobado() ? "aprobado" : "rechazado", monto, descripcion);
            return cobro;
        });
    }

    @Override
    public void reembolsar(String referencia, BigDecimal monto) {
        log.info("Reembolso de prueba de S/ {} para la operación {}", monto, referencia);
    }

    private String referencia() {
        var texto = new StringBuilder("PB-");
        for (int i = 0; i < 10; i++) {
            texto.append(ALFABETO.charAt(aleatorio.nextInt(ALFABETO.length())));
        }
        return texto.toString();
    }
}
