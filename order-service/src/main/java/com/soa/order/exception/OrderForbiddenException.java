package com.soa.order.exception;

public class OrderForbiddenException extends RuntimeException {

    public OrderForbiddenException(String message) {
        super(message);
    }
}
