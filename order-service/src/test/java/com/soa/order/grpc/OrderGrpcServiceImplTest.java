package com.soa.order.grpc;

import com.soa.order.client.payment.exception.PaymentCardExpiredException;
import com.soa.order.client.payment.exception.PaymentIntegrationException;
import com.soa.order.client.payment.exception.PaymentInvalidAmountException;
import com.soa.order.exception.OrderSagaPaymentException;
import com.soa.order.grpc.generated.CreateOrderRequest;
import com.soa.order.grpc.generated.CreateOrderResponse;
import com.soa.order.grpc.generated.GetOrderRequest;
import com.soa.order.grpc.generated.GetOrderResponse;
import com.soa.order.grpc.generated.OrderStatusEvent;
import com.soa.order.grpc.generated.StreamOrderStatusRequest;
import com.soa.order.model.Order;
import com.soa.order.repository.OrderRepository;
import com.soa.order.service.OrderSagaService;
import io.grpc.Status;
import io.grpc.StatusRuntimeException;
import io.grpc.stub.StreamObserver;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

class OrderGrpcServiceImplTest {

    private OrderRepository orderRepository;
    private OrderSagaService orderSagaService;
    private OrderGrpcServiceImpl service;

    @BeforeEach
    void setUp() {
        orderRepository = mock(OrderRepository.class);
        orderSagaService = mock(OrderSagaService.class);
        service = new OrderGrpcServiceImpl(orderRepository, orderSagaService);
    }

    @Test
    void createOrderExecutesFullSagaAndReturnsConfirmedStatus() {
        long orderId = 42L;
        Order confirmed = createPersistedOrder(orderId, OrderSagaService.STATUS_CONFIRMED);
        when(orderSagaService.executeOrderSaga(
                "customer-1", "product-1", 2, BigDecimal.valueOf(25.50), OrderSagaService.DEFAULT_PAYMENT_METHOD))
                .thenReturn(confirmed);
        RecordingObserver<CreateOrderResponse> observer = new RecordingObserver<>();

        service.createOrder(validCreateOrderRequest(), observer);

        assertEquals(OrderSagaService.STATUS_CONFIRMED, observer.value.getStatus());
        assertEquals(Long.toString(orderId), observer.value.getOrderId());
        assertTrue(observer.completed);
        verify(orderSagaService).executeOrderSaga(
                "customer-1", "product-1", 2, BigDecimal.valueOf(25.50), OrderSagaService.DEFAULT_PAYMENT_METHOD);
    }

    @Test
    void createOrderForwardsStockReservationErrors() {
        Status[] statuses = {
                Status.NOT_FOUND,
                Status.FAILED_PRECONDITION,
                Status.DEADLINE_EXCEEDED,
                Status.INVALID_ARGUMENT,
                Status.UNAVAILABLE
        };

        for (Status status : statuses) {
            doThrow(status.asRuntimeException())
                    .when(orderSagaService)
                    .executeOrderSaga(anyString(), anyString(), anyInt(), any(BigDecimal.class), anyString());
            RecordingObserver<CreateOrderResponse> observer = new RecordingObserver<>();

            service.createOrder(validCreateOrderRequest(), observer);

            assertEquals(status.getCode(),
                    assertInstanceOf(StatusRuntimeException.class, observer.error).getStatus().getCode());
            assertFalse(observer.completed);
        }
    }

    @Test
    void createOrderMapsSagaCompensationExceptionsToProperGrpcStatuses() {
        OrderSagaPaymentException bankingFailure = new OrderSagaPaymentException(
                "Carte expirée — stock restitué", 77L, OrderSagaService.STATUS_COMPENSATED,
                true, "CLIENT", "Stock libéré",
                new PaymentCardExpiredException("Carte expirée", "CLIENT", null));
        doThrow(bankingFailure)
                .when(orderSagaService).executeOrderSaga(anyString(), anyString(), anyInt(), any(), anyString());

        RecordingObserver<CreateOrderResponse> bankObserver = new RecordingObserver<>();
        service.createOrder(validCreateOrderRequest(), bankObserver);
        StatusRuntimeException bankGrpcEx = assertInstanceOf(StatusRuntimeException.class, bankObserver.error);
        assertEquals(Status.Code.FAILED_PRECONDITION, bankGrpcEx.getStatus().getCode());
        assertTrue(bankGrpcEx.getStatus().getDescription().contains("COMPENSATED"));

        OrderSagaPaymentException invalidAmountFailure = new OrderSagaPaymentException(
                "Montant hors plafond", 78L, OrderSagaService.STATUS_COMPENSATED,
                true, "CLIENT", "Stock libéré",
                new PaymentInvalidAmountException("Montant invalide", "CLIENT", null));
        doThrow(invalidAmountFailure)
                .when(orderSagaService).executeOrderSaga(anyString(), anyString(), anyInt(), any(), anyString());

        RecordingObserver<CreateOrderResponse> amountObserver = new RecordingObserver<>();
        service.createOrder(validCreateOrderRequest(), amountObserver);
        assertEquals(Status.Code.INVALID_ARGUMENT,
                assertInstanceOf(StatusRuntimeException.class, amountObserver.error).getStatus().getCode());

        OrderSagaPaymentException outageFailure = new OrderSagaPaymentException(
                "SOAP indisponible", 79L, OrderSagaService.STATUS_COMPENSATED,
                true, null, "Stock libéré",
                new PaymentIntegrationException("Connection refused", new RuntimeException()));
        doThrow(outageFailure)
                .when(orderSagaService).executeOrderSaga(anyString(), anyString(), anyInt(), any(), anyString());

        RecordingObserver<CreateOrderResponse> outageObserver = new RecordingObserver<>();
        service.createOrder(validCreateOrderRequest(), outageObserver);
        assertEquals(Status.Code.UNAVAILABLE,
                assertInstanceOf(StatusRuntimeException.class, outageObserver.error).getStatus().getCode());
    }

    @Test
    void getOrderReturnsPersistedOrder() {
        long orderId = 42L;
        Order order = createPersistedOrder(orderId, OrderSagaService.STATUS_CONFIRMED);
        when(orderRepository.findById(orderId)).thenReturn(Optional.of(order));
        RecordingObserver<GetOrderResponse> observer = new RecordingObserver<>();

        service.getOrder(GetOrderRequest.newBuilder().setOrderId(Long.toString(orderId)).build(), observer);

        assertEquals(Long.toString(orderId), observer.value.getOrderId());
        assertEquals("customer-1", observer.value.getCustomerId());
        assertEquals(12.50, observer.value.getTotalAmount());
        assertEquals("CONFIRMED", observer.value.getStatus());
        assertTrue(observer.completed);
    }

    @Test
    void streamOrderStatusEmitsAllNominalLifecycleTransitions() {
        long orderId = 42L;
        Order order = createPersistedOrder(orderId, OrderSagaService.STATUS_CONFIRMED);
        when(orderRepository.findById(orderId)).thenReturn(Optional.of(order));
        RecordingObserver<OrderStatusEvent> observer = new RecordingObserver<>();

        service.streamOrderStatus(StreamOrderStatusRequest.newBuilder()
                .setOrderId(Long.toString(orderId))
                .build(), observer);

        assertEquals(List.of("PENDING", "STOCK_RESERVED", "PAID", "CONFIRMED"),
                observer.values.stream().map(OrderStatusEvent::getStatus).toList());
        assertTrue(observer.values.stream().allMatch(event -> !event.getTimestamp().isBlank()));
        assertTrue(observer.values.stream().allMatch(event -> !event.getDetails().isBlank()));
        assertTrue(observer.completed);
    }

    @Test
    void streamOrderStatusEmitsCompensationLifecycleWhenOrderCompensated() {
        long orderId = 88L;
        Order order = createPersistedOrder(orderId, OrderSagaService.STATUS_COMPENSATED);
        when(orderRepository.findById(orderId)).thenReturn(Optional.of(order));
        RecordingObserver<OrderStatusEvent> observer = new RecordingObserver<>();

        service.streamOrderStatus(StreamOrderStatusRequest.newBuilder()
                .setOrderId(Long.toString(orderId))
                .build(), observer);

        assertEquals(List.of("PENDING", "STOCK_RESERVED", "PAYMENT_FAILED", "COMPENSATED"),
                observer.values.stream().map(OrderStatusEvent::getStatus).toList());
        assertTrue(observer.values.get(3).getDetails().contains("ReleaseStock"));
        assertTrue(observer.completed);
    }

    @Test
    void streamOrderStatusEmitsDegradedLifecycleWhenPendingPaymentRetry() {
        long orderId = 89L;
        Order order = createPersistedOrder(orderId, OrderSagaService.STATUS_PENDING_PAYMENT_RETRY);
        when(orderRepository.findById(orderId)).thenReturn(Optional.of(order));
        RecordingObserver<OrderStatusEvent> observer = new RecordingObserver<>();

        service.streamOrderStatus(StreamOrderStatusRequest.newBuilder()
                .setOrderId(Long.toString(orderId))
                .build(), observer);

        assertEquals(List.of("PENDING", "STOCK_RESERVED", "PENDING_PAYMENT_RETRY"),
                observer.values.stream().map(OrderStatusEvent::getStatus).toList());
        assertTrue(observer.values.get(2).getDetails().contains("Resilience4j"));
        assertTrue(observer.completed);
    }

    @Test
    void getOrderRejectsMalformedId() {
        RecordingObserver<GetOrderResponse> observer = new RecordingObserver<>();

        service.getOrder(GetOrderRequest.newBuilder().setOrderId("invalid").build(), observer);

        assertEquals(Status.Code.INVALID_ARGUMENT,
                assertInstanceOf(StatusRuntimeException.class, observer.error).getStatus().getCode());
        assertFalse(observer.completed);
    }

    @Test
    void createOrderRejectsInvalidInput() {
        CreateOrderRequest[] invalidRequests = new CreateOrderRequest[] {
                CreateOrderRequest.newBuilder()
                        .setCustomerId(" ")
                        .setProductId("product-1")
                        .setQuantity(1)
                        .setTotalAmount(10.0)
                        .build(),
                CreateOrderRequest.newBuilder()
                        .setCustomerId("customer-1")
                        .setProductId("product-1")
                        .setQuantity(0)
                        .setTotalAmount(10.0)
                        .build(),
                CreateOrderRequest.newBuilder()
                        .setCustomerId("customer-1")
                        .setProductId("product-1")
                        .setQuantity(1)
                        .setTotalAmount(-1.0)
                        .build(),
                CreateOrderRequest.newBuilder()
                        .setCustomerId("customer-1")
                        .setProductId("product-1")
                        .setQuantity(1)
                        .setTotalAmount(Double.NaN)
                        .build()
        };

        for (CreateOrderRequest req : invalidRequests) {
            RecordingObserver<CreateOrderResponse> observer = new RecordingObserver<>();
            service.createOrder(req, observer);
            assertEquals(Status.Code.INVALID_ARGUMENT,
                    assertInstanceOf(StatusRuntimeException.class, observer.error).getStatus().getCode());
            assertFalse(observer.completed);
        }
        verifyNoInteractions(orderSagaService);
    }

    @Test
    void getOrderReturnsNotFoundWhenMissing() {
        when(orderRepository.findById(999L)).thenReturn(Optional.empty());
        RecordingObserver<GetOrderResponse> observer = new RecordingObserver<>();

        service.getOrder(GetOrderRequest.newBuilder().setOrderId("999").build(), observer);

        assertEquals(Status.Code.NOT_FOUND,
                assertInstanceOf(StatusRuntimeException.class, observer.error).getStatus().getCode());
        assertFalse(observer.completed);
    }

    @Test
    void streamOrderStatusRejectsMalformedIdAndReturnsNotFound() {
        RecordingObserver<OrderStatusEvent> invalidObserver = new RecordingObserver<>();
        service.streamOrderStatus(StreamOrderStatusRequest.newBuilder().setOrderId("abc").build(), invalidObserver);
        assertEquals(Status.Code.INVALID_ARGUMENT,
                assertInstanceOf(StatusRuntimeException.class, invalidObserver.error).getStatus().getCode());
        assertFalse(invalidObserver.completed);

        when(orderRepository.findById(999L)).thenReturn(Optional.empty());
        RecordingObserver<OrderStatusEvent> missingObserver = new RecordingObserver<>();
        service.streamOrderStatus(StreamOrderStatusRequest.newBuilder().setOrderId("999").build(), missingObserver);
        assertEquals(Status.Code.NOT_FOUND,
                assertInstanceOf(StatusRuntimeException.class, missingObserver.error).getStatus().getCode());
        assertFalse(missingObserver.completed);
    }

    private Order createPersistedOrder(long id, String status) {
        Order order = new Order();
        order.setId(id);
        order.setCustomerId("customer-1");
        order.setProductId("product-1");
        order.setQuantity(1);
        order.setTotalAmount(new BigDecimal("12.50"));
        order.setStatus(status);
        ReflectionTestUtils.setField(order, "createdAt", LocalDateTime.now());
        return order;
    }

    private CreateOrderRequest validCreateOrderRequest() {
        return CreateOrderRequest.newBuilder()
                .setCustomerId("customer-1")
                .setProductId("product-1")
                .setQuantity(2)
                .setTotalAmount(25.50)
                .build();
    }

    private static class RecordingObserver<T> implements StreamObserver<T> {
        private T value;
        private Throwable error;
        private boolean completed;
        private final java.util.List<T> values = new java.util.ArrayList<>();

        @Override
        public void onNext(T value) {
            this.value = value;
            values.add(value);
        }

        @Override
        public void onError(Throwable error) {
            this.error = error;
        }

        @Override
        public void onCompleted() {
            completed = true;
        }
    }
}
