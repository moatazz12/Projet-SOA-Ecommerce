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
 * Initialise automatiquement un catalogue multi-vendeurs complet de 20 articles au premier démarrage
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
                new Product("Asus ZenBook Pro Dual Screen", new BigDecimal("1899.00"), 12, "seller-novatech", "Informatique"),
                new Product("iPad Mini Starlight Studio", new BigDecimal("649.00"), 24, "seller-novatech", "Informatique"),
                new Product("Smartphone Nova 15 Pro Titanium", new BigDecimal("1099.00"), 21, "seller-atelier", "Smartphones"),
                new Product("Smartphone Galaxy S25 Ultra", new BigDecimal("1249.00"), 16, "seller-novatech", "Smartphones"),
                new Product("Smartphone Pixel 9 Pro Ceramic", new BigDecimal("949.00"), 19, "seller-atelier", "Smartphones"),
                new Product("Casque Studio Aura Pearl ANC", new BigDecimal("389.00"), 26, "seller-nordic", "Audio"),
                new Product("Casque AirPods Max Silver", new BigDecimal("579.00"), 14, "seller-nordic", "Audio"),
                new Product("Ecouteurs Sans-Fil Crystal Pods", new BigDecimal("199.00"), 40, "seller-nordic", "Audio"),
                new Product("Montre Connectee Titanium Ultra", new BigDecimal("479.00"), 22, "seller-kinetix", "Accessoires"),
                new Product("Montre Automatique Acier Prestige", new BigDecimal("689.00"), 10, "seller-atelier", "Accessoires"),
                new Product("Station Charge Sans-Fil AirPower", new BigDecimal("129.00"), 35, "seller-novatech", "Accessoires"),
                new Product("Enceinte Sculpturale Lumina", new BigDecimal("299.00"), 15, "seller-lumiere", "Maison"),
                new Product("Enceinte Connectee Echo Studio", new BigDecimal("249.00"), 19, "seller-lumiere", "Maison"),
                new Product("Lampe Ambiance Verre Givre Halo", new BigDecimal("149.00"), 20, "seller-lumiere", "Maison"),
                new Product("Vase Design Botanique Nordique", new BigDecimal("89.00"), 28, "seller-atelier", "Maison"),
                new Product("Sneaker AeroKnit Blanc Cobalt", new BigDecimal("219.00"), 34, "seller-kinetix", "Mode"),
                new Product("Sneaker Heritage Edition Limitee", new BigDecimal("269.00"), 18, "seller-kinetix", "Mode"),
                new Product("Sac Cuir Minimaliste Atelier", new BigDecimal("329.00"), 14, "seller-atelier", "Mode"),
                new Product("Lunettes Soleil Titane Polarisees", new BigDecimal("189.00"), 25, "seller-kinetix", "Mode")
        );

        productRepository.saveAll(initialCatalog);
        log.info("Catalogue initial multi-vendeurs MOSAIK chargé ({} produits).", initialCatalog.size());
    }
}
