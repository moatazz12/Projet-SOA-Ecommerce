package com.soa.payment.exception;

import org.springframework.ws.soap.server.endpoint.annotation.FaultCode;
import org.springframework.ws.soap.server.endpoint.annotation.SoapFault;

/**
 * SOAP Fault levée lorsque la carte bancaire fournie a expiré.
 */
@SoapFault(faultCode = FaultCode.CLIENT, faultStringOrReason = "SOAP-FAULT: Carte bancaire expiree")
public class CardExpiredException extends RuntimeException {
    private static final long serialVersionUID = 1L;

    public CardExpiredException(String message) {
        super(message);
    }
}
