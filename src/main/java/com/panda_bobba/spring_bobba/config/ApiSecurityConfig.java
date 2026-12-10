package com.panda_bobba.spring_bobba.config;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.interfaces.RSAPublicKey;
import java.util.Map;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.nimbusds.jose.jwk.JWKSet;
import com.nimbusds.jose.jwk.RSAKey;
import com.nimbusds.jose.jwk.source.ImmutableJWKSet;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.ProviderManager;
import org.springframework.security.authentication.dao.DaoAuthenticationProvider;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtValidators;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.security.oauth2.server.resource.web.BearerTokenAuthenticationEntryPoint;
import org.springframework.security.oauth2.server.resource.web.access.BearerTokenAccessDeniedHandler;
import org.springframework.security.web.SecurityFilterChain;

@Configuration
public class ApiSecurityConfig {
    public static final String ISSUER = "panda-bobba";

    @Bean
    KeyPair jwtKeys() throws GeneralSecurityException {
        var generator = KeyPairGenerator.getInstance("RSA");
        generator.initialize(2048);
        return generator.generateKeyPair();
    }

    @Bean
    JwtEncoder jwtEncoder(KeyPair jwtKeys) {
        var key = new RSAKey.Builder((RSAPublicKey) jwtKeys.getPublic())
            .privateKey(jwtKeys.getPrivate()).keyID(ISSUER).build();
        return new NimbusJwtEncoder(new ImmutableJWKSet<>(new JWKSet(key)));
    }

    @Bean
    JwtDecoder jwtDecoder(KeyPair jwtKeys) {
        var decoder = NimbusJwtDecoder.withPublicKey((RSAPublicKey) jwtKeys.getPublic()).build();
        decoder.setJwtValidator(JwtValidators.createDefaultWithIssuer(ISSUER));
        return decoder;
    }

    @Bean
    AuthenticationManager apiAuthenticationManager(UserDetailsService users, PasswordEncoder passwords) {
        var provider = new DaoAuthenticationProvider(users);
        provider.setPasswordEncoder(passwords);
        return new ProviderManager(provider);
    }

    @Bean
    @Order(1)
    SecurityFilterChain apiSecurity(HttpSecurity http, ObjectMapper json, UserDetailsService users) throws Exception {
        var converter = new JwtAuthenticationConverter();
        // Los permisos deben reflejar el estado vigente en la BD, no solo el JWT emitido.
        // Así deshabilitar una cuenta revoca inmediatamente su acceso a la API.
        converter.setJwtGrantedAuthoritiesConverter(jwt -> {
            var user = users.loadUserByUsername(jwt.getSubject());
            if (!user.isEnabled() || !user.isAccountNonLocked()) {
                throw new OAuth2AuthenticationException("invalid_token");
            }
            return user.getAuthorities().stream().map(authority -> (GrantedAuthority) authority).toList();
        });

        var bearerEntry = new BearerTokenAuthenticationEntryPoint();
        var bearerDenied = new BearerTokenAccessDeniedHandler();
        http.securityMatcher("/api/**")
            .csrf(csrf -> csrf.disable())
            .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .authorizeHttpRequests(a -> a
                .requestMatchers(HttpMethod.POST, "/api/auth/login", "/api/auth/register").permitAll()
                // Menú, categorías, equipo y fotos son públicos: cualquiera puede ver la tienda.
                .requestMatchers(HttpMethod.GET, "/api/carta", "/api/carta/**", "/api/categorias", "/api/nosotros",
                    "/api/imagenes/*").permitAll()
                .requestMatchers("/api/admin/**").hasRole("ADMIN")
                .requestMatchers(HttpMethod.GET, "/api/auth/me").hasAnyRole("USER", "ADMIN")
                .requestMatchers(HttpMethod.PATCH, "/api/auth/password", "/api/auth/profile").hasAnyRole("USER", "ADMIN")
                // El personal administra pedidos existentes; solamente ROLE_USER puede comprar.
                .requestMatchers(HttpMethod.POST, "/api/pedidos").hasRole("USER")
                .requestMatchers(HttpMethod.GET, "/api/pedidos/mios").hasRole("USER")
                .requestMatchers(HttpMethod.POST, "/api/pedidos/*/cancelacion").hasRole("USER")
                .requestMatchers(HttpMethod.GET, "/api/pedidos").hasRole("ADMIN")
                // El servicio comprueba además que el cliente sea dueño del pedido (si no, responde 404).
                .requestMatchers(HttpMethod.GET, "/api/pedidos/*").hasAnyRole("USER", "ADMIN")
                .requestMatchers(HttpMethod.PATCH, "/api/pedidos/*").hasRole("ADMIN")
                .requestMatchers(HttpMethod.GET, "/api/productos", "/api/productos/*").hasAnyRole("USER", "ADMIN")
                .requestMatchers(HttpMethod.POST, "/api/productos").hasRole("ADMIN")
                .requestMatchers(HttpMethod.PUT, "/api/productos/*").hasRole("ADMIN")
                .requestMatchers(HttpMethod.DELETE, "/api/productos/*").hasRole("ADMIN")
                .requestMatchers(HttpMethod.PATCH, "/api/productos/precios").hasRole("ADMIN")
                .anyRequest().denyAll())
            .oauth2ResourceServer(o -> o
                .jwt(j -> j.jwtAuthenticationConverter(converter))
                .authenticationEntryPoint((request, response, error) -> {
                    bearerEntry.commence(request, response, error);
                    writeError(json, response, "La sesión es inválida o expiró. Vuelve a iniciar sesión.");
                })
                .accessDeniedHandler((request, response, error) -> {
                    bearerDenied.handle(request, response, error);
                    writeError(json, response, "Tu rol no permite realizar esta operación.");
                }));
        return http.build();
    }

    private static void writeError(ObjectMapper json, HttpServletResponse response, String message) throws IOException {
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        json.writeValue(response.getOutputStream(), Map.of("message", message));
    }
}
