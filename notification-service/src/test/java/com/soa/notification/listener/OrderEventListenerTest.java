package com.soa.notification.listener;

import com.soa.notification.event.OrderPaidEvent;
import com.soa.notification.service.NotificationService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.Instant;

import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@DisplayName("OrderEventListener - consommation des événements RabbitMQ")
class OrderEventListenerTest {

    @Mock
    private NotificationService notificationService;

    @InjectMocks
    private OrderEventListener listener;

    private OrderPaidEvent sampleEvent() {
        return new OrderPaidEvent("42", "cust-1", "7", 2, new BigDecimal("99.90"), "PAID", Instant.now());
    }

    @Test
    @DisplayName("Délègue l'événement OrderPaid au NotificationService")
    void shouldDelegateOrderPaidEvent() {
        OrderPaidEvent event = sampleEvent();

        listener.onOrderPaid(event);

        verify(notificationService).recordOrderPaid(event);
    }

    @Test
    @DisplayName("Propage l'exception pour déclencher le retry puis le rejet du message")
    void shouldPropagateFailureSoThatRetryApplies() {
        OrderPaidEvent event = sampleEvent();
        IllegalStateException failure = new IllegalStateException("MongoDB indisponible");
        when(notificationService.recordOrderPaid(event)).thenThrow(failure);

        IllegalStateException thrown = assertThrows(IllegalStateException.class,
                () -> listener.onOrderPaid(event));

        assertSame(failure, thrown);
    }
}