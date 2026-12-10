package com.panda_bobba.spring_bobba.model;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import com.panda_bobba.spring_bobba.model.conversion.EstadoPedidoTexto;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.Convert;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Embedded;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OrderColumn;
import jakarta.persistence.Table;

@Entity
@Table(name = "pedidos")
public class Pedido {
    /**
     * Etapas del pedido en tienda. Mientras está en curso el personal puede moverlo entre
     * RECIBIDO, PREPARANDO y LISTO; ENTREGADO y CANCELADO son finales.
     */
    public enum Estado {
        RECIBIDO, PREPARANDO, LISTO, ENTREGADO, CANCELADO;

        public boolean esFinal() {
            return this == ENTREGADO || this == CANCELADO;
        }
    }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "solicitud_id", nullable = false, unique = true)
    private UUID solicitudId;

    // Los pedidos anteriores al registro de cuentas siguen disponibles con usuario nulo.
    @Column(length = 50, updatable = false)
    private String usuario;

    @Column(nullable = false, length = 100)
    private String nombre;

    @Column(nullable = false, length = 25)
    private String telefono;

    @Column(nullable = false, precision = 23, scale = 2)
    private BigDecimal total;

    // Texto con conversor: los valores nuevos no chocan con un CHECK generado para el enum.
    @Convert(converter = EstadoPedidoTexto.class)
    @Column(nullable = false, length = 12)
    private Estado estado;

    @Column(name = "creado_en", nullable = false)
    private Instant creadoEn;

    @Column(name = "actualizado_en")
    private Instant actualizadoEn;

    @Column(length = 200)
    private String notas;

    /** Hora elegida para recoger. Nulo significa "lo antes posible". */
    @Column(name = "recojo_programado")
    private Instant recojoProgramado;

    // Nulo en pedidos creados antes de la pasarela: se pagaban en tienda.
    @Embedded
    private Pago pago;

    @ElementCollection
    @CollectionTable(name = "pedido_items", joinColumns = @JoinColumn(name = "pedido_id"))
    @OrderColumn(name = "posicion")
    private List<PedidoItem> items = new ArrayList<>();

    protected Pedido() {}

    /** Constructor de pedidos sin pasarela (se conserva para datos y pruebas anteriores). */
    public Pedido(UUID solicitudId, String usuario, String nombre, String telefono, List<PedidoItem> items) {
        this(solicitudId, usuario, nombre, telefono, items, null, null, null);
    }

    public Pedido(UUID solicitudId, String usuario, String nombre, String telefono, List<PedidoItem> items,
                  String notas, Instant recojoProgramado, Pago pago) {
        this.solicitudId = solicitudId;
        this.usuario = usuario;
        this.nombre = nombre;
        this.telefono = telefono;
        this.total = items.stream().map(PedidoItem::subtotal).reduce(BigDecimal.ZERO, BigDecimal::add);
        this.estado = Estado.RECIBIDO;
        this.creadoEn = Instant.now();
        this.actualizadoEn = this.creadoEn;
        this.notas = notas;
        this.recojoProgramado = recojoProgramado;
        this.pago = pago;
        this.items.addAll(items);
    }

    public Long getId() { return id; }
    public UUID getSolicitudId() { return solicitudId; }
    public String getUsuario() { return usuario; }
    public String getNombre() { return nombre; }
    public String getTelefono() { return telefono; }
    public BigDecimal getTotal() { return total; }
    public Estado getEstado() { return estado; }
    public Instant getCreadoEn() { return creadoEn; }
    public Instant getActualizadoEn() { return actualizadoEn; }
    public String getNotas() { return notas; }
    public Instant getRecojoProgramado() { return recojoProgramado; }
    public Pago getPago() { return pago; }
    public List<PedidoItem> getItems() { return List.copyOf(items); }

    public Pago.Metodo getMetodoPago() {
        return pago == null || pago.getMetodo() == null ? Pago.Metodo.TIENDA : pago.getMetodo();
    }

    public void cambiarEstado(Estado nuevo) {
        this.estado = nuevo;
        this.actualizadoEn = Instant.now();
        if (pago == null) {
            // Pedido anterior a la pasarela: se registra como pago en caja para conservar el historial.
            pago = Pago.enTienda();
        }
        if (nuevo == Estado.ENTREGADO) {
            pago.registrarCobroEnTienda();
        } else if (nuevo == Estado.CANCELADO) {
            pago.revertir();
        }
    }
}
