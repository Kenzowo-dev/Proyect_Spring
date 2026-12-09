package com.panda_bobba.spring_bobba.controller;

import com.panda_bobba.spring_bobba.services.PerfilService;
import com.panda_bobba.spring_bobba.services.ValidacionCampos;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
public class PerfilApiController {
    private final PerfilService servicio;
    public PerfilApiController(PerfilService servicio) { this.servicio = servicio; }

    public record NombrePerfil(@NotBlank(message = "Ingresa tu nombre completo")
                               @Size(min = 2, max = 100, message = "Usa entre 2 y 100 caracteres")
                               @Pattern(regexp = ValidacionCampos.NOMBRE_PERSONA,
                                   message = "Usa letras, espacios, tildes, guiones o apóstrofes")
                               String nombreCompleto) {}

    @PatchMapping("/profile")
    public ResponseEntity<java.util.Map<String, String>> actualizarPerfil(Authentication auth,
            @Valid @RequestBody NombrePerfil datos) {
        var nombreCompleto = servicio.actualizarNombre(auth.getName(), datos.nombreCompleto());
        return ResponseEntity.ok(java.util.Map.of("nombreCompleto", nombreCompleto));
    }

    public record CambioClave(@NotBlank @Size(max = 72) String actual,
                             @NotBlank @Size(min = 12, max = 72, message = "Usa de 12 a 72 caracteres") String nueva) {}

    @PatchMapping("/password")
    public ResponseEntity<Void> cambiarClave(Authentication auth, @Valid @RequestBody CambioClave datos) {
        servicio.cambiarClave(auth.getName(), datos.actual(), datos.nueva());
        return ResponseEntity.noContent().build();
    }
}
