package com.soa.order.client;

import com.soa.order.client.payment.exception.PaymentAlreadyRefundedException;
import com.soa.order.client.payment.exception.PaymentCardExpiredException;
import com.soa.order.client.payment.exception.PaymentClientException;
import com.soa.order.client.payment.exception.PaymentGeneralBankingException;
import com.soa.order.client.payment.exception.PaymentInsufficientFundsException;
import com.soa.order.client.payment.exception.PaymentIntegrationException;
import com.soa.order.client.payment.exception.PaymentInvalidAmountException;
import com.soa.order.client.payment.exception.PaymentNotFoundException;
import com.soa.order.client.payment.wsdl.ProcessPaymentErrorCode;
import com.soa.order.client.payment.wsdl.ProcessPaymentFault;
import com.soa.order.client.payment.wsdl.ProcessPaymentRequest;
import com.soa.order.client.payment.wsdl.ProcessPaymentResponse;
import com.soa.order.client.payment.wsdl.RefundPaymentErrorCode;
import com.soa.order.client.payment.wsdl.RefundPaymentFault;
import com.soa.order.client.payment.wsdl.RefundPaymentRequest;
import com.soa.order.client.payment.wsdl.RefundPaymentResponse;
import jakarta.xml.bind.JAXBContext;
import jakarta.xml.bind.Marshaller;
import jakarta.xml.soap.MessageFactory;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.ws.client.WebServiceIOException;
import org.springframework.ws.client.core.WebServiceTemplate;
import org.springframework.ws.soap.SoapFault;
import org.springframework.ws.soap.client.SoapFaultClientException;
import org.springframework.ws.soap.saaj.SaajSoapMessage;
import org.springframework.ws.soap.saaj.SaajSoapMessageFactory;

import java.util.Locale;
import java.util.stream.Stream;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Tests unitaires JUnit 5 + Mockito de {@link PaymentSoapClient}.
 * Les SOAP Faults sont de vraies faults SAAJ (pas des mocks) afin de valider
 * la traduction faultstring ➜ exception métier.
 */
@ExtendWith(MockitoExtension.class)
class PaymentSoapClientTest {

    private static final String FAULT_CARD_EXPIRED = "SOAP-FAULT: Carte bancaire expiree";
    private static final String FAULT_INSUFFICIENT_FUNDS = "SOAP-FAULT: Solde bancaire insuffisant";
    private static final String FAULT_INVALID_AMOUNT = "SOAP-FAULT: Montant de paiement invalide";
    private static final String FAULT_NOT_FOUND = "SOAP-FAULT: Transaction de paiement introuvable";
    private static final String FAULT_ALREADY_REFUNDED = "SOAP-FAULT: Paiement deja rembourse";

    @Mock
    private WebServiceTemplate webServiceTemplate;

    private PaymentSoapClient client;

    static Stream<Arguments> bankingFaults() {
        return Stream.of(
                Arguments.of(FAULT_CARD_EXPIRED, PaymentCardExpiredException.class),
                Arguments.of(FAULT_INSUFFICIENT_FUNDS, PaymentInsufficientFundsException.class),
                Arguments.of(FAULT_INVALID_AMOUNT, PaymentInvalidAmountException.class),
                Arguments.of(FAULT_NOT_FOUND, PaymentNotFoundException.class),
                Arguments.of(FAULT_ALREADY_REFUNDED, PaymentAlreadyRefundedException.class),
                Arguments.of("SOAP-FAULT: Erreur interne de la banque", PaymentGeneralBankingException.class)
        );
    }

    @BeforeEach
    void setUp() {
        client = new PaymentSoapClient(webServiceTemplate);
    }

    /** Construit une vraie SoapFaultClientException (SOAP 1.1, faultcode Client). */
    private static SoapFaultClientException clientFault(String faultString) throws Exception {
        SaajSoapMessageFactory factory = new SaajSoapMessageFactory(MessageFactory.newInstance());
        factory.afterPropertiesSet();
        SaajSoapMessage message = factory.createWebServiceMessage();
        message.getSoapBody().addClientOrSenderFault(faultString, Locale.ENGLISH);
        return new SoapFaultClientException(message);
    }

    /** Construit une SoapFaultClientException avec un {@code <detail>} JAXB conforme à payment.xsd. */
    private static SoapFaultClientException typedClientFault(String faultString, Object detailPayload) throws Exception {
        SaajSoapMessageFactory factory = new SaajSoapMessageFactory(MessageFactory.newInstance());
        factory.afterPropertiesSet();
        SaajSoapMessage message = factory.createWebServiceMessage();
        SoapFault fault = message.getSoapBody().addClientOrSenderFault(faultString, Locale.ENGLISH);
        JAXBContext ctx = JAXBContext.newInstance(ProcessPaymentFault.class, RefundPaymentFault.class);
        Marshaller marshaller = ctx.createMarshaller();
        marshaller.setProperty(Marshaller.JAXB_FRAGMENT, Boolean.TRUE);
        marshaller.marshal(detailPayload, fault.addFaultDetail().getResult());
        return new SoapFaultClientException(message);
    }

    static Stream<Arguments> typedProcessFaults() {
        return Stream.of(
                Arguments.of(ProcessPaymentErrorCode.CARD_EXPIRED, PaymentCardExpiredException.class),
                Arguments.of(ProcessPaymentErrorCode.INSUFFICIENT_FUNDS, PaymentInsufficientFundsException.class),
                Arguments.of(ProcessPaymentErrorCode.INVALID_PAYMENT_AMOUNT, PaymentInvalidAmountException.class)
        );
    }

    static Stream<Arguments> typedRefundFaults() {
        return Stream.of(
                Arguments.of(RefundPaymentErrorCode.PAYMENT_NOT_FOUND, PaymentNotFoundException.class),
                Arguments.of(RefundPaymentErrorCode.PAYMENT_ALREADY_REFUNDED, PaymentAlreadyRefundedException.class)
        );
    }

    private static ProcessPaymentRequest paymentRequest() {
        ProcessPaymentRequest request = new ProcessPaymentRequest();
        request.setOrderId("ORD-1");
        request.setCustomerId("CUST-1");
        request.setAmount(120.0);
        request.setPaymentMethod("CARD");
        return request;
    }

    // ------------------------------------------------------------------
    // processPaymentRequest
    // ------------------------------------------------------------------

    @Test
    void processPayment_shouldReturnResponseOnSuccess() {
        ProcessPaymentRequest request = paymentRequest();
        ProcessPaymentResponse expected = new ProcessPaymentResponse();
        expected.setPaymentId("PAY-ABCD1234");
        expected.setOrderId("ORD-1");
        expected.setStatus("COMPLETED");

        when(webServiceTemplate.marshalSendAndReceive(any(ProcessPaymentRequest.class))).thenReturn(expected);

        ProcessPaymentResponse actual = client.processPayment(request);

        verify(webServiceTemplate).marshalSendAndReceive(request);
        assertSame(expected, actual);
        assertEquals("PAY-ABCD1234", actual.getPaymentId());
        assertEquals("COMPLETED", actual.getStatus());
    }

    @Test
    void processPayment_convenienceOverload_shouldBuildRequestFromFields() {
        ProcessPaymentResponse expected = new ProcessPaymentResponse();
        expected.setPaymentId("PAY-00000001");
        when(webServiceTemplate.marshalSendAndReceive(any(ProcessPaymentRequest.class))).thenReturn(expected);

        ProcessPaymentResponse actual = client.processPayment("ORD-7", "CUST-7", 42.5, "CARD");

        ArgumentCaptor<ProcessPaymentRequest> captor = ArgumentCaptor.forClass(ProcessPaymentRequest.class);
        verify(webServiceTemplate).marshalSendAndReceive(captor.capture());
        ProcessPaymentRequest sent = captor.getValue();
        assertEquals("ORD-7", sent.getOrderId());
        assertEquals("CUST-7", sent.getCustomerId());
        assertEquals(42.5, sent.getAmount());
        assertEquals("CARD", sent.getPaymentMethod());
        assertSame(expected, actual);
    }

    @ParameterizedTest
    @MethodSource("bankingFaults")
    void processPayment_shouldTranslateSoapFaultToBusinessException(
            String faultString, Class<? extends PaymentClientException> expectedType) throws Exception {
        SoapFaultClientException fault = clientFault(faultString);
        when(webServiceTemplate.marshalSendAndReceive(any(ProcessPaymentRequest.class))).thenThrow(fault);

        PaymentClientException thrown = assertThrows(expectedType, () -> client.processPayment(paymentRequest()));

        assertEquals(faultString, thrown.getMessage());
        assertSame(fault, thrown.getCause());
        assertNotNull(thrown.getFaultCode());
        assertTrue(thrown.getFaultCode().contains("Client"), "faultCode inattendu : " + thrown.getFaultCode());
    }

    @Test
    void processPayment_shouldWrapTechnicalFailureAsIntegrationException() {
        WebServiceIOException technical = new WebServiceIOException("Connection refused");
        when(webServiceTemplate.marshalSendAndReceive(any(ProcessPaymentRequest.class))).thenThrow(technical);

        PaymentIntegrationException thrown = assertThrows(PaymentIntegrationException.class,
                () -> client.processPayment(paymentRequest()));

        assertSame(technical, thrown.getCause());
        assertTrue(thrown.getMessage().contains("Connection refused"));
    }

    // ------------------------------------------------------------------
    // refundPaymentRequest
    // ------------------------------------------------------------------

    @Test
    void refundPayment_shouldReturnResponseOnSuccess() {
        RefundPaymentRequest request = new RefundPaymentRequest();
        request.setPaymentId("PAY-ABCD1234");
        request.setReason("Produit défectueux");
        RefundPaymentResponse expected = new RefundPaymentResponse();
        expected.setPaymentId("PAY-ABCD1234");
        expected.setStatus("REFUNDED");

        when(webServiceTemplate.marshalSendAndReceive(any(RefundPaymentRequest.class))).thenReturn(expected);

        RefundPaymentResponse actual = client.refundPayment(request);

        verify(webServiceTemplate).marshalSendAndReceive(request);
        assertSame(expected, actual);
        assertEquals("REFUNDED", actual.getStatus());
    }

    @Test
    void refundPayment_convenienceOverload_shouldBuildRequestFromFields() {
        when(webServiceTemplate.marshalSendAndReceive(any(RefundPaymentRequest.class)))
                .thenReturn(new RefundPaymentResponse());

        client.refundPayment("PAY-42", "Annulation client");

        ArgumentCaptor<RefundPaymentRequest> captor = ArgumentCaptor.forClass(RefundPaymentRequest.class);
        verify(webServiceTemplate).marshalSendAndReceive(captor.capture());
        assertEquals("PAY-42", captor.getValue().getPaymentId());
        assertEquals("Annulation client", captor.getValue().getReason());
    }

    @Test
    void refundPayment_shouldTranslateNotFoundFault() throws Exception {
        when(webServiceTemplate.marshalSendAndReceive(any(RefundPaymentRequest.class)))
                .thenThrow(clientFault(FAULT_NOT_FOUND));

        assertThrows(PaymentNotFoundException.class, () -> client.refundPayment("PAY-UNKNOWN", "Annulation"));
    }

    @Test
    void refundPayment_shouldTranslateAlreadyRefundedFault() throws Exception {
        when(webServiceTemplate.marshalSendAndReceive(any(RefundPaymentRequest.class)))
                .thenThrow(clientFault(FAULT_ALREADY_REFUNDED));

        assertThrows(PaymentAlreadyRefundedException.class, () -> client.refundPayment("PAY-1", "Double demande"));
    }

    @Test
    void refundPayment_shouldWrapTechnicalFailureAsIntegrationException() {
        when(webServiceTemplate.marshalSendAndReceive(any(RefundPaymentRequest.class)))
                .thenThrow(new WebServiceIOException("Read timed out"));

        PaymentClientException thrown = assertThrows(PaymentClientException.class,
                () -> client.refundPayment("PAY-1", "Annulation"));

        assertInstanceOf(PaymentIntegrationException.class, thrown);
    }

    // ------------------------------------------------------------------
    // Traduction prioritaire par <detail> typé WSDL (errorCode)
    // ------------------------------------------------------------------

    @ParameterizedTest
    @MethodSource("typedProcessFaults")
    void processPayment_shouldTranslateFromTypedWsdlFaultDetailEvenWithGenericFaultString(
            ProcessPaymentErrorCode code, Class<? extends PaymentClientException> expectedType) throws Exception {
        ProcessPaymentFault detail = new ProcessPaymentFault();
        detail.setErrorCode(code);
        detail.setMessage("Détail bancaire " + code);

        when(webServiceTemplate.marshalSendAndReceive(any(ProcessPaymentRequest.class)))
                .thenThrow(typedClientFault("SOAP-FAULT: Refus generique", detail));

        PaymentClientException thrown = assertThrows(expectedType, () -> client.processPayment(paymentRequest()));
        assertEquals("SOAP-FAULT: Refus generique", thrown.getMessage());
    }

    @ParameterizedTest
    @MethodSource("typedRefundFaults")
    void refundPayment_shouldTranslateFromTypedWsdlFaultDetailEvenWithGenericFaultString(
            RefundPaymentErrorCode code, Class<? extends PaymentClientException> expectedType) throws Exception {
        RefundPaymentFault detail = new RefundPaymentFault();
        detail.setErrorCode(code);
        detail.setMessage("Détail remboursement " + code);

        when(webServiceTemplate.marshalSendAndReceive(any(RefundPaymentRequest.class)))
                .thenThrow(typedClientFault("SOAP-FAULT: Refus generique", detail));

        PaymentClientException thrown = assertThrows(expectedType, () -> client.refundPayment("PAY-1", "Annulation"));
        assertEquals("SOAP-FAULT: Refus generique", thrown.getMessage());
    }
}
