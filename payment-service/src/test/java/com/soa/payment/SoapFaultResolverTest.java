package com.soa.payment;

import com.soa.payment.exception.CardExpiredException;
import com.soa.payment.exception.InsufficientFundsException;
import com.soa.payment.exception.InvalidPaymentAmountException;
import com.soa.payment.exception.PaymentAlreadyRefundedException;
import com.soa.payment.exception.PaymentNotFoundException;
import jakarta.xml.soap.MessageFactory;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.springframework.ws.context.DefaultMessageContext;
import org.springframework.ws.context.MessageContext;
import org.springframework.ws.soap.SoapFault;
import org.springframework.ws.soap.SoapMessage;
import org.springframework.ws.soap.saaj.SaajSoapMessageFactory;
import org.springframework.ws.soap.server.endpoint.SoapFaultAnnotationExceptionResolver;

import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.stream.Stream;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * Vérifie que les exceptions bancaires sont bien converties par Spring WS
 * en véritables SOAP Faults XML (faultcode Client + faultstring explicite).
 */
class SoapFaultResolverTest {

    private final SoapFaultAnnotationExceptionResolver resolver = new SoapFaultAnnotationExceptionResolver();
    private SaajSoapMessageFactory messageFactory;

    static Stream<Arguments> bankingFaults() {
        return Stream.of(
                Arguments.of(new CardExpiredException("carte expirée"), "SOAP-FAULT: Carte bancaire expiree"),
                Arguments.of(new InsufficientFundsException("solde insuffisant"), "SOAP-FAULT: Solde bancaire insuffisant"),
                Arguments.of(new InvalidPaymentAmountException("montant invalide"), "SOAP-FAULT: Montant de paiement invalide"),
                Arguments.of(new PaymentNotFoundException("introuvable"), "SOAP-FAULT: Transaction de paiement introuvable"),
                Arguments.of(new PaymentAlreadyRefundedException("déjà remboursé"), "SOAP-FAULT: Paiement deja rembourse")
        );
    }

    @BeforeEach
    void setUp() throws Exception {
        messageFactory = new SaajSoapMessageFactory(MessageFactory.newInstance());
        messageFactory.afterPropertiesSet();
    }

    @ParameterizedTest
    @MethodSource("bankingFaults")
    void resolver_shouldProduceRealSoapFaultForBankingException(RuntimeException exception, String expectedReason)
            throws Exception {
        MessageContext messageContext = new DefaultMessageContext(messageFactory);

        boolean handled = resolver.resolveException(messageContext, null, exception);

        assertTrue(handled);
        SoapMessage response = (SoapMessage) messageContext.getResponse();
        assertTrue(response.getSoapBody().hasFault());

        SoapFault fault = response.getSoapBody().getFault();
        assertEquals("Client", fault.getFaultCode().getLocalPart());
        assertEquals(expectedReason, fault.getFaultStringOrReason());

        ByteArrayOutputStream out = new ByteArrayOutputStream();
        response.writeTo(out);
        String xml = out.toString(StandardCharsets.UTF_8);
        assertTrue(xml.contains("Fault"), "Le XML doit contenir un élément Fault : " + xml);
        assertTrue(xml.contains(expectedReason), "Le XML doit contenir la raison : " + xml);
    }

    @Test
    void resolver_shouldIgnoreExceptionsWithoutSoapFaultAnnotation() {
        MessageContext messageContext = new DefaultMessageContext(messageFactory);

        boolean handled = resolver.resolveException(messageContext, null, new RuntimeException("erreur technique"));

        assertFalse(handled);
    }
}
