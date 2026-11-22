package com.soa.order.client.payment.exception;

/**
 * Exception levée lors d'un échec d'intégration technique (erreur réseau, timeout, HTTP 5xx).
 */
public class PaymentIntegrationException extends PaymentClientException {

    public PaymentIntegrationException(String message) {
        super(message);
    }

    public PaymentIntegrationException(String message, Throwable cause) {
        super(message, cause);
    }
}
