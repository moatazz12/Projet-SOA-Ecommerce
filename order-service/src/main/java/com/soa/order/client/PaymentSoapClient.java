package com.soa.order.client;

import com.soa.order.client.payment.exception.PaymentAlreadyRefundedException;
import com.soa.order.client.payment.exception.PaymentCardExpiredException;
import com.soa.order.client.payment.exception.PaymentClientException;
import com.soa.order.client.payment.exception.PaymentGeneralBankingException;
import com.soa.order.client.payment.exception.PaymentInsufficientFundsException;
import com.soa.order.client.payment.exception.PaymentIntegrationException;
import com.soa.order.client.payment.exception.PaymentInvalidAmountException;
import com.soa.order.client.payment.exception.PaymentNotFoundException;
import com.soa.order.client.payment.wsdl.ProcessPaymentFault;
import com.soa.order.client.payment.wsdl.ProcessPaymentRequest;
import com.soa.order.client.payment.wsdl.ProcessPaymentResponse;
import com.soa.order.client.payment.wsdl.RefundPaymentFault;
import com.soa.order.client.payment.wsdl.RefundPaymentRequest;
import com.soa.order.client.payment.wsdl.RefundPaymentResponse;
import jakarta.xml.bind.JAXBContext;
import jakarta.xml.bind.JAXBElement;
import jakarta.xml.bind.JAXBException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.stereotype.Component;
import org.springframework.ws.WebServiceException;
import org.springframework.ws.client.core.WebServiceTemplate;
import org.springframework.ws.soap.SoapFault;
import org.springframework.ws.soap.SoapFaultDetail;
import org.springframework.ws.soap.SoapFaultDetailElement;
import org.springframework.ws.soap.client.SoapFaultClientException;

import java.util.Iterator;

/**
 * Client SOAP synchrone exploitant {@link WebServiceTemplate} pour invoquer payment-service
 * et traduisant les SOAP Faults bancaires en exceptions métier explicites.
 */
@Component
public class PaymentSoapClient {

    private static final Logger log = LoggerFactory.getLogger(PaymentSoapClient.class);

    private final WebServiceTemplate webServiceTemplate;
    private final JAXBContext faultJaxbContext;

    public PaymentSoapClient(@Qualifier("paymentWebServiceTemplate") WebServiceTemplate webServiceTemplate) {
        this.webServiceTemplate = webServiceTemplate;
        try {
            this.faultJaxbContext = JAXBContext.newInstance(ProcessPaymentFault.class, RefundPaymentFault.class);
        } catch (JAXBException ex) {
            throw new IllegalStateException("Impossible d'initialiser le contexte JAXB des SOAP Faults", ex);
        }
    }

    /**
     * Soumet une requête de paiement SOAP et retourne la réponse JAXB en cas de succès.
     *
     * @param request Requête JAXB processPaymentRequest
     * @return Réponse JAXB processPaymentResponse
     * @throws PaymentClientException en cas de SOAP Fault bancaire ou d'échec réseau
     */
    public ProcessPaymentResponse processPayment(ProcessPaymentRequest request) {
        log.info("Envoi requête SOAP processPayment - orderId: {}, customerId: {}, amount: {}, method: {}",
                request.getOrderId(), request.getCustomerId(), request.getAmount(), request.getPaymentMethod());
        try {
            ProcessPaymentResponse response = (ProcessPaymentResponse) webServiceTemplate.marshalSendAndReceive(request);
            log.info("Paiement SOAP accepté avec succès - paymentId: {}, status: {}",
                    response.getPaymentId(), response.getStatus());
            return response;
        } catch (SoapFaultClientException ex) {
            throw translateSoapFault(ex);
        } catch (WebServiceException ex) {
            log.error("Erreur technique de communication SOAP avec payment-service: {}", ex.getMessage());
            throw new PaymentIntegrationException("Échec de communication avec le service de paiement : " + ex.getMessage(), ex);
        }
    }

    /**
     * Surcharge conviviale pour soumettre un paiement à partir des champs métiers élémentaires.
     */
    public ProcessPaymentResponse processPayment(String orderId, String customerId, double amount, String paymentMethod) {
        ProcessPaymentRequest request = new ProcessPaymentRequest();
        request.setOrderId(orderId);
        request.setCustomerId(customerId);
        request.setAmount(amount);
        request.setPaymentMethod(paymentMethod);
        return processPayment(request);
    }

    /**
     * Soumet une requête de remboursement SOAP et retourne la réponse JAXB en cas de succès.
     *
     * @param request Requête JAXB refundPaymentRequest
     * @return Réponse JAXB refundPaymentResponse
     * @throws PaymentClientException en cas de SOAP Fault bancaire ou d'échec réseau
     */
    public RefundPaymentResponse refundPayment(RefundPaymentRequest request) {
        log.info("Envoi requête SOAP refundPayment - paymentId: {}, reason: {}",
                request.getPaymentId(), request.getReason());
        try {
            RefundPaymentResponse response = (RefundPaymentResponse) webServiceTemplate.marshalSendAndReceive(request);
            log.info("Remboursement SOAP validé avec succès - paymentId: {}, status: {}",
                    response.getPaymentId(), response.getStatus());
            return response;
        } catch (SoapFaultClientException ex) {
            throw translateSoapFault(ex);
        } catch (WebServiceException ex) {
            log.error("Erreur technique de communication SOAP lors du remboursement: {}", ex.getMessage());
            throw new PaymentIntegrationException("Échec de communication avec le service de paiement : " + ex.getMessage(), ex);
        }
    }

    /**
     * Surcharge conviviale pour soumettre un remboursement à partir de l'identifiant et du motif.
     */
    public RefundPaymentResponse refundPayment(String paymentId, String reason) {
        RefundPaymentRequest request = new RefundPaymentRequest();
        request.setPaymentId(paymentId);
        request.setReason(reason);
        return refundPayment(request);
    }

    /**
     * Intercepte la SOAP Fault XML retournée par payment-service et la convertit en exception métier explicite.
     */
    private PaymentClientException translateSoapFault(SoapFaultClientException ex) {
        String faultString = "";
        String faultCode = "";

        SoapFault soapFault = ex.getSoapFault();
        if (soapFault != null) {
            faultString = soapFault.getFaultStringOrReason();
            if (soapFault.getFaultCode() != null) {
                faultCode = soapFault.getFaultCode().toString();
            }
        }
        if (faultString == null || faultString.isBlank()) {
            faultString = ex.getMessage();
        }

        PaymentClientException typedException = translateFromFaultDetail(soapFault, faultString, faultCode, ex);
        if (typedException != null) {
            return typedException;
        }

        String normalized = faultString.toLowerCase();
        log.warn("SOAP Fault bancaire interceptée [code: {}]: {}", faultCode, faultString);

        if (normalized.contains("expire") || normalized.contains("carte bancaire")) {
            return new PaymentCardExpiredException(faultString, faultCode, ex);
        }
        if (normalized.contains("insuffisant") || normalized.contains("insufficient") || normalized.contains("solde")) {
            return new PaymentInsufficientFundsException(faultString, faultCode, ex);
        }
        if (normalized.contains("montant") || normalized.contains("positif") || normalized.contains("plafond") || normalized.contains("amount")) {
            return new PaymentInvalidAmountException(faultString, faultCode, ex);
        }
        if (normalized.contains("introuvable") || normalized.contains("not found")) {
            return new PaymentNotFoundException(faultString, faultCode, ex);
        }
        if (normalized.contains("déjà remboursé") || normalized.contains("deja rembourse") || normalized.contains("already refunded")) {
            return new PaymentAlreadyRefundedException(faultString, faultCode, ex);
        }

        return new PaymentGeneralBankingException(faultString, faultCode, ex);
    }

    /**
     * Tente de lire l'élément typé {@code <detail>} ({@code processPaymentFault} ou
     * {@code refundPaymentFault}) défini dans {@code payment.xsd} afin de traduire le
     * {@code errorCode} exact sans dépendre uniquement du texte libre {@code faultstring}.
     */
    private PaymentClientException translateFromFaultDetail(
            SoapFault soapFault, String faultString, String faultCode, SoapFaultClientException ex) {
        if (soapFault == null) {
            return null;
        }
        SoapFaultDetail detail = soapFault.getFaultDetail();
        if (detail == null) {
            return null;
        }

        Iterator<SoapFaultDetailElement> entries = detail.getDetailEntries();
        while (entries.hasNext()) {
            SoapFaultDetailElement entry = entries.next();
            Object payload = unmarshalFaultDetail(entry);
            if (payload instanceof ProcessPaymentFault pf && pf.getErrorCode() != null) {
                log.warn("SOAP Fault typée processPaymentFault interceptée [errorCode: {}, faultCode: {}]: {}",
                        pf.getErrorCode(), faultCode, faultString);
                return switch (pf.getErrorCode()) {
                    case CARD_EXPIRED -> new PaymentCardExpiredException(faultString, faultCode, ex);
                    case INSUFFICIENT_FUNDS -> new PaymentInsufficientFundsException(faultString, faultCode, ex);
                    case INVALID_PAYMENT_AMOUNT -> new PaymentInvalidAmountException(faultString, faultCode, ex);
                };
            }
            if (payload instanceof RefundPaymentFault rf && rf.getErrorCode() != null) {
                log.warn("SOAP Fault typée refundPaymentFault interceptée [errorCode: {}, faultCode: {}]: {}",
                        rf.getErrorCode(), faultCode, faultString);
                return switch (rf.getErrorCode()) {
                    case PAYMENT_NOT_FOUND -> new PaymentNotFoundException(faultString, faultCode, ex);
                    case PAYMENT_ALREADY_REFUNDED -> new PaymentAlreadyRefundedException(faultString, faultCode, ex);
                };
            }
        }
        return null;
    }

    private Object unmarshalFaultDetail(SoapFaultDetailElement entry) {
        try {
            Object raw = faultJaxbContext.createUnmarshaller().unmarshal(entry.getSource());
            return raw instanceof JAXBElement<?> element ? element.getValue() : raw;
        } catch (JAXBException jaxbEx) {
            log.debug("Détail SOAP Fault non reconnu comme fault typée payment.xsd : {}", jaxbEx.getMessage());
            return null;
        }
    }
}
