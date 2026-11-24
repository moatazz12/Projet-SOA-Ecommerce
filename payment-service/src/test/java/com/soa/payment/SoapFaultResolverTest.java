package com.soa.payment;

import com.soa.payment.config.PaymentSoapFaultExceptionResolver;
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
import jakarta.xml.soap.MessageFactory;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.springframework.core.Ordered;
import org.springframework.ws.context.DefaultMessageContext;
import org.springframework.ws.context.MessageContext;
import org.springframework.ws.soap.SoapFault;
import org.springframework.ws.soap.SoapFaultDetail;
import org.springframework.ws.soap.SoapFaultDetailElement;
import org.springframework.ws.soap.SoapMessage;
import org.springframework.ws.soap.saaj.SaajSoapMessageFactory;

import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Iterator;
import java.util.stream.Stream;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * Vérifie que les exceptions bancaires sont converties par {@link PaymentSoapFaultExceptionResolver}
 * en véritables SOAP Faults XML conformes au contrat WSDL :
 * faultcode Client + faultstring explicite + élément {@code <detail>} typé JAXB.
 */
class SoapFaultResolverTest {

    private final PaymentSoapFaultExceptionResolver resolver = new PaymentSoapFaultExceptionResolver();
    private SaajSoapMessageFactory messageFactory;
    private JAXBContext jaxbContext;

    static Stream<Arguments> processBankingFaults() {
        return Stream.of(
                Arguments.of(new CardExpiredException("carte expirée"),
                        "SOAP-FAULT: Carte bancaire expiree", ProcessPaymentErrorCode.CARD_EXPIRED),
                Arguments.of(new InsufficientFundsException("solde insuffisant"),
                        "SOAP-FAULT: Solde bancaire insuffisant", ProcessPaymentErrorCode.INSUFFICIENT_FUNDS),
                Arguments.of(new InvalidPaymentAmountException("montant invalide"),
                        "SOAP-FAULT: Montant de paiement invalide", ProcessPaymentErrorCode.INVALID_PAYMENT_AMOUNT)
        );
    }

    static Stream<Arguments> refundBankingFaults() {
        return Stream.of(
                Arguments.of(new PaymentNotFoundException("introuvable"),
                        "SOAP-FAULT: Transaction de paiement introuvable", RefundPaymentErrorCode.PAYMENT_NOT_FOUND),
                Arguments.of(new PaymentAlreadyRefundedException("déjà remboursé"),
                        "SOAP-FAULT: Paiement deja rembourse", RefundPaymentErrorCode.PAYMENT_ALREADY_REFUNDED)
        );
    }

    @BeforeEach
    void setUp() throws Exception {
        messageFactory = new SaajSoapMessageFactory(MessageFactory.newInstance());
        messageFactory.afterPropertiesSet();
        jaxbContext = JAXBContext.newInstance(ProcessPaymentFault.class, RefundPaymentFault.class);
    }

    @Test
    void resolver_shouldHaveHighestPrecedence() {
        assertEquals(Ordered.HIGHEST_PRECEDENCE, resolver.getOrder());
    }

    @ParameterizedTest
    @MethodSource("processBankingFaults")
    void resolver_shouldProduceTypedProcessPaymentFaultDetail(
            RuntimeException exception, String expectedReason, ProcessPaymentErrorCode expectedCode) throws Exception {
        MessageContext messageContext = new DefaultMessageContext(messageFactory);

        boolean handled = resolver.resolveException(messageContext, null, exception);

        assertTrue(handled);
        SoapMessage response = (SoapMessage) messageContext.getResponse();
        assertTrue(response.getSoapBody().hasFault());

        SoapFault fault = response.getSoapBody().getFault();
        assertEquals("Client", fault.getFaultCode().getLocalPart());
        assertEquals(expectedReason, fault.getFaultStringOrReason());

        SoapFaultDetail detail = fault.getFaultDetail();
        assertNotNull(detail, "La SOAP Fault doit contenir un élément <detail> conforme au WSDL");
        Iterator<SoapFaultDetailElement> entries = detail.getDetailEntries();
        assertTrue(entries.hasNext(), "L'élément <detail> doit contenir processPaymentFault");

        Object unmarshalled = jaxbContext.createUnmarshaller().unmarshal(entries.next().getSource());
        ProcessPaymentFault typed = assertInstanceOf(ProcessPaymentFault.class, unmarshalled);
        assertEquals(expectedCode, typed.getErrorCode());
        assertEquals(exception.getMessage(), typed.getMessage());

        ByteArrayOutputStream out = new ByteArrayOutputStream();
        response.writeTo(out);
        String xml = out.toString(StandardCharsets.UTF_8);
        assertTrue(xml.contains("processPaymentFault"), "Le XML doit contenir processPaymentFault : " + xml);
        assertTrue(xml.contains(expectedCode.value()), "Le XML doit contenir le code erreur : " + xml);
    }

    @ParameterizedTest
    @MethodSource("refundBankingFaults")
    void resolver_shouldProduceTypedRefundPaymentFaultDetail(
            RuntimeException exception, String expectedReason, RefundPaymentErrorCode expectedCode) throws Exception {
        MessageContext messageContext = new DefaultMessageContext(messageFactory);

        boolean handled = resolver.resolveException(messageContext, null, exception);

        assertTrue(handled);
        SoapMessage response = (SoapMessage) messageContext.getResponse();
        assertTrue(response.getSoapBody().hasFault());

        SoapFault fault = response.getSoapBody().getFault();
        assertEquals("Client", fault.getFaultCode().getLocalPart());
        assertEquals(expectedReason, fault.getFaultStringOrReason());

        SoapFaultDetail detail = fault.getFaultDetail();
        assertNotNull(detail, "La SOAP Fault doit contenir un élément <detail> conforme au WSDL");
        Iterator<SoapFaultDetailElement> entries = detail.getDetailEntries();
        assertTrue(entries.hasNext(), "L'élément <detail> doit contenir refundPaymentFault");

        Object unmarshalled = jaxbContext.createUnmarshaller().unmarshal(entries.next().getSource());
        RefundPaymentFault typed = assertInstanceOf(RefundPaymentFault.class, unmarshalled);
        assertEquals(expectedCode, typed.getErrorCode());
        assertEquals(exception.getMessage(), typed.getMessage());

        ByteArrayOutputStream out = new ByteArrayOutputStream();
        response.writeTo(out);
        String xml = out.toString(StandardCharsets.UTF_8);
        assertTrue(xml.contains("refundPaymentFault"), "Le XML doit contenir refundPaymentFault : " + xml);
        assertTrue(xml.contains(expectedCode.value()), "Le XML doit contenir le code erreur : " + xml);
    }

    @Test
    void resolver_shouldIgnoreExceptionsWithoutSoapFaultAnnotation() {
        MessageContext messageContext = new DefaultMessageContext(messageFactory);

        boolean handled = resolver.resolveException(messageContext, null, new RuntimeException("erreur technique"));

        assertFalse(handled);
    }
}
