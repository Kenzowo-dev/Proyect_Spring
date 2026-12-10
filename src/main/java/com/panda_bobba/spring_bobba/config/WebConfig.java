package com.panda_bobba.spring_bobba.config;

import java.io.IOException;
import java.time.Duration;

import org.springframework.context.annotation.Configuration;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;
import org.springframework.web.servlet.resource.PathResourceResolver;

/**
 * Sirve la compilación de Angular desde classpath:/static/.
 * Las rutas de la aplicación (/menu, /admin/pedidos, /pedidos/12...) devuelven index.html y Angular
 * decide qué pantalla mostrar. Los archivos con nombre versionado se guardan en caché un año;
 * index.html se revalida siempre para que cada despliegue llegue de inmediato.
 * En application.properties se desactivan los manejadores estáticos por defecto (spring.web.resources.add-mappings=false).
 */
@Configuration
public class WebConfig implements WebMvcConfigurer {
    private static final String ESTATICOS = "classpath:/static/";

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        registry.addResourceHandler("/*.js", "/*.css")
            .addResourceLocations(ESTATICOS)
            .setCacheControl(CacheControl.maxAge(Duration.ofDays(365)).cachePublic().immutable());
        registry.addResourceHandler("/media/**")
            .addResourceLocations(ESTATICOS + "media/")
            .setCacheControl(CacheControl.maxAge(Duration.ofDays(365)).cachePublic().immutable());
        registry.addResourceHandler("/images/**")
            .addResourceLocations(ESTATICOS + "images/")
            .setCacheControl(CacheControl.maxAge(Duration.ofDays(7)).cachePublic());
        registry.addResourceHandler("/**")
            .addResourceLocations(ESTATICOS)
            .setCacheControl(CacheControl.noCache())
            .resourceChain(false)
            .addResolver(new AplicacionAngular());
    }

    /** Devuelve el archivo pedido si existe; si es una ruta de Angular, devuelve index.html. */
    static class AplicacionAngular extends PathResourceResolver {
        @Override
        protected Resource getResource(String ruta, Resource ubicacion) throws IOException {
            if (!ruta.isEmpty()) {
                var archivo = ubicacion.createRelative(ruta);
                if (archivo.exists() && archivo.isReadable() && !ruta.endsWith("/")) {
                    return archivo;
                }
                // Una ruta de API desconocida o un archivo que falta (con extensión) responde 404.
                if (ruta.startsWith("api/") || ruta.substring(ruta.lastIndexOf('/') + 1).contains(".")) {
                    return null;
                }
            }
            var indice = ubicacion.createRelative("index.html");
            return indice.exists() && indice.isReadable() ? indice : null;
        }
    }
}
