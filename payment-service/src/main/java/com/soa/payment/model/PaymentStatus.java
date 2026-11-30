package com.soa.payment.model;

/**
 * Statuts possibles d'une transaction de paiement dans le cycle de vie e-commerce.
 */
public enum PaymentStatus {
    PENDING,
    COMPLETED,
    REFUNDED
}

