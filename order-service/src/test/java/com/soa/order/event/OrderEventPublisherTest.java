package com.soa.order.event;

import com.soa.order.model.Order;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.amqp.AmqpException;
import org.springframework.amqp.rabbit.core.RabbitTemplate;

import java.math.BigDecimal;
import java.time.Instant;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;

@ExtendWith(MockitoExtension.class)
@DisplayName("OrderEventPublisher - publication sur order.exchange")
class OrderEventPublisherTest {

    @Mock
    private RabbitTemplate rabbitTemplate;

    @InjectMocks
    private OrderEventPublisher publisher;

    private OrderPaidEvent paidEvent() {
        return new OrderPaidEvent("42", "cust-1", "7", 2, new BigDecimal("99.90"), "PAID", Instant.now());
    }

    @Test
    @DisplayName("OrderPaidEvent est publié avec la clé de routage order.paid")
    void shouldPublishOrderPaidWithPaidRoutingKey() {
        OrderPaidEvent event = paidEvent();

        publisher.publishOrderPaid(event);

        verify(rabbitTemplate).convertAndSend("order.exchange", "order.paid", event);
    }

    @Test
    @DisplayName("OrderCreatedEvent est publié avec la clé de routage order.created")
    void shouldPublishOrderCreatedWithCreatedRoutingKey() {
        OrderCreatedEvent event = new OrderCreatedEvent("42", "cust-1", "7", 2,
                new BigDecimal("99.90"), "PENDING", Instant.now());

        publisher.publishOrderCreated(event);

        verify(rabbitTemplate).convertAndSend("order.exchange", "order.created", event);
    }

    @Test
    @DisplayName("Refuse un événement null sans contacter RabbitMQ")
    void shouldRejectNullEvent() {
        assertThrows(NullPointerException.class, () -> publisher.publishOrderPaid(null));
        assertThrows(NullPointerException.class, () -> publisher.publishOrderCreated(null));

        verifyNoInteractions(rabbitTemplate);
    }

    @Test
    @DisplayName("Propage l'AmqpException si RabbitMQ est indisponible")
    void shouldPropagateBrokerFailure() {
        doThrow(new AmqpException("broker indisponible"))
                .when(rabbitTemplate).convertAndSend(anyString(), anyString(), any(Object.class));

        AmqpException thrown = assertThrows(AmqpException.class,
                () -> publisher.publishOrderPaid(paidEvent()));

        assertEquals("broker indisponible", thrown.getMessage());
    }

    @Test
    @DisplayName("OrderPaidEvent.from(order) reprend les données de la commande avec le statut PAID")
    void shouldBuildPaidEventFromOrder() {
        Order order = new Order();
        order.setId(42L);
        order.setCustomerId("cust-1");
        order.setProductId("7");
        order.setQuantity(2);
        order.setTotalAmount(new BigDecimal("99.90"));
        order.setStatus("STOCK_RESERVED");

        OrderPaidEvent event = OrderPaidEvent.from(order);

        assertEquals("42", event.orderId());
        assertEquals("cust-1", event.customerId());
        assertEquals("7", event.productId());
        assertEquals(2, event.quantity());
        assertEquals(new BigDecimal("99.90"), event.totalAmount());
        assertEquals("PAID", event.status());
        assertNotNull(event.occurredAt());
    }

    @Test
    @DisplayName("OrderCreatedEvent.from(order) refuse une commande non persistée (id null)")
    void shouldRejectOrderWithoutId() {
        assertThrows(NullPointerException.class, () -> OrderCreatedEvent.from(new Order()));
    }
}