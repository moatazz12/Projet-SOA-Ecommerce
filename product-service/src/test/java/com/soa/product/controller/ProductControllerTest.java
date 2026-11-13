package com.soa.product.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.soa.product.dto.ProductRequestDTO;
import com.soa.product.dto.ProductResponseDTO;
import com.soa.product.exception.GlobalExceptionHandler;
import com.soa.product.exception.ProductNotFoundException;
import com.soa.product.service.ProductService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(controllers = ProductController.class)
@Import(GlobalExceptionHandler.class)
@DisplayName("Tests des Endpoints REST & Validations OpenAPI - ProductController")
class ProductControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @MockBean
    private ProductService productService;

    @Test
    @DisplayName("GET /api/v1/products - Devrait retourner 200 OK avec la liste des produits")
    void shouldGetAllProducts() throws Exception {
        ProductResponseDTO p1 = new ProductResponseDTO(1L, "MacBook Pro", new BigDecimal("1999.99"), 20, "seller-1", "Ordinateurs");
        ProductResponseDTO p2 = new ProductResponseDTO(2L, "Souris sans fil", new BigDecimal("49.90"), 100, "seller-2", "Accessoires");

        when(productService.getAllProducts()).thenReturn(List.of(p1, p2));

        mockMvc.perform(get("/api/v1/products"))
                .andExpect(status().isOk())
                .andExpect(content().contentType(MediaType.APPLICATION_JSON))
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].name").value("MacBook Pro"))
                .andExpect(jsonPath("$[1].name").value("Souris sans fil"));

        verify(productService, times(1)).getAllProducts();
    }

    @Test
    @DisplayName("GET /api/v1/products/{id} - Devrait retourner 200 OK avec le produit")
    void shouldGetProductById() throws Exception {
        ProductResponseDTO product = new ProductResponseDTO(1L, "MacBook Pro", new BigDecimal("1999.99"), 20, "seller-1", "Ordinateurs");

        when(productService.getProductById(1L)).thenReturn(product);

        mockMvc.perform(get("/api/v1/products/1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(1L))
                .andExpect(jsonPath("$.name").value("MacBook Pro"))
                .andExpect(jsonPath("$.price").value(1999.99))
                .andExpect(jsonPath("$.sellerId").value("seller-1"));

        verify(productService, times(1)).getProductById(1L);
    }

    @Test
    @DisplayName("GET /api/v1/products/{id} - Devrait retourner 404 NOT_FOUND si le produit n'existe pas")
    void shouldReturn404WhenProductNotFound() throws Exception {
        when(productService.getProductById(999L)).thenThrow(new ProductNotFoundException(999L));

        mockMvc.perform(get("/api/v1/products/999"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404))
                .andExpect(jsonPath("$.error").value("Not Found"))
                .andExpect(jsonPath("$.message").value("Produit non trouvé avec l'identifiant: 999"));

        verify(productService, times(1)).getProductById(999L);
    }

    @Test
    @DisplayName("POST /api/v1/products - Devrait créer le produit et retourner 201 CREATED")
    void shouldCreateProduct() throws Exception {
        ProductRequestDTO request = new ProductRequestDTO(
                "Clavier Mécanique",
                new BigDecimal("129.99"),
                45,
                "seller-3",
                "Accessoires"
        );
        ProductResponseDTO response = new ProductResponseDTO(
                3L,
                "Clavier Mécanique",
                new BigDecimal("129.99"),
                45,
                "seller-3",
                "Accessoires"
        );

        when(productService.createProduct(any(ProductRequestDTO.class))).thenReturn(response);

        mockMvc.perform(post("/api/v1/products")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(3L))
                .andExpect(jsonPath("$.name").value("Clavier Mécanique"))
                .andExpect(jsonPath("$.price").value(129.99));

        verify(productService, times(1)).createProduct(any(ProductRequestDTO.class));
    }

    @Test
    @DisplayName("POST /api/v1/products - Devrait retourner 400 BAD_REQUEST avec erreurs de validation Jakarta")
    void shouldReturn400WhenValidationFails() throws Exception {
        // Produit invalide : nom vide et prix négatif
        ProductRequestDTO invalidRequest = new ProductRequestDTO(
                "",
                new BigDecimal("-50.00"),
                -1,
                "",
                ""
        );

        mockMvc.perform(post("/api/v1/products")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(invalidRequest)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.error").value("Validation Failed"))
                .andExpect(jsonPath("$.errors.name").exists())
                .andExpect(jsonPath("$.errors.price").exists())
                .andExpect(jsonPath("$.errors.stock").exists())
                .andExpect(jsonPath("$.errors.sellerId").exists())
                .andExpect(jsonPath("$.errors.category").exists());

        verify(productService, never()).createProduct(any(ProductRequestDTO.class));
    }

    @Test
    @DisplayName("PUT /api/v1/products/{id} - Devrait retourner 200 OK lors d'une mise à jour valide")
    void shouldUpdateProduct() throws Exception {
        ProductRequestDTO request = new ProductRequestDTO(
                "MacBook Pro M3",
                new BigDecimal("2199.99"),
                15,
                "seller-1",
                "Ordinateurs"
        );
        ProductResponseDTO response = new ProductResponseDTO(
                1L,
                "MacBook Pro M3",
                new BigDecimal("2199.99"),
                15,
                "seller-1",
                "Ordinateurs"
        );

        when(productService.updateProduct(eq(1L), any(ProductRequestDTO.class))).thenReturn(response);

        mockMvc.perform(put("/api/v1/products/1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("MacBook Pro M3"))
                .andExpect(jsonPath("$.price").value(2199.99));

        verify(productService, times(1)).updateProduct(eq(1L), any(ProductRequestDTO.class));
    }

    @Test
    @DisplayName("DELETE /api/v1/products/{id} - Devrait retourner 204 NO_CONTENT")
    void shouldDeleteProduct() throws Exception {
        doNothing().when(productService).deleteProduct(1L);

        mockMvc.perform(delete("/api/v1/products/1"))
                .andExpect(status().isNoContent());

        verify(productService, times(1)).deleteProduct(1L);
    }
}
