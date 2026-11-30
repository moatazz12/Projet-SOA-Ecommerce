package com.soa.order.client.payment.exception;

/**
 * Exception levée lorsqu'un paiement référencé est introuvable sur le service bancaire.
 */
public class PaymentNotFoundException extends PaymentClientException {

    private static final long serialVersionUID = 1L;

    public PaymentNotFoundException(String message, Throwable cause) {
        super(message, cause);
    }

    public PaymentNotFoundException(String message, String faultCode, Throwable cause) {
        super(message, faultCode, cause);
    }
}
