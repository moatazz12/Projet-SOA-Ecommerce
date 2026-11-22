package com.soa.payment.exception;

import org.springframework.ws.soap.server.endpoint.annotation.FaultCode;
import org.springframework.ws.soap.server.endpoint.annotation.SoapFault;

/**
 * SOAP Fault levée lorsque le montant d'un paiement est non positif ou dépasse le plafond autorisé.
 */
@SoapFault(faultCode = FaultCode.CLIENT, faultStringOrReason = "SOAP-FAULT: Montant de paiement invalide")
public class InvalidPaymentAmountException extends IllegalArgumentException {
    public InvalidPaymentAmountException(String message) {
        super(message);
    }
}
