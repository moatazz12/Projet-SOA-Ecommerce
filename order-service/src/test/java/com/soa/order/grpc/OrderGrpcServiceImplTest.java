package com.soa.order.grpc;

import com.soa.order.client.ProductStockGrpcClient;
import com.soa.order.grpc.generated.CreateOrderRequest;
import com.soa.order.grpc.generated.CreateOrderResponse;
import com.soa.order.grpc.generated.GetOrderRequest;
import com.soa.order.grpc.generated.GetOrderResponse;
import com.soa.order.grpc.generated.OrderStatusEvent;
import com.soa.order.grpc.generated.StreamOrderStatusRequest;
import com.soa.order.model.Order;
import com.soa.order.repository.OrderRepository;
import com.soa.product.grpc.generated.StockResponse;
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
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

class OrderGrpcServiceImplTest {

    private OrderRepository orderRepository;
    private ProductStockGrpcClient productStockGrpcClient;
    private OrderGrpcServiceImpl service;

    @BeforeEach
    void setUp() {
        orderRepository = mock(OrderRepository.class);
        productStockGrpcClient = mock(ProductStockGrpcClient.class);
        service = new OrderGrpcServiceImpl(orderRepository, productStockGrpcClient);
    }

    @Test
    void createOrderReservesStockBeforePersistingOrder() {
        long orderId = 42L;
        when(productStockGrpcClient.reserveStock("product-1", 2)).thenReturn(successfulReservation());
        when(orderRepository.save(any(Order.class))).thenAnswer(invocation -> {
            Order order = invocation.getArgument(0);
            order.setId(orderId);
            return order;
        });
        RecordingObserver<CreateOrderResponse> observer = new RecordingObserver<>();

        service.createOrder(CreateOrderRequest.newBuilder()
                .setCustomerId("customer-1")
                .setProductId("product-1")
                .setQuantity(2)
                .setTotalAmount(25.50)
                .build(), observer);

        assertEquals("STOCK_RESERVED", observer.value.getStatus());
        assertEquals(Long.toString(orderId), observer.value.getOrderId());
        assertTrue(observer.completed);
        verify(productStockGrpcClient).reserveStock("product-1", 2);
        verify(orderRepository).save(any(Order.class));
    }

    @Test
    void createOrderForwardsStockReservationErrorsWithoutSavingOrder() {
        Status[] statuses = {
                Status.NOT_FOUND,
                Status.FAILED_PRECONDITION,
                Status.DEADLINE_EXCEEDED,
                Status.INVALID_ARGUMENT,
                Status.UNAVAILABLE
        };

        for (Status status : statuses) {
            doThrow(status.asRuntimeException())
                    .when(productStockGrpcClient).reserveStock("product-1", 2);
            RecordingObserver<CreateOrderResponse> observer = new RecordingObserver<>();

            service.createOrder(validCreateOrderRequest(), observer);

            assertEquals(status.getCode(),
                    assertInstanceOf(StatusRuntimeException.class, observer.error).getStatus().getCode());
            assertFalse(observer.completed);
        }

        verifyNoInteractions(orderRepository);
    }

    @Test
    void createOrderDoesNotSaveWhenReservationIsRejected() {
        when(productStockGrpcClient.reserveStock("product-1", 2)).thenReturn(
                StockResponse.newBuilder().setSuccess(false).setMessage("Stock refusé").build());
        RecordingObserver<CreateOrderResponse> observer = new RecordingObserver<>();

        service.createOrder(validCreateOrderRequest(), observer);

        assertEquals(Status.Code.FAILED_PRECONDITION,
                assertInstanceOf(StatusRuntimeException.class, observer.error).getStatus().getCode());
        verifyNoInteractions(orderRepository);
    }

    @Test
    void getOrderReturnsPersistedOrder() {
        long orderId = 42L;
        Order order = createPersistedOrder(orderId);
        when(orderRepository.findById(orderId)).thenReturn(Optional.of(order));
        RecordingObserver<GetOrderResponse> observer = new RecordingObserver<>();

        service.getOrder(GetOrderRequest.newBuilder().setOrderId(Long.toString(orderId)).build(), observer);

        assertEquals(Long.toString(orderId), observer.value.getOrderId());
        assertEquals("customer-1", observer.value.getCustomerId());
        assertEquals(12.50, observer.value.getTotalAmount());
        assertTrue(observer.completed);
    }

    @Test
    void streamOrderStatusEmitsAllLifecycleTransitions() {
        long orderId = 42L;
        Order order = createPersistedOrder(orderId);
        when(orderRepository.findById(orderId)).thenReturn(Optional.of(order));
        RecordingObserver<OrderStatusEvent> observer = new RecordingObserver<>();

        service.streamOrderStatus(StreamOrderStatusRequest.newBuilder()
            .setOrderId(Long.toString(orderId))
                .build(), observer);

        assertEquals(List.of("PENDING", "STOCK_RESERVED", "PAID", "CONFIRMED"),
                observer.values.stream().map(OrderStatusEvent::getStatus).toList());
        assertTrue(observer.values.stream().allMatch(event -> !event.getTimestamp().isBlank()));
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
        verifyNoInteractions(orderRepository);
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

    private Order createPersistedOrder(long id) {
        Order order = new Order();
        order.setId(id);
        order.setCustomerId("customer-1");
        order.setProductId("product-1");
        order.setQuantity(1);
        order.setTotalAmount(new BigDecimal("12.50"));
        order.setStatus("PENDING");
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

    private StockResponse successfulReservation() {
        return StockResponse.newBuilder()
                .setSuccess(true)
                .setRemainingStock(8)
                .setMessage("Stock réservé")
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