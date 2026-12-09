package com.panda_bobba.spring_bobba;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.UUID;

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
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class PanelOperativoIntegrationTests {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;
    @Autowired ProductoRepository productos;
    @Autowired PedidoRepository pedidos;
    @Autowired UserRepository usuarios;

    private Long productoPrueba;
    private UUID solicitudPrueba;
    private String cuentaPrueba;

    @AfterEach
    void limpiar() {
        if (solicitudPrueba != null) pedidos.findBySolicitudId(solicitudPrueba)
            .ifPresent(p -> pedidos.deleteById(p.getId()));
        if (productoPrueba != null) productos.findById(productoPrueba).ifPresent(productos::delete);
        if (cuentaPrueba != null) usuarios.findByUsername(cuentaPrueba).ifPresent(usuarios::delete);
    }

    private String token(String usuario, String clave) throws Exception {
        var respuesta = mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
            .content(mapper.writeValueAsString(Map.of("username", usuario, "password", clave))))
            .andExpect(status().isOk()).andReturn().getResponse();
        return "Bearer " + mapper.readTree(respuesta.getContentAsString()).path("accessToken").asText();
    }

    private String registrar() throws Exception {
        cuentaPrueba = "prueba_" + UUID.randomUUID().toString().replace("-", "").substring(0, 15);
        var respuesta = mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
            .content(mapper.writeValueAsString(Map.of("username", cuentaPrueba, "password", "ClaveTemporal2026!"))))
            .andExpect(status().isCreated()).andReturn().getResponse();
        return "Bearer " + mapper.readTree(respuesta.getContentAsString()).path("accessToken").asText();
    }

    @Test
    void permiteRetirarElLimiteDePorcionesSinBorrarLaBebida() throws Exception {
        var producto = new ProductoJPA();
        producto.setNameJPA("Té por tiempo limitado");
        producto.setDescriptionJPA("Producto de edición especial");
        producto.setImageURLJPA("/images/oreo.jpg");
        producto.setPriceJPA(8);
        producto.setCategoryJPA("Bubble Tea");
        productoPrueba = productos.save(producto).getIdJPA();
        var admin = token("admin", "admin12345678");
        mvc.perform(patch("/api/admin/inventario/{id}", productoPrueba).header("Authorization", admin)
            .contentType(MediaType.APPLICATION_JSON).content("{\"stockActual\":1,\"stockMinimo\":1}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.estado").value("BAJO"));
        mvc.perform(patch("/api/admin/inventario/{id}", productoPrueba).header("Authorization", admin)
            .contentType(MediaType.APPLICATION_JSON).content("{\"sinLimite\":true}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.estado").value("SIN_CONFIGURAR"))
            .andExpect(jsonPath("$.stockActual").value(org.hamcrest.Matchers.nullValue()));
        assertThat(productos.findById(productoPrueba).orElseThrow().getStockActual()).isNull();
        assertThat(productos.findById(productoPrueba).orElseThrow().getStockMinimo()).isNull();
        mvc.perform(patch("/api/admin/inventario/{id}", productoPrueba).header("Authorization", admin)
            .contentType(MediaType.APPLICATION_JSON).content("{\"stockActual\":7}"))
            .andExpect(status().isBadRequest());
    }

    @Test
    void inventarioEsPersistenteYLosPedidosDescuentanSinPermitirSobreventa() throws Exception {
        var producto = new ProductoJPA();
        producto.setNameJPA("Bebida para inventario");
        producto.setDescriptionJPA("Producto de prueba de stock");
        producto.setImageURLJPA("/images/oreo.jpg");
        producto.setPriceJPA(8);
        producto.setCategoryJPA("Bubble Tea");
        productoPrueba = productos.save(producto).getIdJPA();
        var admin = token("admin", "admin12345678");
        var cliente = token("user", "user12345678");

        mvc.perform(get("/api/admin/inventario")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/admin/inventario").header("Authorization", cliente)).andExpect(status().isForbidden());
        mvc.perform(patch("/api/admin/inventario/{id}", productoPrueba).header("Authorization", cliente)
            .contentType(MediaType.APPLICATION_JSON).content("{\"stockActual\":2,\"stockMinimo\":1}"))
            .andExpect(status().isForbidden());
        mvc.perform(patch("/api/admin/inventario/{id}", productoPrueba).header("Authorization", admin)
            .contentType(MediaType.APPLICATION_JSON).content("{\"stockActual\":-1,\"stockMinimo\":1}"))
            .andExpect(status().isBadRequest());
        mvc.perform(patch("/api/admin/inventario/{id}", productoPrueba).header("Authorization", admin)
            .contentType(MediaType.APPLICATION_JSON).content("{\"stockActual\":2,\"stockMinimo\":1}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.stockActual").value(2))
            .andExpect(jsonPath("$.estado").value("DISPONIBLE"));

        solicitudPrueba = UUID.randomUUID();
        var orden = Map.of("solicitudId", solicitudPrueba, "nombre", "Cliente de prueba",
            "telefono", "987654321", "items", List.of(Map.of("productoId", productoPrueba,
                "cantidad", 3, "precioUnitario", new BigDecimal("8.00"))));
        mvc.perform(post("/api/pedidos").header("Authorization", cliente)
            .contentType(MediaType.APPLICATION_JSON).content(mapper.writeValueAsString(orden)))
            .andExpect(status().isConflict());
        assertThat(productos.findById(productoPrueba).orElseThrow().getStockActual()).isEqualTo(2);
        assertThat(pedidos.findBySolicitudId(solicitudPrueba)).isEmpty();

        var valido = Map.of("solicitudId", solicitudPrueba, "nombre", "Cliente de prueba",
            "telefono", "987654321", "items", List.of(Map.of("productoId", productoPrueba,
                "cantidad", 2, "precioUnitario", new BigDecimal("8.00"))));
        var body = mapper.writeValueAsString(valido);
        var nuevo = mvc.perform(post("/api/pedidos").header("Authorization", cliente)
            .contentType(MediaType.APPLICATION_JSON).content(body))
            .andExpect(status().isCreated()).andReturn().getResponse();
        var pedidoId = mapper.readTree(nuevo.getContentAsString()).path("id").asLong();
        assertThat(productos.findById(productoPrueba).orElseThrow().getStockActual()).isZero();

        mvc.perform(post("/api/pedidos").header("Authorization", cliente)
            .contentType(MediaType.APPLICATION_JSON).content(body))
            .andExpect(status().isOk());
        assertThat(productos.findById(productoPrueba).orElseThrow().getStockActual()).isZero();
        mvc.perform(get("/api/admin/inventario").header("Authorization", admin))
            .andExpect(status().isOk());
        mvc.perform(get("/api/admin/resumen").header("Authorization", admin))
            .andExpect(status().isOk()).andExpect(jsonPath("$.stockBajo").isNumber());

        mvc.perform(patch("/api/pedidos/{id}", pedidoId).header("Authorization", admin)
            .contentType(MediaType.APPLICATION_JSON).content("{\"estado\":\"CANCELADO\"}"))
            .andExpect(status().isOk());
        assertThat(productos.findById(productoPrueba).orElseThrow().getStockActual()).isEqualTo(2);
        mvc.perform(patch("/api/pedidos/{id}", pedidoId).header("Authorization", admin)
            .contentType(MediaType.APPLICATION_JSON).content("{\"estado\":\"CANCELADO\"}"))
            .andExpect(status().isOk());
        assertThat(productos.findById(productoPrueba).orElseThrow().getStockActual()).isEqualTo(2);
    }

    @Test
    void adminSuspendeClientesYElBackendRevocaUnJwtYaEmitido() throws Exception {
        var cliente = registrar();
        var admin = token("admin", "admin12345678");
        var id = usuarios.findByUsername(cuentaPrueba).orElseThrow().getId();
        mvc.perform(get("/api/admin/usuarios").header("Authorization", cliente))
            .andExpect(status().isForbidden());
        mvc.perform(patch("/api/admin/usuarios/{id}", id).header("Authorization", cliente)
            .contentType(MediaType.APPLICATION_JSON).content("{\"enabled\":false}"))
            .andExpect(status().isForbidden());
        mvc.perform(patch("/api/admin/usuarios/{id}", id).header("Authorization", admin)
            .contentType(MediaType.APPLICATION_JSON).content("{\"enabled\":false}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.enabled").value(false));
        mvc.perform(get("/api/auth/me").header("Authorization", cliente))
            .andExpect(status().isUnauthorized());
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
            .content(mapper.writeValueAsString(Map.of("username", cuentaPrueba, "password", "ClaveTemporal2026!"))))
            .andExpect(status().isForbidden())
            .andExpect(jsonPath("$.message").value("Tu cuenta está suspendida. Comunícate con el administrador de Panda Bobba."));
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
            .content(mapper.writeValueAsString(Map.of("username", cuentaPrueba, "password", "ClaveIncorrecta2026"))))
            .andExpect(status().isUnauthorized());
        mvc.perform(patch("/api/admin/usuarios/{id}", id).header("Authorization", admin)
            .contentType(MediaType.APPLICATION_JSON).content("{\"enabled\":true}"))
            .andExpect(status().isOk());
        var adminId = usuarios.findByUsername("admin").orElseThrow().getId();
        mvc.perform(patch("/api/admin/usuarios/{id}", adminId).header("Authorization", admin)
            .contentType(MediaType.APPLICATION_JSON).content("{\"enabled\":false}"))
            .andExpect(status().isConflict());
    }

    @Test
    void perfilPermiteActualizarContrasenaConValidacionDelServidor() throws Exception {
        var cliente = registrar();
        mvc.perform(patch("/api/auth/password").header("Authorization", cliente)
            .contentType(MediaType.APPLICATION_JSON)
            .content("{\"actual\":\"incorrecta\",\"nueva\":\"NuevaClaveLarga2026!\"}"))
            .andExpect(status().isBadRequest());
        mvc.perform(patch("/api/auth/password").header("Authorization", cliente)
            .contentType(MediaType.APPLICATION_JSON)
            .content("{\"actual\":\"ClaveTemporal2026!\",\"nueva\":\"corta\"}"))
            .andExpect(status().isBadRequest());
        mvc.perform(patch("/api/auth/password").header("Authorization", cliente)
            .contentType(MediaType.APPLICATION_JSON)
            .content("{\"actual\":\"ClaveTemporal2026!\",\"nueva\":\"NuevaClaveLarga2026!\"}"))
            .andExpect(status().isNoContent());
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
            .content(mapper.writeValueAsString(Map.of("username", cuentaPrueba, "password", "ClaveTemporal2026!"))))
            .andExpect(status().isUnauthorized());
        token(cuentaPrueba, "NuevaClaveLarga2026!");
    }


    @Test
    void perfilGuardaNombreCompletoYLoExponeAlAdministrador() throws Exception {
        var cliente = registrar();
        mvc.perform(patch("/api/auth/profile").header("Authorization", cliente)
            .contentType(MediaType.APPLICATION_JSON).content("{\"nombreCompleto\":\"\"}"))
            .andExpect(status().isBadRequest());
        mvc.perform(patch("/api/auth/profile").header("Authorization", cliente)
            .contentType(MediaType.APPLICATION_JSON).content("{\"nombreCompleto\":\"Ana* 123\"}"))
            .andExpect(status().isBadRequest());
        mvc.perform(patch("/api/auth/profile").header("Authorization", cliente)
            .contentType(MediaType.APPLICATION_JSON).content("{\"nombreCompleto\":\"Carla Villanueva\"}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.nombreCompleto").value("Carla Villanueva"));
        mvc.perform(get("/api/auth/me").header("Authorization", cliente))
            .andExpect(status().isOk()).andExpect(jsonPath("$.nombreCompleto").value("Carla Villanueva"));
        assertThat(usuarios.findByUsername(cuentaPrueba).orElseThrow().getNombreCompleto())
            .isEqualTo("Carla Villanueva");
    }
}
