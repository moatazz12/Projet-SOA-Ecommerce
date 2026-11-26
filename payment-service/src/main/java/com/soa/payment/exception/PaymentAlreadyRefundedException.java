package com.soa.payment.exception;

import org.springframework.ws.soap.server.endpoint.annotation.FaultCode;
import org.springframework.ws.soap.server.endpoint.annotation.SoapFault;

/**
 * SOAP Fault levée lorsqu'un remboursement est demandé sur un paiement déjà remboursé.
 */
@SoapFault(faultCode = FaultCode.CLIENT, faultStringOrReason = "SOAP-FAULT: Paiement deja rembourse")
public class PaymentAlreadyRefundedException extends IllegalStateException {
    private static final long serialVersionUID = 1L;

    public PaymentAlreadyRefundedException(String message) {
        super(message);
    }
}
