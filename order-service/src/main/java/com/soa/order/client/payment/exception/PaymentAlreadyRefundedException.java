package com.soa.order.client.payment.exception;

/**
 * Exception levée lorsqu'une demande de remboursement cible un paiement déjà remboursé.
 */
public class PaymentAlreadyRefundedException extends PaymentClientException {

    private static final long serialVersionUID = 1L;

    public PaymentAlreadyRefundedException(String message, Throwable cause) {
        super(message, cause);
    }

    public PaymentAlreadyRefundedException(String message, String faultCode, Throwable cause) {
        super(message, faultCode, cause);
    }
}
