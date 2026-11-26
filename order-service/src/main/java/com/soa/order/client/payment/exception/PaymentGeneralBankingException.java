package com.soa.order.client.payment.exception;

/**
 * Exception levée pour toute autre SOAP Fault ou rejet bancaire générique.
 */
public class PaymentGeneralBankingException extends PaymentClientException {

    private static final long serialVersionUID = 1L;

    public PaymentGeneralBankingException(String message, Throwable cause) {
        super(message, cause);
    }

    public PaymentGeneralBankingException(String message, String faultCode, Throwable cause) {
        super(message, faultCode, cause);
    }
}
