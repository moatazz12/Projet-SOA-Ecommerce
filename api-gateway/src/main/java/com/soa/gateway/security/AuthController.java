package com.soa.gateway.security;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import reactor.core.publisher.Mono;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Contrôleur WebFlux d'authentification délivrant des jetons JWT HMAC-SHA256.
 */
@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

    private final JwtService jwtService;
    private final Map<String, DemoUser> demoUsers;

    @Autowired
    public AuthController(
            JwtService jwtService,
            @Value("${auth.demo.admin-password:${AUTH_ADMIN_PASSWORD:admin123}}") String adminPassword,
            @Value("${auth.demo.client-password:${AUTH_CLIENT_PASSWORD:client123}}") String clientPassword,
            @Value("${auth.demo.seller-password:${AUTH_SELLER_PASSWORD:seller123}}") String sellerPassword) {
        this.jwtService = jwtService;
        this.demoUsers = Map.of(
                "admin", new DemoUser("admin", adminPassword, "ROLE_ADMIN"),
                "client", new DemoUser("client", clientPassword, "ROLE_CLIENT"),
                "seller", new DemoUser("seller", sellerPassword, "ROLE_SELLER")
        );
    }

    public AuthController(JwtService jwtService) {
        this(jwtService, "admin123", "client123", "seller123");
    }

    @PostMapping("/login")
    public Mono<ResponseEntity<Map<String, Object>>> login(@RequestBody(required = false) LoginRequest request) {
        if (request == null || request.username() == null || request.password() == null) {
            return Mono.just(unauthorizedResponse("Identifiants manquants"));
        }

        DemoUser user = demoUsers.get(request.username().trim());
        if (user == null || !user.password().equals(request.password())) {
            return Mono.just(unauthorizedResponse("Nom d'utilisateur ou mot de passe invalide"));
        }

        String token = jwtService.generateToken(user.username(), user.role());
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("token", token);
        body.put("tokenType", "Bearer");
        body.put("username", user.username());
        body.put("role", user.role());
        body.put("expiresInMs", jwtService.getExpirationMs());
        return Mono.just(ResponseEntity.ok(body));
    }

    private ResponseEntity<Map<String, Object>> unauthorizedResponse(String message) {
        Map<String, Object> error = new LinkedHashMap<>();
        error.put("timestamp", Instant.now().toString());
        error.put("status", HttpStatus.UNAUTHORIZED.value());
        error.put("error", HttpStatus.UNAUTHORIZED.getReasonPhrase());
        error.put("message", message);
        error.put("path", "/api/v1/auth/login");
        return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(error);
    }

    public record LoginRequest(String username, String password) {
    }

    private record DemoUser(String username, String password, String role) {
    }
}
