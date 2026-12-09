package com.panda_bobba.spring_bobba.services;

import java.util.List;
import com.panda_bobba.spring_bobba.model.Pedido;
import com.panda_bobba.spring_bobba.model.ProductoJPA;
import com.panda_bobba.spring_bobba.model.Role;
import com.panda_bobba.spring_bobba.repositories.PedidoRepository;
import com.panda_bobba.spring_bobba.repositories.ProductoRepository;
import com.panda_bobba.spring_bobba.repositories.UserRepository;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.NotNull;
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

    public PanelAdminService(ProductoRepository productos, PedidoRepository pedidos, UserRepository usuarios) {
        this.productos = productos;
        this.pedidos = pedidos;
        this.usuarios = usuarios;
    }

    public record InventarioVista(Long id, String nombre, String categoria, Integer stockActual,
                                 Integer stockMinimo, String estado) {
        public static InventarioVista de(ProductoJPA producto) {
            var actual = producto.getStockActual();
            var minimo = producto.getStockMinimo();
            return new InventarioVista(producto.getIdJPA(), producto.getNameJPA(), producto.getCategoryJPA(),
                actual, minimo, actual == null ? "SIN_CONFIGURAR" : actual == 0 ? "AGOTADO"
                    : minimo != null && actual <= minimo ? "BAJO" : "DISPONIBLE");
        }
    }

    // Compatible con el JSON anterior; "sinLimite": true permite volver a la carta sin cupo configurado.
    public record AjusteStock(@Min(value = 0, message = "Las porciones no pueden ser negativas")
                              @Max(value = 999999, message = "Utiliza menos de 1 000 000 de porciones") Integer stockActual,
                              @Min(value = 0, message = "El umbral no puede ser negativo")
                              @Max(value = 999999, message = "Utiliza menos de 1 000 000") Integer stockMinimo,
                              Boolean sinLimite) {}

    public record UsuarioVista(Long id, String username, String nombreCompleto, boolean enabled, List<String> roles) {
        public static UsuarioVista de(com.panda_bobba.spring_bobba.model.User user) {
            return new UsuarioVista(user.getId(), user.getUsername(), user.getNombreCompleto(), user.isEnabled(),
                user.getRoles().stream().map(Role::getName).sorted().toList());
        }
    }

    public record EstadoUsuario(@NotNull Boolean enabled) {}

    public record Resumen(long productos, long pendientes, long entregados, long cancelados,
                          long sinStockDefinido, long stockBajo, long usuariosActivos) {}

    public List<InventarioVista> inventario() {
        return productos.findAll(org.springframework.data.domain.Sort.by("nameJPA"))
            .stream().map(InventarioVista::de).toList();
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
                "Para establecer un cupo, indica las porciones disponibles y el umbral de aviso.");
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
            throw new ResponseStatusException(HttpStatus.CONFLICT, "No puedes desactivar tu propia cuenta.");
        }
        usuario.setEnabled(enabled);
        return UsuarioVista.de(usuario);
    }

    public Resumen resumen() {
        var items = inventario();
        var ordenes = pedidos.findAllByOrderByCreadoEnDescIdDesc();
        return new Resumen(items.size(),
            ordenes.stream().filter(p -> p.getEstado() == Pedido.Estado.RECIBIDO).count(),
            ordenes.stream().filter(p -> p.getEstado() == Pedido.Estado.ENTREGADO).count(),
            ordenes.stream().filter(p -> p.getEstado() == Pedido.Estado.CANCELADO).count(),
            items.stream().filter(i -> i.stockActual() == null).count(),
            items.stream().filter(i -> "BAJO".equals(i.estado()) || "AGOTADO".equals(i.estado())).count(),
            usuarios().stream().filter(UsuarioVista::enabled).count());
    }
}
