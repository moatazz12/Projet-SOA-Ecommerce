package com.soa.product.config;

import com.soa.product.dto.ProductResponseDTO;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.data.redis.serializer.RedisSerializationContext.SerializationPair;

import java.math.BigDecimal;
import java.nio.ByteBuffer;
import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

@DisplayName("Tests de sérialisation du cache Redis - RedisConfig")
class RedisConfigTest {

    private final SerializationPair<Object> valuePair = new RedisConfig()
            .redisCacheConfiguration()
            .getValueSerializationPair();

    private Object roundTrip(Object value) {
        ByteBuffer bytes = valuePair.write(value);
        return valuePair.read(bytes);
    }

    @Test
    @DisplayName("Une liste de produits doit être relue depuis Redis sans erreur (régression HTTP 500)")
    void shouldRoundTripProductList() {
        List<ProductResponseDTO> products = new ArrayList<>(List.of(
                new ProductResponseDTO(1L, "MacBook Pro", new BigDecimal("1999.99"), 20, "seller-1", "Ordinateurs"),
                new ProductResponseDTO(2L, "Souris", new BigDecimal("49.90"), 100, "seller-2", "Accessoires")
        ));

        Object restored = roundTrip(products);

        assertThat(restored).isInstanceOf(List.class);
        @SuppressWarnings("unchecked")
        List<ProductResponseDTO> list = (List<ProductResponseDTO>) restored;
        assertThat(list).hasSize(2);
        assertThat(list.get(0).getName()).isEqualTo("MacBook Pro");
        assertThat(list.get(1).getPrice()).isEqualByComparingTo("49.90");
    }

    @Test
    @DisplayName("Un produit unitaire doit être relu depuis Redis sans erreur")
    void shouldRoundTripSingleProduct() {
        ProductResponseDTO product = new ProductResponseDTO(
                1L, "MacBook Pro", new BigDecimal("1999.99"), 20, "seller-1", "Ordinateurs");

        Object restored = roundTrip(product);

        assertThat(restored).isInstanceOf(ProductResponseDTO.class);
        assertThat(((ProductResponseDTO) restored).getSellerId()).isEqualTo("seller-1");
    }
}
