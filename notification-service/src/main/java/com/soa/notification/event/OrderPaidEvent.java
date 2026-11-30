package com.soa.notification.event;

import java.math.BigDecimal;
import java.time.Instant;

public record OrderPaidEvent(
        String orderId,
        String customerId,
        String productId,
        Integer quantity,
        BigDecimal totalAmount,
        String status,
        Instant occurredAt
) {
}