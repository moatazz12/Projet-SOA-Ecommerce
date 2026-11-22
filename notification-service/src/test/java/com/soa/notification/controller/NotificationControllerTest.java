package com.soa.notification.controller;

import com.soa.notification.dto.NotificationResponseDTO;
import com.soa.notification.service.NotificationService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = NotificationController.class)
@DisplayName("NotificationController - endpoints REST")
class NotificationControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockBean
    private NotificationService notificationService;

    private NotificationResponseDTO dto(String id, String customerId) {
        return new NotificationResponseDTO(id, "42", customerId, "ORDER_PAID",
                "Votre commande n°42 a été payée avec succès.", "7", 2, new BigDecimal("99.90"),
                Instant.parse("2026-11-21T10:15:30Z"), Instant.parse("2026-11-21T10:15:31Z"));
    }

    @Test
    @DisplayName("GET /api/v1/notifications - 200 OK avec la liste des notifications")
    void shouldGetAllNotifications() throws Exception {
        when(notificationService.getAllNotifications())
                .thenReturn(List.of(dto("a1", "cust-1"), dto("a2", "cust-2")));

        mockMvc.perform(get("/api/v1/notifications"))
                .andExpect(status().isOk())
                .andExpect(content().contentType(MediaType.APPLICATION_JSON))
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].id").value("a1"))
                .andExpect(jsonPath("$[0].type").value("ORDER_PAID"))
                .andExpect(jsonPath("$[1].customerId").value("cust-2"));

        verify(notificationService).getAllNotifications();
    }

    @Test
    @DisplayName("GET /api/v1/notifications/customer/{customerId} - 200 OK filtré par client")
    void shouldGetNotificationsByCustomer() throws Exception {
        when(notificationService.getNotificationsByCustomer("cust-1"))
                .thenReturn(List.of(dto("a1", "cust-1")));

        mockMvc.perform(get("/api/v1/notifications/customer/cust-1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].customerId").value("cust-1"))
                .andExpect(jsonPath("$[0].orderId").value("42"));

        verify(notificationService).getNotificationsByCustomer("cust-1");
    }

    @Test
    @DisplayName("GET /api/v1/notifications/customer/{customerId} - 200 OK avec liste vide si aucun résultat")
    void shouldReturnEmptyListWhenCustomerHasNoNotification() throws Exception {
        when(notificationService.getNotificationsByCustomer("inconnu")).thenReturn(List.of());

        mockMvc.perform(get("/api/v1/notifications/customer/inconnu"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));
    }
}