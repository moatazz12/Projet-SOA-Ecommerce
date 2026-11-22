package com.soa.order.service;

import com.soa.order.client.ProductStockGrpcClient;
import com.soa.order.dto.OrderRequestDTO;
import com.soa.order.dto.OrderResponseDTO;
import com.soa.order.exception.OrderNotFoundException;
import com.soa.order.model.Order;
import com.soa.order.repository.OrderRepository;
import com.soa.product.grpc.generated.StockResponse;
import io.grpc.Status;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class OrderService {

    private final OrderRepository orderRepository;
    private final ProductStockGrpcClient productStockGrpcClient;

    public OrderService(OrderRepository orderRepository, ProductStockGrpcClient productStockGrpcClient) {
        this.orderRepository = orderRepository;
        this.productStockGrpcClient = productStockGrpcClient;
    }

    @Transactional
    public OrderResponseDTO createOrder(OrderRequestDTO request) {
        StockResponse reservation = productStockGrpcClient.reserveStock(
                request.getProductId(),
                request.getQuantity()
        );
        if (!reservation.getSuccess()) {
            throw Status.FAILED_PRECONDITION
                    .withDescription(reservation.getMessage().isBlank()
                            ? "La réservation du stock a été refusée"
                            : reservation.getMessage())
                    .asRuntimeException();
        }

        Order order = new Order();
        order.setCustomerId(request.getCustomerId());
        order.setProductId(request.getProductId());
        order.setQuantity(request.getQuantity());
        order.setTotalAmount(request.getTotalAmount());
        order.setStatus("STOCK_RESERVED");

        Order saved = orderRepository.save(order);
        return OrderResponseDTO.from(saved);
    }

    @Transactional(readOnly = true)
    public List<OrderResponseDTO> getAllOrders() {
        return orderRepository.findAll().stream()
                .map(OrderResponseDTO::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public OrderResponseDTO getOrderById(Long id) {
        Order order = orderRepository.findById(id)
                .orElseThrow(() -> new OrderNotFoundException(id));
        return OrderResponseDTO.from(order);
    }
}

