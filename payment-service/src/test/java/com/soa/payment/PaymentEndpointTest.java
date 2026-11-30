package com.soa.payment;

import com.soa.payment.endpoint.PaymentEndpoint;
import com.soa.payment.service.PaymentService;
import com.soa.payment.wsdl.ProcessPaymentRequest;
import com.soa.payment.wsdl.ProcessPaymentResponse;
import com.soa.payment.wsdl.RefundPaymentRequest;
import com.soa.payment.wsdl.RefundPaymentResponse;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Tests unitaires de l'endpoint SOAP {@link PaymentEndpoint}.
 */
@ExtendWith(MockitoExtension.class)
class PaymentEndpointTest {

    @Mock
    private PaymentService paymentService;

    @InjectMocks
    private PaymentEndpoint paymentEndpoint;

    @Test
    void processPayment_shouldDelegateToPaymentService() {
        ProcessPaymentRequest request = new ProcessPaymentRequest();
        request.setOrderId("ORD-200");
        request.setCustomerId("CUST-02");
        request.setAmount(75.0);
        request.setPaymentMethod("CARD");

        ProcessPaymentResponse expected = new ProcessPaymentResponse();
        expected.setPaymentId("PAY-ABCD1234");
        expected.setOrderId("ORD-200");
        expected.setStatus("COMPLETED");

        when(paymentService.processPayment(request)).thenReturn(expected);

        ProcessPaymentResponse actual = paymentEndpoint.processPayment(request);

        verify(paymentService).processPayment(request);
        assertEquals("PAY-ABCD1234", actual.getPaymentId());
        assertEquals("COMPLETED", actual.getStatus());
    }

    @Test
    void refundPayment_shouldDelegateToPaymentService() {
        RefundPaymentRequest request = new RefundPaymentRequest();
        request.setPaymentId("PAY-ABCD1234");
        request.setReason("Produit défectueux");

        RefundPaymentResponse expected = new RefundPaymentResponse();
        expected.setPaymentId("PAY-ABCD1234");
        expected.setStatus("REFUNDED");

        when(paymentService.refundPayment(request)).thenReturn(expected);

        RefundPaymentResponse actual = paymentEndpoint.refundPayment(request);

        verify(paymentService).refundPayment(request);
        assertEquals("PAY-ABCD1234", actual.getPaymentId());
        assertEquals("REFUNDED", actual.getStatus());
    }
}

