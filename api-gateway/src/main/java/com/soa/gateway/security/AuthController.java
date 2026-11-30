package com.soa.gateway.security;

import org.springframework.beans.factory.annotation.Autowired;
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
 * Contrôleur WebFlux d'authentification et d'inscription délivrant des jetons JWT HMAC-SHA256.
 */
@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

    private final JwtService jwtService;
    private final UserAccountStore userAccountStore;

    @Autowired
    public AuthController(JwtService jwtService, UserAccountStore userAccountStore) {
        this.jwtService = jwtService;
        this.userAccountStore = userAccountStore;
    }

    public AuthController(JwtService jwtService) {
        this(jwtService, new UserAccountStore("admin123", "client123", "seller123"));
    }

    @PostMapping("/login")
    public Mono<ResponseEntity<Map<String, Object>>> login(@RequestBody(required = false) LoginRequest request) {
        if (request == null || request.username() == null || request.password() == null) {
            return Mono.just(errorResponse(HttpStatus.UNAUTHORIZED, "Identifiants manquants", "/api/v1/auth/login"));
        }

        return Mono.just(userAccountStore.authenticate(request.username(), request.password())
                .map(user -> ResponseEntity.ok(buildAuthPayload(user)))
                .orElseGet(() -> errorResponse(
                        HttpStatus.UNAUTHORIZED,
                        "Nom d'utilisateur ou mot de passe invalide",
                        "/api/v1/auth/login"
                )));
    }

    @PostMapping("/register")
    public Mono<ResponseEntity<Map<String, Object>>> register(@RequestBody(required = false) RegisterRequest request) {
        if (request == null || request.username() == null || request.password() == null) {
            return Mono.just(errorResponse(
                    HttpStatus.BAD_REQUEST,
                    "Identifiant et mot de passe obligatoires",
                    "/api/v1/auth/register"
            ));
        }

        UserAccountStore.RegistrationOutcome outcome = userAccountStore.register(
                request.username(),
                request.fullName(),
                request.email(),
                request.password(),
                request.role(),
                request.shopName()
        );

        return Mono.just(switch (outcome.status()) {
            case CREATED -> ResponseEntity.status(HttpStatus.CREATED).body(buildAuthPayload(outcome.user()));
            case CONFLICT -> errorResponse(HttpStatus.CONFLICT, outcome.errorMessage(), "/api/v1/auth/register");
            case INVALID -> errorResponse(HttpStatus.BAD_REQUEST, outcome.errorMessage(), "/api/v1/auth/register");
        });
    }

    private Map<String, Object> buildAuthPayload(UserAccountStore.StoredUser user) {
        String token = jwtService.generateToken(user.username(), user.role());
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("token", token);
        body.put("tokenType", "Bearer");
        body.put("username", user.username());
        body.put("fullName", user.fullName());
        body.put("email", user.email());
        body.put("role", user.role());
        if (user.shopName() != null && !user.shopName().isBlank()) {
            body.put("shopName", user.shopName());
        }
        body.put("expiresInMs", jwtService.getExpirationMs());
        return body;
    }

    private ResponseEntity<Map<String, Object>> errorResponse(HttpStatus status, String message, String path) {
        Map<String, Object> error = new LinkedHashMap<>();
        error.put("timestamp", Instant.now().toString());
        error.put("status", status.value());
        error.put("error", status.getReasonPhrase());
        error.put("message", message);
        error.put("path", path);
        return ResponseEntity.status(status).body(error);
    }

    public record LoginRequest(String username, String password) {
    }

    public record RegisterRequest(String username, String fullName, String email, String password, String role, String shopName) {
    }
}
