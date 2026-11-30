package com.soa.order.event;

import com.soa.order.config.OrderRabbitConfig;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.stereotype.Component;

import java.util.Objects;

@Component
public class OrderEventPublisher {

    private static final Logger log = LoggerFactory.getLogger(OrderEventPublisher.class);

    private final RabbitTemplate rabbitTemplate;

    public OrderEventPublisher(RabbitTemplate rabbitTemplate) {
        this.rabbitTemplate = rabbitTemplate;
    }

    public void publishOrderCreated(OrderCreatedEvent event) {
        Objects.requireNonNull(event, "event");
        rabbitTemplate.convertAndSend(OrderRabbitConfig.ORDER_EXCHANGE,
                OrderRabbitConfig.ROUTING_KEY_ORDER_CREATED, event);
        log.info("OrderCreatedEvent publié : commande {}", event.orderId());
    }

    public void publishOrderPaid(OrderPaidEvent event) {
        Objects.requireNonNull(event, "event");
        rabbitTemplate.convertAndSend(OrderRabbitConfig.ORDER_EXCHANGE,
                OrderRabbitConfig.ROUTING_KEY_ORDER_PAID, event);
        log.info("OrderPaidEvent publié : commande {}", event.orderId());
    }
}