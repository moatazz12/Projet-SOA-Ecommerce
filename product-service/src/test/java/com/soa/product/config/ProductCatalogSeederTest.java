package com.soa.product.config;

import com.soa.product.model.Product;
import com.soa.product.repository.ProductRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@DisplayName("ProductCatalogSeeder - initialisation du catalogue multi-vendeurs MOSAIK")
class ProductCatalogSeederTest {

    @Mock
    private ProductRepository productRepository;

    @InjectMocks
    private ProductCatalogSeeder seeder;

    @Test
    @DisplayName("Insère 20 produits multi-vendeurs lorsque la base est vide")
    @SuppressWarnings("unchecked")
    void shouldSeedCatalogWhenRepositoryIsEmpty() {
        when(productRepository.count()).thenReturn(0L);

        seeder.run();

        ArgumentCaptor<List<Product>> captor = ArgumentCaptor.forClass(List.class);
        verify(productRepository).saveAll(captor.capture());
        List<Product> seeded = captor.getValue();
        assertThat(seeded).hasSize(20);
        assertThat(seeded)
                .extracting(Product::getSellerId)
                .contains(
                        "seller-novatech",
                        "seller-nordic",
                        "seller-kinetix",
                        "seller-lumiere",
                        "seller-atelier"
                );
    }

    @Test
    @DisplayName("Ne réinsère rien lorsque des produits existent déjà")
    void shouldSkipSeedingWhenProductsAlreadyExist() {
        when(productRepository.count()).thenReturn(5L);

        seeder.run();

        verify(productRepository, never()).saveAll(anyList());
    }
}
