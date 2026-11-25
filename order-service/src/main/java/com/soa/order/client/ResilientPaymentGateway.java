package com.soa.order.client;

import com.soa.order.client.payment.exception.PaymentClientException;
import com.soa.order.client.payment.exception.PaymentIntegrationException;
import com.soa.order.client.payment.wsdl.ProcessPaymentResponse;
import io.github.resilience4j.circuitbreaker.CallNotPermittedException;
import io.github.resilience4j.circuitbreaker.annotation.CircuitBreaker;
import io.github.resilience4j.retry.annotation.Retry;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;

/**
 * Façade résiliente autour de {@link PaymentSoapClient} protégée par Resilience4j :
 * <ul>
 *   <li><strong>Retry exponentiel</strong> (3 tentatives : 500ms, 1s, 2s) uniquement sur panne technique ({@link PaymentIntegrationException})</li>
 *   <li><strong>Circuit Breaker</strong> ({@code paymentService}) ouvrant automatiquement le circuit en cas de panne durable</li>
 *   <li><strong>Fallback maîtrisé</strong> retournant le statut {@code PENDING_PAYMENT_RETRY} sans erreur HTTP 500</li>
 *   <li>Les fautes bancaires métier (carte expirée, solde insuffisant, montant invalide) sont ignorées par le Circuit Breaker et propagées intactes à la compensation SAGA</li>
 * </ul>
 */
@Service
public class ResilientPaymentGateway {

    public static final String CIRCUIT_BREAKER_NAME = "paymentService";
    public static final String STATUS_PENDING_PAYMENT_RETRY = "PENDING_PAYMENT_RETRY";

    private static final Logger log = LoggerFactory.getLogger(ResilientPaymentGateway.class);

    private final PaymentSoapClient paymentSoapClient;

    public ResilientPaymentGateway(PaymentSoapClient paymentSoapClient) {
        this.paymentSoapClient = paymentSoapClient;
    }

    @CircuitBreaker(name = CIRCUIT_BREAKER_NAME, fallbackMethod = "processPaymentFallback")
    @Retry(name = CIRCUIT_BREAKER_NAME)
    public ProcessPaymentResponse processPayment(String orderId,
                                                 String customerId,
                                                 double amount,
                                                 String paymentMethod) {
        return paymentSoapClient.processPayment(orderId, customerId, amount, paymentMethod);
    }

    @SuppressWarnings("unused")
    private ProcessPaymentResponse processPaymentFallback(String orderId,
                                                          String customerId,
                                                          double amount,
                                                          String paymentMethod,
                                                          Throwable cause) {
        // Les SOAP Faults bancaires métier ne sont PAS des pannes réseau :
        // on les laisse remonter intactes pour déclencher la compensation SAGA ReleaseStock.
        if (cause instanceof PaymentClientException bankingEx && !(cause instanceof PaymentIntegrationException)) {
            throw bankingEx;
        }

        String reason = (cause instanceof CallNotPermittedException)
                ? "Circuit Breaker OPEN sur payment-service — paiement mis en attente (mode dégradé)"
                : "Service de paiement temporairement indisponible après tentatives Retry — paiement mis en attente ("
                        + cause.getMessage() + ")";

        log.warn("Fallback Resilience4j déclenché pour la commande #{} [cause={}]: {}",
                orderId, cause.getClass().getSimpleName(), reason);

        ProcessPaymentResponse degraded = new ProcessPaymentResponse();
        degraded.setPaymentId("DEFERRED-" + orderId);
        degraded.setOrderId(orderId);
        degraded.setStatus(STATUS_PENDING_PAYMENT_RETRY);
        degraded.setTransactionDate(LocalDateTime.now().toString());
        degraded.setMessage(reason);
        return degraded;
    }
}
