package com.soa.order.client.payment.exception;

/**
 * Exception racine pour les erreurs retournées par le client SOAP Payment.
 */
public abstract class PaymentClientException extends RuntimeException {

    private static final long serialVersionUID = 1L;

    private final String faultCode;

    public PaymentClientException(String message) {
        super(message);
        this.faultCode = null;
    }

    public PaymentClientException(String message, Throwable cause) {
        super(message, cause);
        this.faultCode = null;
    }

    public PaymentClientException(String message, String faultCode, Throwable cause) {
        super(message, cause);
        this.faultCode = faultCode;
    }

    public String getFaultCode() {
        return faultCode;
    }
}
