package com.soa.payment.service;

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
 * Service métier gérant le traitement des paiements et des remboursements.
 */
@Service
public class PaymentService {

    private static final DateTimeFormatter ISO_FORMATTER = DateTimeFormatter.ISO_LOCAL_DATE_TIME;

    private final PaymentRepository paymentRepository;

    public PaymentService(PaymentRepository paymentRepository) {
        this.paymentRepository = paymentRepository;
    }

    /**
     * Traite une demande de paiement et l'enregistre en base MySQL avec le statut COMPLETED.
     */
    @Transactional
    public ProcessPaymentResponse processPayment(ProcessPaymentRequest request) {
        if (request.getAmount() <= 0) {
            throw new IllegalArgumentException("Le montant du paiement doit être strictement positif.");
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
                .orElseThrow(() -> new IllegalArgumentException(
                        "Paiement introuvable pour l'identifiant : " + request.getPaymentId()));

        if (payment.getStatus() == PaymentStatus.REFUNDED) {
            throw new IllegalStateException("Ce paiement a déjà été remboursé : " + request.getPaymentId());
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

