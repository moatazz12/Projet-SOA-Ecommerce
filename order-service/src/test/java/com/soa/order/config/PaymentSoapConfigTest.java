package com.soa.order.config;

import com.soa.order.client.payment.wsdl.ProcessPaymentRequest;
import com.soa.order.client.payment.wsdl.ProcessPaymentResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.oxm.jaxb.Jaxb2Marshaller;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.ws.client.core.WebServiceTemplate;

import javax.xml.transform.stream.StreamResult;
import javax.xml.transform.stream.StreamSource;
import java.io.StringReader;
import java.io.StringWriter;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * Vérifie le câblage {@link Jaxb2Marshaller} + {@link WebServiceTemplate}
 * et la compatibilité avec le namespace du contrat payment.xsd.
 */
class PaymentSoapConfigTest {

    private static final String PAYMENT_NAMESPACE = "http://soa.com/payment";
    private static final String PAYMENT_URL = "http://payment-service:8082/ws";

    private PaymentSoapConfig config;
    private Jaxb2Marshaller marshaller;

    @BeforeEach
    void setUp() throws Exception {
        config = new PaymentSoapConfig();
        ReflectionTestUtils.setField(config, "paymentServiceUrl", PAYMENT_URL);
        marshaller = config.paymentMarshaller();
        marshaller.afterPropertiesSet();
    }

    @Test
    void webServiceTemplate_shouldTargetConfiguredUrlAndUseJaxbMarshaller() {
        WebServiceTemplate template = config.paymentWebServiceTemplate(marshaller);

        assertEquals(PAYMENT_URL, template.getDefaultUri());
        assertSame(marshaller, template.getMarshaller());
        assertSame(marshaller, template.getUnmarshaller());
    }

    @Test
    void marshaller_shouldSerializeRequestInPaymentNamespace() throws Exception {
        ProcessPaymentRequest request = new ProcessPaymentRequest();
        request.setOrderId("ORD-1");
        request.setCustomerId("CUST-1");
        request.setAmount(120.0);
        request.setPaymentMethod("CARD");

        StringWriter xml = new StringWriter();
        marshaller.marshal(request, new StreamResult(xml));

        String payload = xml.toString();
        assertTrue(payload.contains("processPaymentRequest"), payload);
        assertTrue(payload.contains(PAYMENT_NAMESPACE), payload);
        assertTrue(payload.contains("ORD-1"), payload);
        assertTrue(payload.contains("120.0"), payload);
    }

    @Test
    void marshaller_shouldDeserializeResponseSentByPaymentService() throws Exception {
        String xml = "<processPaymentResponse xmlns=\"" + PAYMENT_NAMESPACE + "\">"
                + "<paymentId>PAY-ABCD1234</paymentId>"
                + "<orderId>ORD-1</orderId>"
                + "<status>COMPLETED</status>"
                + "<transactionDate>2026-11-24T10:15:30</transactionDate>"
                + "<message>Paiement traité et validé avec succès.</message>"
                + "</processPaymentResponse>";

        Object result = marshaller.unmarshal(new StreamSource(new StringReader(xml)));

        ProcessPaymentResponse response = (ProcessPaymentResponse) result;
        assertEquals("PAY-ABCD1234", response.getPaymentId());
        assertEquals("ORD-1", response.getOrderId());
        assertEquals("COMPLETED", response.getStatus());
        assertEquals("2026-11-24T10:15:30", response.getTransactionDate());
    }
}
