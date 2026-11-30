package com.soa.payment.config;

import org.springframework.boot.web.servlet.ServletRegistrationBean;
import org.springframework.context.ApplicationContext;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.io.ClassPathResource;
import org.springframework.ws.config.annotation.EnableWs;
import org.springframework.ws.transport.http.MessageDispatcherServlet;
import org.springframework.ws.wsdl.wsdl11.DefaultWsdl11Definition;
import org.springframework.xml.xsd.SimpleXsdSchema;
import org.springframework.xml.xsd.XsdSchema;

/**
 * Configuration Spring Web Services exposant le servlet SOAP (/ws/*)
 * et générant automatiquement le contrat WSDL 1.1 (/ws/payment.wsdl) depuis payment.xsd.
 */
@EnableWs
@Configuration
public class WebServiceConfig {

    public static final String NAMESPACE_URI = "http://soa.com/payment";

    @Bean
    public ServletRegistrationBean<MessageDispatcherServlet> messageDispatcherServlet(
            ApplicationContext applicationContext) {
        MessageDispatcherServlet servlet = new MessageDispatcherServlet();
        servlet.setApplicationContext(applicationContext);
        servlet.setTransformWsdlLocations(true);
        return new ServletRegistrationBean<>(servlet, "/ws/*");
    }

    /**
     * Le nom du bean ("payment") détermine l'URL du WSDL : /ws/payment.wsdl.
     */
    @Bean(name = "payment")
    public DefaultWsdl11Definition defaultWsdl11Definition(XsdSchema paymentSchema) {
        DefaultWsdl11Definition wsdl11Definition = new DefaultWsdl11Definition();
        wsdl11Definition.setPortTypeName("PaymentPort");
        wsdl11Definition.setLocationUri("/ws");
        wsdl11Definition.setTargetNamespace(NAMESPACE_URI);
        wsdl11Definition.setSchema(paymentSchema);
        return wsdl11Definition;
    }

    @Bean
    public XsdSchema paymentSchema() {
        return new SimpleXsdSchema(new ClassPathResource("xsd/payment.xsd"));
    }

    /**
     * Résolveur prioritaire qui peuple le {@code <detail>} typé déclaré dans {@code payment.xsd}
     * ({@code processPaymentFault} / {@code refundPaymentFault}) tout en conservant {@code @SoapFault}.
     */
    @Bean
    public PaymentSoapFaultExceptionResolver paymentSoapFaultExceptionResolver() {
        return new PaymentSoapFaultExceptionResolver();
    }
}

