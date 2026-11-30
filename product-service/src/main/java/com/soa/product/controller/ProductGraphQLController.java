package com.soa.product.controller;

import com.soa.product.dto.ProductResponseDTO;
import com.soa.product.service.ProductService;
import org.springframework.graphql.data.method.annotation.Argument;
import org.springframework.graphql.data.method.annotation.QueryMapping;
import org.springframework.stereotype.Controller;

import java.util.List;

@Controller
public class ProductGraphQLController {

    private final ProductService productService;

    public ProductGraphQLController(ProductService productService) {
        this.productService = productService;
    }

    @QueryMapping
    public List<ProductResponseDTO> allProducts() {
        return productService.getAllProducts();
    }

    @QueryMapping
    public ProductResponseDTO productById(@Argument Long id) {
        return productService.getProductById(id);
    }

    @QueryMapping
    public List<ProductResponseDTO> productsByCategory(@Argument String category) {
        return productService.getProductsByCategory(category);
    }

    @QueryMapping
    public List<ProductResponseDTO> productsBySeller(@Argument String sellerId) {
        return productService.getProductsBySeller(sellerId);
    }

    @QueryMapping
    public List<ProductResponseDTO> availableProducts() {
        return productService.getAvailableProducts();
    }
}

