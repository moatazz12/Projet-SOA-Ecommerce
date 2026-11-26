package com.soa.notification.config;

import com.soa.notification.event.OrderPaidEvent;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.amqp.core.Binding;
import org.springframework.amqp.core.Message;
import org.springframework.amqp.core.MessageProperties;
import org.springframework.amqp.support.converter.MessageConverter;

import java.nio.charset.StandardCharsets;
import java.time.Instant;

import static org.assertj.core.api.Assertions.assertThat;

@DisplayName("RabbitConfig - binding order.paid et lecture du JSON")
class RabbitConfigMessagingTest {

    private static final String JSON = """
            {"orderId":"42","customerId":"cust-1","productId":"7","quantity":2,
             "totalAmount":99.90,"status":"PAID","occurredAt":"2026-11-21T10:15:30Z",
             "champInconnu":"ignoré"}
            """;

    private final RabbitConfig config = new RabbitConfig();
    private final MessageConverter converter = config.jsonMessageConverter();

    @Test
    @DisplayName("La queue de notification est liée à order.exchange avec la clé order.paid")
    void shouldBindNotificationQueueToOrderExchange() {
        Binding binding = config.notificationOrderBinding(
                config.notificationOrderQueue(), config.orderExchange());

        assertThat(binding.getExchange()).isEqualTo("order.exchange");
        assertThat(binding.getDestination()).isEqualTo("notification.order.queue");
        assertThat(binding.getRoutingKey()).isEqualTo("order.paid");
    }

    @Test
    @DisplayName("Lit un message sans en-tête __TypeId__ (publié à la main) grâce au type inféré")
    void shouldReadMessageWithoutTypeHeader() {
        Object result = converter.fromMessage(message(null));

        assertThat(result).isInstanceOf(OrderPaidEvent.class);
        OrderPaidEvent event = (OrderPaidEvent) result;
        assertThat(event.orderId()).isEqualTo("42");
        assertThat(event.customerId()).isEqualTo("cust-1");
        assertThat(event.quantity()).isEqualTo(2);
        assertThat(event.totalAmount()).isEqualByComparingTo("99.90");
        assertThat(event.occurredAt()).isEqualTo(Instant.parse("2026-11-21T10:15:30Z"));
    }

    @Test
    @DisplayName("Ignore l'en-tête __TypeId__ d'order-service et les champs inconnus")
    void shouldIgnoreForeignTypeHeader() {
        Object result = converter.fromMessage(message("com.soa.order.event.OrderPaidEvent"));

        assertThat(result).isInstanceOf(OrderPaidEvent.class);
    }

    private Message message(String typeIdHeader) {
        MessageProperties props = new MessageProperties();
        props.setContentType(MessageProperties.CONTENT_TYPE_JSON);
        props.setInferredArgumentType(OrderPaidEvent.class);
        if (typeIdHeader != null) {
            props.setHeader("__TypeId__", typeIdHeader);
        }
        return new Message(JSON.getBytes(StandardCharsets.UTF_8), props);
    }
}
