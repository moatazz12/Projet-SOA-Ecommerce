package com.soa.payment.exception;

import org.springframework.ws.soap.server.endpoint.annotation.FaultCode;
import org.springframework.ws.soap.server.endpoint.annotation.SoapFault;

/**
 * SOAP Fault levée lorsque le solde bancaire est insuffisant pour honorer la transaction.
 */
@SoapFault(faultCode = FaultCode.CLIENT, faultStringOrReason = "SOAP-FAULT: Solde bancaire insuffisant")
public class InsufficientFundsException extends RuntimeException {
    private static final long serialVersionUID = 1L;

    public InsufficientFundsException(String message) {
        super(message);
    }
}
