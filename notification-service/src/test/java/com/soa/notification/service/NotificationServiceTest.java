package com.soa.notification.service;

import com.soa.notification.dto.NotificationResponseDTO;
import com.soa.notification.event.OrderPaidEvent;
import com.soa.notification.model.Notification;
import com.soa.notification.model.NotificationType;
import com.soa.notification.repository.NotificationRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@DisplayName("NotificationService - logique métier")
class NotificationServiceTest {

    @Mock
    private NotificationRepository notificationRepository;

    @InjectMocks
    private NotificationService notificationService;

    private OrderPaidEvent event(String orderId, String customerId, BigDecimal amount) {
        return new OrderPaidEvent(orderId, customerId, "7", 2, amount, "PAID",
                Instant.parse("2026-11-21T10:15:30Z"));
    }

    @Test
    @DisplayName("Enregistre la notification avec le message client et les données d'audit")
    void shouldPersistNotificationFromEvent() {
        when(notificationRepository.save(any(Notification.class))).thenAnswer(inv -> {
            Notification n = inv.getArgument(0);
            n.setId("mongo-1");
            return n;
        });

        NotificationResponseDTO dto = notificationService.recordOrderPaid(
                event("42", "cust-1", new BigDecimal("99.90")));

        ArgumentCaptor<Notification> captor = ArgumentCaptor.forClass(Notification.class);
        verify(notificationRepository).save(captor.capture());
        Notification saved = captor.getValue();
        assertThat(saved.getOrderId()).isEqualTo("42");
        assertThat(saved.getCustomerId()).isEqualTo("cust-1");
        assertThat(saved.getType()).isEqualTo(NotificationType.ORDER_PAID);
        assertThat(saved.getProductId()).isEqualTo("7");
        assertThat(saved.getQuantity()).isEqualTo(2);
        assertThat(saved.getTotalAmount()).isEqualByComparingTo("99.90");
        assertThat(saved.getEventOccurredAt()).isEqualTo(Instant.parse("2026-11-21T10:15:30Z"));
        assertThat(saved.getCreatedAt()).isNotNull();
        assertThat(saved.getMessage()).contains("42").contains("99.90").contains("EUR");

        assertThat(dto.id()).isEqualTo("mongo-1");
        assertThat(dto.type()).isEqualTo("ORDER_PAID");
        assertThat(dto.customerId()).isEqualTo("cust-1");
    }

    @Test
    @DisplayName("Rédige le message sans montant quand totalAmount est absent")
    void shouldBuildMessageWithoutAmount() {
        when(notificationRepository.save(any(Notification.class))).thenAnswer(inv -> inv.getArgument(0));

        NotificationResponseDTO dto = notificationService.recordOrderPaid(event("42", "cust-1", null));

        assertThat(dto.message()).isEqualTo("Votre commande n°42 a été payée avec succès.");
    }

    @Test
    @DisplayName("Refuse un événement sans orderId ni customerId, sans écrire en base")
    void shouldRejectInvalidEvent() {
        assertThatThrownBy(() -> notificationService.recordOrderPaid(null))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> notificationService.recordOrderPaid(event(" ", "cust-1", null)))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> notificationService.recordOrderPaid(event("42", null, null)))
                .isInstanceOf(IllegalArgumentException.class);

        verifyNoInteractions(notificationRepository);
    }

    @Test
    @DisplayName("Retourne toutes les notifications sous forme de DTO")
    void shouldReturnAllNotifications() {
        Notification n = new Notification();
        n.setId("a1");
        n.setOrderId("42");
        n.setCustomerId("cust-1");
        n.setType(NotificationType.ORDER_PAID);
        when(notificationRepository.findAllByOrderByCreatedAtDesc()).thenReturn(List.of(n));

        List<NotificationResponseDTO> result = notificationService.getAllNotifications();

        assertThat(result).hasSize(1);
        assertThat(result.get(0).id()).isEqualTo("a1");
        assertThat(result.get(0).customerId()).isEqualTo("cust-1");
    }

    @Test
    @DisplayName("Filtre les notifications par client")
    void shouldReturnNotificationsOfCustomer() {
        when(notificationRepository.findByCustomerIdOrderByCreatedAtDesc("cust-2")).thenReturn(List.of());

        assertThat(notificationService.getNotificationsByCustomer("cust-2")).isEmpty();
        verify(notificationRepository).findByCustomerIdOrderByCreatedAtDesc("cust-2");
    }
}