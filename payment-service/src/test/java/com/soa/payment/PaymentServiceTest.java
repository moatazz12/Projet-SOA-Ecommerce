package com.soa.payment;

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
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDateTime;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Tests unitaires JUnit 5 + Mockito de la logique métier {@link PaymentService}.
 */
@ExtendWith(MockitoExtension.class)
class PaymentServiceTest {

    @Mock
    private PaymentRepository paymentRepository;

    @InjectMocks
    private PaymentService paymentService;

    @Test
    void processPayment_shouldSaveCompletedPaymentAndReturnResponse() {
        ProcessPaymentRequest request = new ProcessPaymentRequest();
        request.setOrderId("ORD-101");
        request.setCustomerId("CUST-01");
        request.setAmount(199.50);
        request.setPaymentMethod("CARD");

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
    void processPayment_shouldRejectNonPositiveAmount() {
        ProcessPaymentRequest request = new ProcessPaymentRequest();
        request.setOrderId("ORD-102");
        request.setCustomerId("CUST-01");
        request.setAmount(0.0);
        request.setPaymentMethod("CARD");

        assertThrows(IllegalArgumentException.class, () -> paymentService.processPayment(request));
        verify(paymentRepository, never()).save(any(Payment.class));
    }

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

        assertThrows(IllegalArgumentException.class, () -> paymentService.refundPayment(request));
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

        assertThrows(IllegalStateException.class, () -> paymentService.refundPayment(request));
        verify(paymentRepository, never()).save(any(Payment.class));
    }
}

