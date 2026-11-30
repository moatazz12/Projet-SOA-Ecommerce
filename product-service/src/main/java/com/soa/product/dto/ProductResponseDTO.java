package com.soa.product.dto;

import io.swagger.v3.oas.annotations.media.Schema;

import java.io.Serializable;
import java.math.BigDecimal;

@Schema(
    name = "ProductResponse",
    description = "Schéma de données représentant un produit exposé par le catalogue"
)
public class ProductResponseDTO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(
        description = "Identifiant unique auto-généré du produit",
        example = "1"
    )
    private Long id;

    @Schema(
        description = "Nom du produit",
        example = "Smartphone Samsung Galaxy S24"
    )
    private String name;

    @Schema(
        description = "Prix unitaire en EUR",
        example = "899.99"
    )
    private BigDecimal price;

    @Schema(
        description = "Quantité restante en stock",
        example = "50"
    )
    private Integer stock;

    @Schema(
        description = "Identifiant du vendeur tiers propriétaire",
        example = "seller-42"
    )
    private String sellerId;

    @Schema(
        description = "Catégorie du produit",
        example = "High-Tech"
    )
    private String category;

    public ProductResponseDTO() {
    }

    public ProductResponseDTO(Long id, String name, BigDecimal price, Integer stock,
                              String sellerId, String category) {
        this.id = id;
        this.name = name;
        this.price = price;
        this.stock = stock;
        this.sellerId = sellerId;
        this.category = category;
    }

    // ── Getters & Setters ──

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public BigDecimal getPrice() {
        return price;
    }

    public void setPrice(BigDecimal price) {
        this.price = price;
    }

    public Integer getStock() {
        return stock;
    }

    public void setStock(Integer stock) {
        this.stock = stock;
    }

    public String getSellerId() {
        return sellerId;
    }

    public void setSellerId(String sellerId) {
        this.sellerId = sellerId;
    }

    public String getCategory() {
        return category;
    }

    public void setCategory(String category) {
        this.category = category;
    }
}
