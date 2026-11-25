package com.soa.order.config;

import com.soa.order.client.payment.wsdl.ProcessPaymentRequest;
import com.soa.order.client.payment.wsdl.ProcessPaymentResponse;
import io.micrometer.tracing.Span;
import io.micrometer.tracing.TraceContext;
import io.micrometer.tracing.Tracer;
import io.micrometer.tracing.propagation.Propagator;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.oxm.jaxb.Jaxb2Marshaller;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.ws.client.core.WebServiceTemplate;

import javax.xml.transform.stream.StreamResult;
import javax.xml.transform.stream.StreamSource;
import java.io.StringReader;
import java.io.StringWriter;
import java.net.HttpURLConnection;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Vérifie le câblage {@link Jaxb2Marshaller} + {@link WebServiceTemplate},
 * la compatibilité avec le namespace du contrat payment.xsd, et l'injection W3C traceparent.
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
        WebServiceTemplate template = config.paymentWebServiceTemplate(marshaller, null, null);

        assertEquals(PAYMENT_URL, template.getDefaultUri());
        assertSame(marshaller, template.getMarshaller());
        assertSame(marshaller, template.getUnmarshaller());
        assertInstanceOf(PaymentSoapConfig.TracingHttpUrlConnectionMessageSender.class,
                template.getMessageSenders()[0]);
    }

    @Test
    @SuppressWarnings("unchecked")
    void tracingMessageSender_shouldInjectW3CTraceparentHeaderOnOutboundSoapConnection() throws Exception {
        Tracer tracer = mock(Tracer.class);
        Propagator propagator = mock(Propagator.class);
        Span span = mock(Span.class);
        TraceContext traceContext = mock(TraceContext.class);
        ObjectProvider<Tracer> tracerProvider = mock(ObjectProvider.class);
        ObjectProvider<Propagator> propagatorProvider = mock(ObjectProvider.class);
        HttpURLConnection connection = mock(HttpURLConnection.class);

        when(tracerProvider.getIfAvailable()).thenReturn(tracer);
        when(propagatorProvider.getIfAvailable()).thenReturn(propagator);
        when(tracer.currentSpan()).thenReturn(span);
        when(span.context()).thenReturn(traceContext);

        String expectedTraceparent = "00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01";
        doAnswer(invocation -> {
            HttpURLConnection carrier = invocation.getArgument(1);
            Propagator.Setter<HttpURLConnection> setter = invocation.getArgument(2);
            setter.set(carrier, "traceparent", expectedTraceparent);
            return null;
        }).when(propagator).inject(eq(traceContext), eq(connection), any());

        PaymentSoapConfig.TracingHttpUrlConnectionMessageSender sender =
                new PaymentSoapConfig.TracingHttpUrlConnectionMessageSender(tracerProvider, propagatorProvider);

        sender.prepareConnection(connection);

        verify(propagator).inject(eq(traceContext), eq(connection), any());
        verify(connection).setRequestProperty("traceparent", expectedTraceparent);
    }

    @Test
    @SuppressWarnings("unchecked")
    void tracingMessageSender_shouldBeNoOpWhenNoActiveSpan() throws Exception {
        Tracer tracer = mock(Tracer.class);
        Propagator propagator = mock(Propagator.class);
        ObjectProvider<Tracer> tracerProvider = mock(ObjectProvider.class);
        ObjectProvider<Propagator> propagatorProvider = mock(ObjectProvider.class);
        HttpURLConnection connection = mock(HttpURLConnection.class);

        when(tracerProvider.getIfAvailable()).thenReturn(tracer);
        when(propagatorProvider.getIfAvailable()).thenReturn(propagator);
        when(tracer.currentSpan()).thenReturn(null);

        PaymentSoapConfig.TracingHttpUrlConnectionMessageSender sender =
                new PaymentSoapConfig.TracingHttpUrlConnectionMessageSender(tracerProvider, propagatorProvider);

        sender.prepareConnection(connection);

        verify(propagator, never()).inject(any(), any(), any());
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
