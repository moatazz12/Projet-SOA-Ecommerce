package com.soa.order.service;

import com.soa.order.client.ProductStockGrpcClient;
import com.soa.order.client.ResilientPaymentGateway;
import com.soa.order.client.payment.exception.PaymentCardExpiredException;
import com.soa.order.client.payment.exception.PaymentInsufficientFundsException;
import com.soa.order.client.payment.exception.PaymentIntegrationException;
import com.soa.order.client.payment.wsdl.ProcessPaymentResponse;
import com.soa.order.event.OrderCreatedEvent;
import com.soa.order.event.OrderEventPublisher;
import com.soa.order.event.OrderPaidEvent;
import com.soa.order.exception.OrderSagaPaymentException;
import com.soa.order.model.Order;
import com.soa.order.repository.OrderRepository;
import com.soa.product.grpc.generated.StockResponse;
import io.grpc.Status;
import io.grpc.StatusRuntimeException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.InOrder;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyDouble;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

@DisplayName("Tests unitaires OrderSagaService (Orchestration SAGA, Compensation & Fallback Resilience4j)")
class OrderSagaServiceTest {

    private OrderRepository orderRepository;
    private ProductStockGrpcClient productStockGrpcClient;
    private ResilientPaymentGateway resilientPaymentGateway;
    private OrderEventPublisher orderEventPublisher;
    private OrderSagaService sagaService;

    @BeforeEach
    void setUp() {
        orderRepository = mock(OrderRepository.class);
        productStockGrpcClient = mock(ProductStockGrpcClient.class);
        resilientPaymentGateway = mock(ResilientPaymentGateway.class);
        orderEventPublisher = mock(OrderEventPublisher.class);
        sagaService = new OrderSagaService(
                orderRepository, productStockGrpcClient, resilientPaymentGateway, orderEventPublisher);
    }

    @Test
    @DisplayName("Nominal : gRPC ReserveStock -> SOAP ProcessPayment -> RabbitMQ OrderPaid -> statut CONFIRMED")
    void executeSagaNominalFlowConfirmsOrderAndPublishesEvents() {
        List<String> persistedStatuses = new ArrayList<>();
        when(productStockGrpcClient.reserveStock("1", 2)).thenReturn(
                StockResponse.newBuilder().setSuccess(true).setRemainingStock(8).build());
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> {
            Order o = inv.getArgument(0);
            if (o.getId() == null) {
                o.setId(101L);
            }
            persistedStatuses.add(o.getStatus());
            return o;
        });

        ProcessPaymentResponse paidResponse = new ProcessPaymentResponse();
        paidResponse.setPaymentId("PAY-12345678");
        paidResponse.setOrderId("101");
        paidResponse.setStatus("COMPLETED");
        when(resilientPaymentGateway.processPayment("101", "customer-1", 299.90, "CARD"))
                .thenReturn(paidResponse);

        Order result = sagaService.executeOrderSaga(
                "customer-1", "1", 2, new BigDecimal("299.90"), null);

        assertEquals(101L, result.getId());
        assertEquals(OrderSagaService.STATUS_CONFIRMED, result.getStatus());
        assertEquals(List.of("STOCK_RESERVED", "PAID", "CONFIRMED"), persistedStatuses);

        InOrder inOrder = inOrder(productStockGrpcClient, orderEventPublisher, resilientPaymentGateway);
        inOrder.verify(productStockGrpcClient).reserveStock("1", 2);
        inOrder.verify(orderEventPublisher).publishOrderCreated(any(OrderCreatedEvent.class));
        inOrder.verify(resilientPaymentGateway).processPayment("101", "customer-1", 299.90, "CARD");
        inOrder.verify(orderEventPublisher).publishOrderPaid(any(OrderPaidEvent.class));

        verify(productStockGrpcClient, never()).releaseStock(anyString(), anyInt());
    }

    @Test
    @DisplayName("Fallback Resilience4j : marque la commande PENDING_PAYMENT_RETRY sans crash ni perte du stock réservé")
    void executeSagaPersistsPendingPaymentRetryWhenFallbackReturned() {
        List<String> persistedStatuses = new ArrayList<>();
        when(productStockGrpcClient.reserveStock("1", 2)).thenReturn(
                StockResponse.newBuilder().setSuccess(true).setRemainingStock(8).build());
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> {
            Order o = inv.getArgument(0);
            if (o.getId() == null) {
                o.setId(150L);
            }
            persistedStatuses.add(o.getStatus());
            return o;
        });

        ProcessPaymentResponse fallbackResponse = new ProcessPaymentResponse();
        fallbackResponse.setPaymentId("DEFERRED-150");
        fallbackResponse.setOrderId("150");
        fallbackResponse.setStatus(OrderSagaService.STATUS_PENDING_PAYMENT_RETRY);
        fallbackResponse.setMessage("Circuit Breaker OPEN");
        when(resilientPaymentGateway.processPayment("150", "customer-resilience", 199.0, "CARD"))
                .thenReturn(fallbackResponse);

        Order result = sagaService.executeOrderSaga(
                "customer-resilience", "1", 2, new BigDecimal("199.00"), "CARD");

        assertEquals(150L, result.getId());
        assertEquals(OrderSagaService.STATUS_PENDING_PAYMENT_RETRY, result.getStatus());
        assertEquals(List.of("STOCK_RESERVED", "PENDING_PAYMENT_RETRY"), persistedStatuses);
        verify(productStockGrpcClient, never()).releaseStock(anyString(), anyInt());
        verify(orderEventPublisher, never()).publishOrderPaid(any());
    }

    @Test
    @DisplayName("Compensation SAGA (CARD_EXPIRED) : restitue le stock via gRPC ReleaseStock et marque COMPENSATED")
    void executeSagaCompensatesStockWhenCardExpired() {
        List<String> persistedStatuses = new ArrayList<>();
        when(productStockGrpcClient.reserveStock("1", 3)).thenReturn(
                StockResponse.newBuilder().setSuccess(true).setRemainingStock(7).build());
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> {
            Order o = inv.getArgument(0);
            if (o.getId() == null) {
                o.setId(202L);
            }
            persistedStatuses.add(o.getStatus());
            return o;
        });
        when(resilientPaymentGateway.processPayment("202", "customer-2", 450.0, "CARD_EXPIRED"))
                .thenThrow(new PaymentCardExpiredException("La carte bancaire fournie a expiré", "CLIENT", null));
        when(productStockGrpcClient.releaseStock("1", 3)).thenReturn(
                StockResponse.newBuilder().setSuccess(true).setRemainingStock(10).build());

        OrderSagaPaymentException ex = assertThrows(OrderSagaPaymentException.class, () ->
                sagaService.executeOrderSaga("customer-2", "1", 3, new BigDecimal("450.00"), "CARD_EXPIRED"));

        assertEquals(202L, ex.getOrderId());
        assertEquals(OrderSagaService.STATUS_COMPENSATED, ex.getOrderStatus());
        assertTrue(ex.isStockCompensated());
        assertInstanceOf(PaymentCardExpiredException.class, ex.getCause());
        assertEquals(List.of("STOCK_RESERVED", "COMPENSATED"), persistedStatuses);

        verify(productStockGrpcClient).reserveStock("1", 3);
        verify(productStockGrpcClient).releaseStock("1", 3);
        verify(orderEventPublisher, never()).publishOrderPaid(any());
    }

    @Test
    @DisplayName("Compensation SAGA (INSUFFICIENT_FUNDS) : restitue le stock et propage la faute bancaire")
    void executeSagaCompensatesStockWhenInsufficientFunds() {
        when(productStockGrpcClient.reserveStock("5", 1)).thenReturn(
                StockResponse.newBuilder().setSuccess(true).setRemainingStock(9).build());
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> {
            Order o = inv.getArgument(0);
            if (o.getId() == null) {
                o.setId(303L);
            }
            return o;
        });
        when(resilientPaymentGateway.processPayment("303", "NO_FUNDS_USER", 99.0, "CARD"))
                .thenThrow(new PaymentInsufficientFundsException("Solde bancaire insuffisant", "CLIENT", null));
        when(productStockGrpcClient.releaseStock("5", 1)).thenReturn(
                StockResponse.newBuilder().setSuccess(true).setRemainingStock(10).build());

        OrderSagaPaymentException ex = assertThrows(OrderSagaPaymentException.class, () ->
                sagaService.executeOrderSaga("NO_FUNDS_USER", "5", 1, new BigDecimal("99.00"), "CARD"));

        assertTrue(ex.isStockCompensated());
        assertEquals(OrderSagaService.STATUS_COMPENSATED, ex.getOrderStatus());
        assertInstanceOf(PaymentInsufficientFundsException.class, ex.getCause());
        verify(productStockGrpcClient).releaseStock("5", 1);
        verify(orderEventPublisher, never()).publishOrderPaid(any());
    }

    @Test
    @DisplayName("Compensation SAGA (indisponibilité SOAP) : restitue le stock si payment-service est injoignable")
    void executeSagaCompensatesStockWhenPaymentServiceUnavailable() {
        when(productStockGrpcClient.reserveStock("2", 4)).thenReturn(
                StockResponse.newBuilder().setSuccess(true).setRemainingStock(6).build());
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> {
            Order o = inv.getArgument(0);
            if (o.getId() == null) {
                o.setId(404L);
            }
            return o;
        });
        when(resilientPaymentGateway.processPayment(anyString(), anyString(), anyDouble(), anyString()))
                .thenThrow(new PaymentIntegrationException("Timeout SOAP payment-service", new RuntimeException()));
        when(productStockGrpcClient.releaseStock("2", 4)).thenReturn(
                StockResponse.newBuilder().setSuccess(true).setRemainingStock(10).build());

        OrderSagaPaymentException ex = assertThrows(OrderSagaPaymentException.class, () ->
                sagaService.executeOrderSaga("customer-3", "2", 4, new BigDecimal("120.00"), "CARD"));

        assertTrue(ex.isStockCompensated());
        assertEquals(OrderSagaService.STATUS_COMPENSATED, ex.getOrderStatus());
        assertInstanceOf(PaymentIntegrationException.class, ex.getCause());
        verify(productStockGrpcClient).releaseStock("2", 4);
    }

    @Test
    @DisplayName("Compensation échouée : marque la commande COMPENSATION_FAILED si ReleaseStock échoue")
    void executeSagaMarksCompensationFailedWhenReleaseStockThrows() {
        when(productStockGrpcClient.reserveStock("3", 2)).thenReturn(
                StockResponse.newBuilder().setSuccess(true).setRemainingStock(8).build());
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> {
            Order o = inv.getArgument(0);
            if (o.getId() == null) {
                o.setId(505L);
            }
            return o;
        });
        when(resilientPaymentGateway.processPayment(anyString(), anyString(), anyDouble(), anyString()))
                .thenThrow(new PaymentCardExpiredException("Carte expirée", "CLIENT", null));
        when(productStockGrpcClient.releaseStock("3", 2))
                .thenThrow(Status.UNAVAILABLE.withDescription("product-service down").asRuntimeException());

        OrderSagaPaymentException ex = assertThrows(OrderSagaPaymentException.class, () ->
                sagaService.executeOrderSaga("customer-4", "3", 2, new BigDecimal("80.00"), "CARD_EXPIRED"));

        assertFalse(ex.isStockCompensated());
        assertEquals(OrderSagaService.STATUS_COMPENSATION_FAILED, ex.getOrderStatus());
        assertTrue(ex.getCompensationDetails().contains("product-service down"));
    }

    @Test
    @DisplayName("Échec gRPC ReserveStock : échoue immédiatement sans persister ni appeler SOAP")
    void executeSagaFailsFastWhenStockReservationFails() {
        when(productStockGrpcClient.reserveStock("9", 5))
                .thenThrow(Status.DEADLINE_EXCEEDED.withDescription("Timeout 3s").asRuntimeException());

        StatusRuntimeException ex = assertThrows(StatusRuntimeException.class, () ->
                sagaService.executeOrderSaga("customer-5", "9", 5, new BigDecimal("500.00"), "CARD"));

        assertEquals(Status.Code.DEADLINE_EXCEEDED, ex.getStatus().getCode());
        verifyNoInteractions(orderRepository, resilientPaymentGateway, orderEventPublisher);
        verify(productStockGrpcClient, never()).releaseStock(anyString(), anyInt());
    }

    @Test
    @DisplayName("Refus logique ReserveStock (success=false) : rejette avec FAILED_PRECONDITION")
    void executeSagaRejectsWhenReservationReturnsFalse() {
        when(productStockGrpcClient.reserveStock("9", 5)).thenReturn(
                StockResponse.newBuilder().setSuccess(false).setMessage("Stock insuffisant").build());

        StatusRuntimeException ex = assertThrows(StatusRuntimeException.class, () ->
                sagaService.executeOrderSaga("customer-5", "9", 5, new BigDecimal("500.00"), "CARD"));

        assertEquals(Status.Code.FAILED_PRECONDITION, ex.getStatus().getCode());
        assertEquals("Stock insuffisant", ex.getStatus().getDescription());
        verifyNoInteractions(orderRepository, resilientPaymentGateway, orderEventPublisher);
    }

    @Test
    @DisplayName("Annulation & remboursement : autorise CONFIRMED récente (< 15 min), restitue stock gRPC et passe COMPENSATED")
    void cancelAndRefundOrderReleasesStockAndMarksCompensated() {
        Order order = new Order();
        order.setId(601L);
        order.setCustomerId("client-1");
        order.setProductId("7");
        order.setQuantity(2);
        order.setTotalAmount(new BigDecimal("498.00"));
        order.setStatus(OrderSagaService.STATUS_CONFIRMED);
        order.setCreatedAt(LocalDateTime.now().minusMinutes(3));

        when(productStockGrpcClient.releaseStock("7", 2)).thenReturn(
                StockResponse.newBuilder().setSuccess(true).setRemainingStock(22).build());
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> inv.getArgument(0));

        Order refunded = sagaService.cancelAndRefundOrder(order);

        assertEquals(OrderSagaService.STATUS_COMPENSATED, refunded.getStatus());
        verify(productStockGrpcClient).releaseStock("7", 2);
        verify(orderRepository).save(order);
    }

    @Test
    @DisplayName("Annulation sur commande CONFIRMED expirée (> 15 min) : rejette avec IllegalStateException sans libérer le stock")
    void cancelAndRefundOrderRejectsExpiredConfirmedOrder() {
        Order order = new Order();
        order.setId(610L);
        order.setCustomerId("client-1");
        order.setProductId("7");
        order.setQuantity(1);
        order.setTotalAmount(new BigDecimal("249.00"));
        order.setStatus(OrderSagaService.STATUS_CONFIRMED);
        order.setCreatedAt(LocalDateTime.now().minusMinutes(20));

        IllegalStateException ex = assertThrows(IllegalStateException.class, () -> sagaService.cancelAndRefundOrder(order));

        assertTrue(ex.getMessage().contains("15 minutes"));
        verifyNoInteractions(productStockGrpcClient, orderRepository);
    }

    @Test
    @DisplayName("Annulation sur commande PENDING_PAYMENT_RETRY ancienne (> 15 min) : autorisée avec libération du stock")
    void cancelAndRefundOrderAllowsOldPendingOrder() {
        Order order = new Order();
        order.setId(611L);
        order.setCustomerId("client-1");
        order.setProductId("7");
        order.setQuantity(1);
        order.setTotalAmount(new BigDecimal("249.00"));
        order.setStatus(OrderSagaService.STATUS_PENDING_PAYMENT_RETRY);
        order.setCreatedAt(LocalDateTime.now().minusHours(2));

        when(productStockGrpcClient.releaseStock("7", 1)).thenReturn(
                StockResponse.newBuilder().setSuccess(true).setRemainingStock(15).build());
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> inv.getArgument(0));

        Order cancelled = sagaService.cancelAndRefundOrder(order);

        assertEquals(OrderSagaService.STATUS_COMPENSATED, cancelled.getStatus());
        verify(productStockGrpcClient).releaseStock("7", 1);
    }

    @Test
    @DisplayName("Annulation sur commande déjà COMPENSATED : rejette avec IllegalStateException")
    void cancelAndRefundOrderThrowsWhenAlreadyCompensated() {
        Order order = new Order();
        order.setId(602L);
        order.setStatus(OrderSagaService.STATUS_COMPENSATED);

        assertThrows(IllegalStateException.class, () -> sagaService.cancelAndRefundOrder(order));
        verifyNoInteractions(productStockGrpcClient, orderRepository);
    }

    @Test
    @DisplayName("Validation vendeur d'une commande en attente : appelle SOAP processPayment, passe en CONFIRMED et publie OrderPaidEvent")
    void approvePendingOrderConfirmsAndPublishesOrderPaidEvent() {
        Order pending = new Order();
        pending.setId(603L);
        pending.setCustomerId("client-1");
        pending.setProductId("4");
        pending.setQuantity(1);
        pending.setTotalAmount(new BigDecimal("649.00"));
        pending.setStatus(OrderSagaService.STATUS_PENDING_PAYMENT_RETRY);

        ProcessPaymentResponse paidResponse = new ProcessPaymentResponse();
        paidResponse.setPaymentId("PAY-603");
        paidResponse.setOrderId("603");
        paidResponse.setStatus("COMPLETED");
        when(resilientPaymentGateway.processPayment("603", "client-1", 649.0, "CARD"))
                .thenReturn(paidResponse);
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> inv.getArgument(0));

        Order confirmed = sagaService.approvePendingOrder(pending);

        assertEquals(OrderSagaService.STATUS_CONFIRMED, confirmed.getStatus());
        verify(resilientPaymentGateway).processPayment("603", "client-1", 649.0, "CARD");
        verify(orderEventPublisher).publishOrderPaid(any(OrderPaidEvent.class));
        verify(orderRepository, times(2)).save(pending);
    }

    @Test
    @DisplayName("Validation vendeur quand SOAP est encore indisponible (PENDING_PAYMENT_RETRY) : rejette et garde en attente")
    void approvePendingOrderRejectsWhenSoapStillUnavailable() {
        Order pending = new Order();
        pending.setId(612L);
        pending.setCustomerId("client-1");
        pending.setProductId("4");
        pending.setQuantity(1);
        pending.setTotalAmount(new BigDecimal("649.00"));
        pending.setStatus(OrderSagaService.STATUS_PENDING_PAYMENT_RETRY);

        ProcessPaymentResponse fallbackResponse = new ProcessPaymentResponse();
        fallbackResponse.setOrderId("612");
        fallbackResponse.setStatus(OrderSagaService.STATUS_PENDING_PAYMENT_RETRY);
        when(resilientPaymentGateway.processPayment("612", "client-1", 649.0, "CARD"))
                .thenReturn(fallbackResponse);

        assertThrows(IllegalStateException.class, () -> sagaService.approvePendingOrder(pending));
        assertEquals(OrderSagaService.STATUS_PENDING_PAYMENT_RETRY, pending.getStatus());
        verifyNoInteractions(orderRepository, orderEventPublisher);
    }

    @Test
    @DisplayName("Validation vendeur sur commande déjà CONFIRMED : rejette avec IllegalStateException")
    void approvePendingOrderThrowsWhenAlreadyConfirmed() {
        Order order = new Order();
        order.setId(604L);
        order.setStatus(OrderSagaService.STATUS_CONFIRMED);

        assertThrows(IllegalStateException.class, () -> sagaService.approvePendingOrder(order));
        verifyNoInteractions(orderRepository, orderEventPublisher, resilientPaymentGateway);
    }
}
