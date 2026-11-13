package com.soa.product.dto;

import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validation;
import jakarta.validation.Validator;
import jakarta.validation.ValidatorFactory;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.*;

@DisplayName("Tests unitaires des validations Jakarta - ProductRequestDTO")
class ProductValidationTest {

    private static Validator validator;

    @BeforeAll
    static void setUpValidator() {
        try (ValidatorFactory factory = Validation.buildDefaultValidatorFactory()) {
            validator = factory.getValidator();
        }
    }

    @Test
    @DisplayName("Devrait valider avec succès un DTO valide")
    void shouldValidateValidProductRequest() {
        ProductRequestDTO dto = new ProductRequestDTO(
                "Smartphone Galaxy S24",
                new BigDecimal("899.99"),
                50,
                "seller-42",
                "High-Tech"
        );

        Set<ConstraintViolation<ProductRequestDTO>> violations = validator.validate(dto);
        assertTrue(violations.isEmpty(), "Le DTO valide ne doit générer aucune violation");
    }

    @Test
    @DisplayName("Devrait échouer si le nom est vide ou blanc (@NotBlank)")
    void shouldFailWhenNameIsBlank() {
        ProductRequestDTO dto = new ProductRequestDTO(
                "   ",
                new BigDecimal("899.99"),
                50,
                "seller-42",
                "High-Tech"
        );

        Set<ConstraintViolation<ProductRequestDTO>> violations = validator.validate(dto);
        assertFalse(violations.isEmpty());
        assertTrue(violations.stream().anyMatch(v -> v.getPropertyPath().toString().equals("name")));
    }

    @Test
    @DisplayName("Devrait échouer si le prix est négatif (@PositiveOrZero)")
    void shouldFailWhenPriceIsNegative() {
        ProductRequestDTO dto = new ProductRequestDTO(
                "Smartphone Galaxy S24",
                new BigDecimal("-10.00"),
                50,
                "seller-42",
                "High-Tech"
        );

        Set<ConstraintViolation<ProductRequestDTO>> violations = validator.validate(dto);
        assertFalse(violations.isEmpty());
        assertTrue(violations.stream().anyMatch(v -> v.getPropertyPath().toString().equals("price")));
    }

    @Test
    @DisplayName("Devrait échouer si le stock est négatif (@PositiveOrZero)")
    void shouldFailWhenStockIsNegative() {
        ProductRequestDTO dto = new ProductRequestDTO(
                "Smartphone Galaxy S24",
                new BigDecimal("899.99"),
                -5,
                "seller-42",
                "High-Tech"
        );

        Set<ConstraintViolation<ProductRequestDTO>> violations = validator.validate(dto);
        assertFalse(violations.isEmpty());
        assertTrue(violations.stream().anyMatch(v -> v.getPropertyPath().toString().equals("stock")));
    }

    @Test
    @DisplayName("Devrait échouer si le vendeur ou la catégorie est vide")
    void shouldFailWhenSellerOrCategoryIsBlank() {
        ProductRequestDTO dto = new ProductRequestDTO(
                "Smartphone Galaxy S24",
                new BigDecimal("899.99"),
                10,
                "",
                ""
        );

        Set<ConstraintViolation<ProductRequestDTO>> violations = validator.validate(dto);
        assertEquals(2, violations.size());
    }
}
