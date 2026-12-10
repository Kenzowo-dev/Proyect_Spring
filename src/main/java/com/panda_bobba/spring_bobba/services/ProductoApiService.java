package com.panda_bobba.spring_bobba.services;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

import com.panda_bobba.spring_bobba.model.ProductoJPA;
import com.panda_bobba.spring_bobba.repositories.ProductoRepository;
import jakarta.persistence.criteria.Predicate;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@Transactional(readOnly = true)
public class ProductoApiService {
    private static final Sort ORDEN_CATALOGO = Sort.by("nameJPA", "idJPA");
    private final ProductoRepository repository;
    private final CategoriaService categorias;

    public ProductoApiService(ProductoRepository repository, CategoriaService categorias) {
        this.repository = repository;
        this.categorias = categorias;
    }

    public record Datos(
        @NotBlank(message = "Ingresa el nombre") @Size(max = 100, message = "Usa máximo 100 caracteres") String nombre,
        @NotBlank(message = "Ingresa la descripción") @Size(max = 255, message = "Usa máximo 255 caracteres") String descripcion,
        @NotBlank(message = "Ingresa la categoría") @Size(max = 50, message = "Usa máximo 50 caracteres") String categoria,
        @NotNull(message = "Ingresa el precio") @Positive(message = "El precio debe ser mayor que cero") Double precio,
        @NotBlank(message = "Ingresa la ruta de la imagen") @Size(max = 255, message = "Usa máximo 255 caracteres")
        @Pattern(regexp = "(?:/images/|/api/imagenes/|https://)[^\\s]+", message = "Sube una foto o usa una ruta /images/ o una URL HTTPS")
        String imagen,
        @Pattern(regexp = "FRIA|CALIENTE", message = "Indica si la bebida se sirve fría o caliente") String temperatura,
        Boolean destacado
    ) {}

    public record Vista(Long id, String nombre, String descripcion, String categoria, double precio, String imagen,
                        boolean disponible, String temperatura, boolean destacado) {
        public static Vista de(ProductoJPA p) {
            return new Vista(p.getIdJPA(), p.getNameJPA(), p.getDescriptionJPA(), p.getCategoryJPA(), p.getPriceJPA(),
                p.getImageURLJPA(), disponible(p), p.getTemperaturaEfectiva(), p.isDestacado());
        }

        /** En la carta el precio se muestra redondeado a céntimos, igual que se cobra. */
        public static Vista deCarta(ProductoJPA p) {
            return new Vista(p.getIdJPA(), p.getNameJPA(), p.getDescriptionJPA(), p.getCategoryJPA(),
                p.getPrecioMoneda().doubleValue(), p.getImageURLJPA(), disponible(p), p.getTemperaturaEfectiva(),
                p.isDestacado());
        }

        private static boolean disponible(ProductoJPA p) {
            return p.getStockActual() == null || p.getStockActual() > 0;
        }
    }

    public record Cambio(@NotNull @Positive Long id, @NotNull @Positive Double precio) {}

    public record Lote(@NotEmpty @Size(max = 50) List<@NotNull @Valid Cambio> cambios) {}

    public List<Vista> buscar(String categoria, String texto, Double minimo, Double maximo) {
        if ((minimo != null && (!Double.isFinite(minimo) || minimo < 0))
            || (maximo != null && (!Double.isFinite(maximo) || maximo < 0))
            || (minimo != null && maximo != null && minimo > maximo)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Rango de precios inválido");
        }
        return repository.findAll((producto, query, criteria) -> {
            List<Predicate> filtros = new ArrayList<>();
            if (categoria != null && !categoria.isBlank()) {
                filtros.add(criteria.equal(producto.get("categoryJPA"), categoria));
            }
            if (texto != null && !texto.isBlank()) {
                var literal = texto.toLowerCase(Locale.ROOT)
                    .replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
                filtros.add(criteria.like(criteria.lower(producto.get("nameJPA")), "%" + literal + "%", '\\'));
            }
            if (minimo != null) {
                filtros.add(criteria.ge(producto.get("priceJPA"), minimo));
            }
            if (maximo != null) {
                filtros.add(criteria.le(producto.get("priceJPA"), maximo));
            }
            return criteria.and(filtros.toArray(Predicate[]::new));
        }, ORDEN_CATALOGO).stream().map(Vista::de).toList();
    }

    public List<Vista> carta() {
        return repository.findAll(ORDEN_CATALOGO).stream().map(Vista::deCarta).toList();
    }

    public Vista detalleCarta(Long id) {
        return Vista.deCarta(entidad(id));
    }

    private ProductoJPA entidad(Long id) {
        return repository.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Producto no encontrado"));
    }

    public Vista obtener(Long id) {
        return Vista.de(entidad(id));
    }

    private void asignar(ProductoJPA p, Datos d) {
        p.setNameJPA(d.nombre().trim());
        p.setDescriptionJPA(d.descripcion().trim());
        p.setCategoryJPA(d.categoria().trim());
        p.setPriceJPA(precioFinito(d.precio()));
        p.setImageURLJPA(d.imagen());
        if (d.temperatura() != null) {
            p.setTemperatura(d.temperatura());
        }
        if (d.destacado() != null) {
            p.setDestacado(d.destacado());
        }
    }

    @Transactional
    public Vista crear(Datos d) {
        var p = new ProductoJPA();
        asignar(p, d);
        categorias.asegurar(p.getCategoryJPA());
        return Vista.de(repository.save(p));
    }

    @Transactional
    public Vista actualizar(Long id, Datos d) {
        var p = entidad(id);
        asignar(p, d);
        categorias.asegurar(p.getCategoryJPA());
        return Vista.de(repository.save(p));
    }

    @Transactional
    public void eliminar(Long id) {
        repository.delete(entidad(id));
    }

    private double precioFinito(double precio) {
        if (!Double.isFinite(precio)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "El precio debe ser un número finito");
        }
        return precio;
    }

    // Si cualquier ID no existe, la excepción revierte incluso los cambios anteriores.
    @Transactional
    public List<Vista> precios(Lote lote) {
        if (lote.cambios().stream().map(Cambio::id).distinct().count() != lote.cambios().size()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "No repitas productos en el lote");
        }
        return lote.cambios().stream().map(c -> {
            var p = entidad(c.id());
            p.setPriceJPA(precioFinito(c.precio()));
            return Vista.de(repository.save(p));
        }).toList();
    }
}
