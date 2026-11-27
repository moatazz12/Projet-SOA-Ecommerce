package com.soa.gateway.security;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.ExpiredJwtException;
import io.jsonwebtoken.JwtException;
import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.cloud.gateway.filter.GlobalFilter;
import org.springframework.core.Ordered;
import org.springframework.core.io.buffer.DataBuffer;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.server.reactive.ServerHttpRequest;
import org.springframework.http.server.reactive.ServerHttpResponse;
import org.springframework.stereotype.Component;
import org.springframework.util.AntPathMatcher;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Filtre global Spring Cloud Gateway validant les tokens JWT Bearer sur les routes protégées
 * et propageant les headers X-Auth-User et X-Auth-Role vers les microservices aval.
 */
@Component
public class JwtAuthenticationFilter implements GlobalFilter, Ordered {

    public static final String HEADER_AUTH_USER = "X-Auth-User";
    public static final String HEADER_AUTH_ROLE = "X-Auth-Role";
    private static final String BEARER_PREFIX = "Bearer ";

    private static final List<String> PUBLIC_PATTERNS = List.of(
            "/api/v1/auth/**",
            "/actuator/**",
            "/swagger-ui/**",
            "/swagger-ui.html",
            "/api-docs/**",
            "/v3/api-docs/**",
            "/ws/*.wsdl",
            "/graphiql/**"
    );

    private static final List<String> PROTECTED_ANY_METHOD_PATTERNS = List.of(
            "/api/v1/orders/**",
            "/api/v1/notifications/**"
    );

    private final JwtService jwtService;
    private final JwtProperties jwtProperties;
    private final ObjectMapper objectMapper;
    private final AntPathMatcher pathMatcher = new AntPathMatcher();

    public JwtAuthenticationFilter(JwtService jwtService, JwtProperties jwtProperties, ObjectMapper objectMapper) {
        this.jwtService = jwtService;
        this.jwtProperties = jwtProperties;
        this.objectMapper = objectMapper;
    }

    @Override
    public int getOrder() {
        return Ordered.HIGHEST_PRECEDENCE;
    }

    @Override
    public Mono<Void> filter(ServerWebExchange exchange, GatewayFilterChain chain) {
        if (!jwtProperties.isEnabled()) {
            return chain.filter(exchange);
        }

        ServerHttpRequest request = exchange.getRequest();
        String path = request.getURI().getPath();
        HttpMethod method = request.getMethod();

        if (isPublicRoute(path, method) || !isProtectedRoute(path, method)) {
            ServerHttpRequest sanitizedRequest = request.mutate()
                    .headers(headers -> {
                        headers.remove(HEADER_AUTH_USER);
                        headers.remove(HEADER_AUTH_ROLE);
                    })
                    .build();
            return chain.filter(exchange.mutate().request(sanitizedRequest).build());
        }

        String authHeader = request.getHeaders().getFirst(HttpHeaders.AUTHORIZATION);
        if (authHeader == null || !authHeader.startsWith(BEARER_PREFIX)) {
            return writeUnauthorized(exchange, path, "Header Authorization Bearer manquant");
        }

        String token = authHeader.substring(BEARER_PREFIX.length()).trim();
        if (token.isEmpty()) {
            return writeUnauthorized(exchange, path, "Token JWT manquant");
        }

        Claims claims;
        try {
            claims = jwtService.validateAndParseClaims(token);
        } catch (ExpiredJwtException ex) {
            return writeUnauthorized(exchange, path, "Token JWT expiré");
        } catch (JwtException | IllegalArgumentException ex) {
            return writeUnauthorized(exchange, path, "Token JWT invalide");
        }

        String username = claims.getSubject();
        String role = claims.get("role", String.class);

        ServerHttpRequest mutatedRequest = request.mutate()
                .headers(headers -> {
                    headers.set(HEADER_AUTH_USER, username != null ? username : "");
                    headers.set(HEADER_AUTH_ROLE, role != null ? role : "");
                })
                .build();

        return chain.filter(exchange.mutate().request(mutatedRequest).build());
    }

    private boolean isPublicRoute(String path, HttpMethod method) {
        if (HttpMethod.OPTIONS.equals(method)) {
            return true;
        }
        for (String pattern : PUBLIC_PATTERNS) {
            if (pathMatcher.match(pattern, path)) {
                return true;
            }
        }
        return HttpMethod.GET.equals(method) && pathMatcher.match("/api/v1/products/**", path);
    }

    private boolean isProtectedRoute(String path, HttpMethod method) {
        for (String pattern : PROTECTED_ANY_METHOD_PATTERNS) {
            if (pathMatcher.match(pattern, path)) {
                return true;
            }
        }
        boolean isWriteMethod = HttpMethod.POST.equals(method)
                || HttpMethod.PUT.equals(method)
                || HttpMethod.DELETE.equals(method)
                || HttpMethod.PATCH.equals(method);
        return isWriteMethod && pathMatcher.match("/api/v1/products/**", path);
    }

    private Mono<Void> writeUnauthorized(ServerWebExchange exchange, String path, String message) {
        ServerHttpResponse response = exchange.getResponse();
        response.setStatusCode(HttpStatus.UNAUTHORIZED);
        response.getHeaders().setContentType(MediaType.APPLICATION_JSON);

        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("timestamp", Instant.now().toString());
        payload.put("status", HttpStatus.UNAUTHORIZED.value());
        payload.put("error", HttpStatus.UNAUTHORIZED.getReasonPhrase());
        payload.put("message", message);
        payload.put("path", path);

        byte[] bytes;
        try {
            bytes = objectMapper.writeValueAsBytes(payload);
        } catch (JsonProcessingException ex) {
            bytes = ("{\"status\":401,\"error\":\"Unauthorized\",\"message\":\"" + message + "\"}")
                    .getBytes(StandardCharsets.UTF_8);
        }
        DataBuffer buffer = response.bufferFactory().wrap(bytes);
        return response.writeWith(Mono.just(buffer));
    }
}
