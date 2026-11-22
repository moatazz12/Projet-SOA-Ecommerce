package com.soa.notification.service;

import com.soa.notification.dto.NotificationResponseDTO;
import com.soa.notification.event.OrderPaidEvent;
import com.soa.notification.model.Notification;
import com.soa.notification.model.NotificationType;
import com.soa.notification.repository.NotificationRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.List;

@Service
public class NotificationService {

    private static final Logger log = LoggerFactory.getLogger(NotificationService.class);

    private final NotificationRepository notificationRepository;

    public NotificationService(NotificationRepository notificationRepository) {
        this.notificationRepository = notificationRepository;
    }

    public NotificationResponseDTO recordOrderPaid(OrderPaidEvent event) {
        validate(event);

        Notification notification = new Notification();
        notification.setOrderId(event.orderId());
        notification.setCustomerId(event.customerId());
        notification.setType(NotificationType.ORDER_PAID);
        notification.setMessage(buildMessage(event));
        notification.setProductId(event.productId());
        notification.setQuantity(event.quantity());
        notification.setTotalAmount(event.totalAmount());
        notification.setEventOccurredAt(event.occurredAt());
        notification.setCreatedAt(Instant.now());

        Notification saved = notificationRepository.save(notification);
        log.info("Notification {} enregistrée pour la commande {} (client {})",
                saved.getId(), saved.getOrderId(), saved.getCustomerId());
        return NotificationResponseDTO.from(saved);
    }

    public List<NotificationResponseDTO> getAllNotifications() {
        return notificationRepository.findAllByOrderByCreatedAtDesc().stream()
                .map(NotificationResponseDTO::from)
                .toList();
    }

    public List<NotificationResponseDTO> getNotificationsByCustomer(String customerId) {
        return notificationRepository.findByCustomerIdOrderByCreatedAtDesc(customerId).stream()
                .map(NotificationResponseDTO::from)
                .toList();
    }

    private void validate(OrderPaidEvent event) {
        if (event == null
                || event.orderId() == null || event.orderId().isBlank()
                || event.customerId() == null || event.customerId().isBlank()) {
            throw new IllegalArgumentException(
                    "Événement OrderPaid invalide : orderId et customerId sont obligatoires");
        }
    }

    private String buildMessage(OrderPaidEvent event) {
        StringBuilder sb = new StringBuilder("Votre commande n°").append(event.orderId());
        if (event.totalAmount() != null) {
            sb.append(" d'un montant de ").append(event.totalAmount().toPlainString()).append(" EUR");
        }
        return sb.append(" a été payée avec succès.").toString();
    }
}