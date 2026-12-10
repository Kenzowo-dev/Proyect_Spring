package com.panda_bobba.spring_bobba.services.pagos;

import java.math.BigDecimal;

/**
 * Contrato con el proveedor de pagos. El navegador nunca envía la tarjeta al backend:
 * el SDK del proveedor la convierte en un token de un solo uso y aquí solo se usa ese token.
 * Para pasar a producción basta otra implementación (Culqi, Mercado Pago, Izipay, etc.)
 * activada con la propiedad panda.pagos.proveedor.
 */
public interface PasarelaPago {

    /**
     * Cobra el monto indicado. La clave de idempotencia evita un segundo cargo
     * si el mismo pedido llega dos veces (doble clic, reintento por red lenta).
     */
    Cobro cobrar(String token, BigDecimal monto, String descripcion, String claveIdempotencia);

    /** Devuelve un cobro aprobado cuando se cancela el pedido. */
    void reembolsar(String referencia, BigDecimal monto);

    record Cobro(boolean aprobado, String referencia, String marca, String ultimos4, String mensaje) {
        public static Cobro aprobado(String referencia, String marca, String ultimos4) {
            return new Cobro(true, referencia, marca, ultimos4, null);
        }

        public static Cobro rechazado(String mensaje) {
            return new Cobro(false, null, null, null, mensaje);
        }
    }
}
