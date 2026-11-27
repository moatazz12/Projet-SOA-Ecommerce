package com.soa.product.config;

import com.soa.product.model.Product;
import com.soa.product.repository.ProductRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.util.List;

/**
 * Initialise automatiquement un catalogue multi-vendeurs réaliste au premier démarrage
 * lorsque la base PostgreSQL est vide (activé via {@code app.catalog.seed.enabled=true}).
 */
@Component
@ConditionalOnProperty(name = "app.catalog.seed.enabled", havingValue = "true", matchIfMissing = false)
public class ProductCatalogSeeder implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(ProductCatalogSeeder.class);

    private final ProductRepository productRepository;

    public ProductCatalogSeeder(ProductRepository productRepository) {
        this.productRepository = productRepository;
    }

    @Override
    public void run(String... args) {
        if (productRepository.count() > 0) {
            log.info("Catalogue produits déjà initialisé ({} articles).", productRepository.count());
            return;
        }

        List<Product> initialCatalog = List.of(
                new Product("MacBook Air M4 Silver Edition", new BigDecimal("1499.00"), 18, "seller-novatech", "Informatique"),
                new Product("Casque Studio Aura Pearl ANC", new BigDecimal("389.00"), 26, "seller-nordic", "Audio"),
                new Product("Montre Connectée Titanium Ultra", new BigDecimal("479.00"), 22, "seller-kinetix", "Accessoires"),
                new Product("Enceinte Sculpturale Lumina Oak", new BigDecimal("299.00"), 15, "seller-lumiere", "Maison"),
                new Product("Sneaker AeroKnit Blanc Cobalt", new BigDecimal("219.00"), 34, "seller-kinetix", "Mode"),
                new Product("Clavier Mécanique Aluminium Pro", new BigDecimal("169.00"), 28, "seller-novatech", "Informatique"),
                new Product("Écouteurs Sans-Fil Crystal Pods", new BigDecimal("199.00"), 40, "seller-nordic", "Audio"),
                new Product("Lampe Ambiance Verre Givré Halo", new BigDecimal("149.00"), 20, "seller-lumiere", "Maison")
        );

        productRepository.saveAll(initialCatalog);
        log.info("Catalogue initial multi-vendeurs chargé avec succès ({} produits).", initialCatalog.size());
    }
}
