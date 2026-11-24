package com.soa.gateway.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.ExpiredJwtException;
import io.jsonwebtoken.security.SignatureException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class JwtServiceTest {

    private static final String VALID_SECRET = "test-jwt-secret-key-for-unit-tests-at-least-32-chars";

    private JwtService jwtService;

    @BeforeEach
    void setUp() {
        JwtProperties properties = new JwtProperties();
        properties.setEnabled(true);
        properties.setSecret(VALID_SECRET);
        properties.setExpirationMs(3_600_000L);
        jwtService = new JwtService(properties);
    }

    @Test
    void generateAndValidateToken_shouldSucceedAndExtractClaims() {
        String token = jwtService.generateToken("admin", "ROLE_ADMIN");

        assertNotNull(token);
        assertTrue(jwtService.isTokenValid(token));
        assertEquals("admin", jwtService.extractUsername(token));
        assertEquals("ROLE_ADMIN", jwtService.extractRole(token));
        assertEquals(3_600_000L, jwtService.getExpirationMs());

        Claims claims = jwtService.validateAndParseClaims(token);
        assertEquals("admin", claims.getSubject());
        assertEquals("ROLE_ADMIN", claims.get("role", String.class));
    }

    @Test
    void expiredToken_shouldBeRejected() {
        JwtProperties expiredProps = new JwtProperties();
        expiredProps.setSecret(VALID_SECRET);
        expiredProps.setExpirationMs(-10_000L);
        JwtService expiredJwtService = new JwtService(expiredProps);

        String expiredToken = expiredJwtService.generateToken("client", "ROLE_CLIENT");

        assertFalse(jwtService.isTokenValid(expiredToken));
        assertThrows(ExpiredJwtException.class, () -> jwtService.validateAndParseClaims(expiredToken));
    }

    @Test
    void tamperedToken_shouldBeRejected() {
        String token = jwtService.generateToken("seller", "ROLE_SELLER");
        String[] parts = token.split("\\.");
        char lastChar = parts[2].charAt(parts[2].length() - 1);
        char flipped = (lastChar == 'a') ? 'b' : 'a';
        String tamperedToken = parts[0] + "." + parts[1] + "." + parts[2].substring(0, parts[2].length() - 1) + flipped;

        assertFalse(jwtService.isTokenValid(tamperedToken));
        assertThrows(SignatureException.class, () -> jwtService.validateAndParseClaims(tamperedToken));
    }

    @Test
    void shortSecret_shouldThrowIllegalArgumentException() {
        JwtProperties shortProps = new JwtProperties();
        shortProps.setSecret("too-short-secret");

        assertThrows(IllegalArgumentException.class, () -> new JwtService(shortProps));
    }
}
