package com.soa.order.service;

import com.soa.order.client.ProductStockGrpcClient;
import com.soa.order.dto.OrderRequestDTO;
import com.soa.order.dto.OrderResponseDTO;
import com.soa.order.exception.OrderNotFoundException;
import com.soa.order.model.Order;
import com.soa.order.repository.OrderRepository;
import com.soa.product.grpc.generated.StockResponse;
import io.grpc.Status;
import io.grpc.StatusRuntimeException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@DisplayName("Tests unitaires OrderService (REST -> gRPC stock)")
class OrderServiceTest {

    private OrderRepository orderRepository;
    private ProductStockGrpcClient productStockGrpcClient;
    private OrderService orderService;

    @BeforeEach
    void setUp() {
        orderRepository = mock(OrderRepository.class);
        productStockGrpcClient = mock(ProductStockGrpcClient.class);
        orderService = new OrderService(orderRepository, productStockGrpcClient);
    }

    @Test
    @DisplayName("createOrder réserve le stock via gRPC et enregistre la commande en STOCK_RESERVED")
    void createOrderReservesStockAndPersists() {
        when(productStockGrpcClient.reserveStock("4", 2))
                .thenReturn(StockResponse.newBuilder().setSuccess(true).setRemainingStock(8).build());
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> {
            Order o = inv.getArgument(0);
            o.setId(5L);
            return o;
        });

        OrderResponseDTO result = orderService.createOrder(
                new OrderRequestDTO("customer-1", "4", 2, new BigDecimal("250.00")));

        assertEquals(5L, result.getId());
        assertEquals("STOCK_RESERVED", result.getStatus());
        verify(productStockGrpcClient).reserveStock("4", 2);
        verify(orderRepository).save(any(Order.class));
    }

    @Test
    @DisplayName("createOrder propage DEADLINE_EXCEEDED sans enregistrer la commande")
    void createOrderPropagatesDeadlineExceeded() {
        when(productStockGrpcClient.reserveStock("4", 2))
                .thenThrow(Status.DEADLINE_EXCEEDED.withDescription("Timeout 3s").asRuntimeException());

        StatusRuntimeException ex = assertThrows(StatusRuntimeException.class, () ->
                orderService.createOrder(new OrderRequestDTO("customer-1", "4", 2, new BigDecimal("250.00"))));

        assertEquals(Status.Code.DEADLINE_EXCEEDED, ex.getStatus().getCode());
        verifyNoInteractions(orderRepository);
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
        order.setStatus("STOCK_RESERVED");

        when(orderRepository.findAll()).thenReturn(List.of(order));
        when(orderRepository.findById(1L)).thenReturn(Optional.of(order));
        when(orderRepository.findById(99L)).thenReturn(Optional.empty());

        assertEquals(1, orderService.getAllOrders().size());
        assertEquals("STOCK_RESERVED", orderService.getOrderById(1L).getStatus());
        assertThrows(OrderNotFoundException.class, () -> orderService.getOrderById(99L));
    }
}

