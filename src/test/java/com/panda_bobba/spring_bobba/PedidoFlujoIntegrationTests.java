package com.panda_bobba.spring_bobba;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.panda_bobba.spring_bobba.model.ProductoJPA;
import com.panda_bobba.spring_bobba.repositories.PedidoRepository;
import com.panda_bobba.spring_bobba.repositories.ProductoRepository;
import com.panda_bobba.spring_bobba.repositories.UserRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.startsWith;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/** Personalización, pasarela de prueba, etapas del pedido y cancelación por parte del cliente. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class PedidoFlujoIntegrationTests {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired ProductoRepository productos;
    @Autowired PedidoRepository pedidos;
    @Autowired UserRepository cuentas;

    private final List<Long> productosCreados = new ArrayList<>();
    private final List<UUID> solicitudes = new ArrayList<>();
    private final List<String> cuentasCreadas = new ArrayList<>();

    @AfterEach
    void limpiar() {
        solicitudes.forEach(s -> pedidos.findBySolicitudId(s).ifPresent(p -> pedidos.deleteById(p.getId())));
        productosCreados.forEach(productos::deleteById);
        cuentasCreadas.forEach(c -> cuentas.findByUsername(c).ifPresent(cuentas::delete));
    }

    @Test
    void elPrecioDeLaPersonalizacionSeCalculaEnElServidor() throws Exception {
        var bebida = crearProducto("Taro de prueba", "FRIA", 12.00, 10);
        var cliente = autenticar("user");
        var grande = personalizacion("GRANDE", 50, "POCO", List.of("COCO", "PERLAS"));

        // 12.00 + 2.00 (grande) + 2.00 (perlas) + 2.00 (coco) = 18.00
        var respuesta = crear(cliente, solicitud(List.of(linea(bebida, 2, "18.00", grande)), null))
            .andExpect(status().isCreated())
            .andExpect(header().string("Location", startsWith("/api/pedidos/")))
            .andExpect(jsonPath("$.total").value(36.00))
            .andExpect(jsonPath("$.codigo").value(startsWith("PB-")))
            .andExpect(jsonPath("$.items[0].detalle").value("Grande (22 oz), 50 % de azúcar, poco hielo, con perlas de tapioca y jelly de coco"))
            .andExpect(jsonPath("$.items[0].personalizacion.extras[0]").value("PERLAS"))
            .andExpect(jsonPath("$.pago.metodo").value("TIENDA"))
            .andExpect(jsonPath("$.pago.estado").value("PENDIENTE"));
        assertThat(productos.findById(bebida.getIdJPA()).orElseThrow().getStockActual()).isEqualTo(8);

        // Un precio que no coincide con el cálculo del servidor se rechaza.
        crear(cliente, solicitud(List.of(linea(bebida, 1, "12.00", grande)), null))
            .andExpect(status().isConflict())
            .andExpect(jsonPath("$.message").value("El precio de Taro de prueba cambió. Revisa tu carrito."));
        assertThat(lectura(respuesta).get("id").asLong()).isPositive();
    }

    @Test
    void permiteLaMismaBebidaConDistintaPersonalizacionPeroNoLineasRepetidas() throws Exception {
        var bebida = crearProducto("Latte caliente de prueba", "CALIENTE", 9.00, null);
        var cliente = autenticar("user");
        var dulce = personalizacion("REGULAR", 100, "NORMAL", List.of());
        var sinAzucar = personalizacion("REGULAR", 0, null, List.of());
        crear(cliente, solicitud(List.of(linea(bebida, 1, "9.00", dulce), linea(bebida, 1, "9.00", sinAzucar)), null))
            .andExpect(status().isCreated())
            // En una bebida caliente el hielo se descarta.
            .andExpect(jsonPath("$.items[0].detalle").value("Regular (16 oz), azúcar normal"))
            .andExpect(jsonPath("$.items[1].detalle").value("Regular (16 oz), sin azúcar"));

        crear(cliente, solicitud(List.of(linea(bebida, 1, "9.00", dulce), linea(bebida, 2, "9.00", dulce)), null))
            .andExpect(status().isBadRequest());
        crear(cliente, solicitud(List.of(linea(bebida, 1, "9.00", personalizacion("REGULAR", 30, null, List.of()))), null))
            .andExpect(status().isBadRequest());
        crear(cliente, solicitud(List.of(linea(bebida, 1, "9.00", personalizacion("REGULAR", 100, null, List.of("PERLAS", "PERLAS")))), null))
            .andExpect(status().isBadRequest());
    }

    @Test
    void laPasarelaDePruebaApruebaRechazaYNoGuardaLaTarjeta() throws Exception {
        var bebida = crearProducto("Matcha de prueba", "FRIA", 10.00, 5);
        var cliente = autenticar("user");

        var rechazada = solicitud(List.of(linea(bebida, 1, "10.00", null)), pago("TARJETA", "tok_test_rechazada_0002_abcdef123456"));
        crear(cliente, rechazada)
            .andExpect(status().isPaymentRequired())
            .andExpect(jsonPath("$.message").value(startsWith("El banco rechazó la tarjeta")));
        // El pedido rechazado no existe y no consumió porciones.
        assertThat(pedidos.findBySolicitudId(UUID.fromString((String) rechazada.get("solicitudId")))).isEmpty();
        assertThat(productos.findById(bebida.getIdJPA()).orElseThrow().getStockActual()).isEqualTo(5);

        crear(cliente, solicitud(List.of(linea(bebida, 1, "10.00", null)), pago("TARJETA", "tok_test_fondos_9995_abcdef123456")))
            .andExpect(status().isPaymentRequired());
        crear(cliente, solicitud(List.of(linea(bebida, 1, "10.00", null)), pago("TARJETA", "4111111111111111")))
            .andExpect(status().isBadRequest());
        crear(cliente, solicitud(List.of(linea(bebida, 1, "10.00", null)), pago("TARJETA", null)))
            .andExpect(status().isBadRequest());

        var aprobada = solicitud(List.of(linea(bebida, 2, "10.00", null)), pago("TARJETA", "tok_test_visa_1111_abcdef123456"));
        var primera = lectura(crear(cliente, aprobada)
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.pago.metodo").value("TARJETA"))
            .andExpect(jsonPath("$.pago.estado").value("PAGADO"))
            .andExpect(jsonPath("$.pago.marca").value("VISA"))
            .andExpect(jsonPath("$.pago.ultimos4").value("1111"))
            .andExpect(jsonPath("$.pago.referencia").value(startsWith("PB-"))));
        // Reintento del mismo pedido (por ejemplo, la red se cortó): devuelve el mismo pago, sin cobrar otra vez.
        var segunda = lectura(crear(cliente, aprobada).andExpect(status().isOk()));
        assertThat(segunda.get("id").asLong()).isEqualTo(primera.get("id").asLong());
        assertThat(segunda.at("/pago/referencia").asText()).isEqualTo(primera.at("/pago/referencia").asText());
        assertThat(productos.findById(bebida.getIdJPA()).orElseThrow().getStockActual()).isEqualTo(3);
        // La respuesta no contiene el número de tarjeta ni el token.
        assertThat(segunda.toString()).doesNotContain("tok_test", "4111111111111111");
    }

    @Test
    void elPersonalAvanzaLasEtapasYElCobroEnCajaSeRegistraAlEntregar() throws Exception {
        var bebida = crearProducto("Oreo de prueba", "FRIA", 12.00, null);
        var cliente = autenticar("user");
        var admin = autenticar("admin");
        var id = lectura(crear(cliente, solicitud(List.of(linea(bebida, 1, "12.00", null)), null))
            .andExpect(status().isCreated())).get("id").asLong();

        for (var estado : List.of("PREPARANDO", "LISTO", "ENTREGADO")) {
            cambiar(admin, id, estado).andExpect(status().isOk()).andExpect(jsonPath("$.estado").value(estado));
            mvc.perform(get("/api/pedidos/{id}", id).header("Authorization", cliente))
                .andExpect(status().isOk()).andExpect(jsonPath("$.estado").value(estado));
        }
        mvc.perform(get("/api/pedidos/{id}", id).header("Authorization", cliente))
            .andExpect(jsonPath("$.pago.estado").value("PAGADO"));
        // Entregado es final.
        cambiar(admin, id, "PREPARANDO").andExpect(status().isConflict());
        cambiar(admin, id, "CANCELADO").andExpect(status().isConflict());
        cambiar(cliente, id, "LISTO").andExpect(status().isForbidden());
        cambiar(admin, id, "DESCONOCIDO").andExpect(status().isBadRequest());
    }

    @Test
    void elClienteCancelaMientrasNoSePreparaYRecibeElReembolso() throws Exception {
        var bebida = crearProducto("Fresa de prueba", "FRIA", 11.00, 4);
        var cliente = autenticar("user");
        var otro = registrar();
        var admin = autenticar("admin");
        var id = lectura(crear(cliente, solicitud(List.of(linea(bebida, 2, "11.00", null)),
                pago("TARJETA", "tok_test_mastercard_4444_abcdef123456")))
            .andExpect(status().isCreated())).get("id").asLong();
        assertThat(productos.findById(bebida.getIdJPA()).orElseThrow().getStockActual()).isEqualTo(2);

        // Otra cuenta no puede ver ni cancelar el pedido: para ella no existe.
        mvc.perform(get("/api/pedidos/{id}", id).header("Authorization", otro)).andExpect(status().isNotFound());
        mvc.perform(post("/api/pedidos/{id}/cancelacion", id).header("Authorization", otro)).andExpect(status().isNotFound());
        mvc.perform(post("/api/pedidos/{id}/cancelacion", id).header("Authorization", admin)).andExpect(status().isForbidden());
        mvc.perform(get("/api/pedidos/{id}", id)).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/pedidos/{id}", id).header("Authorization", admin)).andExpect(status().isOk());

        mvc.perform(post("/api/pedidos/{id}/cancelacion", id).header("Authorization", cliente))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.estado").value("CANCELADO"))
            .andExpect(jsonPath("$.pago.estado").value("REEMBOLSADO"));
        assertThat(productos.findById(bebida.getIdJPA()).orElseThrow().getStockActual()).isEqualTo(4);

        // Un pedido que ya se está preparando no se cancela desde la web.
        var otroPedido = lectura(crear(cliente, solicitud(List.of(linea(bebida, 1, "11.00", null)), null))
            .andExpect(status().isCreated())).get("id").asLong();
        cambiar(admin, otroPedido, "PREPARANDO").andExpect(status().isOk());
        mvc.perform(post("/api/pedidos/{id}/cancelacion", otroPedido).header("Authorization", cliente))
            .andExpect(status().isConflict());
    }

    @Test
    void validaLaHoraDeRecojoYGuardaLasNotas() throws Exception {
        var bebida = crearProducto("Café programado", "CALIENTE", 8.00, null);
        var cliente = autenticar("user");
        var pasada = solicitud(List.of(linea(bebida, 1, "8.00", null)), null);
        pasada.put("recojo", Instant.now().minus(1, ChronoUnit.HOURS).toString());
        crear(cliente, pasada).andExpect(status().isBadRequest());

        var lejana = solicitud(List.of(linea(bebida, 1, "8.00", null)), null);
        lejana.put("recojo", Instant.now().plus(3, ChronoUnit.DAYS).toString());
        crear(cliente, lejana).andExpect(status().isBadRequest());

        var valida = solicitud(List.of(linea(bebida, 1, "8.00", null)), null);
        var hora = Instant.now().plus(2, ChronoUnit.HOURS).truncatedTo(ChronoUnit.MINUTES);
        valida.put("recojo", hora.toString());
        valida.put("notas", "  Sin sorbete, por favor  ");
        crear(cliente, valida)
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.recojo").value(hora.toString()))
            .andExpect(jsonPath("$.notas").value("Sin sorbete, por favor"));

        var notaLarga = solicitud(List.of(linea(bebida, 1, "8.00", null)), null);
        notaLarga.put("notas", "x".repeat(201));
        crear(cliente, notaLarga).andExpect(status().isBadRequest()).andExpect(jsonPath("$.fieldErrors.notas").isString());
    }

    @Test
    void elResumenIncluyeVentasDeLaSemanaYLasBebidasMasPedidas() throws Exception {
        var bebida = crearProducto("Bebida para resumen", "FRIA", 7.50, null);
        var cliente = autenticar("user");
        var admin = autenticar("admin");
        crear(cliente, solicitud(List.of(linea(bebida, 4, "7.50", null)), null)).andExpect(status().isCreated());
        mvc.perform(get("/api/admin/resumen").header("Authorization", admin))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.ventasSemana.length()").value(7))
            .andExpect(jsonPath("$.ventasHoy").isNumber())
            .andExpect(jsonPath("$.recibidos").isNumber())
            .andExpect(jsonPath("$.masPedidos[?(@.nombre == 'Bebida para resumen')].unidades").value(org.hamcrest.Matchers.hasItem(4)));
        mvc.perform(get("/api/admin/resumen").header("Authorization", cliente)).andExpect(status().isForbidden());
    }

    @Test
    void elCatalogoDeOpcionesEsPublico() throws Exception {
        mvc.perform(get("/api/carta/opciones"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.tamanos[1].codigo").value("GRANDE"))
            .andExpect(jsonPath("$.tamanos[1].recargo").value(2.00))
            .andExpect(jsonPath("$.azucar.length()").value(5))
            .andExpect(jsonPath("$.maxExtras").value(3));
    }

    private ProductoJPA crearProducto(String nombre, String temperatura, double precio, Integer porciones) {
        var producto = new ProductoJPA();
        producto.setNameJPA(nombre);
        producto.setDescriptionJPA("Bebida de prueba");
        producto.setCategoryJPA("Bubble Tea");
        producto.setPriceJPA(precio);
        producto.setImageURLJPA("/images/oreo.jpg");
        producto.setTemperatura(temperatura);
        producto.setStockActual(porciones);
        producto.setStockMinimo(porciones == null ? null : 1);
        var guardado = productos.save(producto);
        productosCreados.add(guardado.getIdJPA());
        return guardado;
    }

    private Map<String, Object> personalizacion(String tamano, int azucar, String hielo, List<String> extras) {
        var mapa = new LinkedHashMap<String, Object>();
        mapa.put("tamano", tamano);
        mapa.put("azucar", azucar);
        mapa.put("hielo", hielo);
        mapa.put("extras", extras);
        return mapa;
    }

    private Map<String, Object> linea(ProductoJPA producto, int cantidad, String precio, Map<String, Object> personalizacion) {
        var mapa = new LinkedHashMap<String, Object>();
        mapa.put("productoId", producto.getIdJPA());
        mapa.put("cantidad", cantidad);
        mapa.put("precioUnitario", new BigDecimal(precio));
        mapa.put("personalizacion", personalizacion);
        return mapa;
    }

    private Map<String, Object> pago(String metodo, String token) {
        var mapa = new LinkedHashMap<String, Object>();
        mapa.put("metodo", metodo);
        mapa.put("token", token);
        return mapa;
    }

    private Map<String, Object> solicitud(List<Map<String, Object>> items, Map<String, Object> pago) {
        var id = UUID.randomUUID();
        solicitudes.add(id);
        var mapa = new LinkedHashMap<String, Object>();
        mapa.put("solicitudId", id.toString());
        mapa.put("nombre", "Cliente de prueba");
        mapa.put("telefono", "987654321");
        mapa.put("items", items);
        mapa.put("pago", pago);
        return mapa;
    }

    private org.springframework.test.web.servlet.ResultActions crear(String token, Map<String, Object> solicitud) throws Exception {
        return mvc.perform(post("/api/pedidos").header("Authorization", token)
            .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(solicitud)));
    }

    private org.springframework.test.web.servlet.ResultActions cambiar(String token, long id, String estado) throws Exception {
        return mvc.perform(patch("/api/pedidos/{id}", id).header("Authorization", token)
            .contentType(MediaType.APPLICATION_JSON).content("{\"estado\":\"" + estado + "\"}"));
    }

    private JsonNode lectura(org.springframework.test.web.servlet.ResultActions resultado) throws Exception {
        return json.readTree(resultado.andReturn().getResponse().getContentAsString());
    }

    private String autenticar(String usuario) throws Exception {
        var respuesta = mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("username", usuario, "password", usuario + "12345678"))))
            .andExpect(status().isOk()).andReturn().getResponse();
        return "Bearer " + json.readTree(respuesta.getContentAsString()).get("accessToken").asText();
    }

    private String registrar() throws Exception {
        var usuario = "otro_" + UUID.randomUUID().toString().substring(0, 8);
        cuentasCreadas.add(usuario);
        var respuesta = mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("username", usuario, "password", "ClaveDePrueba2026"))))
            .andExpect(status().isCreated()).andReturn().getResponse();
        return "Bearer " + json.readTree(respuesta.getContentAsString()).get("accessToken").asText();
    }
}
