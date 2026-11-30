package com.soa.gateway.security;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.mock.http.server.reactive.MockServerHttpRequest;
import org.springframework.mock.web.server.MockServerWebExchange;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

import java.util.List;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;

class JwtAuthenticationFilterTest {

    private static final String TEST_SECRET = "test-jwt-secret-key-for-gateway-filter-32-chars-min";

    private JwtProperties jwtProperties;
    private JwtService jwtService;
    private ObjectMapper objectMapper;
    private JwtAuthenticationFilter filter;

    @BeforeEach
    void setUp() {
        jwtProperties = new JwtProperties();
        jwtProperties.setEnabled(true);
        jwtProperties.setSecret(TEST_SECRET);
        jwtProperties.setExpirationMs(3_600_000L);
        jwtService = new JwtService(jwtProperties);
        objectMapper = new ObjectMapper();
        filter = new JwtAuthenticationFilter(jwtService, jwtProperties, objectMapper);
    }

    @Test
    void protectedOrderRoute_withoutToken_shouldReturn401WithJsonBody() throws Exception {
        MockServerWebExchange exchange = MockServerWebExchange.from(
                MockServerHttpRequest.post("/api/v1/orders").build());
        AtomicReference<ServerWebExchange> forwarded = new AtomicReference<>();
        GatewayFilterChain chain = ex -> {
            forwarded.set(ex);
            return Mono.empty();
        };

        filter.filter(exchange, chain).block();

        assertNull(forwarded.get());
        assertEquals(HttpStatus.UNAUTHORIZED, exchange.getResponse().getStatusCode());

        String body = exchange.getResponse().getBodyAsString().block();
        assertNotNull(body);
        JsonNode json = objectMapper.readTree(body);
        assertEquals(401, json.get("status").asInt());
        assertEquals("Unauthorized", json.get("error").asText());
        assertEquals("/api/v1/orders", json.get("path").asText());
        assertNotNull(json.get("timestamp").asText());
        assertNotNull(json.get("message").asText());
    }

    @Test
    void protectedProductWriteRoute_withoutToken_shouldReturn401() {
        MockServerWebExchange exchange = MockServerWebExchange.from(
                MockServerHttpRequest.post("/api/v1/products").build());
        AtomicReference<ServerWebExchange> forwarded = new AtomicReference<>();

        filter.filter(exchange, ex -> {
            forwarded.set(ex);
            return Mono.empty();
        }).block();

        assertNull(forwarded.get());
        assertEquals(HttpStatus.UNAUTHORIZED, exchange.getResponse().getStatusCode());
    }

    @Test
    void protectedRoute_withExpiredToken_shouldReturn401() {
        JwtProperties expiredProps = new JwtProperties();
        expiredProps.setSecret(TEST_SECRET);
        expiredProps.setExpirationMs(-10_000L);
        String expiredToken = new JwtService(expiredProps).generateToken("client", "ROLE_CLIENT");

        MockServerWebExchange exchange = MockServerWebExchange.from(
                MockServerHttpRequest.get("/api/v1/notifications")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + expiredToken)
                        .build());

        filter.filter(exchange, ex -> Mono.empty()).block();

        assertEquals(HttpStatus.UNAUTHORIZED, exchange.getResponse().getStatusCode());
    }

    @Test
    void protectedRoute_withInvalidToken_shouldReturn401() {
        MockServerWebExchange exchange = MockServerWebExchange.from(
                MockServerHttpRequest.get("/api/v1/orders/42")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer invalid.jwt.token")
                        .build());

        filter.filter(exchange, ex -> Mono.empty()).block();

        assertEquals(HttpStatus.UNAUTHORIZED, exchange.getResponse().getStatusCode());
    }

    @Test
    void protectedRoute_withValidToken_shouldForwardAndPropagateHeaders() {
        String validToken = jwtService.generateToken("admin", "ROLE_ADMIN");

        MockServerWebExchange exchange = MockServerWebExchange.from(
                MockServerHttpRequest.post("/api/v1/orders")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken)
                        .build());
        AtomicReference<ServerWebExchange> forwarded = new AtomicReference<>();

        filter.filter(exchange, ex -> {
            forwarded.set(ex);
            return Mono.empty();
        }).block();

        assertNotNull(forwarded.get());
        assertEquals("admin", forwarded.get().getRequest().getHeaders().getFirst(JwtAuthenticationFilter.HEADER_AUTH_USER));
        assertEquals("ROLE_ADMIN", forwarded.get().getRequest().getHeaders().getFirst(JwtAuthenticationFilter.HEADER_AUTH_ROLE));
    }

    @Test
    void publicGetProductsRoute_withoutToken_shouldPassThrough() {
        MockServerWebExchange exchange = MockServerWebExchange.from(
                MockServerHttpRequest.get("/api/v1/products/123").build());
        AtomicReference<ServerWebExchange> forwarded = new AtomicReference<>();

        filter.filter(exchange, ex -> {
            forwarded.set(ex);
            return Mono.empty();
        }).block();

        assertNotNull(forwarded.get());
        assertNull(exchange.getResponse().getStatusCode());
    }

    @Test
    void publicRoutes_withoutToken_shouldPassThrough() {
        String[] publicPaths = {
                "/api/v1/auth/login",
                "/actuator/health",
                "/swagger-ui/index.html",
                "/api-docs/products",
                "/ws/payment.wsdl",
                "/graphiql"
        };

        for (String path : publicPaths) {
            MockServerWebExchange exchange = MockServerWebExchange.from(
                    MockServerHttpRequest.get(path).build());
            AtomicReference<ServerWebExchange> forwarded = new AtomicReference<>();

            filter.filter(exchange, ex -> {
                forwarded.set(ex);
                return Mono.empty();
            }).block();

            assertNotNull(forwarded.get(), "Route publique devrait passer : " + path);
        }
    }

    @Test
    void protectedRoute_withForgedAuthHeaders_shouldOverwriteInsteadOfAppend() {
        String validToken = jwtService.generateToken("client", "ROLE_CLIENT");

        MockServerWebExchange exchange = MockServerWebExchange.from(
                MockServerHttpRequest.post("/api/v1/orders")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken)
                        .header(JwtAuthenticationFilter.HEADER_AUTH_USER, "spoofed-admin")
                        .header(JwtAuthenticationFilter.HEADER_AUTH_ROLE, "ROLE_ADMIN")
                        .build());
        AtomicReference<ServerWebExchange> forwarded = new AtomicReference<>();

        filter.filter(exchange, ex -> {
            forwarded.set(ex);
            return Mono.empty();
        }).block();

        assertNotNull(forwarded.get());
        HttpHeaders forwardedHeaders = forwarded.get().getRequest().getHeaders();
        assertEquals(List.of("client"), forwardedHeaders.get(JwtAuthenticationFilter.HEADER_AUTH_USER));
        assertEquals(List.of("ROLE_CLIENT"), forwardedHeaders.get(JwtAuthenticationFilter.HEADER_AUTH_ROLE));
    }

    @Test
    void publicRoute_withForgedAuthHeaders_shouldStripIncomingAuthHeaders() {
        MockServerWebExchange exchange = MockServerWebExchange.from(
                MockServerHttpRequest.get("/api/v1/products/123")
                        .header(JwtAuthenticationFilter.HEADER_AUTH_USER, "spoofed-admin")
                        .header(JwtAuthenticationFilter.HEADER_AUTH_ROLE, "ROLE_ADMIN")
                        .build());
        AtomicReference<ServerWebExchange> forwarded = new AtomicReference<>();

        filter.filter(exchange, ex -> {
            forwarded.set(ex);
            return Mono.empty();
        }).block();

        assertNotNull(forwarded.get());
        HttpHeaders forwardedHeaders = forwarded.get().getRequest().getHeaders();
        assertFalse(forwardedHeaders.containsKey(JwtAuthenticationFilter.HEADER_AUTH_USER));
        assertFalse(forwardedHeaders.containsKey(JwtAuthenticationFilter.HEADER_AUTH_ROLE));
    }

    @Test
    void optionsPreflightRequests_onProtectedRoutes_withoutToken_shouldPassThrough() {
        String[] protectedPaths = {
                "/api/v1/orders",
                "/api/v1/orders/resilience/status",
                "/api/v1/notifications",
                "/api/v1/products"
        };

        for (String path : protectedPaths) {
            MockServerWebExchange exchange = MockServerWebExchange.from(
                    MockServerHttpRequest.options(path)
                            .header(HttpHeaders.ORIGIN, "http://localhost:3000")
                            .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "POST")
                            .build());
            AtomicReference<ServerWebExchange> forwarded = new AtomicReference<>();

            filter.filter(exchange, ex -> {
                forwarded.set(ex);
                return Mono.empty();
            }).block();

            assertNotNull(forwarded.get(), "Requête OPTIONS preflight devrait passer sans 401 : " + path);
            assertNull(exchange.getResponse().getStatusCode());
        }
    }

    @Test
    void disabledJwt_shouldPassThroughEvenOnProtectedRoute() {
        jwtProperties.setEnabled(false);
        MockServerWebExchange exchange = MockServerWebExchange.from(
                MockServerHttpRequest.post("/api/v1/orders").build());
        AtomicReference<ServerWebExchange> forwarded = new AtomicReference<>();

        filter.filter(exchange, ex -> {
            forwarded.set(ex);
            return Mono.empty();
        }).block();

        assertNotNull(forwarded.get());
    }
}
