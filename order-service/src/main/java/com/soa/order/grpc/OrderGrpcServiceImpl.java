package com.soa.order.grpc;

import com.soa.order.grpc.generated.CreateOrderRequest;
import com.soa.order.grpc.generated.CreateOrderResponse;
import com.soa.order.grpc.generated.GetOrderRequest;
import com.soa.order.grpc.generated.GetOrderResponse;
import com.soa.order.grpc.generated.OrderGrpcServiceGrpc;
import com.soa.order.grpc.generated.OrderStatusEvent;
import com.soa.order.grpc.generated.StreamOrderStatusRequest;
import com.soa.order.model.Order;
import com.soa.order.repository.OrderRepository;
import io.grpc.Status;
import io.grpc.stub.StreamObserver;
import net.devh.boot.grpc.server.service.GrpcService;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Optional;

@GrpcService
public class OrderGrpcServiceImpl extends OrderGrpcServiceGrpc.OrderGrpcServiceImplBase {

    private final OrderRepository orderRepository;

    public OrderGrpcServiceImpl(OrderRepository orderRepository) {
        this.orderRepository = orderRepository;
    }

    // RPC unaire : création d'une commande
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

        Order order = new Order();
        order.setCustomerId(request.getCustomerId());
        order.setProductId(request.getProductId());
        order.setQuantity(request.getQuantity());
        order.setTotalAmount(BigDecimal.valueOf(request.getTotalAmount()));
        order.setStatus("PENDING");

        Order saved = orderRepository.save(order);

        responseObserver.onNext(CreateOrderResponse.newBuilder()
                .setOrderId(String.valueOf(saved.getId()))
                .setStatus(saved.getStatus())
                .setMessage("Commande créée")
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

    // RPC Server-Streaming : squelette Sprint 1 (envoie le statut actuel puis termine)
    @Override
    public void streamOrderStatus(StreamOrderStatusRequest request,
                                  StreamObserver<OrderStatusEvent> responseObserver) {
        Optional<Order> found = findOrder(request.getOrderId(), responseObserver);
        if (found.isEmpty()) {
            return;
        }
        Order o = found.get();

        responseObserver.onNext(OrderStatusEvent.newBuilder()
                .setOrderId(String.valueOf(o.getId()))
                .setStatus(o.getStatus())
                .setTimestamp(LocalDateTime.now().toString())
                .setDetails("Statut actuel (streaming complet prévu au Sprint 2)")
                .build());
        responseObserver.onCompleted();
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