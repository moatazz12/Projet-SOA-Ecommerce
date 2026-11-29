package com.soa.order.service;

import com.soa.order.dto.OrderRequestDTO;
import com.soa.order.dto.OrderResponseDTO;
import com.soa.order.exception.OrderNotFoundException;
import com.soa.order.model.Order;
import com.soa.order.repository.OrderRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class OrderService {

    private final OrderRepository orderRepository;
    private final OrderSagaService orderSagaService;

    public OrderService(OrderRepository orderRepository, OrderSagaService orderSagaService) {
        this.orderRepository = orderRepository;
        this.orderSagaService = orderSagaService;
    }

    public OrderResponseDTO createOrder(OrderRequestDTO request) {
        Order completed = orderSagaService.executeOrderSaga(
                request.getCustomerId(),
                request.getProductId(),
                request.getQuantity(),
                request.getTotalAmount(),
                request.getPaymentMethod()
        );
        return OrderResponseDTO.from(completed);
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

    public OrderResponseDTO cancelOrder(Long id) {
        Order order = orderRepository.findById(id)
                .orElseThrow(() -> new OrderNotFoundException(id));
        return OrderResponseDTO.from(orderSagaService.cancelAndRefundOrder(order));
    }

    public OrderResponseDTO approveOrder(Long id) {
        Order order = orderRepository.findById(id)
                .orElseThrow(() -> new OrderNotFoundException(id));
        return OrderResponseDTO.from(orderSagaService.approvePendingOrder(order));
    }
}

