package com.soa.order.controller;

import com.soa.order.client.ResilientPaymentGateway;
import io.github.resilience4j.circuitbreaker.CircuitBreaker;
import io.github.resilience4j.circuitbreaker.CircuitBreakerRegistry;
import io.github.resilience4j.retry.RetryRegistry;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@DisplayName("Tests ResilienceStatusController (/api/v1/orders/resilience/status)")
class ResilienceStatusControllerTest {

    private CircuitBreakerRegistry circuitBreakerRegistry;
    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        circuitBreakerRegistry = CircuitBreakerRegistry.ofDefaults();
        RetryRegistry retryRegistry = RetryRegistry.ofDefaults();
        ResilienceStatusController controller =
                new ResilienceStatusController(circuitBreakerRegistry, retryRegistry);
        mockMvc = MockMvcBuilders.standaloneSetup(controller).build();
    }

    @Test
    @DisplayName("GET /status : retourne l'état CLOSED et les compteurs Resilience4j")
    void getStatusReturnsClosedStateAndMetrics() throws Exception {
        circuitBreakerRegistry.circuitBreaker(ResilientPaymentGateway.CIRCUIT_BREAKER_NAME);

        mockMvc.perform(get("/api/v1/orders/resilience/status"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.circuitBreaker.name").value("paymentService"))
                .andExpect(jsonPath("$.circuitBreaker.state").value("CLOSED"))
                .andExpect(jsonPath("$.circuitBreaker.bufferedCalls").value(0))
                .andExpect(jsonPath("$.retry.name").value("paymentService"))
                .andExpect(jsonPath("$.retry.failedCallsWithRetry").value(0));
    }

    @Test
    @DisplayName("GET /status : reflète immédiatement le passage du Circuit Breaker à OPEN")
    void getStatusReflectsOpenCircuitBreakerTransition() throws Exception {
        CircuitBreaker cb = circuitBreakerRegistry.circuitBreaker(ResilientPaymentGateway.CIRCUIT_BREAKER_NAME);
        cb.transitionToOpenState();

        mockMvc.perform(get("/api/v1/orders/resilience/status"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.circuitBreaker.state").value("OPEN"));
    }
}
