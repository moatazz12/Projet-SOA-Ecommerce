package com.soa.order.controller;

import com.soa.order.client.ResilientPaymentGateway;
import io.github.resilience4j.circuitbreaker.CircuitBreaker;
import io.github.resilience4j.circuitbreaker.CircuitBreakerRegistry;
import io.github.resilience4j.retry.Retry;
import io.github.resilience4j.retry.RetryRegistry;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Expose l'état temps réel du Circuit Breaker et du Retry Resilience4j pour {@code paymentService}
 * via l'API Gateway ({@code GET /api/v1/orders/resilience/status}).
 */
@RestController
@RequestMapping("/api/v1/orders/resilience")
public class ResilienceStatusController {

    private final CircuitBreakerRegistry circuitBreakerRegistry;
    private final RetryRegistry retryRegistry;

    public ResilienceStatusController(CircuitBreakerRegistry circuitBreakerRegistry,
                                      RetryRegistry retryRegistry) {
        this.circuitBreakerRegistry = circuitBreakerRegistry;
        this.retryRegistry = retryRegistry;
    }

    @GetMapping("/status")
    public ResponseEntity<Map<String, Object>> getResilienceStatus() {
        CircuitBreaker circuitBreaker = circuitBreakerRegistry
                .circuitBreaker(ResilientPaymentGateway.CIRCUIT_BREAKER_NAME);
        CircuitBreaker.Metrics cbMetrics = circuitBreaker.getMetrics();

        Map<String, Object> circuitBreakerStatus = new LinkedHashMap<>();
        circuitBreakerStatus.put("name", circuitBreaker.getName());
        circuitBreakerStatus.put("state", circuitBreaker.getState().name());
        circuitBreakerStatus.put("failureRate", cbMetrics.getFailureRate());
        circuitBreakerStatus.put("bufferedCalls", cbMetrics.getNumberOfBufferedCalls());
        circuitBreakerStatus.put("failedCalls", cbMetrics.getNumberOfFailedCalls());
        circuitBreakerStatus.put("successfulCalls", cbMetrics.getNumberOfSuccessfulCalls());
        circuitBreakerStatus.put("notPermittedCalls", cbMetrics.getNumberOfNotPermittedCalls());

        Retry retry = retryRegistry.retry(ResilientPaymentGateway.CIRCUIT_BREAKER_NAME);
        Retry.Metrics retryMetrics = retry.getMetrics();

        Map<String, Object> retryStatus = new LinkedHashMap<>();
        retryStatus.put("name", retry.getName());
        retryStatus.put("successfulCallsWithoutRetry", retryMetrics.getNumberOfSuccessfulCallsWithoutRetryAttempt());
        retryStatus.put("successfulCallsWithRetry", retryMetrics.getNumberOfSuccessfulCallsWithRetryAttempt());
        retryStatus.put("failedCallsWithoutRetry", retryMetrics.getNumberOfFailedCallsWithoutRetryAttempt());
        retryStatus.put("failedCallsWithRetry", retryMetrics.getNumberOfFailedCallsWithRetryAttempt());

        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("circuitBreaker", circuitBreakerStatus);
        payload.put("retry", retryStatus);
        return ResponseEntity.ok(payload);
    }
}
