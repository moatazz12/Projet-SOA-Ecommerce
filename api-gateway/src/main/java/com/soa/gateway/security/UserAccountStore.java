package com.soa.gateway.security;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Magasin de comptes utilisateurs thread-safe avec hachage salé SHA-256 et
 * persistance JSON atomique sur volume Docker ({@code auth.users.store-path}).
 */
@Component
public class UserAccountStore {

    private static final Logger log = LoggerFactory.getLogger(UserAccountStore.class);
    private static final Set<String> REGISTERABLE_ROLES = Set.of("ROLE_CLIENT", "ROLE_SELLER");

    private final Map<String, StoredUser> users = new ConcurrentHashMap<>();
    private final ObjectMapper objectMapper;
    private final Path storePath;
    private final SecureRandom secureRandom = new SecureRandom();
    private final Object fileLock = new Object();

    @Autowired
    public UserAccountStore(
            ObjectMapper objectMapper,
            @Value("${auth.demo.admin-password:${AUTH_ADMIN_PASSWORD:admin123}}") String adminPassword,
            @Value("${auth.demo.client-password:${AUTH_CLIENT_PASSWORD:client123}}") String clientPassword,
            @Value("${auth.demo.seller-password:${AUTH_SELLER_PASSWORD:seller123}}") String sellerPassword,
            @Value("${auth.users.store-path:${AUTH_USERS_STORE_PATH:}}") String storePathValue) {
        this.objectMapper = objectMapper.copy().enable(SerializationFeature.INDENT_OUTPUT);
        this.storePath = (storePathValue == null || storePathValue.isBlank())
                ? null
                : Path.of(storePathValue.trim());

        loadFromDisk();
        boolean seeded = false;
        seeded |= seedDefaultIfAbsent("admin", "Administrateur Plateforme", "admin@mosaik-market.com", adminPassword, "ROLE_ADMIN", null);
        seeded |= seedDefaultIfAbsent("client", "Client Démo", "client@mosaik-market.com", clientPassword, "ROLE_CLIENT", null);
        seeded |= seedDefaultIfAbsent("seller", "Vendeur Boutique", "seller@mosaik-market.com", sellerPassword, "ROLE_SELLER", "NovaTech Studio");
        StoredUser demoSeller = users.get("seller");
        if (demoSeller != null && (demoSeller.shopName() == null || demoSeller.shopName().isBlank())) {
            users.put("seller", new StoredUser(
                    demoSeller.username(),
                    demoSeller.fullName(),
                    demoSeller.email(),
                    demoSeller.role(),
                    demoSeller.salt(),
                    demoSeller.passwordHash(),
                    "NovaTech Studio"
            ));
            seeded = true;
        }
        if (seeded) {
            saveToDisk();
        }
    }

    public UserAccountStore(String adminPassword, String clientPassword, String sellerPassword) {
        this(new ObjectMapper(), adminPassword, clientPassword, sellerPassword, "");
    }

    public Optional<StoredUser> authenticate(String rawUsername, String rawPassword) {
        if (rawUsername == null || rawPassword == null) {
            return Optional.empty();
        }
        String key = normalizeUsername(rawUsername);
        StoredUser user = users.get(key);
        if (user == null) {
            return Optional.empty();
        }
        String candidateHash = hashPassword(rawPassword, user.salt());
        return MessageDigest.isEqual(
                candidateHash.getBytes(StandardCharsets.UTF_8),
                user.passwordHash().getBytes(StandardCharsets.UTF_8)
        ) ? Optional.of(user) : Optional.empty();
    }

    public RegistrationOutcome register(
            String rawUsername,
            String rawFullName,
            String rawEmail,
            String rawPassword,
            String requestedRole) {
        return register(rawUsername, rawFullName, rawEmail, rawPassword, requestedRole, null);
    }

    public RegistrationOutcome register(
            String rawUsername,
            String rawFullName,
            String rawEmail,
            String rawPassword,
            String requestedRole,
            String rawShopName) {
        String key = normalizeUsername(rawUsername);
        if (key.length() < 3 || !key.matches("[a-z0-9._-]+")) {
            return RegistrationOutcome.invalid("L'identifiant doit contenir au moins 3 caractères (lettres, chiffres, . _ -).");
        }
        if (rawPassword == null || rawPassword.length() < 6) {
            return RegistrationOutcome.invalid("Le mot de passe doit contenir au moins 6 caractères.");
        }

        String normalizedRole = normalizeRegisterRole(requestedRole);
        if (!REGISTERABLE_ROLES.contains(normalizedRole)) {
            return RegistrationOutcome.invalid("Rôle non autorisé pour l'inscription.");
        }

        String fullName = (rawFullName != null && !rawFullName.isBlank()) ? rawFullName.trim() : key;
        String email = (rawEmail != null && !rawEmail.isBlank()) ? rawEmail.trim() : key + "@mosaik-market.com";
        String shopName = null;
        if ("ROLE_SELLER".equals(normalizedRole)) {
            shopName = (rawShopName != null && !rawShopName.isBlank())
                    ? rawShopName.trim()
                    : "Boutique " + fullName;
        }

        String salt = generateSalt();
        String hash = hashPassword(rawPassword, salt);
        StoredUser newUser = new StoredUser(key, fullName, email, normalizedRole, salt, hash, shopName);

        StoredUser existing = users.putIfAbsent(key, newUser);
        if (existing != null) {
            return RegistrationOutcome.conflict("Cet identifiant est déjà utilisé.");
        }

        saveToDisk();
        return RegistrationOutcome.created(newUser);
    }

    private boolean seedDefaultIfAbsent(
            String username,
            String fullName,
            String email,
            String password,
            String role,
            String shopName) {
        String key = normalizeUsername(username);
        if (users.containsKey(key)) {
            return false;
        }
        String salt = generateSalt();
        String hash = hashPassword(password, salt);
        return users.putIfAbsent(key, new StoredUser(key, fullName, email, role, salt, hash, shopName)) == null;
    }

    private static String normalizeUsername(String username) {
        return username == null ? "" : username.trim().toLowerCase(Locale.ROOT);
    }

    private static String normalizeRegisterRole(String rawRole) {
        if (rawRole == null || rawRole.isBlank()) {
            return "ROLE_CLIENT";
        }
        String upper = rawRole.trim().toUpperCase(Locale.ROOT);
        if (upper.equals("CLIENT") || upper.equals("ROLE_CLIENT")) {
            return "ROLE_CLIENT";
        }
        if (upper.equals("SELLER") || upper.equals("ROLE_SELLER")) {
            return "ROLE_SELLER";
        }
        return upper;
    }

    private String generateSalt() {
        byte[] bytes = new byte[16];
        secureRandom.nextBytes(bytes);
        return Base64.getEncoder().encodeToString(bytes);
    }

    private static String hashPassword(String rawPassword, String salt) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            md.update(salt.getBytes(StandardCharsets.UTF_8));
            byte[] digest = md.digest(rawPassword.getBytes(StandardCharsets.UTF_8));
            return Base64.getEncoder().encodeToString(digest);
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("Algorithme SHA-256 indisponible", ex);
        }
    }

    private void loadFromDisk() {
        if (storePath == null || !Files.exists(storePath)) {
            return;
        }
        synchronized (fileLock) {
            try {
                List<StoredUser> loaded = objectMapper.readValue(
                        storePath.toFile(),
                        new TypeReference<List<StoredUser>>() {}
                );
                for (StoredUser u : loaded) {
                    if (u.username() != null && u.passwordHash() != null) {
                        users.put(normalizeUsername(u.username()), u);
                    }
                }
                log.info("{} compte(s) utilisateur chargés depuis {}", users.size(), storePath);
            } catch (IOException ex) {
                log.warn("Impossible de lire le magasin utilisateurs {}: {}", storePath, ex.getMessage());
            }
        }
    }

    private void saveToDisk() {
        if (storePath == null) {
            return;
        }
        synchronized (fileLock) {
            try {
                Path parent = storePath.getParent();
                if (parent != null) {
                    Files.createDirectories(parent);
                }
                Path tempFile = storePath.resolveSibling(storePath.getFileName() + ".tmp");
                objectMapper.writeValue(tempFile.toFile(), new ArrayList<>(users.values()));
                Files.move(tempFile, storePath, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
            } catch (IOException ex) {
                log.warn("Impossible de sauvegarder le magasin utilisateurs {}: {}", storePath, ex.getMessage());
            }
        }
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record StoredUser(
            String username,
            String fullName,
            String email,
            String role,
            String salt,
            String passwordHash,
            String shopName) {
    }

    public record RegistrationOutcome(Status status, StoredUser user, String errorMessage) {
        public enum Status {
            CREATED, INVALID, CONFLICT
        }

        public static RegistrationOutcome created(StoredUser user) {
            return new RegistrationOutcome(Status.CREATED, user, null);
        }

        public static RegistrationOutcome invalid(String message) {
            return new RegistrationOutcome(Status.INVALID, null, message);
        }

        public static RegistrationOutcome conflict(String message) {
            return new RegistrationOutcome(Status.CONFLICT, null, message);
        }
    }
}
