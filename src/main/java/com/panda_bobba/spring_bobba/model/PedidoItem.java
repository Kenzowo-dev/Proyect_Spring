package com.panda_bobba.spring_bobba.model;

import java.math.BigDecimal;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

/**
 * Copia de la bebida al momento de pedir. Si después cambia la ficha del producto,
 * el pedido conserva el nombre, la imagen, la personalización y el precio confirmados.
 */
@Embeddable
public class PedidoItem {
    @Column(name = "producto_id", nullable = false)
    private Long productoId;

    @Column(nullable = false, length = 100)
    private String nombre;

    @Column(nullable = false)
    private int cantidad;

    @Column(name = "precio_unitario", nullable = false, precision = 19, scale = 2)
    private BigDecimal precioUnitario;

    /** Clave estable de la personalización (por ejemplo GRANDE|50|POCO|PERLAS). Nula en pedidos anteriores. */
    @Column(length = 120)
    private String opciones;

    /** Texto legible de la personalización para el cliente y la barra. */
    @Column(length = 200)
    private String detalle;

    @Column(length = 255)
    private String imagen;

    protected PedidoItem() {}

    public PedidoItem(ProductoJPA producto, int cantidad, BigDecimal precioUnitario) {
        this(producto, cantidad, precioUnitario, null, null);
    }

    public PedidoItem(ProductoJPA producto, int cantidad, BigDecimal precioUnitario, String opciones, String detalle) {
        this.productoId = producto.getIdJPA();
        this.nombre = producto.getNameJPA();
        this.imagen = producto.getImageURLJPA();
        this.cantidad = cantidad;
        this.precioUnitario = precioUnitario;
        this.opciones = opciones;
        this.detalle = detalle;
    }

    public Long getProductoId() { return productoId; }
    public String getNombre() { return nombre; }
    public int getCantidad() { return cantidad; }
    public BigDecimal getPrecioUnitario() { return precioUnitario; }
    public String getOpciones() { return opciones; }
    public String getDetalle() { return detalle; }
    public String getImagen() { return imagen; }

    public BigDecimal subtotal() {
        return precioUnitario.multiply(BigDecimal.valueOf(cantidad));
    }
}
