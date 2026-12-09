package com.panda_bobba.spring_bobba.controller;

import java.util.List;
import com.panda_bobba.spring_bobba.services.PanelAdminService;
import com.panda_bobba.spring_bobba.services.PanelAdminService.AjusteStock;
import com.panda_bobba.spring_bobba.services.PanelAdminService.EstadoUsuario;
import com.panda_bobba.spring_bobba.services.PanelAdminService.InventarioVista;
import com.panda_bobba.spring_bobba.services.PanelAdminService.Resumen;
import com.panda_bobba.spring_bobba.services.PanelAdminService.UsuarioVista;
import jakarta.validation.Valid;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/admin")
public class PanelAdminApiController {
    private final PanelAdminService servicio;
    public PanelAdminApiController(PanelAdminService servicio) { this.servicio = servicio; }

    @GetMapping("/resumen")
    public Resumen resumen() { return servicio.resumen(); }

    @GetMapping("/inventario")
    public List<InventarioVista> inventario() { return servicio.inventario(); }

    @PatchMapping("/inventario/{id}")
    public InventarioVista ajustar(@PathVariable Long id, @Valid @RequestBody AjusteStock ajuste) {
        return servicio.actualizarInventario(id, ajuste);
    }

    @GetMapping("/usuarios")
    public List<UsuarioVista> usuarios() { return servicio.usuarios(); }

    @PatchMapping("/usuarios/{id}")
    public UsuarioVista usuario(@PathVariable Long id, @Valid @RequestBody EstadoUsuario estado, Authentication actor) {
        return servicio.actualizarUsuario(id, estado.enabled(), actor.getName());
    }
}
