package com.panda_bobba.spring_bobba.services;

import java.nio.charset.StandardCharsets;
import com.panda_bobba.spring_bobba.repositories.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class PerfilService {
    private final UserRepository usuarios;
    private final PasswordEncoder encoder;
    public PerfilService(UserRepository usuarios, PasswordEncoder encoder) {
        this.usuarios = usuarios;
        this.encoder = encoder;
    }

    @Transactional
    public String actualizarNombre(String username, String nuevoNombre) {
        var usuario = usuarios.findByUsername(username)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Inicia sesión nuevamente."));
        if (!usuario.isEnabled()) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Cuenta desactivada.");
        var valor = nuevoNombre == null ? "" : nuevoNombre.strip().replaceAll("\\s+", " ");
        if (valor.length() < 2 || valor.length() > 100 || !valor.matches(ValidacionCampos.NOMBRE_PERSONA)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Ingresa un nombre válido de 2 a 100 caracteres, sin números ni símbolos.");
        }
        usuario.setNombreCompleto(valor);
        return valor;
    }

    @Transactional
    public void cambiarClave(String username, String anterior, String nueva) {
        var usuario = usuarios.findByUsername(username)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Inicia sesión nuevamente."));
        if (!usuario.isEnabled()) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Cuenta desactivada.");
        if (!encoder.matches(anterior, usuario.getPassword())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La contraseña actual no es correcta.");
        }
        if (nueva.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La nueva contraseña excede 72 bytes.");
        }
        if (anterior.equals(nueva)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Utiliza una contraseña diferente de la anterior.");
        }
        usuario.setPassword(encoder.encode(nueva));
    }
}
