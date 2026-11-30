package com.soa.payment.exception;

import org.springframework.ws.soap.server.endpoint.annotation.FaultCode;
import org.springframework.ws.soap.server.endpoint.annotation.SoapFault;

/**
 * SOAP Fault levée lorsqu'une référence de paiement demandée pour remboursement est introuvable.
 */
@SoapFault(faultCode = FaultCode.CLIENT, faultStringOrReason = "SOAP-FAULT: Transaction de paiement introuvable")
public class PaymentNotFoundException extends IllegalArgumentException {
    private static final long serialVersionUID = 1L;

    public PaymentNotFoundException(String message) {
        super(message);
    }
}
