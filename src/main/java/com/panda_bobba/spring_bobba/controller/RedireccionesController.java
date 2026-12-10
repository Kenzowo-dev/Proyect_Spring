package com.panda_bobba.spring_bobba.controller;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;

/**
 * Enlaces de la versión anterior (Thymeleaf y Angular bajo /gestion-catalogo).
 * Se mantienen para que los marcadores, capturas e informes antiguos sigan funcionando.
 */
@Controller
public class RedireccionesController {
    @GetMapping({"/inicio", "/gestion-catalogo", "/gestion-catalogo/"})
    public String inicio() {
        return "redirect:/";
    }

    @GetMapping({"/productos", "/gestion-catalogo/carta", "/gestion-catalogo/carrito"})
    public String menu() {
        return "redirect:/menu";
    }

    @GetMapping("/gestion-catalogo/carta/{id:[0-9]+}")
    public String bebida(@PathVariable Long id) {
        return "redirect:/menu/" + id;
    }

    @GetMapping({"/panel", "/gestion", "/gestion-catalogo/productos"})
    public String panel() {
        return "redirect:/admin";
    }

    @GetMapping("/gestion-catalogo/productos/nuevo")
    public String nuevoProducto() {
        return "redirect:/admin/productos/nuevo";
    }

    @GetMapping({"/gestion-catalogo/productos/{id:[0-9]+}", "/gestion-catalogo/productos/{id:[0-9]+}/editar"})
    public String editarProducto(@PathVariable Long id) {
        return "redirect:/admin/productos/" + id;
    }

    @GetMapping({"/mi-cuenta", "/gestion-catalogo/mi-cuenta"})
    public String cuenta() {
        return "redirect:/cuenta";
    }

    @GetMapping("/gestion-catalogo/mis-pedidos")
    public String misPedidos() {
        return "redirect:/pedidos";
    }

    @GetMapping({"/login", "/gestion-catalogo/acceso"})
    public String ingresar() {
        return "redirect:/ingresar";
    }

    @GetMapping("/gestion-catalogo/registro")
    public String registro() {
        return "redirect:/registro";
    }

    @GetMapping({"/access-denied", "/gestion-catalogo/sin-permiso"})
    public String sinPermiso() {
        return "redirect:/sin-permiso";
    }
}
