package com.panda_bobba.spring_bobba.controller;

import java.net.URI;
import java.util.List;

import com.panda_bobba.spring_bobba.services.CategoriaService;
import com.panda_bobba.spring_bobba.services.CategoriaService.Datos;
import com.panda_bobba.spring_bobba.services.CategoriaService.Vista;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class CategoriaApiController {
    private final CategoriaService categorias;

    public CategoriaApiController(CategoriaService categorias) {
        this.categorias = categorias;
    }

    /** Nombres para filtros y formularios (se mantiene la respuesta anterior: una lista de textos). */
    @GetMapping("/api/categorias")
    public List<String> listar() {
        return categorias.nombres();
    }

    @GetMapping("/api/admin/categorias")
    public List<Vista> administrar() {
        return categorias.listar();
    }

    @PostMapping("/api/admin/categorias")
    public ResponseEntity<Vista> crear(@Valid @RequestBody Datos datos) {
        var creada = categorias.crear(datos);
        return ResponseEntity.created(URI.create("/api/admin/categorias/" + creada.id())).body(creada);
    }

    @PutMapping("/api/admin/categorias/{id}")
    public Vista actualizar(@PathVariable Long id, @Valid @RequestBody Datos datos) {
        return categorias.actualizar(id, datos);
    }

    @DeleteMapping("/api/admin/categorias/{id}")
    public ResponseEntity<Void> eliminar(@PathVariable Long id) {
        categorias.eliminar(id);
        return ResponseEntity.noContent().build();
    }
}
