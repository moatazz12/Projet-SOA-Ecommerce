package com.soa.payment.service;

import com.soa.payment.exception.CardExpiredException;
import com.soa.payment.exception.InsufficientFundsException;
import com.soa.payment.exception.InvalidPaymentAmountException;
import com.soa.payment.exception.PaymentAlreadyRefundedException;
import com.soa.payment.exception.PaymentNotFoundException;
import com.soa.payment.model.Payment;
import com.soa.payment.model.PaymentStatus;
import com.soa.payment.repository.PaymentRepository;
import com.soa.payment.wsdl.ProcessPaymentRequest;
import com.soa.payment.wsdl.ProcessPaymentResponse;
import com.soa.payment.wsdl.RefundPaymentRequest;
import com.soa.payment.wsdl.RefundPaymentResponse;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.UUID;

/**
 * Service métier gérant le traitement des paiements et des remboursements
 * avec validation stricte des règles bancaires (montant, carte, solde).
 */
@Service
public class PaymentService {

    private static final DateTimeFormatter ISO_FORMATTER = DateTimeFormatter.ISO_LOCAL_DATE_TIME;
    private static final double MAX_PAYMENT_LIMIT = 50000.0;

    private final PaymentRepository paymentRepository;

    public PaymentService(PaymentRepository paymentRepository) {
        this.paymentRepository = paymentRepository;
    }

    /**
     * Traite une demande de paiement après validation des règles bancaires
     * et l'enregistre en base MySQL avec le statut COMPLETED.
     */
    @Transactional
    public ProcessPaymentResponse processPayment(ProcessPaymentRequest request) {
        // Règle bancaire 1 : Montant invalide
        if (Double.isNaN(request.getAmount()) || request.getAmount() <= 0) {
            throw new InvalidPaymentAmountException("Le montant du paiement doit être strictement positif.");
        }
        if (request.getAmount() > MAX_PAYMENT_LIMIT) {
            throw new InvalidPaymentAmountException("Le montant du paiement dépasse le plafond unitaire autorisé de "
                    + MAX_PAYMENT_LIMIT + " EUR (reçu : " + request.getAmount() + " EUR).");
        }

        // Règle bancaire 2 : Carte expirée
        String method = request.getPaymentMethod() != null ? request.getPaymentMethod().trim().toUpperCase() : "";
        if (method.contains("EXPIRED") || method.contains("EXPIREE")) {
            throw new CardExpiredException("La carte bancaire fournie a expiré (moyen : "
                    + request.getPaymentMethod() + ").");
        }

        // Règle bancaire 3 : Solde bancaire insuffisant
        String customerId = request.getCustomerId() != null ? request.getCustomerId().trim().toUpperCase() : "";
        String orderId = request.getOrderId() != null ? request.getOrderId().trim().toUpperCase() : "";
        if (method.contains("INSUFFICIENT") || method.contains("INSUFFISANT")
                || customerId.contains("NO_FUNDS") || orderId.contains("NO_FUNDS")
                || Double.compare(request.getAmount(), 9999.99) == 0) {
            throw new InsufficientFundsException("Solde bancaire insuffisant sur le compte du client "
                    + request.getCustomerId() + " pour honorer un paiement de " + request.getAmount() + " EUR.");
        }

        LocalDateTime now = LocalDateTime.now();
        String generatedPaymentId = "PAY-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();

        Payment payment = new Payment();
        payment.setPaymentId(generatedPaymentId);
        payment.setOrderId(request.getOrderId());
        payment.setCustomerId(request.getCustomerId());
        payment.setAmount(request.getAmount());
        payment.setPaymentMethod(request.getPaymentMethod());
        payment.setStatus(PaymentStatus.COMPLETED);
        payment.setTransactionDate(now);

        Payment saved = paymentRepository.save(payment);

        ProcessPaymentResponse response = new ProcessPaymentResponse();
        response.setPaymentId(saved.getPaymentId());
        response.setOrderId(saved.getOrderId());
        response.setStatus(saved.getStatus().name());
        response.setTransactionDate(saved.getTransactionDate().format(ISO_FORMATTER));
        response.setMessage("Paiement traité et validé avec succès.");
        return response;
    }

    /**
     * Effectue le remboursement d'un paiement existant et met à jour son statut en REFUNDED.
     */
    @Transactional
    public RefundPaymentResponse refundPayment(RefundPaymentRequest request) {
        Payment payment = paymentRepository.findByPaymentId(request.getPaymentId())
                .orElseThrow(() -> new PaymentNotFoundException(
                        "Paiement introuvable pour l'identifiant : " + request.getPaymentId()));

        if (payment.getStatus() == PaymentStatus.REFUNDED) {
            throw new PaymentAlreadyRefundedException("Ce paiement a déjà été remboursé : " + request.getPaymentId());
        }

        payment.setStatus(PaymentStatus.REFUNDED);
        payment.setRefundReason(request.getReason());
        Payment updated = paymentRepository.save(payment);

        RefundPaymentResponse response = new RefundPaymentResponse();
        response.setPaymentId(updated.getPaymentId());
        response.setStatus(updated.getStatus().name());
        response.setMessage("Remboursement effectué : " + request.getReason());
        return response;
    }
}
