package com.soa.gateway.security;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.reactive.server.WebTestClient;

import java.util.Map;

class AuthControllerTest {

    private static final String TEST_SECRET = "test-jwt-secret-key-for-auth-controller-32-chars-min";

    private WebTestClient webTestClient;
    private JwtService jwtService;

    @BeforeEach
    void setUp() {
        JwtProperties properties = new JwtProperties();
        properties.setEnabled(true);
        properties.setSecret(TEST_SECRET);
        properties.setExpirationMs(86_400_000L);
        jwtService = new JwtService(properties);

        AuthController controller = new AuthController(jwtService);
        webTestClient = WebTestClient.bindToController(controller).build();
    }

    @Test
    void login_withValidAdminCredentials_shouldReturn200AndFullPayload() {
        webTestClient.post()
                .uri("/api/v1/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .bodyValue(Map.of("username", "admin", "password", "admin123"))
                .exchange()
                .expectStatus().isOk()
                .expectBody()
                .jsonPath("$.token").isNotEmpty()
                .jsonPath("$.tokenType").isEqualTo("Bearer")
                .jsonPath("$.username").isEqualTo("admin")
                .jsonPath("$.role").isEqualTo("ROLE_ADMIN")
                .jsonPath("$.expiresInMs").isEqualTo(86_400_000);
    }

    @Test
    void login_withValidClientAndSellerCredentials_shouldReturnExpectedRoles() {
        webTestClient.post()
                .uri("/api/v1/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .bodyValue(Map.of("username", "client", "password", "client123"))
                .exchange()
                .expectStatus().isOk()
                .expectBody()
                .jsonPath("$.username").isEqualTo("client")
                .jsonPath("$.role").isEqualTo("ROLE_CLIENT");

        webTestClient.post()
                .uri("/api/v1/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .bodyValue(Map.of("username", "seller", "password", "seller123"))
                .exchange()
                .expectStatus().isOk()
                .expectBody()
                .jsonPath("$.username").isEqualTo("seller")
                .jsonPath("$.role").isEqualTo("ROLE_SELLER");
    }

    @Test
    void login_withWrongPassword_shouldReturn401() {
        webTestClient.post()
                .uri("/api/v1/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .bodyValue(Map.of("username", "admin", "password", "wrong-password"))
                .exchange()
                .expectStatus().isUnauthorized()
                .expectBody()
                .jsonPath("$.status").isEqualTo(401)
                .jsonPath("$.error").isEqualTo("Unauthorized")
                .jsonPath("$.path").isEqualTo("/api/v1/auth/login");
    }

    @Test
    void login_withUnknownUser_shouldReturn401() {
        webTestClient.post()
                .uri("/api/v1/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .bodyValue(Map.of("username", "unknown", "password", "admin123"))
                .exchange()
                .expectStatus().isUnauthorized();
    }
}
