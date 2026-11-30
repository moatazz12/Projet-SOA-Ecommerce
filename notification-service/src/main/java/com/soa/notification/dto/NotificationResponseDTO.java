package com.soa.notification.dto;

import com.soa.notification.model.Notification;

import java.math.BigDecimal;
import java.time.Instant;

public record NotificationResponseDTO(
        String id,
        String orderId,
        String customerId,
        String type,
        String message,
        String productId,
        Integer quantity,
        BigDecimal totalAmount,
        Instant eventOccurredAt,
        Instant createdAt
) {

    public static NotificationResponseDTO from(Notification n) {
        return new NotificationResponseDTO(
                n.getId(),
                n.getOrderId(),
                n.getCustomerId(),
                n.getType() != null ? n.getType().name() : null,
                n.getMessage(),
                n.getProductId(),
                n.getQuantity(),
                n.getTotalAmount(),
                n.getEventOccurredAt(),
                n.getCreatedAt()
        );
    }
}