package com.panda_bobba.spring_bobba.controller;

import java.net.URI;
import java.time.Duration;
import java.util.List;

import com.panda_bobba.spring_bobba.services.ImagenService;
import com.panda_bobba.spring_bobba.services.ImagenService.Subida;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
public class ImagenApiController {
    private final ImagenService imagenes;

    public ImagenApiController(ImagenService imagenes) {
        this.imagenes = imagenes;
    }

    @PostMapping(path = "/api/admin/imagenes", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<Subida> subir(@RequestParam("archivo") MultipartFile archivo) {
        var subida = imagenes.guardar(archivo);
        return ResponseEntity.created(URI.create(subida.url())).body(subida);
    }

    @GetMapping("/api/admin/imagenes")
    public List<Subida> listar() {
        return imagenes.listar();
    }

    /** Cada foto nueva recibe otro id, así que el navegador puede guardarla en caché sin vencimiento. */
    @GetMapping("/api/imagenes/{id}")
    public ResponseEntity<byte[]> ver(@PathVariable Long id) {
        var imagen = imagenes.obtener(id);
        return ResponseEntity.ok()
            .contentType(MediaType.parseMediaType(imagen.getTipo()))
            .cacheControl(CacheControl.maxAge(Duration.ofDays(365)).cachePublic().immutable())
            .body(imagen.getDatos());
    }
}
