package com.panda_bobba.spring_bobba.controller;

import java.util.List;

import com.panda_bobba.spring_bobba.services.CategoriaService;
import com.panda_bobba.spring_bobba.services.CategoriaService.VistaPublica;
import com.panda_bobba.spring_bobba.services.Personalizacion;
import com.panda_bobba.spring_bobba.services.ProductoApiService;
import com.panda_bobba.spring_bobba.services.ProductoApiService.Vista;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Menú público: no necesita sesión. */
@RestController
@RequestMapping("/api/carta")
public class CartaApiController {
    private final ProductoApiService productos;
    private final CategoriaService categorias;

    public CartaApiController(ProductoApiService productos, CategoriaService categorias) {
        this.productos = productos;
        this.categorias = categorias;
    }

    @GetMapping
    public List<Vista> listar() {
        return productos.carta();
    }

    @GetMapping("/{id}")
    public Vista detalle(@PathVariable Long id) {
        return productos.detalleCarta(id);
    }

    /** Tamaños, niveles de azúcar, hielo y toppings con sus precios. */
    @GetMapping("/opciones")
    public Personalizacion.Catalogo opciones() {
        return Personalizacion.catalogo();
    }

    @GetMapping("/categorias")
    public List<VistaPublica> categorias() {
        return categorias.secciones();
    }
}
