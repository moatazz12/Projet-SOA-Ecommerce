package com.soa.order.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.soa.order.dto.OrderRequestDTO;
import com.soa.order.dto.OrderResponseDTO;
import com.soa.order.exception.GlobalExceptionHandler;
import com.soa.order.exception.OrderNotFoundException;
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
}

