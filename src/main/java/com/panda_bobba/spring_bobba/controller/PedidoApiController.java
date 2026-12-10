package com.panda_bobba.spring_bobba.controller;

import java.net.URI;
import java.util.List;

import com.panda_bobba.spring_bobba.services.PedidoService;
import com.panda_bobba.spring_bobba.services.PedidoService.CambioEstado;
import com.panda_bobba.spring_bobba.services.PedidoService.Solicitud;
import com.panda_bobba.spring_bobba.services.PedidoService.Vista;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/pedidos")
public class PedidoApiController {
    private final PedidoService pedidos;

    public PedidoApiController(PedidoService pedidos) {
        this.pedidos = pedidos;
    }

    /** 201 si el pedido es nuevo; 200 si es el reintento de un pedido ya registrado. */
    @PostMapping
    public ResponseEntity<Vista> crear(Authentication cuenta, @Valid @RequestBody Solicitud solicitud) {
        var resultado = pedidos.crear(cuenta.getName(), solicitud);
        var pedido = resultado.pedido();
        if (!resultado.nuevo()) {
            return ResponseEntity.ok(pedido);
        }
        return ResponseEntity.status(HttpStatus.CREATED).location(URI.create("/api/pedidos/" + pedido.id())).body(pedido);
    }

    @GetMapping
    public List<Vista> listar() {
        return pedidos.listar();
    }

    @GetMapping("/mios")
    public List<Vista> misPedidos(Authentication cuenta) {
        return pedidos.listarDeUsuario(cuenta.getName());
    }

    @GetMapping("/{id}")
    public Vista detalle(@PathVariable Long id, Authentication cuenta) {
        var administrador = cuenta.getAuthorities().stream().anyMatch(rol -> "ROLE_ADMIN".equals(rol.getAuthority()));
        return pedidos.obtener(id, cuenta.getName(), administrador);
    }

    @PostMapping("/{id}/cancelacion")
    public Vista cancelar(@PathVariable Long id, Authentication cuenta) {
        return pedidos.cancelarPorCliente(id, cuenta.getName());
    }

    @PatchMapping("/{id}")
    public Vista actualizarEstado(@PathVariable Long id, @Valid @RequestBody CambioEstado cambio) {
        return pedidos.actualizarEstado(id, cambio.estado());
    }
}
