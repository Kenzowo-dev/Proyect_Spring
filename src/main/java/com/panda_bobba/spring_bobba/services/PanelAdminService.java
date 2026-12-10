package com.panda_bobba.spring_bobba.services;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import com.panda_bobba.spring_bobba.model.Pedido;
import com.panda_bobba.spring_bobba.model.ProductoJPA;
import com.panda_bobba.spring_bobba.model.Role;
import com.panda_bobba.spring_bobba.model.User;
import com.panda_bobba.spring_bobba.repositories.PedidoRepository;
import com.panda_bobba.spring_bobba.repositories.ProductoRepository;
import com.panda_bobba.spring_bobba.repositories.UserRepository;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@Transactional(readOnly = true)
public class PanelAdminService {
    private final ProductoRepository productos;
    private final PedidoRepository pedidos;
    private final UserRepository usuarios;
    private final ZoneId zona;

    public PanelAdminService(ProductoRepository productos, PedidoRepository pedidos, UserRepository usuarios,
                             @Value("${panda.zona-horaria:America/Lima}") String zonaHoraria) {
        this.productos = productos;
        this.pedidos = pedidos;
        this.usuarios = usuarios;
        this.zona = ZoneId.of(zonaHoraria);
    }

    public record InventarioVista(Long id, String nombre, String categoria, String imagen, Integer stockActual,
                                  Integer stockMinimo, String estado) {
        public static InventarioVista de(ProductoJPA producto) {
            var actual = producto.getStockActual();
            var minimo = producto.getStockMinimo();
            return new InventarioVista(producto.getIdJPA(), producto.getNameJPA(), producto.getCategoryJPA(),
                producto.getImageURLJPA(), actual, minimo, actual == null ? "SIN_CONFIGURAR" : actual == 0 ? "AGOTADO"
                    : minimo != null && actual <= minimo ? "BAJO" : "DISPONIBLE");
        }
    }

    // Compatible con el JSON anterior; "sinLimite": true deja la bebida sin cupo configurado.
    public record AjusteStock(@Min(value = 0, message = "Las porciones no pueden ser negativas")
                              @Max(value = 999999, message = "Utiliza menos de 1 000 000 de porciones") Integer stockActual,
                              @Min(value = 0, message = "El aviso no puede ser negativo")
                              @Max(value = 999999, message = "Utiliza menos de 1 000 000") Integer stockMinimo,
                              Boolean sinLimite) {}

    public record UsuarioVista(Long id, String username, String nombreCompleto, boolean enabled, List<String> roles) {
        public static UsuarioVista de(User user) {
            return new UsuarioVista(user.getId(), user.getUsername(), user.getNombreCompleto(), user.isEnabled(),
                user.getRoles().stream().map(Role::getName).sorted().toList());
        }
    }

    public record EstadoUsuario(@NotNull Boolean enabled) {}

    public record VentaDia(LocalDate fecha, BigDecimal total, long pedidos) {}

    public record ProductoTop(String nombre, long unidades, BigDecimal ingresos) {}

    /**
     * Indicadores del panel. Los campos de la primera línea existían antes y se conservan;
     * las ventas cuentan pedidos no cancelados y usan la zona horaria de la tienda.
     */
    public record Resumen(long productos, long pendientes, long entregados, long cancelados,
                          long sinStockDefinido, long stockBajo, long usuariosActivos,
                          long recibidos, long preparando, long listos,
                          BigDecimal ventasHoy, long pedidosHoy, BigDecimal ticketPromedio,
                          List<VentaDia> ventasSemana, List<ProductoTop> masPedidos) {}

    public List<InventarioVista> inventario() {
        return productos.findAll(Sort.by("nameJPA")).stream().map(InventarioVista::de).toList();
    }

    @Transactional
    public InventarioVista actualizarInventario(Long id, AjusteStock ajuste) {
        var producto = productos.bloquearUno(id)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "El producto no existe."));
        if (Boolean.TRUE.equals(ajuste.sinLimite())) {
            producto.setStockActual(null);
            producto.setStockMinimo(null);
            return InventarioVista.de(producto);
        }
        if (ajuste.stockActual() == null || ajuste.stockMinimo() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                "Para establecer un cupo, indica las porciones disponibles y desde cuántas avisar.");
        }
        producto.setStockActual(ajuste.stockActual());
        producto.setStockMinimo(ajuste.stockMinimo());
        return InventarioVista.de(producto);
    }

    public List<UsuarioVista> usuarios() {
        return usuarios.findAllByOrderByUsernameAsc().stream().map(UsuarioVista::de).toList();
    }

    @Transactional
    public UsuarioVista actualizarUsuario(Long id, boolean enabled, String actor) {
        var usuario = usuarios.findById(id)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "La cuenta no existe."));
        if (!enabled && usuario.getUsername().equalsIgnoreCase(actor)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "No puedes suspender tu propia cuenta.");
        }
        usuario.setEnabled(enabled);
        return UsuarioVista.de(usuario);
    }

    public Resumen resumen() {
        var items = inventario();
        var ordenes = pedidos.findAllByOrderByCreadoEnDescIdDesc();
        var hoy = LocalDate.now(zona);

        long recibidos = contar(ordenes, Pedido.Estado.RECIBIDO);
        long preparando = contar(ordenes, Pedido.Estado.PREPARANDO);
        long listos = contar(ordenes, Pedido.Estado.LISTO);
        var validos = ordenes.stream().filter(p -> p.getEstado() != Pedido.Estado.CANCELADO).toList();

        // Ventas de los últimos 7 días, incluido hoy, para el gráfico del panel.
        Map<LocalDate, VentaDia> semana = new LinkedHashMap<>();
        for (int i = 6; i >= 0; i--) {
            var dia = hoy.minusDays(i);
            semana.put(dia, new VentaDia(dia, BigDecimal.ZERO, 0));
        }
        for (var pedido : validos) {
            var dia = pedido.getCreadoEn().atZone(zona).toLocalDate();
            var acumulado = semana.get(dia);
            if (acumulado != null) {
                semana.put(dia, new VentaDia(dia, acumulado.total().add(pedido.getTotal()), acumulado.pedidos() + 1));
            }
        }
        var ventasHoy = semana.get(hoy);
        var totalSemana = semana.values().stream().map(VentaDia::total).reduce(BigDecimal.ZERO, BigDecimal::add);
        var pedidosSemana = semana.values().stream().mapToLong(VentaDia::pedidos).sum();
        var ticket = pedidosSemana == 0 ? BigDecimal.ZERO
            : totalSemana.divide(BigDecimal.valueOf(pedidosSemana), 2, RoundingMode.HALF_UP);

        // Bebidas más pedidas en los últimos 30 días.
        var desde = hoy.minusDays(29);
        Map<String, ProductoTop> ranking = new LinkedHashMap<>();
        for (var pedido : validos) {
            if (pedido.getCreadoEn().atZone(zona).toLocalDate().isBefore(desde)) continue;
            for (var item : pedido.getItems()) {
                ranking.merge(item.getNombre(), new ProductoTop(item.getNombre(), item.getCantidad(), item.subtotal()),
                    (a, b) -> new ProductoTop(a.nombre(), a.unidades() + b.unidades(), a.ingresos().add(b.ingresos())));
            }
        }
        var top = new ArrayList<>(ranking.values());
        top.sort(Comparator.comparingLong(ProductoTop::unidades).reversed().thenComparing(ProductoTop::nombre));

        return new Resumen(items.size(),
            recibidos + preparando + listos,
            contar(ordenes, Pedido.Estado.ENTREGADO),
            contar(ordenes, Pedido.Estado.CANCELADO),
            items.stream().filter(i -> i.stockActual() == null).count(),
            items.stream().filter(i -> "BAJO".equals(i.estado()) || "AGOTADO".equals(i.estado())).count(),
            usuarios().stream().filter(UsuarioVista::enabled).count(),
            recibidos, preparando, listos,
            ventasHoy.total(), ventasHoy.pedidos(), ticket,
            List.copyOf(semana.values()), top.stream().limit(5).toList());
    }

    private static long contar(List<Pedido> ordenes, Pedido.Estado estado) {
        return ordenes.stream().filter(p -> p.getEstado() == estado).count();
    }
}
