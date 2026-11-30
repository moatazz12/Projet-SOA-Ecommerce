package com.soa.order.exception;

/**
 * Exception levée par l'orchestrateur SAGA lorsque le paiement SOAP échoue
 * et que la transaction de compensation de stock (ReleaseStock) a été déclenchée.
 */
public class OrderSagaPaymentException extends RuntimeException {

    private static final long serialVersionUID = 1L;

    private final Long orderId;
    private final String orderStatus;
    private final boolean stockCompensated;
    private final String paymentFaultCode;
    private final String compensationDetails;

    public OrderSagaPaymentException(String message,
                                     Long orderId,
                                     String orderStatus,
                                     boolean stockCompensated,
                                     String paymentFaultCode,
                                     String compensationDetails,
                                     Throwable cause) {
        super(message, cause);
        this.orderId = orderId;
        this.orderStatus = orderStatus;
        this.stockCompensated = stockCompensated;
        this.paymentFaultCode = paymentFaultCode;
        this.compensationDetails = compensationDetails;
    }

    public Long getOrderId() {
        return orderId;
    }

    public String getOrderStatus() {
        return orderStatus;
    }

    public boolean isStockCompensated() {
        return stockCompensated;
    }

    public String getPaymentFaultCode() {
        return paymentFaultCode;
    }

    public String getCompensationDetails() {
        return compensationDetails;
    }
}
