package com.panda_bobba.spring_bobba.services;

import java.util.Comparator;
import java.util.List;
import java.util.Objects;
import java.util.stream.Stream;

import com.panda_bobba.spring_bobba.model.Categoria;
import com.panda_bobba.spring_bobba.repositories.CategoriaRepository;
import com.panda_bobba.spring_bobba.repositories.ProductoRepository;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/**
 * Categorías del menú. Los productos guardan el nombre de su categoría como texto, así que
 * renombrar una categoría también actualiza sus productos dentro de la misma transacción.
 */
@Service
@Transactional(readOnly = true)
public class CategoriaService {
    private final CategoriaRepository categorias;
    private final ProductoRepository productos;

    public CategoriaService(CategoriaRepository categorias, ProductoRepository productos) {
        this.categorias = categorias;
        this.productos = productos;
    }

    public record Datos(
        @NotBlank(message = "Ingresa el nombre de la categoría")
        @Size(max = 50, message = "Usa máximo 50 caracteres")
        @Pattern(regexp = "[\\p{L}\\p{M}0-9][\\p{L}\\p{M}0-9 &'’.-]*",
            message = "Usa letras, números, espacios, guiones o el signo &") String nombre,
        @Size(max = 160, message = "Usa máximo 160 caracteres") String descripcion
    ) {}

    public record Vista(Long id, String nombre, String descripcion, long productos) {}

    public record VistaPublica(String nombre, String descripcion) {}

    public List<Vista> listar() {
        return categorias.findAllByOrderByNombreAsc().stream()
            .map(c -> new Vista(c.getId(), c.getNombre(), c.getDescripcion(), productos.countByCategoryJPA(c.getNombre())))
            .toList();
    }

    /** Nombres para filtros: incluye categorías escritas en productos antiguos aunque no estén en la tabla. */
    public List<String> nombres() {
        return Stream.concat(categorias.findAll().stream().map(Categoria::getNombre), productos.categoriasUsadas().stream())
            .filter(Objects::nonNull)
            .filter(nombre -> !nombre.isBlank())
            .distinct()
            .sorted()
            .toList();
    }

    /** Secciones del menú público: solo categorías que tienen al menos un producto. */
    public List<VistaPublica> secciones() {
        var usadas = productos.categoriasUsadas();
        return usadas.stream()
            .filter(nombre -> nombre != null && !nombre.isBlank())
            .map(nombre -> new VistaPublica(nombre, categorias.findFirstByNombreIgnoreCase(nombre)
                .map(Categoria::getDescripcion).orElse(null)))
            .sorted(Comparator.comparing(VistaPublica::nombre, String.CASE_INSENSITIVE_ORDER))
            .toList();
    }

    @Transactional
    public Vista crear(Datos datos) {
        var nombre = normalizar(datos.nombre());
        if (categorias.existsByNombreIgnoreCase(nombre)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Ya existe una categoría llamada «" + nombre + "».");
        }
        var categoria = categorias.save(new Categoria(nombre, descripcion(datos.descripcion())));
        return new Vista(categoria.getId(), categoria.getNombre(), categoria.getDescripcion(),
            productos.countByCategoryJPA(nombre));
    }

    @Transactional
    public Vista actualizar(Long id, Datos datos) {
        var categoria = categorias.findById(id)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "La categoría no existe."));
        var nombre = normalizar(datos.nombre());
        var anterior = categoria.getNombre();
        if (!nombre.equalsIgnoreCase(anterior)) {
            categorias.findFirstByNombreIgnoreCase(nombre).ifPresent(otra -> {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Ya existe una categoría llamada «" + nombre + "».");
            });
        }
        if (!nombre.equals(anterior)) {
            productos.renombrarCategoria(anterior, nombre);
        }
        categoria.setNombre(nombre);
        categoria.setDescripcion(descripcion(datos.descripcion()));
        return new Vista(categoria.getId(), categoria.getNombre(), categoria.getDescripcion(),
            productos.countByCategoryJPA(nombre));
    }

    @Transactional
    public void eliminar(Long id) {
        var categoria = categorias.findById(id)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "La categoría no existe."));
        var enUso = productos.countByCategoryJPA(categoria.getNombre());
        if (enUso > 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                "La categoría tiene " + enUso + (enUso == 1 ? " producto" : " productos")
                    + ". Muévelos a otra categoría antes de eliminarla.");
        }
        categorias.delete(categoria);
    }

    /** Registra la categoría si un producto la usa por primera vez. */
    @Transactional
    public void asegurar(String nombre) {
        if (nombre != null && !nombre.isBlank() && !categorias.existsByNombreIgnoreCase(nombre.strip())) {
            categorias.save(new Categoria(nombre.strip()));
        }
    }

    private static String normalizar(String nombre) {
        return nombre.strip().replaceAll("\\s+", " ");
    }

    private static String descripcion(String texto) {
        if (texto == null || texto.isBlank()) return null;
        return texto.strip();
    }
}
