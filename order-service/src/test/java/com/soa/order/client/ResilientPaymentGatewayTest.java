package com.soa.order.client;

import com.soa.order.client.payment.exception.PaymentCardExpiredException;
import com.soa.order.client.payment.exception.PaymentIntegrationException;
import com.soa.order.client.payment.wsdl.ProcessPaymentResponse;
import io.github.resilience4j.circuitbreaker.CircuitBreaker;
import io.github.resilience4j.circuitbreaker.CircuitBreakerRegistry;
import io.github.resilience4j.springboot3.circuitbreaker.autoconfigure.CircuitBreakerAutoConfiguration;
import io.github.resilience4j.springboot3.retry.autoconfigure.RetryAutoConfiguration;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.aop.AopAutoConfiguration;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.test.context.TestPropertySource;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@SpringBootTest(classes = {
        AopAutoConfiguration.class,
        CircuitBreakerAutoConfiguration.class,
        RetryAutoConfiguration.class,
        ResilientPaymentGateway.class
})
@TestPropertySource(properties = {
        "resilience4j.circuitbreaker.circuitBreakerAspectOrder=1",
        "resilience4j.circuitbreaker.instances.paymentService.slidingWindowSize=4",
        "resilience4j.circuitbreaker.instances.paymentService.minimumNumberOfCalls=2",
        "resilience4j.circuitbreaker.instances.paymentService.failureRateThreshold=50",
        "resilience4j.circuitbreaker.instances.paymentService.waitDurationInOpenState=30ms",
        "resilience4j.circuitbreaker.instances.paymentService.permittedNumberOfCallsInHalfOpenState=3",
        "resilience4j.circuitbreaker.instances.paymentService.recordExceptions[0]=com.soa.order.client.payment.exception.PaymentIntegrationException",
        "resilience4j.circuitbreaker.instances.paymentService.ignoreExceptions[0]=com.soa.order.client.payment.exception.PaymentCardExpiredException",
        "resilience4j.circuitbreaker.instances.paymentService.ignoreExceptions[1]=com.soa.order.client.payment.exception.PaymentInsufficientFundsException",
        "resilience4j.circuitbreaker.instances.paymentService.ignoreExceptions[2]=com.soa.order.client.payment.exception.PaymentInvalidAmountException",
        "resilience4j.retry.retryAspectOrder=2",
        "resilience4j.retry.instances.paymentService.maxAttempts=3",
        "resilience4j.retry.instances.paymentService.waitDuration=10ms",
        "resilience4j.retry.instances.paymentService.enableExponentialBackoff=true",
        "resilience4j.retry.instances.paymentService.exponentialBackoffMultiplier=2",
        "resilience4j.retry.instances.paymentService.retryExceptions[0]=com.soa.order.client.payment.exception.PaymentIntegrationException",
        "resilience4j.retry.instances.paymentService.ignoreExceptions[0]=com.soa.order.client.payment.exception.PaymentCardExpiredException"
})
@DisplayName("Tests Resilience4j — ResilientPaymentGateway (Circuit Breaker, Retry & Fallback)")
class ResilientPaymentGatewayTest {

    @Autowired
    private ResilientPaymentGateway resilientPaymentGateway;

    @Autowired
    private CircuitBreakerRegistry circuitBreakerRegistry;

    @MockBean
    private PaymentSoapClient paymentSoapClient;

    private CircuitBreaker circuitBreaker;

    @BeforeEach
    void setUp() {
        circuitBreaker = circuitBreakerRegistry.circuitBreaker(ResilientPaymentGateway.CIRCUIT_BREAKER_NAME);
        circuitBreaker.reset();
        reset(paymentSoapClient);
    }

    @Test
    @DisplayName("Nominal : retourne COMPLETED en 1 appel et garde le Circuit Breaker CLOSED")
    void nominalCallSucceedsWithoutRetry() {
        ProcessPaymentResponse ok = new ProcessPaymentResponse();
        ok.setPaymentId("PAY-OK-01");
        ok.setOrderId("10");
        ok.setStatus("COMPLETED");

        when(paymentSoapClient.processPayment("10", "cust-1", 100.0, "CARD")).thenReturn(ok);

        ProcessPaymentResponse response = resilientPaymentGateway.processPayment("10", "cust-1", 100.0, "CARD");

        assertEquals("COMPLETED", response.getStatus());
        assertEquals("PAY-OK-01", response.getPaymentId());
        assertEquals(CircuitBreaker.State.CLOSED, circuitBreaker.getState());
        verify(paymentSoapClient, times(1)).processPayment("10", "cust-1", 100.0, "CARD");
    }

    @Test
    @DisplayName("Retry exponentiel : réussit à la 2e tentative après une panne transitoire")
    void transientFailureRetriesAndSucceedsOnSecondAttempt() {
        ProcessPaymentResponse ok = new ProcessPaymentResponse();
        ok.setPaymentId("PAY-RETRY-02");
        ok.setOrderId("11");
        ok.setStatus("COMPLETED");

        when(paymentSoapClient.processPayment("11", "cust-1", 120.0, "CARD"))
                .thenThrow(new PaymentIntegrationException("Connexion temporairement coupée", new RuntimeException()))
                .thenReturn(ok);

        ProcessPaymentResponse response = resilientPaymentGateway.processPayment("11", "cust-1", 120.0, "CARD");

        assertEquals("COMPLETED", response.getStatus());
        assertEquals(CircuitBreaker.State.CLOSED, circuitBreaker.getState());
        verify(paymentSoapClient, times(2)).processPayment("11", "cust-1", 120.0, "CARD");
    }

    @Test
    @DisplayName("Panne persistante : 3 tentatives Retry puis Fallback PENDING_PAYMENT_RETRY sans crash")
    void persistentOutageRetriesThreeTimesThenFallsBack() {
        when(paymentSoapClient.processPayment("12", "cust-2", 200.0, "CARD"))
                .thenThrow(new PaymentIntegrationException("Connection refused", new RuntimeException()));

        ProcessPaymentResponse response = resilientPaymentGateway.processPayment("12", "cust-2", 200.0, "CARD");

        assertEquals(ResilientPaymentGateway.STATUS_PENDING_PAYMENT_RETRY, response.getStatus());
        assertEquals("DEFERRED-12", response.getPaymentId());
        verify(paymentSoapClient, times(3)).processPayment("12", "cust-2", 200.0, "CARD");
    }

    @Test
    @DisplayName("Circuit Breaker OPEN : bascule en OPEN après échecs et court-circuite immédiatement sur le Fallback")
    void circuitBreakerOpensAfterFailuresAndShortCircuitsImmediately() {
        when(paymentSoapClient.processPayment(anyString(), anyString(), anyDouble(), anyString()))
                .thenThrow(new PaymentIntegrationException("payment-service arrêté", new RuntimeException()));

        // 2 appels en échec technique suffisent (minimumNumberOfCalls=2, failureRate=100% >= 50%)
        ProcessPaymentResponse r1 = resilientPaymentGateway.processPayment("20", "cust-3", 50.0, "CARD");
        ProcessPaymentResponse r2 = resilientPaymentGateway.processPayment("21", "cust-3", 50.0, "CARD");

        assertEquals(ResilientPaymentGateway.STATUS_PENDING_PAYMENT_RETRY, r1.getStatus());
        assertEquals(ResilientPaymentGateway.STATUS_PENDING_PAYMENT_RETRY, r2.getStatus());
        assertEquals(CircuitBreaker.State.OPEN, circuitBreaker.getState());
        verify(paymentSoapClient, times(6)).processPayment(anyString(), anyString(), anyDouble(), anyString());

        // 3e appel pendant que le circuit est OPEN : 0 appel SOAP supplémentaire, Fallback instantané !
        ProcessPaymentResponse r3 = resilientPaymentGateway.processPayment("22", "cust-3", 50.0, "CARD");

        assertEquals(ResilientPaymentGateway.STATUS_PENDING_PAYMENT_RETRY, r3.getStatus());
        assertTrue(r3.getMessage().contains("OPEN"));
        verify(paymentSoapClient, times(6)).processPayment(anyString(), anyString(), anyDouble(), anyString());
    }

    @Test
    @DisplayName("Circuit Breaker : passe de OPEN à HALF_OPEN puis revient à CLOSED après reprise")
    void circuitBreakerTransitionsToHalfOpenAndClosesAfterRecovery() throws InterruptedException {
        when(paymentSoapClient.processPayment("40", "cust-5", 75.0, "CARD"))
                .thenThrow(new PaymentIntegrationException("payment-service arrêté", new RuntimeException()));

        resilientPaymentGateway.processPayment("40", "cust-5", 75.0, "CARD");
        resilientPaymentGateway.processPayment("40", "cust-5", 75.0, "CARD");
        assertEquals(CircuitBreaker.State.OPEN, circuitBreaker.getState());

        Thread.sleep(75);
        assertEquals(CircuitBreaker.State.HALF_OPEN, circuitBreaker.getState());

        ProcessPaymentResponse recovered = new ProcessPaymentResponse();
        recovered.setPaymentId("PAY-RECOVERED-40");
        recovered.setOrderId("40");
        recovered.setStatus("COMPLETED");
        doReturn(recovered).when(paymentSoapClient)
                .processPayment("40", "cust-5", 75.0, "CARD");

        ProcessPaymentResponse firstProbe = resilientPaymentGateway.processPayment(
                "40", "cust-5", 75.0, "CARD");
        ProcessPaymentResponse secondProbe = resilientPaymentGateway.processPayment(
                "40", "cust-5", 75.0, "CARD");
        ProcessPaymentResponse thirdProbe = resilientPaymentGateway.processPayment(
                "40", "cust-5", 75.0, "CARD");

        assertEquals("COMPLETED", firstProbe.getStatus());
        assertEquals("COMPLETED", secondProbe.getStatus());
        assertEquals("COMPLETED", thirdProbe.getStatus());
        assertEquals(CircuitBreaker.State.CLOSED, circuitBreaker.getState());
        verify(paymentSoapClient, times(9)).processPayment("40", "cust-5", 75.0, "CARD");
    }

    @Test
    @DisplayName("SOAP Fault bancaire métier (CARD_EXPIRED) : 0 Retry, Circuit reste CLOSED, propagée pour SAGA")
    void bankingSoapFaultIsIgnoredByResilienceAndPropagatedToSaga() {
        when(paymentSoapClient.processPayment("30", "cust-4", 80.0, "CARD_EXPIRED"))
                .thenThrow(new PaymentCardExpiredException("Carte expirée", "CLIENT", null));

        assertThrows(PaymentCardExpiredException.class, () ->
                resilientPaymentGateway.processPayment("30", "cust-4", 80.0, "CARD_EXPIRED"));

        verify(paymentSoapClient, times(1)).processPayment("30", "cust-4", 80.0, "CARD_EXPIRED");
        assertEquals(CircuitBreaker.State.CLOSED, circuitBreaker.getState());
        assertEquals(0, circuitBreaker.getMetrics().getNumberOfFailedCalls());
    }
}
