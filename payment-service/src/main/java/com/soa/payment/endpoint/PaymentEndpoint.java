package com.soa.payment.endpoint;

import com.soa.payment.config.WebServiceConfig;
import com.soa.payment.service.PaymentService;
import com.soa.payment.wsdl.ProcessPaymentRequest;
import com.soa.payment.wsdl.ProcessPaymentResponse;
import com.soa.payment.wsdl.RefundPaymentRequest;
import com.soa.payment.wsdl.RefundPaymentResponse;
import org.springframework.ws.server.endpoint.annotation.Endpoint;
import org.springframework.ws.server.endpoint.annotation.PayloadRoot;
import org.springframework.ws.server.endpoint.annotation.RequestPayload;
import org.springframework.ws.server.endpoint.annotation.ResponsePayload;

/**
 * Endpoint SOAP Contract-First interceptant les requêtes XML du domaine paiement.
 */
@Endpoint
public class PaymentEndpoint {

    private final PaymentService paymentService;

    public PaymentEndpoint(PaymentService paymentService) {
        this.paymentService = paymentService;
    }

    @PayloadRoot(namespace = WebServiceConfig.NAMESPACE_URI, localPart = "processPaymentRequest")
    @ResponsePayload
    public ProcessPaymentResponse processPayment(@RequestPayload ProcessPaymentRequest request) {
        return paymentService.processPayment(request);
    }

    @PayloadRoot(namespace = WebServiceConfig.NAMESPACE_URI, localPart = "refundPaymentRequest")
    @ResponsePayload
    public RefundPaymentResponse refundPayment(@RequestPayload RefundPaymentRequest request) {
        return paymentService.refundPayment(request);
    }
}

