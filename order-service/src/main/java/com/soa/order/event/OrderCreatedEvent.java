package com.soa.order.event;

import com.soa.order.model.Order;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Objects;

public record OrderCreatedEvent(
        String orderId,
        String customerId,
        String productId,
        Integer quantity,
        BigDecimal totalAmount,
        String status,
        Instant occurredAt
) {

    public static OrderCreatedEvent from(Order order) {
        Objects.requireNonNull(order, "order");
        Objects.requireNonNull(order.getId(), "order.id (la commande doit être persistée)");
        return new OrderCreatedEvent(
                String.valueOf(order.getId()),
                order.getCustomerId(),
                order.getProductId(),
                order.getQuantity(),
                order.getTotalAmount(),
                order.getStatus(),
                Instant.now());
    }
}