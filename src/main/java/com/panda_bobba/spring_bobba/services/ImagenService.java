package com.panda_bobba.spring_bobba.services;

import java.io.IOException;
import java.time.Instant;
import java.util.List;

import com.panda_bobba.spring_bobba.model.Imagen;
import com.panda_bobba.spring_bobba.repositories.ImagenRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

/**
 * Fotos de productos. El tipo se decide leyendo los primeros bytes del archivo y no por la
 * extensión ni por la cabecera que manda el navegador, así no se puede subir HTML disfrazado.
 */
@Service
public class ImagenService {
    private final ImagenRepository imagenes;

    public ImagenService(ImagenRepository imagenes) {
        this.imagenes = imagenes;
    }

    public record Subida(Long id, String url, String tipo, int tamano, Instant creadoEn) {
        static Subida de(Long id, String tipo, int tamano, Instant creadoEn) {
            return new Subida(id, "/api/imagenes/" + id, tipo, tamano, creadoEn);
        }
    }

    @Transactional
    public Subida guardar(MultipartFile archivo) {
        if (archivo == null || archivo.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Elige una foto para subir.");
        }
        if (archivo.getSize() > Imagen.TAMANO_MAXIMO) {
            throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE, "La foto pesa más de 2 MB. Usa una versión más liviana.");
        }
        byte[] datos;
        try {
            datos = archivo.getBytes();
        } catch (IOException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "No pudimos leer la foto. Intenta subirla otra vez.");
        }
        var tipo = tipoReal(datos);
        if (tipo == null) {
            throw new ResponseStatusException(HttpStatus.UNSUPPORTED_MEDIA_TYPE, "Sube una foto en formato JPG, PNG o WEBP.");
        }
        var imagen = imagenes.save(new Imagen(tipo, datos));
        return Subida.de(imagen.getId(), imagen.getTipo(), imagen.getTamano(), imagen.getCreadoEn());
    }

    @Transactional(readOnly = true)
    public List<Subida> listar() {
        return imagenes.findAllByOrderByIdDesc().stream()
            .map(r -> Subida.de(r.getId(), r.getTipo(), r.getTamano(), r.getCreadoEn())).toList();
    }

    @Transactional(readOnly = true)
    public Imagen obtener(Long id) {
        return imagenes.findById(id)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "La imagen no existe."));
    }

    static String tipoReal(byte[] d) {
        if (d.length >= 3 && (d[0] & 0xFF) == 0xFF && (d[1] & 0xFF) == 0xD8 && (d[2] & 0xFF) == 0xFF) {
            return "image/jpeg";
        }
        if (d.length >= 8 && (d[0] & 0xFF) == 0x89 && d[1] == 'P' && d[2] == 'N' && d[3] == 'G'
                && d[4] == 0x0D && d[5] == 0x0A && d[6] == 0x1A && d[7] == 0x0A) {
            return "image/png";
        }
        if (d.length >= 12 && d[0] == 'R' && d[1] == 'I' && d[2] == 'F' && d[3] == 'F'
                && d[8] == 'W' && d[9] == 'E' && d[10] == 'B' && d[11] == 'P') {
            return "image/webp";
        }
        return null;
    }
}
