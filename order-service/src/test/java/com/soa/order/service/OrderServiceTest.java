package com.soa.order.service;

import com.soa.order.client.payment.exception.PaymentCardExpiredException;
import com.soa.order.dto.OrderRequestDTO;
import com.soa.order.dto.OrderResponseDTO;
import com.soa.order.exception.OrderNotFoundException;
import com.soa.order.exception.OrderSagaPaymentException;
import com.soa.order.model.Order;
import com.soa.order.repository.OrderRepository;
import io.grpc.Status;
import io.grpc.StatusRuntimeException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@DisplayName("Tests unitaires OrderService (délégation SAGA & lecture)")
class OrderServiceTest {

    private OrderRepository orderRepository;
    private OrderSagaService orderSagaService;
    private OrderService orderService;

    @BeforeEach
    void setUp() {
        orderRepository = mock(OrderRepository.class);
        orderSagaService = mock(OrderSagaService.class);
        orderService = new OrderService(orderRepository, orderSagaService);
    }

    @Test
    @DisplayName("createOrder délègue à l'orchestrateur SAGA et retourne le DTO CONFIRMED")
    void createOrderDelegatesToSagaAndReturnsConfirmedDto() {
        Order confirmed = new Order();
        confirmed.setId(5L);
        confirmed.setCustomerId("customer-1");
        confirmed.setProductId("4");
        confirmed.setQuantity(2);
        confirmed.setTotalAmount(new BigDecimal("250.00"));
        confirmed.setStatus(OrderSagaService.STATUS_CONFIRMED);

        when(orderSagaService.executeOrderSaga("customer-1", "4", 2, new BigDecimal("250.00"), "CARD"))
                .thenReturn(confirmed);

        OrderResponseDTO result = orderService.createOrder(
                new OrderRequestDTO("customer-1", "4", 2, new BigDecimal("250.00"), "CARD"));

        assertEquals(5L, result.getId());
        assertEquals("CONFIRMED", result.getStatus());
        verify(orderSagaService).executeOrderSaga("customer-1", "4", 2, new BigDecimal("250.00"), "CARD");
    }

    @Test
    @DisplayName("createOrder propage DEADLINE_EXCEEDED sans toucher au repository")
    void createOrderPropagatesDeadlineExceeded() {
        when(orderSagaService.executeOrderSaga("customer-1", "4", 2, new BigDecimal("250.00"), null))
                .thenThrow(Status.DEADLINE_EXCEEDED.withDescription("Timeout 3s").asRuntimeException());

        StatusRuntimeException ex = assertThrows(StatusRuntimeException.class, () ->
                orderService.createOrder(new OrderRequestDTO("customer-1", "4", 2, new BigDecimal("250.00"))));

        assertEquals(Status.Code.DEADLINE_EXCEEDED, ex.getStatus().getCode());
        verifyNoInteractions(orderRepository);
    }

    @Test
    @DisplayName("createOrder propage OrderSagaPaymentException après compensation SAGA")
    void createOrderPropagatesSagaPaymentException() {
        OrderSagaPaymentException sagaEx = new OrderSagaPaymentException(
                "Carte expirée — stock restitué",
                12L,
                OrderSagaService.STATUS_COMPENSATED,
                true,
                "CLIENT",
                "Stock restitué",
                new PaymentCardExpiredException("Carte expirée", "CLIENT", null)
        );
        when(orderSagaService.executeOrderSaga("customer-1", "4", 2, new BigDecimal("250.00"), "CARD_EXPIRED"))
                .thenThrow(sagaEx);

        OrderSagaPaymentException thrown = assertThrows(OrderSagaPaymentException.class, () ->
                orderService.createOrder(
                        new OrderRequestDTO("customer-1", "4", 2, new BigDecimal("250.00"), "CARD_EXPIRED")));

        assertEquals(12L, thrown.getOrderId());
        assertTrue(thrown.isStockCompensated());
    }

    @Test
    @DisplayName("getAllOrders et getOrderById retournent les DTOs attendus")
    void getOrdersReturnsDtos() {
        Order order = new Order();
        order.setId(1L);
        order.setCustomerId("c-1");
        order.setProductId("4");
        order.setQuantity(2);
        order.setTotalAmount(new BigDecimal("100.00"));
        order.setStatus(OrderSagaService.STATUS_CONFIRMED);

        when(orderRepository.findAll()).thenReturn(List.of(order));
        when(orderRepository.findById(1L)).thenReturn(Optional.of(order));
        when(orderRepository.findById(99L)).thenReturn(Optional.empty());

        assertEquals(1, orderService.getAllOrders().size());
        assertEquals("CONFIRMED", orderService.getOrderById(1L).getStatus());
        assertThrows(OrderNotFoundException.class, () -> orderService.getOrderById(99L));
    }
}
