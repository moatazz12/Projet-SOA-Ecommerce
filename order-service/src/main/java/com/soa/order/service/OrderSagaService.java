package com.soa.order.service;

import com.soa.order.client.ProductStockGrpcClient;
import com.soa.order.client.ResilientPaymentGateway;
import com.soa.order.client.payment.exception.PaymentClientException;
import com.soa.order.client.payment.exception.PaymentGeneralBankingException;
import com.soa.order.client.payment.wsdl.ProcessPaymentResponse;
import com.soa.order.event.OrderCreatedEvent;
import com.soa.order.event.OrderEventPublisher;
import com.soa.order.event.OrderPaidEvent;
import com.soa.order.exception.OrderSagaPaymentException;
import com.soa.order.model.Order;
import com.soa.order.repository.OrderRepository;
import com.soa.product.grpc.generated.StockResponse;
import io.grpc.Status;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * Orchestrateur SAGA distribué pour le cycle de vie complet d'une commande :
 * <ol>
 *   <li>Réservation synchrone du stock via gRPC ({@code product-service:9091})</li>
 *   <li>Persistance locale {@code STOCK_RESERVED} et publication {@code OrderCreatedEvent}</li>
 *   <li>Autorisation bancaire synchrone via SOAP protégée par Resilience4j ({@code CircuitBreaker} + {@code Retry})</li>
 *   <li>En cas de succès : transition {@code PAID} ➔ publication {@code OrderPaidEvent} (RabbitMQ) ➔ {@code CONFIRMED}</li>
 *   <li>En cas d'indisponibilité {@code payment-service} (Fallback Resilience4j) : mode dégradé {@code PENDING_PAYMENT_RETRY}</li>
 *   <li>En cas de SOAP Fault métier : compensation automatique via gRPC {@code ReleaseStock} ➔ statut {@code COMPENSATED}</li>
 * </ol>
 */
@Service
public class OrderSagaService {

    public static final String STATUS_PENDING = "PENDING";
    public static final String STATUS_STOCK_RESERVED = "STOCK_RESERVED";
    public static final String STATUS_PAID = "PAID";
    public static final String STATUS_CONFIRMED = "CONFIRMED";
    public static final String STATUS_PENDING_PAYMENT_RETRY = ResilientPaymentGateway.STATUS_PENDING_PAYMENT_RETRY;
    public static final String STATUS_PAYMENT_FAILED = "PAYMENT_FAILED";
    public static final String STATUS_COMPENSATED = "COMPENSATED";
    public static final String STATUS_COMPENSATION_FAILED = "COMPENSATION_FAILED";
    public static final String DEFAULT_PAYMENT_METHOD = "CARD";
    public static final long CLIENT_CANCEL_WINDOW_MINUTES = 15L;

    private static final Logger log = LoggerFactory.getLogger(OrderSagaService.class);

    private final OrderRepository orderRepository;
    private final ProductStockGrpcClient productStockGrpcClient;
    private final ResilientPaymentGateway resilientPaymentGateway;
    private final OrderEventPublisher orderEventPublisher;

    public OrderSagaService(OrderRepository orderRepository,
                            ProductStockGrpcClient productStockGrpcClient,
                            ResilientPaymentGateway resilientPaymentGateway,
                            OrderEventPublisher orderEventPublisher) {
        this.orderRepository = orderRepository;
        this.productStockGrpcClient = productStockGrpcClient;
        this.resilientPaymentGateway = resilientPaymentGateway;
        this.orderEventPublisher = orderEventPublisher;
    }

    public Order executeOrderSaga(String customerId,
                                  String productId,
                                  int quantity,
                                  BigDecimal totalAmount,
                                  String paymentMethod) {
        // Étape 1 : Réservation du stock via gRPC (deadline stricte 3s)
        StockResponse reservation = productStockGrpcClient.reserveStock(productId, quantity);
        if (reservation == null || !reservation.getSuccess()) {
            String message = (reservation != null && !reservation.getMessage().isBlank())
                    ? reservation.getMessage()
                    : "La réservation du stock a été refusée";
            throw Status.FAILED_PRECONDITION
                    .withDescription(message)
                    .asRuntimeException();
        }

        // Étape 2 : Persistance de la commande en STOCK_RESERVED + publication événement création
        Order order = new Order();
        order.setCustomerId(customerId);
        order.setProductId(productId);
        order.setQuantity(quantity);
        order.setTotalAmount(totalAmount);
        order.setStatus(STATUS_STOCK_RESERVED);

        Order saved = orderRepository.save(order);
        publishOrderCreatedSafely(saved);

        // Étape 3 : Appel synchrone SOAP vers payment-service protégé par Resilience4j
        String effectivePaymentMethod = (paymentMethod == null || paymentMethod.isBlank())
                ? DEFAULT_PAYMENT_METHOD
                : paymentMethod.trim();

        ProcessPaymentResponse paymentResponse;
        try {
            paymentResponse = resilientPaymentGateway.processPayment(
                    String.valueOf(saved.getId()),
                    customerId,
                    totalAmount.doubleValue(),
                    effectivePaymentMethod
            );
            if (paymentResponse != null
                    && STATUS_PENDING_PAYMENT_RETRY.equalsIgnoreCase(paymentResponse.getStatus())) {
                // Mode dégradé maîtrisé (Fallback Resilience4j : payment-service temporairement indisponible)
                saved.setStatus(STATUS_PENDING_PAYMENT_RETRY);
                Order deferred = orderRepository.save(saved);
                log.warn("Mode dégradé Resilience4j activé pour la commande #{} : statut {} ({})",
                        deferred.getId(), deferred.getStatus(), paymentResponse.getMessage());
                return deferred;
            }
            if (paymentResponse == null || !"COMPLETED".equalsIgnoreCase(paymentResponse.getStatus())) {
                String status = paymentResponse != null ? paymentResponse.getStatus() : "EMPTY_RESPONSE";
                String reason = (paymentResponse != null && paymentResponse.getMessage() != null
                        && !paymentResponse.getMessage().isBlank())
                        ? paymentResponse.getMessage()
                        : "Paiement non confirmé par payment-service (statut : " + status + ")";
                throw new PaymentGeneralBankingException(reason, "PAYMENT_REJECTED", null);
            }
        } catch (PaymentClientException ex) {
            // Étape 3bis : Compensation SAGA automatique (restitution du stock réservé)
            throw compensateAfterPaymentFailure(saved, ex);
        }

        // Étape 4 : Paiement validé ➔ publication RabbitMQ (order.paid) ➔ confirmation finale
        saved.setStatus(STATUS_PAID);
        saved = orderRepository.save(saved);
        publishOrderPaidSafely(saved);

        saved.setStatus(STATUS_CONFIRMED);
        Order confirmed = orderRepository.save(saved);
        log.info("SAGA commande #{} terminée avec succès : statut {}", confirmed.getId(), confirmed.getStatus());
        return confirmed;
    }

    public Order cancelAndRefundOrder(Order order) {
        String status = order.getStatus();
        if (STATUS_COMPENSATED.equals(status)) {
            throw new IllegalStateException("Cette commande est déjà annulée et remboursée.");
        }
        if (STATUS_COMPENSATION_FAILED.equals(status)) {
            throw new IllegalStateException(
                    "Cette commande est en échec de compensation et requiert une intervention administrateur.");
        }
        if (STATUS_CONFIRMED.equals(status)
                && order.getCreatedAt() != null
                && order.getCreatedAt().plusMinutes(CLIENT_CANCEL_WINDOW_MINUTES).isBefore(LocalDateTime.now())) {
            throw new IllegalStateException(
                    "Le délai d'annulation de 15 minutes est dépassé : cette commande est déjà en cours d'expédition.");
        }
        try {
            StockResponse releaseResponse = productStockGrpcClient.releaseStock(
                    order.getProductId(), order.getQuantity());
            if (releaseResponse != null && releaseResponse.getSuccess()) {
                log.info("Stock restitué pour annulation commande #{} : produit={}, quantité={}, stock={}",
                        order.getId(), order.getProductId(), order.getQuantity(), releaseResponse.getRemainingStock());
            } else {
                log.warn("Restitution du stock non appliquée pour commande #{} (produit={})",
                        order.getId(), order.getProductId());
            }
        } catch (RuntimeException ex) {
            log.warn("Impossible de restituer le stock via gRPC pour la commande #{} : {}",
                    order.getId(), ex.getMessage());
        }
        order.setStatus(STATUS_COMPENSATED);
        return orderRepository.save(order);
    }

    public Order approvePendingOrder(Order order) {
        String status = order.getStatus();
        if (!STATUS_PENDING_PAYMENT_RETRY.equals(status)
                && !STATUS_PENDING.equals(status)
                && !STATUS_STOCK_RESERVED.equals(status)) {
            throw new IllegalStateException("Seules les commandes en attente peuvent être validées.");
        }

        ProcessPaymentResponse paymentResponse;
        try {
            paymentResponse = resilientPaymentGateway.processPayment(
                    String.valueOf(order.getId()),
                    order.getCustomerId(),
                    order.getTotalAmount().doubleValue(),
                    DEFAULT_PAYMENT_METHOD
            );
        } catch (PaymentClientException ex) {
            throw compensateAfterPaymentFailure(order, ex);
        }

        if (paymentResponse == null || STATUS_PENDING_PAYMENT_RETRY.equalsIgnoreCase(paymentResponse.getStatus())) {
            throw new IllegalStateException(
                    "Le service de paiement SOAP est encore indisponible. Redémarrez payment-service avant de valider cette commande.");
        }
        if (!"COMPLETED".equalsIgnoreCase(paymentResponse.getStatus())) {
            throw new IllegalStateException(
                    "Paiement non confirmé par payment-service (statut : " + paymentResponse.getStatus() + ").");
        }

        order.setStatus(STATUS_PAID);
        Order paid = orderRepository.save(order);
        publishOrderPaidSafely(paid);
        paid.setStatus(STATUS_CONFIRMED);
        return orderRepository.save(paid);
    }

    private OrderSagaPaymentException compensateAfterPaymentFailure(Order saved, PaymentClientException paymentEx) {
        log.warn("Échec paiement SOAP pour la commande #{} [faultCode={}]: {} — déclenchement compensation SAGA ReleaseStock(productId={}, quantity={})",
                saved.getId(), paymentEx.getFaultCode(), paymentEx.getMessage(),
                saved.getProductId(), saved.getQuantity());

        boolean compensated = false;
        String compensationDetails;

        try {
            StockResponse releaseResponse = productStockGrpcClient.releaseStock(
                    saved.getProductId(), saved.getQuantity());
            if (releaseResponse != null && releaseResponse.getSuccess()) {
                compensated = true;
                compensationDetails = "Stock restitué pour le produit " + saved.getProductId()
                        + " (quantité libérée : " + saved.getQuantity()
                        + ", stock disponible : " + releaseResponse.getRemainingStock() + ")";
                log.info("Compensation SAGA réussie pour la commande #{} : {}", saved.getId(), compensationDetails);
            } else {
                String refusal = (releaseResponse != null && !releaseResponse.getMessage().isBlank())
                        ? releaseResponse.getMessage()
                        : "réponse vide";
                compensationDetails = "Restitution du stock refusée pour le produit " + saved.getProductId()
                        + " : " + refusal;
                log.error("Compensation SAGA refusée pour la commande #{} : {}", saved.getId(), compensationDetails);
            }
        } catch (RuntimeException releaseEx) {
            compensationDetails = "Erreur gRPC lors de la restitution du stock pour le produit "
                    + saved.getProductId() + " : " + releaseEx.getMessage();
            log.error("Échec technique de la compensation SAGA pour la commande #{}", saved.getId(), releaseEx);
        }

        String finalStatus = compensated ? STATUS_COMPENSATED : STATUS_COMPENSATION_FAILED;
        saved.setStatus(finalStatus);
        orderRepository.save(saved);

        String summary = compensated
                ? paymentEx.getMessage() + " — stock restitué automatiquement (compensation SAGA)."
                : paymentEx.getMessage() + " — échec de la compensation automatique du stock.";

        return new OrderSagaPaymentException(
                summary,
                saved.getId(),
                finalStatus,
                compensated,
                paymentEx.getFaultCode(),
                compensationDetails,
                paymentEx
        );
    }

    private void publishOrderCreatedSafely(Order saved) {
        try {
            orderEventPublisher.publishOrderCreated(OrderCreatedEvent.from(saved));
        } catch (RuntimeException ex) {
            log.warn("Impossible de publier OrderCreatedEvent pour la commande #{} : {}",
                    saved.getId(), ex.getMessage());
        }
    }

    private void publishOrderPaidSafely(Order saved) {
        try {
            orderEventPublisher.publishOrderPaid(OrderPaidEvent.from(saved));
        } catch (RuntimeException ex) {
            log.warn("Impossible de publier OrderPaidEvent pour la commande #{} : {}",
                    saved.getId(), ex.getMessage());
        }
    }
}
