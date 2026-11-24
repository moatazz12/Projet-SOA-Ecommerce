package com.soa.payment;

import com.soa.payment.model.Payment;
import com.soa.payment.model.PaymentStatus;
import com.soa.payment.repository.PaymentRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.ApplicationContext;
import org.springframework.ws.test.server.MockWebServiceClient;
import org.springframework.xml.transform.StringSource;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.ws.test.server.RequestCreators.withPayload;
import static org.springframework.ws.test.server.ResponseMatchers.clientOrSenderFault;
import static org.springframework.ws.test.server.ResponseMatchers.noFault;
import static org.springframework.ws.test.server.ResponseMatchers.xpath;

@SpringBootTest(
        classes = PaymentServiceApplication.class,
        properties = {
                "spring.datasource.url=jdbc:h2:mem:payment-integration;MODE=MySQL;DB_CLOSE_DELAY=-1",
                "spring.datasource.driver-class-name=org.h2.Driver",
                "spring.datasource.username=sa",
                "spring.datasource.password=",
                "spring.jpa.hibernate.ddl-auto=create-drop",
                "spring.jpa.database-platform=org.hibernate.dialect.H2Dialect",
                "spring.jpa.properties.hibernate.dialect=org.hibernate.dialect.H2Dialect"
        })
class PaymentSoapIntegrationTest {

    private static final String NAMESPACE = "http://soa.com/payment";

    @Autowired
    private ApplicationContext applicationContext;

    @Autowired
    private PaymentRepository paymentRepository;

    private MockWebServiceClient soapClient;

    @BeforeEach
    void setUp() {
        paymentRepository.deleteAll();
        soapClient = MockWebServiceClient.createClient(applicationContext);
    }

    @Test
    void processesPaymentAndRefundThroughSoapXml() {
        String orderId = "order-integration-1";
        soapClient.sendRequest(withPayload(new StringSource("""
                        <pay:processPaymentRequest xmlns:pay="%s">
                            <pay:orderId>%s</pay:orderId>
                            <pay:customerId>customer-integration</pay:customerId>
                            <pay:amount>75.00</pay:amount>
                            <pay:paymentMethod>CARD</pay:paymentMethod>
                        </pay:processPaymentRequest>
                        """.formatted(NAMESPACE, orderId))))
                .andExpect(noFault())
                .andExpect(xpath("//*[local-name()='status']").evaluatesTo("COMPLETED"))
                .andExpect(xpath("//*[local-name()='orderId']").evaluatesTo(orderId));

        Payment payment = paymentRepository.findByOrderId(orderId).stream()
                .findFirst()
                .orElseThrow();
        assertEquals(PaymentStatus.COMPLETED, payment.getStatus());

        soapClient.sendRequest(withPayload(new StringSource("""
                        <pay:refundPaymentRequest xmlns:pay="%s">
                            <pay:paymentId>%s</pay:paymentId>
                            <pay:reason>Integration test refund</pay:reason>
                        </pay:refundPaymentRequest>
                        """.formatted(NAMESPACE, payment.getPaymentId()))))
                .andExpect(noFault())
                .andExpect(xpath("//*[local-name()='status']").evaluatesTo("REFUNDED"))
                .andExpect(xpath("//*[local-name()='paymentId']").evaluatesTo(payment.getPaymentId()));

        assertEquals(PaymentStatus.REFUNDED,
                paymentRepository.findByPaymentId(payment.getPaymentId()).orElseThrow().getStatus());
    }

    @Test
    void returnsTypedSoapFaultsForExpiredCardAndInsufficientFunds() {
        soapClient.sendRequest(withPayload(new StringSource("""
                        <pay:processPaymentRequest xmlns:pay="%s">
                            <pay:orderId>order-expired-card</pay:orderId>
                            <pay:customerId>customer-integration</pay:customerId>
                            <pay:amount>75.00</pay:amount>
                            <pay:paymentMethod>CARD_EXPIRED</pay:paymentMethod>
                        </pay:processPaymentRequest>
                        """.formatted(NAMESPACE))))
                .andExpect(clientOrSenderFault())
                .andExpect(xpath("//*[local-name()='errorCode']").evaluatesTo("CARD_EXPIRED"));

        soapClient.sendRequest(withPayload(new StringSource("""
                        <pay:processPaymentRequest xmlns:pay="%s">
                            <pay:orderId>order-insufficient-funds</pay:orderId>
                            <pay:customerId>customer-integration</pay:customerId>
                            <pay:amount>75.00</pay:amount>
                            <pay:paymentMethod>INSUFFICIENT_FUNDS</pay:paymentMethod>
                        </pay:processPaymentRequest>
                        """.formatted(NAMESPACE))))
                .andExpect(clientOrSenderFault())
                .andExpect(xpath("//*[local-name()='errorCode']").evaluatesTo("INSUFFICIENT_FUNDS"));

        assertEquals(0, paymentRepository.count());
    }
}
