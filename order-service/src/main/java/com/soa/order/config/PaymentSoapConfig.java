package com.soa.order.config;

import com.soa.order.client.payment.wsdl.ProcessPaymentFault;
import com.soa.order.client.payment.wsdl.ProcessPaymentRequest;
import com.soa.order.client.payment.wsdl.ProcessPaymentResponse;
import com.soa.order.client.payment.wsdl.RefundPaymentFault;
import com.soa.order.client.payment.wsdl.RefundPaymentRequest;
import com.soa.order.client.payment.wsdl.RefundPaymentResponse;
import io.micrometer.tracing.Span;
import io.micrometer.tracing.Tracer;
import io.micrometer.tracing.propagation.Propagator;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.oxm.jaxb.Jaxb2Marshaller;
import org.springframework.ws.client.core.WebServiceTemplate;
import org.springframework.ws.transport.http.HttpUrlConnectionMessageSender;

import java.io.IOException;
import java.net.HttpURLConnection;
import java.time.Duration;

/**
 * Configuration Spring Web Services pour l'interopérabilité SOAP avec payment-service.
 */
@Configuration
public class PaymentSoapConfig {

    @Value("${payment.service.url:${PAYMENT_SERVICE_URL:http://localhost:8082/ws}}")
    private String paymentServiceUrl;

    @Bean
    public Jaxb2Marshaller paymentMarshaller() {
        Jaxb2Marshaller marshaller = new Jaxb2Marshaller();
        marshaller.setClassesToBeBound(
                ProcessPaymentRequest.class,
                ProcessPaymentResponse.class,
                ProcessPaymentFault.class,
                RefundPaymentRequest.class,
                RefundPaymentResponse.class,
                RefundPaymentFault.class
        );
        return marshaller;
    }

    @Bean
    public WebServiceTemplate paymentWebServiceTemplate(Jaxb2Marshaller paymentMarshaller,
                                                        ObjectProvider<Tracer> tracerProvider,
                                                        ObjectProvider<Propagator> propagatorProvider) {
        WebServiceTemplate webServiceTemplate = new WebServiceTemplate();
        webServiceTemplate.setMarshaller(paymentMarshaller);
        webServiceTemplate.setUnmarshaller(paymentMarshaller);
        webServiceTemplate.setDefaultUri(paymentServiceUrl);

        // Configuration robuste des timeouts HTTP (Connexion: 5s, Lecture: 10s) + propagation W3C traceparent
        HttpUrlConnectionMessageSender messageSender =
                new TracingHttpUrlConnectionMessageSender(tracerProvider, propagatorProvider);
        messageSender.setConnectionTimeout(Duration.ofSeconds(5));
        messageSender.setReadTimeout(Duration.ofSeconds(10));
        webServiceTemplate.setMessageSender(messageSender);

        return webServiceTemplate;
    }

    /**
     * Sous-classe de {@link HttpUrlConnectionMessageSender} injectant les en-têtes W3C
     * ({@code traceparent}, {@code tracestate}) dans chaque requête SOAP sortante vers payment-service.
     */
    static class TracingHttpUrlConnectionMessageSender extends HttpUrlConnectionMessageSender {

        private final ObjectProvider<Tracer> tracerProvider;
        private final ObjectProvider<Propagator> propagatorProvider;

        TracingHttpUrlConnectionMessageSender(ObjectProvider<Tracer> tracerProvider,
                                              ObjectProvider<Propagator> propagatorProvider) {
            this.tracerProvider = tracerProvider;
            this.propagatorProvider = propagatorProvider;
        }

        @Override
        protected void prepareConnection(HttpURLConnection connection) throws IOException {
            super.prepareConnection(connection);
            Tracer tracer = tracerProvider != null ? tracerProvider.getIfAvailable() : null;
            Propagator propagator = propagatorProvider != null ? propagatorProvider.getIfAvailable() : null;
            if (tracer != null && propagator != null) {
                Span currentSpan = tracer.currentSpan();
                if (currentSpan != null) {
                    propagator.inject(currentSpan.context(), connection, HttpURLConnection::setRequestProperty);
                }
            }
        }
    }
}
