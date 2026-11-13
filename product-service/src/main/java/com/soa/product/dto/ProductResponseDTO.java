package com.soa.product.dto;

import java.io.Serializable;
import java.math.BigDecimal;

public class ProductResponseDTO implements Serializable {

    private Long id;
    private String name;
    private BigDecimal price;
    private Integer stock;
    private String sellerId;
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

