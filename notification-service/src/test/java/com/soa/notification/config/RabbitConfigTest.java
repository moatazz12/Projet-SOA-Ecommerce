package com.soa.notification.config;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.amqp.core.Binding;
import org.springframework.amqp.core.DirectExchange;
import org.springframework.amqp.core.Queue;
import org.springframework.amqp.core.TopicExchange;

import static org.assertj.core.api.Assertions.assertThat;

@DisplayName("Tests de topologie RabbitMQ (Exchange, Queue principale & DLX/DLQ) - RabbitConfig")
class RabbitConfigTest {

    private final RabbitConfig rabbitConfig = new RabbitConfig();

    @Test
    @DisplayName("Déclare l'exchange principal order.exchange durable (TopicExchange)")
    void shouldDeclareDurableOrderTopicExchange() {
        TopicExchange exchange = rabbitConfig.orderExchange();

        assertThat(exchange.getName()).isEqualTo(RabbitConfig.ORDER_EXCHANGE);
        assertThat(exchange.isDurable()).isTrue();
        assertThat(exchange.isAutoDelete()).isFalse();
    }

    @Test
    @DisplayName("Déclare le Dead Letter Exchange dlx.exchange durable (DirectExchange)")
    void shouldDeclareDurableDlxExchange() {
        DirectExchange dlx = rabbitConfig.dlxExchange();

        assertThat(dlx.getName()).isEqualTo(RabbitConfig.DLX_EXCHANGE);
        assertThat(dlx.isDurable()).isTrue();
        assertThat(dlx.isAutoDelete()).isFalse();
    }

    @Test
    @DisplayName("Déclare la Dead Letter Queue order.dlq durable et son binding vers dlx.exchange")
    void shouldDeclareOrderDlqAndBinding() {
        DirectExchange dlx = rabbitConfig.dlxExchange();
        Queue dlq = rabbitConfig.orderDlq();
        Binding binding = rabbitConfig.orderDlqBinding(dlq, dlx);

        assertThat(dlq.getName()).isEqualTo(RabbitConfig.ORDER_DLQ);
        assertThat(dlq.isDurable()).isTrue();
        assertThat(binding.getDestination()).isEqualTo(RabbitConfig.ORDER_DLQ);
        assertThat(binding.getExchange()).isEqualTo(RabbitConfig.DLX_EXCHANGE);
        assertThat(binding.getRoutingKey()).isEqualTo(RabbitConfig.ROUTING_KEY_ORDER_DLQ);
    }

    @Test
    @DisplayName("Lie notification.order.queue à dlx.exchange via x-dead-letter-exchange et x-dead-letter-routing-key")
    void shouldConfigureDeadLetterArgumentsOnNotificationQueue() {
        Queue mainQueue = rabbitConfig.notificationOrderQueue();
        TopicExchange orderExchange = rabbitConfig.orderExchange();
        Binding binding = rabbitConfig.notificationOrderBinding(mainQueue, orderExchange);

        assertThat(mainQueue.getName()).isEqualTo(RabbitConfig.NOTIFICATION_ORDER_QUEUE);
        assertThat(mainQueue.isDurable()).isTrue();
        assertThat(mainQueue.getArguments())
                .containsEntry("x-dead-letter-exchange", RabbitConfig.DLX_EXCHANGE)
                .containsEntry("x-dead-letter-routing-key", RabbitConfig.ROUTING_KEY_ORDER_DLQ);

        assertThat(binding.getDestination()).isEqualTo(RabbitConfig.NOTIFICATION_ORDER_QUEUE);
        assertThat(binding.getExchange()).isEqualTo(RabbitConfig.ORDER_EXCHANGE);
        assertThat(binding.getRoutingKey()).isEqualTo(RabbitConfig.ROUTING_KEY_ORDER_PAID);
    }
}

