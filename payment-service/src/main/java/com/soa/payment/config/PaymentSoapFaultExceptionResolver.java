package com.soa.payment.config;

import com.soa.payment.exception.CardExpiredException;
import com.soa.payment.exception.InsufficientFundsException;
import com.soa.payment.exception.InvalidPaymentAmountException;
import com.soa.payment.exception.PaymentAlreadyRefundedException;
import com.soa.payment.exception.PaymentNotFoundException;
import com.soa.payment.wsdl.ProcessPaymentErrorCode;
import com.soa.payment.wsdl.ProcessPaymentFault;
import com.soa.payment.wsdl.RefundPaymentErrorCode;
import com.soa.payment.wsdl.RefundPaymentFault;
import jakarta.xml.bind.JAXBContext;
import jakarta.xml.bind.JAXBException;
import jakarta.xml.bind.Marshaller;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.Ordered;
import org.springframework.ws.soap.SoapFault;
import org.springframework.ws.soap.SoapFaultDetail;
import org.springframework.ws.soap.server.endpoint.SoapFaultAnnotationExceptionResolver;

/**
 * Résolveur d'exceptions SOAP enrichissant les SOAP Faults annotées {@code @SoapFault}
 * avec l'élément typé {@code <detail>} déclaré dans le contrat WSDL/XSD
 * ({@code processPaymentFault} / {@code refundPaymentFault}).
 */
public class PaymentSoapFaultExceptionResolver extends SoapFaultAnnotationExceptionResolver {

    private static final Logger log = LoggerFactory.getLogger(PaymentSoapFaultExceptionResolver.class);

    private final JAXBContext faultJaxbContext;

    public PaymentSoapFaultExceptionResolver() {
        setOrder(Ordered.HIGHEST_PRECEDENCE);
        try {
            this.faultJaxbContext = JAXBContext.newInstance(ProcessPaymentFault.class, RefundPaymentFault.class);
        } catch (JAXBException ex) {
            throw new IllegalStateException("Impossible d'initialiser le contexte JAXB des SOAP Faults", ex);
        }
    }

    @Override
    protected void customizeFault(Object endpoint, Exception ex, SoapFault fault) {
        super.customizeFault(endpoint, ex, fault);

        Object typedFault = buildTypedFault(ex, fault.getFaultStringOrReason());
        if (typedFault == null) {
            return;
        }

        try {
            SoapFaultDetail detail = fault.addFaultDetail();
            Marshaller marshaller = faultJaxbContext.createMarshaller();
            marshaller.setProperty(Marshaller.JAXB_FRAGMENT, Boolean.TRUE);
            marshaller.marshal(typedFault, detail.getResult());
        } catch (JAXBException jaxbEx) {
            log.error("Impossible de sérialiser le détail typé de la SOAP Fault pour {}", ex.getClass().getSimpleName(), jaxbEx);
        }
    }

    private Object buildTypedFault(Exception ex, String fallbackMessage) {
        String message = (ex.getMessage() != null && !ex.getMessage().isBlank())
                ? ex.getMessage()
                : (fallbackMessage != null ? fallbackMessage : "");

        if (ex instanceof InvalidPaymentAmountException) {
            return processFault(ProcessPaymentErrorCode.INVALID_PAYMENT_AMOUNT, message);
        }
        if (ex instanceof CardExpiredException) {
            return processFault(ProcessPaymentErrorCode.CARD_EXPIRED, message);
        }
        if (ex instanceof InsufficientFundsException) {
            return processFault(ProcessPaymentErrorCode.INSUFFICIENT_FUNDS, message);
        }
        if (ex instanceof PaymentNotFoundException) {
            return refundFault(RefundPaymentErrorCode.PAYMENT_NOT_FOUND, message);
        }
        if (ex instanceof PaymentAlreadyRefundedException) {
            return refundFault(RefundPaymentErrorCode.PAYMENT_ALREADY_REFUNDED, message);
        }
        return null;
    }

    private static ProcessPaymentFault processFault(ProcessPaymentErrorCode code, String message) {
        ProcessPaymentFault fault = new ProcessPaymentFault();
        fault.setErrorCode(code);
        fault.setMessage(message);
        return fault;
    }

    private static RefundPaymentFault refundFault(RefundPaymentErrorCode code, String message) {
        RefundPaymentFault fault = new RefundPaymentFault();
        fault.setErrorCode(code);
        fault.setMessage(message);
        return fault;
    }
}
