package com.soa.notification.listener;

import com.soa.notification.config.RabbitConfig;
import com.soa.notification.event.OrderPaidEvent;
import com.soa.notification.service.NotificationService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;

@Component
public class OrderEventListener {

    private static final Logger log = LoggerFactory.getLogger(OrderEventListener.class);

    private final NotificationService notificationService;

    public OrderEventListener(NotificationService notificationService) {
        this.notificationService = notificationService;
    }

    @RabbitListener(queues = RabbitConfig.NOTIFICATION_ORDER_QUEUE)
    public void onOrderPaid(OrderPaidEvent event) {
        log.info("Événement OrderPaid reçu : commande {}", event != null ? event.orderId() : null);
        notificationService.recordOrderPaid(event);
    }
}