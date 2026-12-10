package com.panda_bobba.spring_bobba;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.panda_bobba.spring_bobba.repositories.ProductoRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.security.oauth2.jwt.*;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AvanceDosIntegrationTests {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired ProductoRepository repository;
    @Autowired JwtEncoder encoder;
    private String login(String usuario, String clave) throws Exception {
        var result = mvc.perform(post("/api/auth/login").contentType("application/json")
            .content(json.writeValueAsString(Map.of("username",usuario,"password",clave))))
            .andExpect(status().isOk())
            .andExpect(header().string("Cache-Control", "no-store"))
            .andExpect(jsonPath("tokenType").value("Bearer")).andReturn();
        return "Bearer "+json.readTree(result.getResponse().getContentAsString()).get("accessToken").asText();
    }
    private Map<String,Object> datos(String nombre, double precio) {
        return Map.of("nombre",nombre,"descripcion","Producto de prueba","categoria","Bubble Tea","precio",precio,"imagen","/images/oreo.jpg");
    }
    @Test void jwtYRolesRechazanAccesosIncorrectos() throws Exception {
        mvc.perform(get("/api/productos"))
            .andExpect(status().isUnauthorized())
            .andExpect(header().string("WWW-Authenticate", "Bearer"))
            .andExpect(jsonPath("$.message").isString());
        mvc.perform(get("/api/productos").header("Authorization","Bearer incorrecto")).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/auth/login").contentType("application/json").content("{\"username\":\"admin\",\"password\":\"incorrecta\"}"))
            .andExpect(status().isUnauthorized());
        var user = login("user","user12345678");
        mvc.perform(get("/api/auth/me").header("Authorization", user))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.username").value("user"))
            .andExpect(jsonPath("$.roles[0].authority").value("ROLE_USER"));
        mvc.perform(get("/api/categorias").header("Authorization", user))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$[0]").value("Bubble Tea"));
        mvc.perform(get("/api/productos").header("Authorization",user)).andExpect(status().isOk());
        mvc.perform(post("/api/productos").header("Authorization",user).contentType("application/json").content(json.writeValueAsString(datos("Sin permiso",10))))
            .andExpect(status().isForbidden())
            .andExpect(jsonPath("$.message").value("Tu rol no permite realizar esta operación."));
        mvc.perform(put("/api/productos/1").header("Authorization",user).contentType("application/json").content(json.writeValueAsString(datos("Sin permiso",10))))
            .andExpect(status().isForbidden())
            .andExpect(jsonPath("$.message").value("Tu rol no permite realizar esta operación."));
        mvc.perform(delete("/api/productos/1").header("Authorization",user)).andExpect(status().isForbidden());
        mvc.perform(patch("/api/productos/precios").header("Authorization",user).contentType("application/json").content("{}"))
            .andExpect(status().isForbidden())
            .andExpect(jsonPath("$.message").value("Tu rol no permite realizar esta operación."));
        var claims = JwtClaimsSet.builder().issuer("panda-bobba").subject("admin")
            .issuedAt(Instant.now().minusSeconds(3600)).expiresAt(Instant.now().minusSeconds(120))
            .claim("roles",List.of("ROLE_ADMIN")).build();
        var expired = encoder.encode(JwtEncoderParameters.from(claims)).getTokenValue();
        mvc.perform(get("/api/productos").header("Authorization","Bearer "+expired)).andExpect(status().isUnauthorized());
        var token = login("admin","admin12345678");
        var altered = token.substring(0,token.lastIndexOf('.')+1)+"AAAA";
        mvc.perform(get("/api/productos").header("Authorization",altered)).andExpect(status().isUnauthorized());
    }
    @Test void crudConsultaYTransaccionPersistenYRevierten() throws Exception {
        var token = login("admin","admin12345678");
        var result = mvc.perform(post("/api/productos").header("Authorization",token).contentType("application/json")
            .content(json.writeValueAsString(datos("Prueba avance",15))))
            .andExpect(status().isCreated()).andExpect(header().exists("Location")).andReturn();
        long id = json.readTree(result.getResponse().getContentAsString()).get("id").asLong();
        try {
            assertThat(repository.findById(id).orElseThrow().getPriceJPA()).isEqualTo(15);
            mvc.perform(get("/api/productos").param("texto","Prueba avance").param("categoria","Bubble Tea").param("minimo","14").param("maximo","16")
                .header("Authorization",token)).andExpect(status().isOk()).andExpect(jsonPath("$[0].id").value(id));
            mvc.perform(get("/api/productos").param("minimo","20").param("maximo","10").header("Authorization",token)).andExpect(status().isBadRequest());
            mvc.perform(put("/api/productos/"+id).header("Authorization",token).contentType("application/json")
                .content(json.writeValueAsString(datos("Prueba editada",16))))
                .andExpect(status().isOk()).andExpect(jsonPath("precio").value(16));
            mvc.perform(patch("/api/productos/precios").header("Authorization",token).contentType("application/json")
                .content(json.writeValueAsString(Map.of("cambios",List.of(Map.of("id",id,"precio",20),Map.of("id",Long.MAX_VALUE,"precio",30))))))
                .andExpect(status().isNotFound());
            assertThat(repository.findById(id).orElseThrow().getPriceJPA()).isEqualTo(16);
            mvc.perform(patch("/api/productos/precios").header("Authorization",token).contentType("application/json")
                .content(json.writeValueAsString(Map.of("cambios",List.of(Map.of("id",id,"precio",20))))))
                .andExpect(status().isOk());
            assertThat(repository.findById(id).orElseThrow().getPriceJPA()).isEqualTo(20);
            mvc.perform(post("/api/productos").header("Authorization",token).contentType("application/json")
                .content(json.writeValueAsString(datos("Inválido",-1))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.precio").value("El precio debe ser mayor que cero"));
            mvc.perform(delete("/api/productos/"+id).header("Authorization",token)).andExpect(status().isNoContent());
            assertThat(repository.existsById(id)).isFalse();
            mvc.perform(get("/api/productos/"+id).header("Authorization",token)).andExpect(status().isNotFound());
            mvc.perform(put("/api/productos/"+id).header("Authorization",token).contentType("application/json")
                .content(json.writeValueAsString(datos("No recrear",10)))).andExpect(status().isNotFound());
        } finally { repository.deleteById(id); }
    }
    @Test void rutasDeAngularDevuelvenLaAplicacionYLosEnlacesAntiguosRedirigen() throws Exception {
        // Las rutas de la aplicación las resuelve Angular: Spring devuelve index.html.
        for (var ruta : List.of("/", "/menu", "/menu/42", "/pagar", "/pedidos/7", "/cuenta", "/ingresar",
                "/admin", "/admin/pedidos", "/admin/productos/nuevo", "/admin/productos/42", "/ruta-que-no-existe")) {
            var respuesta = mvc.perform(get(ruta)).andExpect(status().isOk()).andReturn().getResponse();
            // En "/" Spring Boot reenvía (forward) a index.html; MockMvc no ejecuta el reenvío.
            if (respuesta.getForwardedUrl() != null) {
                assertThat(respuesta.getForwardedUrl()).isEqualTo("index.html");
            } else {
                assertThat(respuesta.getContentAsString()).as(ruta).contains("<pb-raiz>");
            }
        }
        // Un archivo que falta no se confunde con una ruta de Angular.
        mvc.perform(get("/no-existe.js")).andExpect(status().isNotFound());
        mvc.perform(get("/images/no-existe.jpg")).andExpect(status().isNotFound());

        // Marcadores de la versión anterior.
        var redirecciones = Map.of(
            "/panel", "/admin", "/gestion", "/admin", "/mi-cuenta", "/cuenta", "/login", "/ingresar",
            "/productos", "/menu", "/inicio", "/", "/gestion-catalogo/carta", "/menu",
            "/gestion-catalogo/carta/5", "/menu/5", "/gestion-catalogo/productos/5/editar", "/admin/productos/5",
            "/gestion-catalogo/mis-pedidos", "/pedidos");
        for (var entrada : redirecciones.entrySet()) {
            mvc.perform(get(entrada.getKey())).andExpect(status().is3xxRedirection())
                .andExpect(redirectedUrl(entrada.getValue()));
        }
    }

    @Test void sitioPublicoEnviaCabecerasDeSeguridad() throws Exception {
        mvc.perform(get("/menu"))
            .andExpect(header().string("X-Content-Type-Options", "nosniff"))
            .andExpect(header().string("Content-Security-Policy", org.hamcrest.Matchers.containsString("frame-ancestors 'none'")));
    }
}
