package com.soa.order.client.payment.exception;

/**
 * Exception levée lors du rejet d'une transaction pour provision / solde bancaire insuffisant.
 */
public class PaymentInsufficientFundsException extends PaymentClientException {

    private static final long serialVersionUID = 1L;

    public PaymentInsufficientFundsException(String message, Throwable cause) {
        super(message, cause);
    }

    public PaymentInsufficientFundsException(String message, String faultCode, Throwable cause) {
        super(message, faultCode, cause);
    }
}
