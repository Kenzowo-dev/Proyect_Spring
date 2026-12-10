package com.panda_bobba.spring_bobba.model;

import java.time.Instant;

import com.panda_bobba.spring_bobba.model.conversion.EstadoPagoTexto;
import com.panda_bobba.spring_bobba.model.conversion.MetodoPagoTexto;
import jakarta.persistence.Column;
import jakarta.persistence.Convert;
import jakarta.persistence.Embeddable;

/**
 * Pago de un pedido. Nunca se guarda el número completo de la tarjeta ni el CVV:
 * solo la marca, los últimos cuatro dígitos y la referencia que devuelve la pasarela.
 */
@Embeddable
public class Pago {
    public enum Metodo { TARJETA, TIENDA }

    public enum Estado { PENDIENTE, PAGADO, REEMBOLSADO, ANULADO }

    @Convert(converter = MetodoPagoTexto.class)
    @Column(name = "pago_metodo", length = 12)
    private Metodo metodo;

    @Convert(converter = EstadoPagoTexto.class)
    @Column(name = "pago_estado", length = 12)
    private Estado estado;

    @Column(name = "pago_referencia", length = 40)
    private String referencia;

    @Column(name = "pago_marca", length = 20)
    private String marca;

    @Column(name = "pago_ultimos4", length = 4)
    private String ultimos4;

    @Column(name = "pago_actualizado_en")
    private Instant actualizadoEn;

    protected Pago() {}

    private Pago(Metodo metodo, Estado estado, String referencia, String marca, String ultimos4) {
        this.metodo = metodo;
        this.estado = estado;
        this.referencia = referencia;
        this.marca = marca;
        this.ultimos4 = ultimos4;
        this.actualizadoEn = Instant.now();
    }

    public static Pago enTienda() {
        return new Pago(Metodo.TIENDA, Estado.PENDIENTE, null, null, null);
    }

    public static Pago conTarjeta(String referencia, String marca, String ultimos4) {
        return new Pago(Metodo.TARJETA, Estado.PAGADO, referencia, marca, ultimos4);
    }

    /** El cliente pagó en caja al recoger su pedido. */
    public void registrarCobroEnTienda() {
        if (metodo == Metodo.TIENDA && estado == Estado.PENDIENTE) {
            cambiar(Estado.PAGADO);
        }
    }

    /** Al cancelar: lo pagado con tarjeta se devuelve y lo pendiente en caja se anula. */
    public void revertir() {
        if (estado == Estado.PAGADO && metodo == Metodo.TARJETA) {
            cambiar(Estado.REEMBOLSADO);
        } else if (estado == Estado.PENDIENTE) {
            cambiar(Estado.ANULADO);
        }
    }

    private void cambiar(Estado nuevo) {
        this.estado = nuevo;
        this.actualizadoEn = Instant.now();
    }

    public Metodo getMetodo() { return metodo; }
    public Estado getEstado() { return estado; }
    public String getReferencia() { return referencia; }
    public String getMarca() { return marca; }
    public String getUltimos4() { return ultimos4; }
    public Instant getActualizadoEn() { return actualizadoEn; }
}
