package com.soa.order.grpc;

import com.soa.order.client.payment.exception.PaymentIntegrationException;
import com.soa.order.exception.OrderSagaPaymentException;
import com.soa.order.grpc.generated.CreateOrderRequest;
import com.soa.order.grpc.generated.GetOrderRequest;
import com.soa.order.grpc.generated.OrderGrpcServiceGrpc;
import com.soa.order.grpc.generated.OrderStatusEvent;
import com.soa.order.grpc.generated.StreamOrderStatusRequest;
import com.soa.order.model.Order;
import com.soa.order.repository.OrderRepository;
import com.soa.order.service.OrderSagaService;
import io.grpc.ManagedChannel;
import io.grpc.Status;
import io.grpc.StatusRuntimeException;
import io.grpc.inprocess.InProcessChannelBuilder;
import io.grpc.inprocess.InProcessServerBuilder;
import io.grpc.Server;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.TimeUnit;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class OrderGrpcIntegrationTest {

    private final OrderRepository orderRepository = mock(OrderRepository.class);
    private final OrderSagaService orderSagaService = mock(OrderSagaService.class);
    private Server server;
    private ManagedChannel channel;
    private OrderGrpcServiceGrpc.OrderGrpcServiceBlockingStub blockingStub;
    private OrderGrpcServiceGrpc.OrderGrpcServiceStub asyncStub;

    @BeforeEach
    void startInProcessGrpcTransport() throws Exception {
        String serverName = InProcessServerBuilder.generateName();
        OrderGrpcServiceImpl service = new OrderGrpcServiceImpl(orderRepository, orderSagaService);
        server = InProcessServerBuilder.forName(serverName)
                .directExecutor()
                .addService(service)
                .build()
                .start();
        channel = InProcessChannelBuilder.forName(serverName)
                .directExecutor()
                .build();
        blockingStub = OrderGrpcServiceGrpc.newBlockingStub(channel);
        asyncStub = OrderGrpcServiceGrpc.newStub(channel);
    }

    @AfterEach
    void stopInProcessGrpcTransport() throws InterruptedException {
        if (channel != null) {
            channel.shutdownNow().awaitTermination(5, TimeUnit.SECONDS);
        }
        if (server != null) {
            server.shutdownNow().awaitTermination(5, TimeUnit.SECONDS);
        }
    }

    @Test
    void unaryCreateAndGetUseGeneratedProtobufClientAndServer() {
        Order confirmed = order(42L, OrderSagaService.STATUS_CONFIRMED);
        when(orderSagaService.executeOrderSaga(
                anyString(), anyString(), anyInt(), any(BigDecimal.class), anyString()))
                .thenReturn(confirmed);

        var created = blockingStub.createOrder(CreateOrderRequest.newBuilder()
                .setCustomerId("customer-1")
                .setProductId("product-1")
                .setQuantity(2)
                .setTotalAmount(25.50)
                .build());

        assertEquals("42", created.getOrderId());
        assertEquals(OrderSagaService.STATUS_CONFIRMED, created.getStatus());
        verify(orderSagaService).executeOrderSaga(
                "customer-1", "product-1", 2, BigDecimal.valueOf(25.50), OrderSagaService.DEFAULT_PAYMENT_METHOD);

        when(orderRepository.findById(42L)).thenReturn(Optional.of(confirmed));
        var fetched = blockingStub.getOrder(GetOrderRequest.newBuilder().setOrderId("42").build());
        assertEquals("customer-1", fetched.getCustomerId());
        assertEquals("product-1", fetched.getProductId());
        assertEquals(OrderSagaService.STATUS_CONFIRMED, fetched.getStatus());
    }

    @Test
    void serverStreamingEmitsEachConfirmedLifecycleEvent() {
        when(orderRepository.findById(42L))
                .thenReturn(Optional.of(order(42L, OrderSagaService.STATUS_CONFIRMED)));
        List<OrderStatusEvent> events = new ArrayList<>();

        asyncStub.streamOrderStatus(
                StreamOrderStatusRequest.newBuilder().setOrderId("42").build(),
                new io.grpc.stub.StreamObserver<>() {
                    @Override
                    public void onNext(OrderStatusEvent event) {
                        events.add(event);
                    }

                    @Override
                    public void onError(Throwable error) {
                        throw new AssertionError("Unexpected gRPC streaming error", error);
                    }

                    @Override
                    public void onCompleted() {
                    }
                });

        assertEquals(
                List.of("PENDING", "STOCK_RESERVED", "PAID", "CONFIRMED"),
                events.stream().map(OrderStatusEvent::getStatus).toList());
    }

    @Test
    void grpcErrorsAreReturnedAsProtocolStatuses() {
        when(orderRepository.findById(404L)).thenReturn(Optional.empty());
        StatusRuntimeException missingOrder = assertThrows(StatusRuntimeException.class,
                () -> blockingStub.getOrder(GetOrderRequest.newBuilder().setOrderId("404").build()));
        assertEquals(Status.Code.NOT_FOUND, missingOrder.getStatus().getCode());

        when(orderSagaService.executeOrderSaga(
                anyString(), anyString(), anyInt(), any(BigDecimal.class), anyString()))
                .thenThrow(new OrderSagaPaymentException(
                        "Payment service unavailable", 43L, OrderSagaService.STATUS_COMPENSATED,
                        true, null, "Stock restored",
                        new PaymentIntegrationException("Unavailable", new RuntimeException())));

        StatusRuntimeException paymentFailure = assertThrows(StatusRuntimeException.class,
                () -> blockingStub.createOrder(CreateOrderRequest.newBuilder()
                        .setCustomerId("customer-1")
                        .setProductId("product-1")
                        .setQuantity(1)
                        .setTotalAmount(12.0)
                        .build()));
        assertEquals(Status.Code.UNAVAILABLE, paymentFailure.getStatus().getCode());
    }

    private Order order(long id, String status) {
        Order order = new Order();
        order.setId(id);
        order.setCustomerId("customer-1");
        order.setProductId("product-1");
        order.setQuantity(2);
        order.setTotalAmount(new BigDecimal("25.50"));
        order.setStatus(status);
        return order;
    }
}
