package com.panda_bobba.spring_bobba.services;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

import com.panda_bobba.spring_bobba.model.Pago;
import com.panda_bobba.spring_bobba.model.Pedido;
import com.panda_bobba.spring_bobba.model.Pedido.Estado;
import com.panda_bobba.spring_bobba.model.PedidoItem;
import com.panda_bobba.spring_bobba.model.ProductoJPA;
import com.panda_bobba.spring_bobba.repositories.PedidoRepository;
import com.panda_bobba.spring_bobba.repositories.ProductoRepository;
import com.panda_bobba.spring_bobba.services.pagos.PasarelaPago;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.server.ResponseStatusException;

@Service
public class PedidoService {
    private static final Duration ANTICIPACION_MINIMA = Duration.ofMinutes(10);
    private static final Duration ANTICIPACION_MAXIMA = Duration.ofHours(24);

    private final PedidoRepository pedidos;
    private final ProductoRepository productos;
    private final PasarelaPago pasarela;
    private final TransactionTemplate transaccion;

    public PedidoService(PedidoRepository pedidos, ProductoRepository productos, PasarelaPago pasarela,
                         PlatformTransactionManager gestor) {
        this.pedidos = pedidos;
        this.productos = productos;
        this.pasarela = pasarela;
        this.transaccion = new TransactionTemplate(gestor);
    }

    public record Solicitud(
        @NotNull UUID solicitudId,
        @NotBlank(message = "Ingresa el nombre de quien recogerá el pedido")
        @Size(min = 2, max = 100, message = "Usa entre 2 y 100 caracteres")
        @Pattern(regexp = ValidacionCampos.NOMBRE_PERSONA,
            message = "Usa letras y espacios; también se admiten tildes, guiones y apóstrofes") String nombre,
        @NotBlank(message = "Ingresa tu celular de contacto")
        @Pattern(regexp = ValidacionCampos.CELULAR_PERU,
            message = "Ingresa un celular peruano de 9 dígitos que empiece con 9") String telefono,
        @NotEmpty(message = "Agrega productos a tu pedido")
        @Size(max = 50, message = "Puedes pedir hasta 50 productos distintos") List<@NotNull @Valid Seleccion> items,
        @Size(max = 200, message = "Usa como máximo 200 caracteres") String notas,
        Instant recojo,
        @Valid DatosPago pago
    ) {
        /** Forma anterior de la solicitud: pago en tienda y recojo lo antes posible. */
        public Solicitud(UUID solicitudId, String nombre, String telefono, List<Seleccion> items) {
            this(solicitudId, nombre, telefono, items, null, null, null);
        }
    }

    public record Seleccion(
        @NotNull @Positive Long productoId,
        @NotNull @Min(1) @Max(99) Integer cantidad,
        @NotNull @PositiveOrZero @Digits(integer = 17, fraction = 2) BigDecimal precioUnitario,
        @Valid Personalizacion personalizacion
    ) {
        public Seleccion(Long productoId, Integer cantidad, BigDecimal precioUnitario) {
            this(productoId, cantidad, precioUnitario, null);
        }
    }

    public record DatosPago(
        @NotNull(message = "Elige cómo vas a pagar") Pago.Metodo metodo,
        @Size(max = 80, message = "Los datos de la tarjeta no son válidos") String token
    ) {}

    public record CambioEstado(@NotNull(message = "Indica el nuevo estado del pedido") Estado estado) {}

    public record VistaItem(Long productoId, String nombre, int cantidad, BigDecimal precioUnitario, BigDecimal subtotal,
                            String detalle, String imagen, Personalizacion personalizacion) {
        static VistaItem de(PedidoItem item) {
            return new VistaItem(item.getProductoId(), item.getNombre(), item.getCantidad(), item.getPrecioUnitario(),
                item.subtotal(), item.getDetalle(), item.getImagen(), Personalizacion.desdeClave(item.getOpciones()));
        }
    }

    public record VistaPago(Pago.Metodo metodo, Pago.Estado estado, String referencia, String marca, String ultimos4) {
        static VistaPago de(Pedido pedido) {
            var pago = pedido.getPago();
            if (pago == null || pago.getMetodo() == null) {
                // Pedido anterior a la pasarela: siempre se pagaba en caja.
                var estado = switch (pedido.getEstado()) {
                    case ENTREGADO -> Pago.Estado.PAGADO;
                    case CANCELADO -> Pago.Estado.ANULADO;
                    default -> Pago.Estado.PENDIENTE;
                };
                return new VistaPago(Pago.Metodo.TIENDA, estado, null, null, null);
            }
            return new VistaPago(pago.getMetodo(), pago.getEstado(), pago.getReferencia(), pago.getMarca(), pago.getUltimos4());
        }
    }

    public record Vista(Long id, String codigo, String usuario, String nombre, String telefono, BigDecimal total,
                        Estado estado, Instant creadoEn, Instant actualizadoEn, String notas, Instant recojo,
                        VistaPago pago, List<VistaItem> items) {
        static Vista de(Pedido pedido) {
            return new Vista(pedido.getId(), PedidoService.codigo(pedido.getId()), pedido.getUsuario(), pedido.getNombre(),
                pedido.getTelefono(), pedido.getTotal(), pedido.getEstado(), pedido.getCreadoEn(),
                pedido.getActualizadoEn() == null ? pedido.getCreadoEn() : pedido.getActualizadoEn(),
                pedido.getNotas(), pedido.getRecojoProgramado(), VistaPago.de(pedido),
                pedido.getItems().stream().map(VistaItem::de).toList());
        }
    }

    public record Resultado(Vista pedido, boolean nuevo) {}

    /** Código corto que se dice en caja: PB-0042. */
    public static String codigo(Long id) {
        return id == null ? null : "PB-" + String.format("%04d", id);
    }

    public Resultado crear(String usuario, Solicitud solicitud) {
        var pago = solicitud.pago() == null ? new DatosPago(Pago.Metodo.TIENDA, null) : solicitud.pago();
        if (pago.metodo() == Pago.Metodo.TARJETA && (pago.token() == null || pago.token().isBlank())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Ingresa los datos de tu tarjeta para pagar en línea.");
        }
        try {
            return transaccion.execute(status -> pedidos.findBySolicitudId(solicitud.solicitudId())
                .map(pedido -> verificarReintento(pedido, usuario, solicitud, pago))
                .orElseGet(() -> guardar(usuario, solicitud, pago)));
        } catch (DataIntegrityViolationException exception) {
            // Una segunda solicitud con el mismo identificador puede llegar antes de que termine la primera.
            return pedidos.findBySolicitudId(solicitud.solicitudId())
                .map(pedido -> verificarReintento(pedido, usuario, solicitud, pago))
                .orElseThrow(() -> exception);
        }
    }

    private Resultado guardar(String usuario, Solicitud solicitud, DatosPago pago) {
        validarRecojo(solicitud.recojo());
        var ids = solicitud.items().stream().map(Seleccion::productoId).distinct().toList();
        var catalogo = productos.bloquearParaPedido(ids).stream()
            .collect(Collectors.toMap(ProductoJPA::getIdJPA, Function.identity()));

        var lineas = new HashSet<String>();
        var items = new ArrayList<PedidoItem>();
        var unidades = new LinkedHashMap<Long, Integer>();
        for (var seleccion : solicitud.items()) {
            var producto = catalogo.get(seleccion.productoId());
            if (producto == null) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Una bebida de tu pedido ya no está disponible. Revisa tu carrito.");
            }
            var personalizacion = seleccion.personalizacion() == null ? null
                : seleccion.personalizacion().normalizada(producto.esCaliente());
            var opciones = personalizacion == null ? null : personalizacion.clave();
            if (!lineas.add(producto.getIdJPA() + "#" + opciones)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Agrupa en una sola línea las bebidas que tienen la misma personalización.");
            }
            var precio = producto.getPrecioMoneda()
                .add(personalizacion == null ? BigDecimal.ZERO : personalizacion.recargo());
            if (precio.compareTo(seleccion.precioUnitario()) != 0) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "El precio de " + producto.getNameJPA() + " cambió. Revisa tu carrito.");
            }
            items.add(new PedidoItem(producto, seleccion.cantidad(), precio, opciones,
                personalizacion == null ? null : personalizacion.detalle()));
            unidades.merge(producto.getIdJPA(), seleccion.cantidad(), Integer::sum);
        }

        // Se descuenta en la misma transacción que crea el pedido; cualquier excepción revierte todo.
        unidades.forEach((id, cantidad) -> {
            var producto = catalogo.get(id);
            if (producto.getStockActual() != null) {
                if (producto.getStockActual() < cantidad) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "Ya no quedan suficientes porciones de " + producto.getNameJPA() + ". Actualiza tu carrito.");
                }
                producto.setStockActual(producto.getStockActual() - cantidad);
            }
        });

        var total = items.stream().map(PedidoItem::subtotal).reduce(BigDecimal.ZERO, BigDecimal::add);
        // El cobro va al final: si algo falla antes, no se llega a cobrar. Si la tarjeta se rechaza,
        // la excepción revierte el pedido y las porciones descontadas.
        var registroPago = pago.metodo() == Pago.Metodo.TARJETA
            ? cobrar(pago.token(), total, solicitud.solicitudId())
            : Pago.enTienda();
        var pedido = new Pedido(solicitud.solicitudId(), usuario, solicitud.nombre().strip(),
            solicitud.telefono().strip(), items, limpiarNotas(solicitud.notas()), solicitud.recojo(), registroPago);
        return new Resultado(Vista.de(pedidos.saveAndFlush(pedido)), true);
    }

    private Pago cobrar(String token, BigDecimal total, UUID solicitudId) {
        var cobro = pasarela.cobrar(token, total, "Pedido Panda Bobba", solicitudId.toString());
        if (!cobro.aprobado()) {
            throw new ResponseStatusException(HttpStatus.PAYMENT_REQUIRED, cobro.mensaje());
        }
        return Pago.conTarjeta(cobro.referencia(), cobro.marca(), cobro.ultimos4());
    }

    private void validarRecojo(Instant recojo) {
        if (recojo == null) return;
        var ahora = Instant.now();
        if (recojo.isBefore(ahora.plus(ANTICIPACION_MINIMA)) || recojo.isAfter(ahora.plus(ANTICIPACION_MAXIMA))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                "Elige una hora de recojo con al menos 10 minutos de anticipación y dentro de las próximas 24 horas.");
        }
    }

    private static String limpiarNotas(String notas) {
        if (notas == null) return null;
        var texto = notas.strip();
        return texto.isEmpty() ? null : texto;
    }

    private Resultado verificarReintento(Pedido pedido, String usuario, Solicitud solicitud, DatosPago pago) {
        if (!usuario.equals(pedido.getUsuario())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Este identificador de pedido ya está en uso.");
        }
        if (!pedido.getNombre().equals(solicitud.nombre().strip())
                || !pedido.getTelefono().equals(solicitud.telefono().strip())
                || pedido.getMetodoPago() != pago.metodo()
                || !mismasLineas(pedido.getItems(), solicitud.items())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Este intento ya registró un pedido con otros datos.");
        }
        return new Resultado(Vista.de(pedido), false);
    }

    private static boolean mismasLineas(List<PedidoItem> guardadas, List<Seleccion> recibidas) {
        if (guardadas.size() != recibidas.size()) return false;
        var pendientes = new ArrayList<>(recibidas);
        for (var item : guardadas) {
            var coincidencia = pendientes.stream().filter(seleccion -> coincide(item, seleccion)).findFirst();
            if (coincidencia.isEmpty()) return false;
            pendientes.remove(coincidencia.get());
        }
        return true;
    }

    private static boolean coincide(PedidoItem item, Seleccion seleccion) {
        if (!item.getProductoId().equals(seleccion.productoId()) || item.getCantidad() != seleccion.cantidad()
                || item.getPrecioUnitario().compareTo(seleccion.precioUnitario()) != 0) {
            return false;
        }
        var recibida = seleccion.personalizacion();
        if (item.getOpciones() == null || recibida == null) {
            return item.getOpciones() == null && recibida == null;
        }
        // En bebidas calientes el hielo se descarta al guardar, así que también se ignora al comparar.
        var sinHielo = new Personalizacion(recibida.tamano(), recibida.azucar(), null, recibida.extras());
        return item.getOpciones().equals(recibida.clave()) || item.getOpciones().equals(sinHielo.clave());
    }

    @Transactional(readOnly = true)
    public List<Vista> listar() {
        return pedidos.findAllByOrderByCreadoEnDescIdDesc().stream().map(Vista::de).toList();
    }

    /** Solo se muestran pedidos asociados al usuario autenticado, nunca por un nombre recibido del cliente. */
    @Transactional(readOnly = true)
    public List<Vista> listarDeUsuario(String username) {
        return pedidos.findAllByUsuarioOrderByCreadoEnDescIdDesc(username).stream().map(Vista::de).toList();
    }

    /** El cliente solo ve sus pedidos; para pedidos ajenos responde 404 y no confirma que existan. */
    @Transactional(readOnly = true)
    public Vista obtener(Long id, String usuario, boolean administrador) {
        return pedidos.findWithItemsById(id)
            .filter(pedido -> administrador || Objects.equals(usuario, pedido.getUsuario()))
            .map(Vista::de)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "No encontramos ese pedido en tu cuenta."));
    }

    @Transactional
    public Vista actualizarEstado(Long id, Estado estado) {
        var pedido = pedidos.findOneById(id)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "El pedido no existe."));
        if (pedido.getEstado() == estado) {
            return Vista.de(pedido);
        }
        if (pedido.getEstado().esFinal()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "El pedido ya fue entregado o cancelado.");
        }
        aplicar(pedido, estado);
        return Vista.de(pedido);
    }

    /** El cliente puede cancelar mientras nadie empezó a preparar su pedido. */
    @Transactional
    public Vista cancelarPorCliente(Long id, String usuario) {
        var pedido = pedidos.findOneById(id)
            .filter(encontrado -> Objects.equals(usuario, encontrado.getUsuario()))
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "No encontramos ese pedido en tu cuenta."));
        if (pedido.getEstado() == Estado.CANCELADO) {
            return Vista.de(pedido);
        }
        if (pedido.getEstado() != Estado.RECIBIDO) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                "Ya empezamos a preparar tu pedido y no se puede cancelar desde la web. Si necesitas ayuda, avisa en caja.");
        }
        aplicar(pedido, Estado.CANCELADO);
        return Vista.de(pedido);
    }

    private void aplicar(Pedido pedido, Estado estado) {
        if (estado == Estado.CANCELADO) {
            reponerPorciones(pedido);
            var pago = pedido.getPago();
            if (pago != null && pago.getMetodo() == Pago.Metodo.TARJETA && pago.getEstado() == Pago.Estado.PAGADO) {
                pasarela.reembolsar(pago.getReferencia(), pedido.getTotal());
            }
        }
        pedido.cambiarEstado(estado);
    }

    private void reponerPorciones(Pedido pedido) {
        var ids = pedido.getItems().stream().map(PedidoItem::getProductoId).distinct().toList();
        var catalogo = productos.bloquearParaPedido(ids).stream()
            .collect(Collectors.toMap(ProductoJPA::getIdJPA, Function.identity()));
        for (var item : pedido.getItems()) {
            var producto = catalogo.get(item.getProductoId());
            // Una ficha eliminada o sin control de porciones no se recrea artificialmente.
            if (producto != null && producto.getStockActual() != null) {
                producto.setStockActual(Math.addExact(producto.getStockActual(), item.getCantidad()));
            }
        }
    }
}
