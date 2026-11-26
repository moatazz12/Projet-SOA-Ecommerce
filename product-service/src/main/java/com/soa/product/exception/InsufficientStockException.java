package com.soa.product.exception;

public class InsufficientStockException extends RuntimeException {

    private static final long serialVersionUID = 1L;

    private final Long productId;
    private final int requestedQuantity;
    private final int availableStock;

    public InsufficientStockException(Long productId, int requestedQuantity, int availableStock) {
        super("Stock insuffisant pour le produit " + productId
                + " : demandé=" + requestedQuantity + ", disponible=" + availableStock);
        this.productId = productId;
        this.requestedQuantity = requestedQuantity;
        this.availableStock = availableStock;
    }

    public Long getProductId() {
        return productId;
    }

    public int getRequestedQuantity() {
        return requestedQuantity;
    }

    public int getAvailableStock() {
        return availableStock;
    }
}

