package com.soa.order.grpc;

import com.soa.order.client.payment.exception.PaymentIntegrationException;
import com.soa.order.client.payment.exception.PaymentInvalidAmountException;
import com.soa.order.exception.OrderSagaPaymentException;
import com.soa.order.grpc.generated.CreateOrderRequest;
import com.soa.order.grpc.generated.CreateOrderResponse;
import com.soa.order.grpc.generated.GetOrderRequest;
import com.soa.order.grpc.generated.GetOrderResponse;
import com.soa.order.grpc.generated.OrderGrpcServiceGrpc;
import com.soa.order.grpc.generated.OrderStatusEvent;
import com.soa.order.grpc.generated.StreamOrderStatusRequest;
import com.soa.order.model.Order;
import com.soa.order.repository.OrderRepository;
import com.soa.order.service.OrderSagaService;
import io.grpc.Context;
import io.grpc.Status;
import io.grpc.StatusRuntimeException;
import io.grpc.stub.StreamObserver;
import net.devh.boot.grpc.server.service.GrpcService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@GrpcService
public class OrderGrpcServiceImpl extends OrderGrpcServiceGrpc.OrderGrpcServiceImplBase {

    private final OrderRepository orderRepository;
    private final OrderSagaService orderSagaService;
    private final long streamIntervalMs;

    @Autowired
    public OrderGrpcServiceImpl(OrderRepository orderRepository,
                                OrderSagaService orderSagaService,
                                @Value("${order.stream.interval-ms:400}") long streamIntervalMs) {
        this.orderRepository = orderRepository;
        this.orderSagaService = orderSagaService;
        this.streamIntervalMs = Math.max(0L, streamIntervalMs);
    }

    OrderGrpcServiceImpl(OrderRepository orderRepository, OrderSagaService orderSagaService) {
        this(orderRepository, orderSagaService, 0L);
    }

    // RPC unaire : création d'une commande orchestrée en SAGA (gRPC stock + SOAP paiement + RabbitMQ)
    @Override
    public void createOrder(CreateOrderRequest request,
                            StreamObserver<CreateOrderResponse> responseObserver) {
        if (request.getCustomerId().isBlank()
                || request.getProductId().isBlank()
                || request.getQuantity() <= 0
                || !Double.isFinite(request.getTotalAmount())
                || request.getTotalAmount() < 0) {
            responseObserver.onError(Status.INVALID_ARGUMENT
                    .withDescription("customer_id, product_id, quantity (>0) et total_amount (>=0) sont obligatoires")
                    .asRuntimeException());
            return;
        }

        Order completed;
        try {
            completed = orderSagaService.executeOrderSaga(
                    request.getCustomerId(),
                    request.getProductId(),
                    request.getQuantity(),
                    BigDecimal.valueOf(request.getTotalAmount()),
                    OrderSagaService.DEFAULT_PAYMENT_METHOD
            );
        } catch (StatusRuntimeException exception) {
            responseObserver.onError(exception);
            return;
        } catch (OrderSagaPaymentException sagaEx) {
            Status status = mapSagaPaymentStatus(sagaEx);
            responseObserver.onError(status
                    .withDescription("Commande #" + sagaEx.getOrderId()
                            + " [" + sagaEx.getOrderStatus() + "] : " + sagaEx.getMessage())
                    .asRuntimeException());
            return;
        }

        String message = OrderSagaService.STATUS_PENDING_PAYMENT_RETRY.equals(completed.getStatus())
                ? "Commande acceptée en mode dégradé Resilience4j (paiement différé en attente de reprise)"
                : "Commande confirmée (stock réservé, paiement SOAP validé, notification publiée)";

        responseObserver.onNext(CreateOrderResponse.newBuilder()
                .setOrderId(String.valueOf(completed.getId()))
                .setStatus(completed.getStatus())
                .setMessage(message)
                .build());
        responseObserver.onCompleted();
    }

    // RPC unaire : récupération d'une commande
    @Override
    public void getOrder(GetOrderRequest request,
                         StreamObserver<GetOrderResponse> responseObserver) {
        Optional<Order> found = findOrder(request.getOrderId(), responseObserver);
        if (found.isEmpty()) {
            return;
        }
        Order o = found.get();

        responseObserver.onNext(GetOrderResponse.newBuilder()
                .setOrderId(String.valueOf(o.getId()))
                .setCustomerId(o.getCustomerId())
                .setProductId(o.getProductId())
                .setQuantity(o.getQuantity())
                .setTotalAmount(o.getTotalAmount().doubleValue())
                .setStatus(o.getStatus())
                .setCreatedAt(o.getCreatedAt() != null ? o.getCreatedAt().toString() : "")
                .build());
        responseObserver.onCompleted();
    }

    // RPC Server-Streaming : diffuse en continu les étapes du cycle de vie sur le flux HTTP/2 ouvert
    @Override
    public void streamOrderStatus(StreamOrderStatusRequest request,
                                  StreamObserver<OrderStatusEvent> responseObserver) {
        Optional<Order> found = findOrder(request.getOrderId(), responseObserver);
        if (found.isEmpty()) {
            return;
        }
        Order o = found.get();

        List<String> transitions = resolveLifecycleTransitions(o.getStatus());
        for (int i = 0; i < transitions.size(); i++) {
            if (Context.current().isCancelled()) {
                return;
            }
            String status = transitions.get(i);
            responseObserver.onNext(OrderStatusEvent.newBuilder()
                    .setOrderId(String.valueOf(o.getId()))
                    .setStatus(status)
                    .setTimestamp(LocalDateTime.now().toString())
                    .setDetails(describeTransition(status, o))
                    .build());

            if (streamIntervalMs > 0 && i < transitions.size() - 1) {
                try {
                    Thread.sleep(streamIntervalMs);
                } catch (InterruptedException ex) {
                    Thread.currentThread().interrupt();
                    responseObserver.onError(Status.CANCELLED
                            .withDescription("Streaming interrompu pour la commande " + o.getId())
                            .asRuntimeException());
                    return;
                }
            }
        }
        responseObserver.onCompleted();
    }

    private List<String> resolveLifecycleTransitions(String persistedStatus) {
        if (OrderSagaService.STATUS_PENDING_PAYMENT_RETRY.equalsIgnoreCase(persistedStatus)) {
            return List.of(
                    OrderSagaService.STATUS_PENDING,
                    OrderSagaService.STATUS_STOCK_RESERVED,
                    OrderSagaService.STATUS_PENDING_PAYMENT_RETRY
            );
        }
        if (OrderSagaService.STATUS_COMPENSATED.equalsIgnoreCase(persistedStatus)
                || "CANCELLED".equalsIgnoreCase(persistedStatus)) {
            return List.of(
                    OrderSagaService.STATUS_PENDING,
                    OrderSagaService.STATUS_STOCK_RESERVED,
                    OrderSagaService.STATUS_PAYMENT_FAILED,
                    OrderSagaService.STATUS_COMPENSATED
            );
        }
        if (OrderSagaService.STATUS_COMPENSATION_FAILED.equalsIgnoreCase(persistedStatus)) {
            return List.of(
                    OrderSagaService.STATUS_PENDING,
                    OrderSagaService.STATUS_STOCK_RESERVED,
                    OrderSagaService.STATUS_PAYMENT_FAILED,
                    OrderSagaService.STATUS_COMPENSATION_FAILED
            );
        }
        return List.of(
                OrderSagaService.STATUS_PENDING,
                OrderSagaService.STATUS_STOCK_RESERVED,
                OrderSagaService.STATUS_PAID,
                OrderSagaService.STATUS_CONFIRMED
        );
    }

    private String describeTransition(String status, Order order) {
        return switch (status) {
            case OrderSagaService.STATUS_PENDING ->
                    "Commande #" + order.getId() + " initialisée pour le client " + order.getCustomerId();
            case OrderSagaService.STATUS_STOCK_RESERVED ->
                    "Stock réservé via gRPC product-service (produit " + order.getProductId()
                            + ", quantité " + order.getQuantity() + ")";
            case OrderSagaService.STATUS_PAID ->
                    "Paiement bancaire autorisé via SOAP payment-service (" + order.getTotalAmount() + " EUR)";
            case OrderSagaService.STATUS_CONFIRMED ->
                    "Commande confirmée et événement OrderPaid publié sur RabbitMQ";
            case OrderSagaService.STATUS_PENDING_PAYMENT_RETRY ->
                    "Mode dégradé Resilience4j : paiement différé en attente de reprise de payment-service";
            case OrderSagaService.STATUS_PAYMENT_FAILED ->
                    "Échec du paiement bancaire SOAP détecté par l'orchestrateur SAGA";
            case OrderSagaService.STATUS_COMPENSATED ->
                    "Compensation SAGA exécutée : stock restitué via gRPC ReleaseStock";
            case OrderSagaService.STATUS_COMPENSATION_FAILED ->
                    "Alerte : échec de la compensation automatique du stock";
            default -> "Transition de la commande : " + status;
        };
    }

    private Status mapSagaPaymentStatus(OrderSagaPaymentException sagaEx) {
        Throwable cause = sagaEx.getCause();
        if (cause instanceof PaymentInvalidAmountException) {
            return Status.INVALID_ARGUMENT;
        }
        if (cause instanceof PaymentIntegrationException) {
            return Status.UNAVAILABLE;
        }
        return Status.FAILED_PRECONDITION;
    }

    // Cherche une commande ; en cas d'erreur, envoie le bon code gRPC et retourne vide
    private Optional<Order> findOrder(String orderId, StreamObserver<?> responseObserver) {
        long id;
        try {
            id = Long.parseLong(orderId);
        } catch (NumberFormatException e) {
            responseObserver.onError(Status.INVALID_ARGUMENT
                    .withDescription("order_id invalide : " + orderId)
                    .asRuntimeException());
            return Optional.empty();
        }

        Optional<Order> order = orderRepository.findById(id);
        if (order.isEmpty()) {
            responseObserver.onError(Status.NOT_FOUND
                    .withDescription("Commande introuvable : " + orderId)
                    .asRuntimeException());
        }
        return order;
    }
}
