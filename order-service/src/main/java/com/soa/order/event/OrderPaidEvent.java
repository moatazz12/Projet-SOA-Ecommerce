package com.soa.order.event;

import com.soa.order.model.Order;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Objects;

public record OrderPaidEvent(
        String orderId,
        String customerId,
        String productId,
        Integer quantity,
        BigDecimal totalAmount,
        String status,
        Instant occurredAt
) {

    public static final String STATUS_PAID = "PAID";

    public static OrderPaidEvent from(Order order) {
        Objects.requireNonNull(order, "order");
        Objects.requireNonNull(order.getId(), "order.id (la commande doit être persistée)");
        return new OrderPaidEvent(
                String.valueOf(order.getId()),
                order.getCustomerId(),
                order.getProductId(),
                order.getQuantity(),
                order.getTotalAmount(),
                STATUS_PAID,
                Instant.now());
    }
}