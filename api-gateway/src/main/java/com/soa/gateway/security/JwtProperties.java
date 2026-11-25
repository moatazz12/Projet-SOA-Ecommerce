package com.soa.gateway.security;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Propriétés de configuration JWT externalisées (prefix = "jwt").
 */
@ConfigurationProperties(prefix = "jwt")
public class JwtProperties {

    private boolean enabled = true;
    private String secret;
    private long expirationMs = 86_400_000L;

    public boolean isEnabled() {
        return enabled;
    }

    public void setEnabled(boolean enabled) {
        this.enabled = enabled;
    }

    public String getSecret() {
        return secret;
    }

    public void setSecret(String secret) {
        this.secret = secret;
    }

    public long getExpirationMs() {
        return expirationMs;
    }

    public void setExpirationMs(long expirationMs) {
        this.expirationMs = expirationMs;
    }
}
