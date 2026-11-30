package com.soa.order.client.payment.exception;

/**
 * Exception levée lors du rejet bancaire d'un montant invalide (nul, négatif ou hors plafond).
 */
public class PaymentInvalidAmountException extends PaymentClientException {

    private static final long serialVersionUID = 1L;

    public PaymentInvalidAmountException(String message, Throwable cause) {
        super(message, cause);
    }

    public PaymentInvalidAmountException(String message, String faultCode, Throwable cause) {
        super(message, faultCode, cause);
    }
}
