package com.soa.order.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.soa.order.client.payment.exception.PaymentCardExpiredException;
import com.soa.order.client.payment.exception.PaymentIntegrationException;
import com.soa.order.client.payment.exception.PaymentInvalidAmountException;
import com.soa.order.dto.OrderRequestDTO;
import com.soa.order.dto.OrderResponseDTO;
import com.soa.order.exception.GlobalExceptionHandler;
import com.soa.order.exception.OrderNotFoundException;
import com.soa.order.exception.OrderSagaPaymentException;
import com.soa.order.service.OrderSagaService;
import com.soa.order.service.OrderService;
import io.grpc.Status;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(controllers = OrderController.class)
@Import(GlobalExceptionHandler.class)
@DisplayName("Tests REST OrderController (/api/v1/orders)")
class OrderControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @MockBean
    private OrderService orderService;

    @Test
    @DisplayName("POST /api/v1/orders - Devrait créer une commande (201 Created)")
    void shouldCreateOrder() throws Exception {
        OrderRequestDTO request = new OrderRequestDTO("customer-1", "1", 2, new BigDecimal("199.98"));
        OrderResponseDTO response = new OrderResponseDTO(
                10L, "customer-1", "1", 2, new BigDecimal("199.98"), "STOCK_RESERVED", LocalDateTime.now());

        when(orderService.createOrder(any(OrderRequestDTO.class))).thenReturn(response);

        mockMvc.perform(post("/api/v1/orders")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(10))
                .andExpect(jsonPath("$.status").value("STOCK_RESERVED"))
                .andExpect(jsonPath("$.quantity").value(2));
    }

    @Test
    @DisplayName("POST /api/v1/orders - Devrait retourner 400 si validation échoue")
    void shouldReturn400WhenInvalidPayload() throws Exception {
        OrderRequestDTO invalid = new OrderRequestDTO("", "", 0, new BigDecimal("-10"));

        mockMvc.perform(post("/api/v1/orders")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(invalid)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("Validation Failed"))
                .andExpect(jsonPath("$.errors.customerId").exists())
                .andExpect(jsonPath("$.errors.productId").exists())
                .andExpect(jsonPath("$.errors.quantity").exists())
                .andExpect(jsonPath("$.errors.totalAmount").exists());

        verifyNoInteractions(orderService);
    }

    @Test
    @DisplayName("POST /api/v1/orders - Devrait mapper FAILED_PRECONDITION en 409 Conflict")
    void shouldReturn409OnInsufficientStock() throws Exception {
        OrderRequestDTO request = new OrderRequestDTO("customer-1", "1", 999, new BigDecimal("9990"));
        when(orderService.createOrder(any(OrderRequestDTO.class)))
                .thenThrow(Status.FAILED_PRECONDITION.withDescription("Stock insuffisant").asRuntimeException());

        mockMvc.perform(post("/api/v1/orders")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.status").value(409))
                .andExpect(jsonPath("$.message").value("Stock insuffisant"));
    }

    @Test
    @DisplayName("POST /api/v1/orders - Devrait mapper DEADLINE_EXCEEDED en 504 Gateway Timeout")
    void shouldReturn504OnGrpcDeadlineExceeded() throws Exception {
        OrderRequestDTO request = new OrderRequestDTO("customer-1", "1", 1, new BigDecimal("99.99"));
        when(orderService.createOrder(any(OrderRequestDTO.class)))
                .thenThrow(Status.DEADLINE_EXCEEDED.withDescription("Timeout gRPC 3s").asRuntimeException());

        mockMvc.perform(post("/api/v1/orders")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isGatewayTimeout())
                .andExpect(jsonPath("$.status").value(504));
    }

    @Test
    @DisplayName("GET /api/v1/orders - Devrait retourner 200 OK avec la liste des commandes")
    void shouldGetAllOrders() throws Exception {
        OrderResponseDTO o1 = new OrderResponseDTO(1L, "c-1", "1", 2, new BigDecimal("100"), "STOCK_RESERVED", LocalDateTime.now());
        when(orderService.getAllOrders()).thenReturn(List.of(o1));

        mockMvc.perform(get("/api/v1/orders"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].status").value("STOCK_RESERVED"));
    }

    @Test
    @DisplayName("GET /api/v1/orders/{id} - Devrait retourner 200 OK ou 404 Not Found")
    void shouldGetOrderByIdOr404() throws Exception {
        OrderResponseDTO o1 = new OrderResponseDTO(1L, "c-1", "1", 2, new BigDecimal("100"), "STOCK_RESERVED", LocalDateTime.now());
        when(orderService.getOrderById(1L)).thenReturn(o1);
        when(orderService.getOrderById(999L)).thenThrow(new OrderNotFoundException(999L));

        mockMvc.perform(get("/api/v1/orders/1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(1));

        mockMvc.perform(get("/api/v1/orders/999"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404));
    }

    @Test
    @DisplayName("POST /api/v1/orders - Devrait mapper un refus bancaire SAGA (carte expirée) en 402 Payment Required avec stockCompensated=true")
    void shouldReturn402OnSagaCardExpiredWithStockCompensated() throws Exception {
        OrderRequestDTO request = new OrderRequestDTO("customer-1", "1", 3, new BigDecimal("299.97"), "CARD_EXPIRED");
        OrderSagaPaymentException sagaEx = new OrderSagaPaymentException(
                "La carte bancaire fournie a expiré — stock restitué automatiquement (compensation SAGA).",
                15L,
                OrderSagaService.STATUS_COMPENSATED,
                true,
                "CLIENT",
                "Stock restitué pour le produit 1 (quantité libérée : 3, stock disponible : 10)",
                new PaymentCardExpiredException("La carte bancaire fournie a expiré", "CLIENT", null)
        );
        when(orderService.createOrder(any(OrderRequestDTO.class))).thenThrow(sagaEx);

        mockMvc.perform(post("/api/v1/orders")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isPaymentRequired())
                .andExpect(jsonPath("$.status").value(402))
                .andExpect(jsonPath("$.orderId").value(15))
                .andExpect(jsonPath("$.orderStatus").value("COMPENSATED"))
                .andExpect(jsonPath("$.stockCompensated").value(true))
                .andExpect(jsonPath("$.paymentFaultCode").value("CLIENT"));
    }

    @Test
    @DisplayName("POST /api/v1/orders - Devrait mapper un montant bancaire invalide en 400 Bad Request")
    void shouldReturn400OnSagaInvalidPaymentAmount() throws Exception {
        OrderRequestDTO request = new OrderRequestDTO("customer-1", "1", 1, new BigDecimal("99999.00"), "CARD");
        OrderSagaPaymentException sagaEx = new OrderSagaPaymentException(
                "Montant dépasse le plafond autorisé — stock restitué.",
                16L,
                OrderSagaService.STATUS_COMPENSATED,
                true,
                "CLIENT",
                "Stock restitué",
                new PaymentInvalidAmountException("Montant dépasse le plafond", "CLIENT", null)
        );
        when(orderService.createOrder(any(OrderRequestDTO.class))).thenThrow(sagaEx);

        mockMvc.perform(post("/api/v1/orders")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.stockCompensated").value(true));
    }

    @Test
    @DisplayName("POST /api/v1/orders - Devrait mapper une indisponibilité SOAP en 503 Service Unavailable")
    void shouldReturn503OnSagaSoapIntegrationFailure() throws Exception {
        OrderRequestDTO request = new OrderRequestDTO("customer-1", "1", 1, new BigDecimal("50.00"), "CARD");
        OrderSagaPaymentException sagaEx = new OrderSagaPaymentException(
                "Échec communication SOAP — stock restitué.",
                17L,
                OrderSagaService.STATUS_COMPENSATED,
                true,
                null,
                "Stock restitué",
                new PaymentIntegrationException("Connection refused", new RuntimeException())
        );
        when(orderService.createOrder(any(OrderRequestDTO.class))).thenThrow(sagaEx);

        mockMvc.perform(post("/api/v1/orders")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.status").value(503))
                .andExpect(jsonPath("$.orderStatus").value("COMPENSATED"))
                .andExpect(jsonPath("$.stockCompensated").value(true));
    }

    @Test
    @DisplayName("POST /api/v1/orders - Devrait retourner 202 Accepted quand le Fallback Resilience4j retourne PENDING_PAYMENT_RETRY")
    void shouldReturn202AcceptedOnResilienceFallback() throws Exception {
        OrderRequestDTO request = new OrderRequestDTO("customer-1", "1", 2, new BigDecimal("199.98"), "CARD");
        OrderResponseDTO deferred = new OrderResponseDTO(
                18L, "customer-1", "1", 2, new BigDecimal("199.98"),
                OrderSagaService.STATUS_PENDING_PAYMENT_RETRY, LocalDateTime.now());
        when(orderService.createOrder(any(OrderRequestDTO.class))).thenReturn(deferred);

        mockMvc.perform(post("/api/v1/orders")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isAccepted())
                .andExpect(jsonPath("$.id").value(18))
                .andExpect(jsonPath("$.status").value("PENDING_PAYMENT_RETRY"));
    }

    @Test
    @DisplayName("POST /api/v1/orders/{id}/cancel - Devrait rembourser (200) ou retourner 409 si déjà annulée")
    void shouldCancelOrderOrReturn409() throws Exception {
        OrderResponseDTO refunded = new OrderResponseDTO(
                10L, "client-1", "1", 1, new BigDecimal("199.00"),
                OrderSagaService.STATUS_COMPENSATED, LocalDateTime.now());
        when(orderService.cancelOrder(10L)).thenReturn(refunded);
        when(orderService.cancelOrder(11L)).thenThrow(new IllegalStateException("Déjà remboursée"));

        mockMvc.perform(post("/api/v1/orders/10/cancel"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("COMPENSATED"));

        mockMvc.perform(post("/api/v1/orders/11/cancel"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.status").value(409));
    }

    @Test
    @DisplayName("POST /api/v1/orders/{id}/approve - Devrait autoriser SELLER (200) et refuser CLIENT (403)")
    void shouldApprovePendingOrderForSellerAndRejectClient() throws Exception {
        OrderResponseDTO confirmed = new OrderResponseDTO(
                18L, "client-1", "4", 1, new BigDecimal("649.00"),
                OrderSagaService.STATUS_CONFIRMED, LocalDateTime.now());
        when(orderService.approveOrder(18L)).thenReturn(confirmed);

        mockMvc.perform(post("/api/v1/orders/18/approve")
                        .header("X-Auth-Role", "ROLE_CLIENT"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403));

        mockMvc.perform(post("/api/v1/orders/18/approve")
                        .header("X-Auth-Role", "ROLE_SELLER"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(18))
                .andExpect(jsonPath("$.status").value("CONFIRMED"));

        verify(orderService, times(1)).approveOrder(18L);
    }
}

