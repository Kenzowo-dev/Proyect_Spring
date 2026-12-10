package com.panda_bobba.spring_bobba.services;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.EnumSet;
import java.util.List;
import java.util.stream.Collectors;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

/**
 * Cómo quiere el cliente su bebida: tamaño, azúcar, hielo y toppings.
 * El precio final se calcula aquí, nunca se toma del navegador.
 */
public record Personalizacion(
    @NotNull(message = "Elige un tamaño") Tamano tamano,
    @NotNull(message = "Elige el nivel de azúcar") Integer azucar,
    Hielo hielo,
    @Size(max = Personalizacion.MAX_EXTRAS, message = "Puedes elegir hasta 3 toppings") List<@NotNull Extra> extras
) {
    public static final int MAX_EXTRAS = 3;
    public static final List<Integer> NIVELES_AZUCAR = List.of(0, 25, 50, 75, 100);

    public enum Tamano {
        REGULAR("Regular", "16 oz", "0.00"),
        GRANDE("Grande", "22 oz", "2.00");

        private final String nombre;
        private final String medida;
        private final BigDecimal recargo;

        Tamano(String nombre, String medida, String recargo) {
            this.nombre = nombre;
            this.medida = medida;
            this.recargo = new BigDecimal(recargo);
        }

        public String nombre() { return nombre; }
        public String medida() { return medida; }
        public BigDecimal recargo() { return recargo; }
    }

    public enum Hielo {
        SIN("Sin hielo"), POCO("Poco hielo"), NORMAL("Hielo normal");

        private final String nombre;

        Hielo(String nombre) { this.nombre = nombre; }

        public String nombre() { return nombre; }
    }

    public enum Extra {
        PERLAS("Perlas de tapioca", "2.00"),
        POPPING("Perlas explosivas de fresa", "2.50"),
        COCO("Jelly de coco", "2.00"),
        CREMA("Crema de queso", "3.00"),
        ESPRESSO("Shot de espresso", "2.50");

        private final String nombre;
        private final BigDecimal precio;

        Extra(String nombre, String precio) {
            this.nombre = nombre;
            this.precio = new BigDecimal(precio);
        }

        public String nombre() { return nombre; }
        public BigDecimal precio() { return precio; }
    }

    /** Valores por defecto: lo que recibe quien no cambia nada. */
    public static Personalizacion porDefecto(boolean caliente) {
        return new Personalizacion(Tamano.REGULAR, 100, caliente ? null : Hielo.NORMAL, List.of());
    }

    /**
     * Valida el nivel de azúcar, rechaza toppings repetidos, los ordena y quita el hielo de las bebidas calientes.
     * Dos personalizaciones equivalentes producen siempre la misma clave.
     */
    public Personalizacion normalizada(boolean caliente) {
        if (!NIVELES_AZUCAR.contains(azucar)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Elige un nivel de azúcar de 0, 25, 50, 75 o 100 %.");
        }
        var lista = extras == null ? List.<Extra>of() : extras;
        if (lista.size() > MAX_EXTRAS) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Puedes elegir hasta 3 toppings por bebida.");
        }
        var unicos = lista.isEmpty() ? EnumSet.noneOf(Extra.class) : EnumSet.copyOf(lista);
        if (unicos.size() != lista.size()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "No repitas un topping en la misma bebida.");
        }
        Hielo hieloFinal = caliente ? null : (hielo == null ? Hielo.NORMAL : hielo);
        return new Personalizacion(tamano, azucar, hieloFinal, List.copyOf(unicos));
    }

    public BigDecimal recargo() {
        var total = tamano.recargo();
        for (var extra : extras == null ? List.<Extra>of() : extras) {
            total = total.add(extra.precio());
        }
        return total;
    }

    /** Clave estable que se guarda en el pedido, por ejemplo GRANDE|50|POCO|COCO,PERLAS. */
    public String clave() {
        var codigos = (extras == null ? List.<Extra>of() : extras).stream()
            .sorted().map(Enum::name).collect(Collectors.joining(","));
        return tamano.name() + "|" + azucar + "|" + (hielo == null ? "-" : hielo.name()) + "|" + codigos;
    }

    /** Texto para el cliente y la barra: "Grande, 50 % de azúcar, poco hielo, con jelly de coco". */
    public String detalle() {
        var partes = new ArrayList<String>();
        partes.add(tamano.nombre() + " (" + tamano.medida() + ")");
        partes.add(switch (azucar) {
            case 0 -> "sin azúcar";
            case 100 -> "azúcar normal";
            default -> azucar + " % de azúcar";
        });
        if (hielo != null) {
            partes.add(hielo.nombre().toLowerCase());
        }
        var lista = extras == null ? List.<Extra>of() : extras.stream().sorted().toList();
        if (!lista.isEmpty()) {
            var nombres = lista.stream().map(extra -> extra.nombre().toLowerCase()).toList();
            var unidos = nombres.size() == 1 ? nombres.get(0)
                : String.join(", ", nombres.subList(0, nombres.size() - 1)) + " y " + nombres.get(nombres.size() - 1);
            partes.add("con " + unidos);
        }
        return String.join(", ", partes);
    }

    /** Reconstruye la personalización desde la clave guardada (para "Volver a pedir"). */
    public static Personalizacion desdeClave(String clave) {
        if (clave == null || clave.isBlank()) return null;
        try {
            var partes = clave.split("\\|", -1);
            var extras = partes[3].isBlank() ? List.<Extra>of()
                : Arrays.stream(partes[3].split(",")).map(Extra::valueOf).toList();
            return new Personalizacion(Tamano.valueOf(partes[0]), Integer.parseInt(partes[1]),
                "-".equals(partes[2]) ? null : Hielo.valueOf(partes[2]), extras);
        } catch (RuntimeException ex) {
            return null;
        }
    }

    /** Catálogo que usa Angular para dibujar las opciones con los mismos precios del servidor. */
    public record Catalogo(List<OpcionTamano> tamanos, List<Integer> azucar, List<Opcion> hielo,
                           List<OpcionExtra> extras, int maxExtras) {}

    public record OpcionTamano(String codigo, String nombre, String medida, BigDecimal recargo) {}

    public record Opcion(String codigo, String nombre) {}

    public record OpcionExtra(String codigo, String nombre, BigDecimal precio) {}

    public static Catalogo catalogo() {
        return new Catalogo(
            Arrays.stream(Tamano.values()).map(t -> new OpcionTamano(t.name(), t.nombre(), t.medida(), t.recargo())).toList(),
            NIVELES_AZUCAR,
            Arrays.stream(Hielo.values()).map(h -> new Opcion(h.name(), h.nombre())).toList(),
            Arrays.stream(Extra.values()).map(e -> new OpcionExtra(e.name(), e.nombre(), e.precio())).toList(),
            MAX_EXTRAS);
    }
}
