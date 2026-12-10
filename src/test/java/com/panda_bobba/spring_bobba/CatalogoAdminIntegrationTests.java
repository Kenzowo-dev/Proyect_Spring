package com.panda_bobba.spring_bobba;

import java.util.Map;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.panda_bobba.spring_bobba.model.ProductoJPA;
import com.panda_bobba.spring_bobba.repositories.CategoriaRepository;
import com.panda_bobba.spring_bobba.repositories.ImagenRepository;
import com.panda_bobba.spring_bobba.repositories.ProductoRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasItem;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/** CRUD de categorías y subida de fotos desde el panel. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class CatalogoAdminIntegrationTests {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired ProductoRepository productos;
    @Autowired CategoriaRepository categorias;
    @Autowired ImagenRepository imagenes;

    @Test
    void crudDeCategoriasMueveLosProductosAlRenombrarYNoBorraCategoriasEnUso() throws Exception {
        var admin = autenticar("admin");
        var cliente = autenticar("user");
        var datos = Map.of("nombre", "Temporada", "descripcion", "Sabores por tiempo limitado");

        mvc.perform(post("/api/admin/categorias").contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(datos)))
            .andExpect(status().isUnauthorized());
        mvc.perform(post("/api/admin/categorias").header("Authorization", cliente)
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(datos)))
            .andExpect(status().isForbidden());

        var creada = mvc.perform(post("/api/admin/categorias").header("Authorization", admin)
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(datos)))
            .andExpect(status().isCreated())
            .andExpect(header().exists("Location"))
            .andExpect(jsonPath("$.productos").value(0))
            .andReturn().getResponse().getContentAsString();
        var id = json.readTree(creada).get("id").asLong();
        try {
            mvc.perform(post("/api/admin/categorias").header("Authorization", admin)
                    .contentType(MediaType.APPLICATION_JSON).content("{\"nombre\":\"temporada\"}"))
                .andExpect(status().isConflict());
            mvc.perform(post("/api/admin/categorias").header("Authorization", admin)
                    .contentType(MediaType.APPLICATION_JSON).content("{\"nombre\":\"   \"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.nombre").isString());

            var producto = new ProductoJPA();
            producto.setNameJPA("Mango de temporada");
            producto.setDescriptionJPA("Solo este mes");
            producto.setCategoryJPA("Temporada");
            producto.setPriceJPA(13);
            producto.setImageURLJPA("/images/oreo.jpg");
            var productoId = productos.save(producto).getIdJPA();
            try {
                mvc.perform(get("/api/carta/categorias"))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$[?(@.nombre == 'Temporada')].descripcion", hasItem("Sabores por tiempo limitado")));

                mvc.perform(delete("/api/admin/categorias/{id}", id).header("Authorization", admin))
                    .andExpect(status().isConflict())
                    .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("1 producto")));

                mvc.perform(put("/api/admin/categorias/{id}", id).header("Authorization", admin)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"nombre\":\"Edición limitada\"}"))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.nombre").value("Edición limitada"))
                    .andExpect(jsonPath("$.productos").value(1));
                assertThat(productos.findById(productoId).orElseThrow().getCategoryJPA()).isEqualTo("Edición limitada");
            } finally {
                productos.deleteById(productoId);
            }

            mvc.perform(delete("/api/admin/categorias/{id}", id).header("Authorization", admin))
                .andExpect(status().isNoContent());
            assertThat(categorias.existsById(id)).isFalse();
        } finally {
            categorias.findById(id).ifPresent(categorias::delete);
        }
    }

    @Test
    void crearUnProductoConCategoriaNuevaLaRegistraEnLaTabla() throws Exception {
        var admin = autenticar("admin");
        var datos = Map.of("nombre", "Chai de prueba", "descripcion", "Especiado", "categoria", "Infusiones",
            "precio", 8.5, "imagen", "/images/cafelate.webp", "temperatura", "CALIENTE", "destacado", true);
        var respuesta = mvc.perform(post("/api/productos").header("Authorization", admin)
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(datos)))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.temperatura").value("CALIENTE"))
            .andExpect(jsonPath("$.destacado").value(true))
            .andReturn().getResponse().getContentAsString();
        var id = json.readTree(respuesta).get("id").asLong();
        try {
            assertThat(categorias.existsByNombreIgnoreCase("Infusiones")).isTrue();
            mvc.perform(post("/api/productos").header("Authorization", admin).contentType(MediaType.APPLICATION_JSON)
                    .content(json.writeValueAsString(Map.of("nombre", "Mal", "descripcion", "x", "categoria", "x", "precio", 5,
                        "imagen", "/images/oreo.jpg", "temperatura", "TIBIA"))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.temperatura").isString());
        } finally {
            productos.deleteById(id);
            categorias.findFirstByNombreIgnoreCase("Infusiones").ifPresent(categorias::delete);
        }
    }

    @Test
    void subeFotosValidandoElTipoRealYLasSirvePublicamente() throws Exception {
        var admin = autenticar("admin");
        var cliente = autenticar("user");
        byte[] png = {(byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 0x0D, 'I', 'H', 'D', 'R'};
        var foto = new MockMultipartFile("archivo", "bebida.png", "image/png", png);

        mvc.perform(multipart("/api/admin/imagenes").file(foto).header("Authorization", cliente))
            .andExpect(status().isForbidden());
        var respuesta = mvc.perform(multipart("/api/admin/imagenes").file(foto).header("Authorization", admin))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.tipo").value("image/png"))
            .andReturn().getResponse().getContentAsString();
        var url = json.readTree(respuesta).get("url").asText();
        var id = json.readTree(respuesta).get("id").asLong();
        try {
            assertThat(url).isEqualTo("/api/imagenes/" + id);
            mvc.perform(get(url))
                .andExpect(status().isOk())
                .andExpect(content().contentType("image/png"))
                .andExpect(content().bytes(png))
                .andExpect(header().string("Cache-Control", org.hamcrest.Matchers.containsString("max-age=31536000")));
            mvc.perform(get("/api/admin/imagenes").header("Authorization", admin))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.id == " + id + ")].url", hasItem(url)));

            // Un HTML con extensión .png no pasa: se revisan los primeros bytes, no el nombre.
            var disfrazado = new MockMultipartFile("archivo", "foto.png", "image/png", "<html><script>alert(1)</script>".getBytes());
            mvc.perform(multipart("/api/admin/imagenes").file(disfrazado).header("Authorization", admin))
                .andExpect(status().isUnsupportedMediaType());
            mvc.perform(get("/api/imagenes/{id}", Long.MAX_VALUE)).andExpect(status().isNotFound());
        } finally {
            imagenes.deleteById(id);
        }
    }

    private String autenticar(String usuario) throws Exception {
        var respuesta = mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("username", usuario, "password", usuario + "12345678"))))
            .andExpect(status().isOk()).andReturn().getResponse();
        return "Bearer " + json.readTree(respuesta.getContentAsString()).get("accessToken").asText();
    }
}
