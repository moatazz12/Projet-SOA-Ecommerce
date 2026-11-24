package com.soa.payment;

import com.soa.payment.config.WebServiceConfig;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.ws.wsdl.wsdl11.DefaultWsdl11Definition;
import org.springframework.xml.xsd.SimpleXsdSchema;
import org.w3c.dom.Document;
import org.w3c.dom.Element;
import org.w3c.dom.Node;
import org.w3c.dom.NodeList;

import javax.xml.transform.OutputKeys;
import javax.xml.transform.Transformer;
import javax.xml.transform.TransformerFactory;
import javax.xml.transform.dom.DOMResult;
import javax.xml.transform.stream.StreamResult;
import java.io.StringWriter;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.HashSet;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * Vérifie que le contrat WSDL 1.1 généré automatiquement depuis {@code payment.xsd}
 * expose bien les SOAP Faults typées ({@code processPaymentFault} et {@code refundPaymentFault})
 * dans les sections {@code <wsdl:types>}, {@code <wsdl:message>}, {@code <wsdl:portType>}
 * et {@code <wsdl:binding>}, et reste synchronisé avec le client {@code order-service}.
 */
class PaymentWsdlContractTest {

    private static final String WSDL_NS = "http://schemas.xmlsoap.org/wsdl/";
    private static final String SOAP_NS = "http://schemas.xmlsoap.org/wsdl/soap/";
    private static final String XSD_NS = "http://www.w3.org/2001/XMLSchema";

    private static Document wsdlDocument;
    private static String wsdlXml;

    @BeforeAll
    static void generateWsdl() throws Exception {
        WebServiceConfig config = new WebServiceConfig();
        SimpleXsdSchema schema = (SimpleXsdSchema) config.paymentSchema();
        schema.afterPropertiesSet();

        DefaultWsdl11Definition definition = config.defaultWsdl11Definition(schema);
        definition.afterPropertiesSet();

        Transformer transformer = TransformerFactory.newInstance().newTransformer();
        DOMResult domResult = new DOMResult();
        transformer.transform(definition.getSource(), domResult);
        wsdlDocument = (Document) domResult.getNode();

        StringWriter writer = new StringWriter();
        transformer.setOutputProperty(OutputKeys.INDENT, "yes");
        transformer.transform(definition.getSource(), new StreamResult(writer));
        wsdlXml = writer.toString();
    }

    @Test
    void wsdl_shouldDeclareTypedFaultErrorCodeEnumerationsInTypes() {
        Set<String> processCodes = extractEnumerationValues("ProcessPaymentErrorCode");
        assertEquals(Set.of("INVALID_PAYMENT_AMOUNT", "CARD_EXPIRED", "INSUFFICIENT_FUNDS"), processCodes);

        Set<String> refundCodes = extractEnumerationValues("RefundPaymentErrorCode");
        assertEquals(Set.of("PAYMENT_NOT_FOUND", "PAYMENT_ALREADY_REFUNDED"), refundCodes);
    }

    @Test
    void wsdl_shouldDeclareFaultMessagesForBothOperations() {
        Set<String> messageNames = new HashSet<>();
        NodeList messages = wsdlDocument.getElementsByTagNameNS(WSDL_NS, "message");
        for (int i = 0; i < messages.getLength(); i++) {
            Element message = (Element) messages.item(i);
            messageNames.add(message.getAttribute("name"));
        }

        assertTrue(messageNames.contains("processPaymentFault"), "Message processPaymentFault manquant dans :\n" + wsdlXml);
        assertTrue(messageNames.contains("refundPaymentFault"), "Message refundPaymentFault manquant dans :\n" + wsdlXml);
    }

    @Test
    void wsdl_shouldBindFaultsOnPortTypeOperations() {
        assertPortTypeOperationHasFault("processPayment", "processPaymentFault");
        assertPortTypeOperationHasFault("refundPayment", "refundPaymentFault");
    }

    @Test
    void wsdl_shouldBindLiteralSoapFaultsOnSoap11Binding() {
        assertBindingOperationHasSoapFault("processPayment", "processPaymentFault");
        assertBindingOperationHasSoapFault("refundPayment", "refundPaymentFault");
    }

    @Test
    void paymentXsd_shouldStaySynchronizedWithOrderServiceClientContract() throws Exception {
        Path paymentXsd = Path.of("src", "main", "resources", "xsd", "payment.xsd");
        Path orderXsd = Path.of("..", "order-service", "src", "main", "resources", "xsd", "payment.xsd");

        if (Files.exists(paymentXsd) && Files.exists(orderXsd)) {
            assertEquals(
                    Files.readString(paymentXsd).replace("\r\n", "\n"),
                    Files.readString(orderXsd).replace("\r\n", "\n"),
                    "payment.xsd doit rester strictement identique entre payment-service et order-service"
            );
        }
    }

    private Set<String> extractEnumerationValues(String simpleTypeName) {
        Set<String> values = new HashSet<>();
        NodeList simpleTypes = wsdlDocument.getElementsByTagNameNS(XSD_NS, "simpleType");
        for (int i = 0; i < simpleTypes.getLength(); i++) {
            Element simpleType = (Element) simpleTypes.item(i);
            if (simpleTypeName.equals(simpleType.getAttribute("name"))) {
                NodeList enums = simpleType.getElementsByTagNameNS(XSD_NS, "enumeration");
                for (int j = 0; j < enums.getLength(); j++) {
                    values.add(((Element) enums.item(j)).getAttribute("value"));
                }
            }
        }
        return values;
    }

    private void assertPortTypeOperationHasFault(String operationName, String expectedFaultName) {
        NodeList portTypes = wsdlDocument.getElementsByTagNameNS(WSDL_NS, "portType");
        boolean found = false;
        for (int i = 0; i < portTypes.getLength(); i++) {
            Element portType = (Element) portTypes.item(i);
            NodeList operations = portType.getElementsByTagNameNS(WSDL_NS, "operation");
            for (int j = 0; j < operations.getLength(); j++) {
                Element op = (Element) operations.item(j);
                if (operationName.equals(op.getAttribute("name"))) {
                    NodeList faults = op.getElementsByTagNameNS(WSDL_NS, "fault");
                    for (int k = 0; k < faults.getLength(); k++) {
                        Element fault = (Element) faults.item(k);
                        if (expectedFaultName.equals(fault.getAttribute("name"))
                                && fault.getAttribute("message").endsWith(":" + expectedFaultName)) {
                            found = true;
                        }
                    }
                }
            }
        }
        assertTrue(found, "Opération portType '" + operationName + "' doit déclarer <wsdl:fault name=\"" + expectedFaultName + "\">");
    }

    private void assertBindingOperationHasSoapFault(String operationName, String expectedFaultName) {
        NodeList bindings = wsdlDocument.getElementsByTagNameNS(WSDL_NS, "binding");
        boolean found = false;
        for (int i = 0; i < bindings.getLength(); i++) {
            Element binding = (Element) bindings.item(i);
            NodeList operations = binding.getElementsByTagNameNS(WSDL_NS, "operation");
            for (int j = 0; j < operations.getLength(); j++) {
                Element op = (Element) operations.item(j);
                if (operationName.equals(op.getAttribute("name"))) {
                    NodeList faults = op.getElementsByTagNameNS(WSDL_NS, "fault");
                    for (int k = 0; k < faults.getLength(); k++) {
                        Element fault = (Element) faults.item(k);
                        if (expectedFaultName.equals(fault.getAttribute("name"))) {
                            NodeList soapFaults = fault.getElementsByTagNameNS(SOAP_NS, "fault");
                            for (int m = 0; m < soapFaults.getLength(); m++) {
                                Node sf = soapFaults.item(m);
                                if (sf instanceof Element soapFaultEl
                                        && expectedFaultName.equals(soapFaultEl.getAttribute("name"))
                                        && "literal".equals(soapFaultEl.getAttribute("use"))) {
                                    found = true;
                                }
                            }
                        }
                    }
                }
            }
        }
        assertTrue(found, "Opération binding '" + operationName + "' doit déclarer <soap:fault name=\"" + expectedFaultName + "\" use=\"literal\"/>");
    }
}
