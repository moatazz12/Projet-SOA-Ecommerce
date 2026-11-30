package com.soa.payment;

import com.soa.payment.exception.CardExpiredException;
import com.soa.payment.exception.InsufficientFundsException;
import com.soa.payment.exception.InvalidPaymentAmountException;
import com.soa.payment.exception.PaymentAlreadyRefundedException;
import com.soa.payment.exception.PaymentNotFoundException;
import com.soa.payment.model.Payment;
import com.soa.payment.model.PaymentStatus;
import com.soa.payment.repository.PaymentRepository;
import com.soa.payment.service.PaymentService;
import com.soa.payment.wsdl.ProcessPaymentRequest;
import com.soa.payment.wsdl.ProcessPaymentResponse;
import com.soa.payment.wsdl.RefundPaymentRequest;
import com.soa.payment.wsdl.RefundPaymentResponse;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.ws.soap.server.endpoint.annotation.FaultCode;
import org.springframework.ws.soap.server.endpoint.annotation.SoapFault;

import java.time.LocalDateTime;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

/**
 * Tests unitaires JUnit 5 + Mockito de la logique métier {@link PaymentService},
 * y compris les règles bancaires qui déclenchent des SOAP Faults.
 */
@ExtendWith(MockitoExtension.class)
class PaymentServiceTest {

    @Mock
    private PaymentRepository paymentRepository;

    @InjectMocks
    private PaymentService paymentService;

    private static ProcessPaymentRequest paymentRequest(String orderId, String customerId,
                                                        double amount, String method) {
        ProcessPaymentRequest request = new ProcessPaymentRequest();
        request.setOrderId(orderId);
        request.setCustomerId(customerId);
        request.setAmount(amount);
        request.setPaymentMethod(method);
        return request;
    }

    // ------------------------------------------------------------------
    // Cas nominaux
    // ------------------------------------------------------------------

    @Test
    void processPayment_shouldSaveCompletedPaymentAndReturnResponse() {
        ProcessPaymentRequest request = paymentRequest("ORD-101", "CUST-01", 199.50, "CARD");

        when(paymentRepository.save(any(Payment.class))).thenAnswer(invocation -> invocation.getArgument(0));

        ProcessPaymentResponse response = paymentService.processPayment(request);

        ArgumentCaptor<Payment> captor = ArgumentCaptor.forClass(Payment.class);
        verify(paymentRepository).save(captor.capture());

        Payment persisted = captor.getValue();
        assertTrue(persisted.getPaymentId().startsWith("PAY-"));
        assertEquals("ORD-101", persisted.getOrderId());
        assertEquals("CUST-01", persisted.getCustomerId());
        assertEquals(199.50, persisted.getAmount());
        assertEquals("CARD", persisted.getPaymentMethod());
        assertEquals(PaymentStatus.COMPLETED, persisted.getStatus());
        assertNotNull(persisted.getTransactionDate());

        assertEquals(persisted.getPaymentId(), response.getPaymentId());
        assertEquals("ORD-101", response.getOrderId());
        assertEquals("COMPLETED", response.getStatus());
        assertNotNull(response.getTransactionDate());
        assertNotNull(response.getMessage());
    }

    @Test
    void processPayment_shouldAcceptAmountEqualToUnitLimit() {
        when(paymentRepository.save(any(Payment.class))).thenAnswer(invocation -> invocation.getArgument(0));

        ProcessPaymentResponse response =
                paymentService.processPayment(paymentRequest("ORD-LIMIT", "CUST-01", 50000.0, "CARD"));

        assertEquals("COMPLETED", response.getStatus());
        verify(paymentRepository).save(any(Payment.class));
    }

    // ------------------------------------------------------------------
    // SOAP Fault : montant invalide
    // ------------------------------------------------------------------

    @Test
    void processPayment_shouldRejectNonPositiveAmount() {
        ProcessPaymentRequest request = paymentRequest("ORD-102", "CUST-01", 0.0, "CARD");

        assertThrows(IllegalArgumentException.class, () -> paymentService.processPayment(request));
        verify(paymentRepository, never()).save(any(Payment.class));
    }

    @Test
    void processPayment_shouldThrowInvalidAmountForZeroAmount() {
        InvalidPaymentAmountException ex = assertThrows(InvalidPaymentAmountException.class,
                () -> paymentService.processPayment(paymentRequest("ORD-102", "CUST-01", 0.0, "CARD")));

        assertTrue(ex.getMessage().contains("strictement positif"));
        verifyNoInteractions(paymentRepository);
    }

    @Test
    void processPayment_shouldThrowInvalidAmountForNegativeAmount() {
        assertThrows(InvalidPaymentAmountException.class,
                () -> paymentService.processPayment(paymentRequest("ORD-103", "CUST-01", -15.0, "CARD")));
        verifyNoInteractions(paymentRepository);
    }

    @Test
    void processPayment_shouldThrowInvalidAmountForNaN() {
        assertThrows(InvalidPaymentAmountException.class,
                () -> paymentService.processPayment(paymentRequest("ORD-104", "CUST-01", Double.NaN, "CARD")));
        verifyNoInteractions(paymentRepository);
    }

    @Test
    void processPayment_shouldThrowInvalidAmountAboveUnitLimit() {
        InvalidPaymentAmountException ex = assertThrows(InvalidPaymentAmountException.class,
                () -> paymentService.processPayment(paymentRequest("ORD-105", "CUST-01", 50000.01, "CARD")));

        assertTrue(ex.getMessage().contains("plafond"));
        verifyNoInteractions(paymentRepository);
    }

    // ------------------------------------------------------------------
    // SOAP Fault : carte expirée
    // ------------------------------------------------------------------

    @ParameterizedTest
    @ValueSource(strings = {"CARD_EXPIRED", "expired", "CARTE_EXPIREE"})
    void processPayment_shouldThrowCardExpired(String paymentMethod) {
        CardExpiredException ex = assertThrows(CardExpiredException.class,
                () -> paymentService.processPayment(paymentRequest("ORD-201", "CUST-01", 100.0, paymentMethod)));

        assertTrue(ex.getMessage().contains("carte bancaire"));
        verifyNoInteractions(paymentRepository);
    }

    // ------------------------------------------------------------------
    // SOAP Fault : solde insuffisant
    // ------------------------------------------------------------------

    @ParameterizedTest
    @ValueSource(strings = {"INSUFFICIENT_FUNDS", "solde_insuffisant"})
    void processPayment_shouldThrowInsufficientFundsFromPaymentMethod(String paymentMethod) {
        InsufficientFundsException ex = assertThrows(InsufficientFundsException.class,
                () -> paymentService.processPayment(paymentRequest("ORD-301", "CUST-01", 100.0, paymentMethod)));

        assertTrue(ex.getMessage().contains("Solde bancaire insuffisant"));
        verifyNoInteractions(paymentRepository);
    }

    @Test
    void processPayment_shouldThrowInsufficientFundsForNoFundsCustomer() {
        assertThrows(InsufficientFundsException.class,
                () -> paymentService.processPayment(paymentRequest("ORD-302", "CUST_NO_FUNDS", 100.0, "CARD")));
        verifyNoInteractions(paymentRepository);
    }

    @Test
    void processPayment_shouldThrowInsufficientFundsForNoFundsOrder() {
        assertThrows(InsufficientFundsException.class,
                () -> paymentService.processPayment(paymentRequest("ORD-NO_FUNDS", "CUST-01", 100.0, "CARD")));
        verifyNoInteractions(paymentRepository);
    }

    @Test
    void processPayment_shouldThrowInsufficientFundsForSimulationAmount() {
        assertThrows(InsufficientFundsException.class,
                () -> paymentService.processPayment(paymentRequest("ORD-303", "CUST-01", 9999.99, "CARD")));
        verifyNoInteractions(paymentRepository);
    }

    // ------------------------------------------------------------------
    // Ordre d'évaluation des règles bancaires
    // ------------------------------------------------------------------

    @Test
    void processPayment_shouldCheckAmountBeforeCardExpiry() {
        assertThrows(InvalidPaymentAmountException.class,
                () -> paymentService.processPayment(paymentRequest("ORD-401", "CUST-01", 0.0, "CARD_EXPIRED")));
    }

    @Test
    void processPayment_shouldCheckCardExpiryBeforeFunds() {
        assertThrows(CardExpiredException.class,
                () -> paymentService.processPayment(paymentRequest("ORD-402", "CUST_NO_FUNDS", 100.0, "CARD_EXPIRED")));
    }

    // ------------------------------------------------------------------
    // Remboursement
    // ------------------------------------------------------------------

    @Test
    void refundPayment_shouldUpdateStatusToRefunded() {
        Payment existing = new Payment();
        existing.setPaymentId("PAY-12345678");
        existing.setOrderId("ORD-101");
        existing.setCustomerId("CUST-01");
        existing.setAmount(199.50);
        existing.setPaymentMethod("CARD");
        existing.setStatus(PaymentStatus.COMPLETED);
        existing.setTransactionDate(LocalDateTime.now());

        RefundPaymentRequest request = new RefundPaymentRequest();
        request.setPaymentId("PAY-12345678");
        request.setReason("Commande annulée par le client");

        when(paymentRepository.findByPaymentId("PAY-12345678")).thenReturn(Optional.of(existing));
        when(paymentRepository.save(any(Payment.class))).thenAnswer(invocation -> invocation.getArgument(0));

        RefundPaymentResponse response = paymentService.refundPayment(request);

        verify(paymentRepository).save(existing);
        assertEquals(PaymentStatus.REFUNDED, existing.getStatus());
        assertEquals("Commande annulée par le client", existing.getRefundReason());
        assertEquals("PAY-12345678", response.getPaymentId());
        assertEquals("REFUNDED", response.getStatus());
        assertTrue(response.getMessage().contains("Commande annulée par le client"));
    }

    @Test
    void refundPayment_shouldThrowWhenPaymentNotFound() {
        RefundPaymentRequest request = new RefundPaymentRequest();
        request.setPaymentId("PAY-UNKNOWN");
        request.setReason("Annulation");

        when(paymentRepository.findByPaymentId("PAY-UNKNOWN")).thenReturn(Optional.empty());

        assertThrows(PaymentNotFoundException.class, () -> paymentService.refundPayment(request));
        verify(paymentRepository, never()).save(any(Payment.class));
    }

    @Test
    void refundPayment_shouldThrowWhenAlreadyRefunded() {
        Payment existing = new Payment();
        existing.setPaymentId("PAY-99999999");
        existing.setStatus(PaymentStatus.REFUNDED);

        RefundPaymentRequest request = new RefundPaymentRequest();
        request.setPaymentId("PAY-99999999");
        request.setReason("Double demande");

        when(paymentRepository.findByPaymentId("PAY-99999999")).thenReturn(Optional.of(existing));

        assertThrows(PaymentAlreadyRefundedException.class, () -> paymentService.refundPayment(request));
        verify(paymentRepository, never()).save(any(Payment.class));
    }

    // ------------------------------------------------------------------
    // Contrat SOAP Fault : chaque exception bancaire doit être annotée @SoapFault
    // ------------------------------------------------------------------

    @ParameterizedTest
    @ValueSource(classes = {
            CardExpiredException.class,
            InsufficientFundsException.class,
            InvalidPaymentAmountException.class,
            PaymentNotFoundException.class,
            PaymentAlreadyRefundedException.class
    })
    void bankingExceptions_shouldBeMappedToClientSoapFault(Class<?> exceptionType) {
        SoapFault annotation = exceptionType.getAnnotation(SoapFault.class);

        assertNotNull(annotation, exceptionType.getSimpleName() + " doit porter @SoapFault");
        assertEquals(FaultCode.CLIENT, annotation.faultCode());
        assertFalse(annotation.faultStringOrReason().isBlank());
    }
}
