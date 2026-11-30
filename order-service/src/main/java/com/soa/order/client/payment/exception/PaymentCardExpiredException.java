package com.soa.order.client.payment.exception;

/**
 * Exception levée lors du rejet d'une carte bancaire expirée.
 */
public class PaymentCardExpiredException extends PaymentClientException {

    private static final long serialVersionUID = 1L;

    public PaymentCardExpiredException(String message, Throwable cause) {
        super(message, cause);
    }

    public PaymentCardExpiredException(String message, String faultCode, Throwable cause) {
        super(message, faultCode, cause);
    }
}
