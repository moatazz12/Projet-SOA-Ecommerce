package com.soa.product.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;

import java.math.BigDecimal;

@Schema(
    name = "ProductRequest",
    description = "Schéma de données pour la création ou mise à jour d'un produit dans le catalogue"
)
public class ProductRequestDTO {

    @Schema(
        description = "Nom descriptif du produit",
        example = "Smartphone Samsung Galaxy S24",
        requiredMode = Schema.RequiredMode.REQUIRED
    )
    @NotBlank(message = "Le nom du produit est obligatoire")
    private String name;

    @Schema(
        description = "Prix unitaire du produit (doit être >= 0)",
        example = "899.99",
        minimum = "0.0",
        requiredMode = Schema.RequiredMode.REQUIRED
    )
    @NotNull(message = "Le prix est obligatoire")
    @PositiveOrZero(message = "Le prix doit être positif ou zéro")
    private BigDecimal price;

    @Schema(
        description = "Quantité initiale disponible en stock (doit être >= 0)",
        example = "50",
        minimum = "0",
        requiredMode = Schema.RequiredMode.REQUIRED
    )
    @NotNull(message = "Le stock est obligatoire")
    @PositiveOrZero(message = "Le stock doit être positif ou zéro")
    private Integer stock;

    @Schema(
        description = "Identifiant du vendeur tiers responsable de la vente",
        example = "seller-42",
        requiredMode = Schema.RequiredMode.REQUIRED
    )
    @NotBlank(message = "L'identifiant du vendeur est obligatoire")
    private String sellerId;

    @Schema(
        description = "Catégorie de rattachement du produit",
        example = "High-Tech",
        requiredMode = Schema.RequiredMode.REQUIRED
    )
    @NotBlank(message = "La catégorie est obligatoire")
    private String category;

    public ProductRequestDTO() {
    }

    public ProductRequestDTO(String name, BigDecimal price, Integer stock, String sellerId, String category) {
        this.name = name;
        this.price = price;
        this.stock = stock;
        this.sellerId = sellerId;
        this.category = category;
    }

    // ── Getters & Setters ──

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
