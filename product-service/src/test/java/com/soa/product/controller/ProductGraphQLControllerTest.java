package com.soa.product.controller;

import com.soa.product.dto.ProductResponseDTO;
import com.soa.product.exception.GraphQLExceptionHandler;
import com.soa.product.exception.ProductNotFoundException;
import com.soa.product.service.ProductService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.graphql.GraphQlTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.graphql.execution.ErrorType;
import org.springframework.graphql.test.tester.GraphQlTester;

import java.math.BigDecimal;
import java.util.List;

import static org.mockito.Mockito.when;

@GraphQlTest(ProductGraphQLController.class)
@Import(GraphQLExceptionHandler.class)
@DisplayName("Tests GraphQL ProductGraphQLController (/graphql)")
class ProductGraphQLControllerTest {

    @Autowired
    private GraphQlTester graphQlTester;

    @MockBean
    private ProductService productService;

    @Test
    @DisplayName("allProducts ne retourne que les champs demandés (anti over-fetching)")
    void allProductsReturnsOnlyRequestedFields() {
        ProductResponseDTO laptop = new ProductResponseDTO(
                1L, "MacBook Pro 16", new BigDecimal("2499.99"), 15, "seller-tech", "Electronics");
        ProductResponseDTO phone = new ProductResponseDTO(
                2L, "Galaxy S25", new BigDecimal("999.00"), 30, "seller-mobile", "Smartphones");

        when(productService.getAllProducts()).thenReturn(List.of(laptop, phone));

        String query = """
                query {
                  allProducts {
                    id
                    name
                    price
                  }
                }
                """;

        graphQlTester.document(query)
                .execute()
                .path("allProducts[0].id").entity(String.class).isEqualTo("1")
                .path("allProducts[0].name").entity(String.class).isEqualTo("MacBook Pro 16")
                .path("allProducts[0].price").entity(Double.class).isEqualTo(2499.99)
                .path("allProducts[0].stock").pathDoesNotExist()
                .path("allProducts[0].sellerId").pathDoesNotExist()
                .path("allProducts[1].name").entity(String.class).isEqualTo("Galaxy S25");
    }

    @Test
    @DisplayName("productById retourne le produit existant")
    void productByIdReturnsProduct() {
        ProductResponseDTO product = new ProductResponseDTO(
                7L, "Clavier Mécanique", new BigDecimal("129.50"), 20, "seller-1", "Peripherals");
        when(productService.getProductById(7L)).thenReturn(product);

        String query = """
                query($id: ID!) {
                  productById(id: $id) {
                    id
                    name
                    stock
                    category
                  }
                }
                """;

        graphQlTester.document(query)
                .variable("id", 7)
                .execute()
                .path("productById.id").entity(String.class).isEqualTo("7")
                .path("productById.name").entity(String.class).isEqualTo("Clavier Mécanique")
                .path("productById.stock").entity(Integer.class).isEqualTo(20)
                .path("productById.category").entity(String.class).isEqualTo("Peripherals");
    }

    @Test
    @DisplayName("productById retourne une erreur GraphQL NOT_FOUND si le produit est absent")
    void productByIdReturnsNotFoundErrorWhenMissing() {
        when(productService.getProductById(404L)).thenThrow(new ProductNotFoundException(404L));

        String query = """
                query {
                  productById(id: 404) {
                    id
                    name
                  }
                }
                """;

        graphQlTester.document(query)
                .execute()
                .errors()
                .expect(error -> error.getErrorType() == ErrorType.NOT_FOUND
                        && error.getMessage() != null
                        && error.getMessage().contains("404"));
    }

    @Test
    @DisplayName("productsByCategory filtre correctement par catégorie")
    void productsByCategoryFiltersCatalogue() {
        ProductResponseDTO item = new ProductResponseDTO(
                3L, "Casque Audio", new BigDecimal("199.00"), 12, "seller-audio", "Audio");
        when(productService.getProductsByCategory("Audio")).thenReturn(List.of(item));

        String query = """
                query {
                  productsByCategory(category: "Audio") {
                    id
                    name
                    category
                  }
                }
                """;

        graphQlTester.document(query)
                .execute()
                .path("productsByCategory").entityList(Object.class).hasSize(1)
                .path("productsByCategory[0].name").entity(String.class).isEqualTo("Casque Audio");
    }

    @Test
    @DisplayName("productsBySeller filtre correctement les produits d'un vendeur")
    void productsBySellerFiltersByVendor() {
        ProductResponseDTO item = new ProductResponseDTO(
                4L, "Écran 4K", new BigDecimal("499.00"), 8, "seller-42", "Monitors");
        when(productService.getProductsBySeller("seller-42")).thenReturn(List.of(item));

        String query = """
                query {
                  productsBySeller(sellerId: "seller-42") {
                    id
                    name
                    sellerId
                    stock
                  }
                }
                """;

        graphQlTester.document(query)
                .execute()
                .path("productsBySeller").entityList(Object.class).hasSize(1)
                .path("productsBySeller[0].sellerId").entity(String.class).isEqualTo("seller-42")
                .path("productsBySeller[0].stock").entity(Integer.class).isEqualTo(8);
    }

    @Test
    @DisplayName("availableProducts ne retourne que les produits en stock")
    void availableProductsReturnsInStockItems() {
        ProductResponseDTO inStock = new ProductResponseDTO(
                5L, "SSD NVMe 1To", new BigDecimal("89.99"), 10, "seller-storage", "Storage");
        when(productService.getAvailableProducts()).thenReturn(List.of(inStock));

        String query = """
                query {
                  availableProducts {
                    id
                    name
                    stock
                  }
                }
                """;

        graphQlTester.document(query)
                .execute()
                .path("availableProducts").entityList(Object.class).hasSize(1)
                .path("availableProducts[0].stock").entity(Integer.class).isEqualTo(10);
    }
}
