package com.soa.product.service;

import com.soa.product.dto.ProductResponseDTO;
import com.soa.product.exception.InsufficientStockException;
import com.soa.product.exception.ProductNotFoundException;
import com.soa.product.model.Product;
import com.soa.product.repository.ProductRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@DisplayName("Tests de gestion de stock (gRPC) - ProductService")
class ProductServiceStockTest {

    private ProductRepository productRepository;
    private ProductService productService;

    @BeforeEach
    void setUp() {
        productRepository = mock(ProductRepository.class);
        productService = new ProductService(productRepository);
    }

    @Test
    @DisplayName("reserveStock - Décrémente le stock et sauvegarde le produit")
    void reserveStockDecrementsAndSaves() {
        Product product = buildProduct(1L, 10);
        when(productRepository.findById(1L)).thenReturn(Optional.of(product));
        when(productRepository.save(any(Product.class))).thenAnswer(inv -> inv.getArgument(0));

        ProductResponseDTO result = productService.reserveStock(1L, 4);

        assertEquals(6, result.getStock());
        assertEquals(6, product.getStock());
        verify(productRepository).save(product);
    }

    @Test
    @DisplayName("reserveStock - Lève InsufficientStockException si stock insuffisant")
    void reserveStockThrowsWhenInsufficient() {
        Product product = buildProduct(1L, 2);
        when(productRepository.findById(1L)).thenReturn(Optional.of(product));

        assertThrows(InsufficientStockException.class, () -> productService.reserveStock(1L, 5));
        verify(productRepository, never()).save(any());
    }

    @Test
    @DisplayName("reserveStock - Lève ProductNotFoundException si produit introuvable")
    void reserveStockThrowsWhenNotFound() {
        when(productRepository.findById(99L)).thenReturn(Optional.empty());

        assertThrows(ProductNotFoundException.class, () -> productService.reserveStock(99L, 1));
    }

    @Test
    @DisplayName("releaseStock - Ré-incrémente le stock et sauvegarde le produit")
    void releaseStockIncrementsAndSaves() {
        Product product = buildProduct(1L, 6);
        when(productRepository.findById(1L)).thenReturn(Optional.of(product));
        when(productRepository.save(any(Product.class))).thenAnswer(inv -> inv.getArgument(0));

        ProductResponseDTO result = productService.releaseStock(1L, 4);

        assertEquals(10, result.getStock());
        assertEquals(10, product.getStock());
        verify(productRepository).save(product);
    }

    private Product buildProduct(Long id, int stock) {
        Product p = new Product("Laptop", new BigDecimal("999.99"), stock, "seller-1", "High-Tech");
        p.setId(id);
        return p;
    }
}

