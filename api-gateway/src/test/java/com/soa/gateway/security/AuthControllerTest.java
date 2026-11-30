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
                .jsonPath("$.role").isEqualTo("ROLE_SELLER")
                .jsonPath("$.shopName").isEqualTo("NovaTech Studio");
    }

    @Test
    void register_newSellerWithShopName_shouldPersistAndReturnShopName() {
        webTestClient.post()
                .uri("/api/v1/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .bodyValue(Map.of(
                        "username", "amina.mode",
                        "fullName", "Amina Kallel",
                        "email", "amina@example.com",
                        "password", "secret2026",
                        "role", "ROLE_SELLER",
                        "shopName", "Maison Azur Paris"
                ))
                .exchange()
                .expectStatus().isCreated()
                .expectBody()
                .jsonPath("$.username").isEqualTo("amina.mode")
                .jsonPath("$.role").isEqualTo("ROLE_SELLER")
                .jsonPath("$.shopName").isEqualTo("Maison Azur Paris");

        webTestClient.post()
                .uri("/api/v1/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .bodyValue(Map.of("username", "amina.mode", "password", "secret2026"))
                .exchange()
                .expectStatus().isOk()
                .expectBody()
                .jsonPath("$.role").isEqualTo("ROLE_SELLER")
                .jsonPath("$.shopName").isEqualTo("Maison Azur Paris");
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

    @Test
    void register_newClientAndSeller_shouldReturn201AndAllowLogin() {
        webTestClient.post()
                .uri("/api/v1/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .bodyValue(Map.of(
                        "username", "sarah.client",
                        "fullName", "Sarah Ben Ali",
                        "email", "sarah@example.com",
                        "password", "secret2026",
                        "role", "ROLE_CLIENT"
                ))
                .exchange()
                .expectStatus().isCreated()
                .expectBody()
                .jsonPath("$.token").isNotEmpty()
                .jsonPath("$.username").isEqualTo("sarah.client")
                .jsonPath("$.fullName").isEqualTo("Sarah Ben Ali")
                .jsonPath("$.role").isEqualTo("ROLE_CLIENT");

        webTestClient.post()
                .uri("/api/v1/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .bodyValue(Map.of("username", "sarah.client", "password", "secret2026"))
                .exchange()
                .expectStatus().isOk()
                .expectBody()
                .jsonPath("$.username").isEqualTo("sarah.client")
                .jsonPath("$.role").isEqualTo("ROLE_CLIENT");
    }

    @Test
    void register_duplicateUsername_shouldReturn409() {
        webTestClient.post()
                .uri("/api/v1/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .bodyValue(Map.of(
                        "username", "client",
                        "fullName", "Duplicate",
                        "email", "dup@example.com",
                        "password", "secret2026",
                        "role", "ROLE_CLIENT"
                ))
                .exchange()
                .expectStatus().isEqualTo(409)
                .expectBody()
                .jsonPath("$.status").isEqualTo(409);
    }

    @Test
    void register_disallowedRoleAdmin_shouldReturn400() {
        webTestClient.post()
                .uri("/api/v1/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .bodyValue(Map.of(
                        "username", "hacker",
                        "password", "secret2026",
                        "role", "ROLE_ADMIN"
                ))
                .exchange()
                .expectStatus().isBadRequest();
    }
}
