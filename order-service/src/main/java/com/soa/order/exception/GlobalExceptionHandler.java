package com.soa.order.exception;

import com.soa.order.client.payment.exception.PaymentCardExpiredException;
import com.soa.order.client.payment.exception.PaymentInsufficientFundsException;
import com.soa.order.client.payment.exception.PaymentIntegrationException;
import com.soa.order.client.payment.exception.PaymentInvalidAmountException;
import io.grpc.Status;
import io.grpc.StatusRuntimeException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.Map;

@RestControllerAdvice
public class GlobalExceptionHandler {

    @ExceptionHandler(OrderNotFoundException.class)
    public ResponseEntity<Map<String, Object>> handleOrderNotFound(OrderNotFoundException ex) {
        return buildErrorResponse(HttpStatus.NOT_FOUND, ex.getMessage());
    }

    @ExceptionHandler(OrderForbiddenException.class)
    public ResponseEntity<Map<String, Object>> handleOrderForbidden(OrderForbiddenException ex) {
        return buildErrorResponse(HttpStatus.FORBIDDEN, ex.getMessage());
    }

    @ExceptionHandler(IllegalStateException.class)
    public ResponseEntity<Map<String, Object>> handleIllegalState(IllegalStateException ex) {
        return buildErrorResponse(HttpStatus.CONFLICT, ex.getMessage());
    }

    @ExceptionHandler(OrderSagaPaymentException.class)
    public ResponseEntity<Map<String, Object>> handleSagaPaymentFailure(OrderSagaPaymentException ex) {
        HttpStatus httpStatus = resolvePaymentHttpStatus(ex.getCause());
        Map<String, Object> body = new HashMap<>();
        body.put("timestamp", LocalDateTime.now().toString());
        body.put("status", httpStatus.value());
        body.put("error", httpStatus.getReasonPhrase());
        body.put("message", ex.getMessage());
        body.put("orderId", ex.getOrderId());
        body.put("orderStatus", ex.getOrderStatus());
        body.put("stockCompensated", ex.isStockCompensated());
        body.put("compensationDetails", ex.getCompensationDetails());
        if (ex.getPaymentFaultCode() != null && !ex.getPaymentFaultCode().isBlank()) {
            body.put("paymentFaultCode", ex.getPaymentFaultCode());
        }
        return ResponseEntity.status(httpStatus).body(body);
    }

    private HttpStatus resolvePaymentHttpStatus(Throwable cause) {
        if (cause instanceof PaymentInvalidAmountException) {
            return HttpStatus.BAD_REQUEST;
        }
        if (cause instanceof PaymentCardExpiredException || cause instanceof PaymentInsufficientFundsException) {
            return HttpStatus.PAYMENT_REQUIRED;
        }
        if (cause instanceof PaymentIntegrationException) {
            return HttpStatus.SERVICE_UNAVAILABLE;
        }
        return HttpStatus.UNPROCESSABLE_ENTITY;
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<Map<String, Object>> handleValidation(MethodArgumentNotValidException ex) {
        Map<String, String> fieldErrors = new HashMap<>();
        ex.getBindingResult().getFieldErrors()
                .forEach(err -> fieldErrors.put(err.getField(), err.getDefaultMessage()));

        Map<String, Object> body = new HashMap<>();
        body.put("timestamp", LocalDateTime.now().toString());
        body.put("status", HttpStatus.BAD_REQUEST.value());
        body.put("error", "Validation Failed");
        body.put("errors", fieldErrors);
        return ResponseEntity.badRequest().body(body);
    }

    @ExceptionHandler(StatusRuntimeException.class)
    public ResponseEntity<Map<String, Object>> handleGrpcError(StatusRuntimeException ex) {
        Status.Code code = ex.getStatus().getCode();
        HttpStatus httpStatus = switch (code) {
            case NOT_FOUND -> HttpStatus.NOT_FOUND;
            case FAILED_PRECONDITION -> HttpStatus.CONFLICT;
            case INVALID_ARGUMENT -> HttpStatus.BAD_REQUEST;
            case DEADLINE_EXCEEDED -> HttpStatus.GATEWAY_TIMEOUT;
            case UNAVAILABLE -> HttpStatus.SERVICE_UNAVAILABLE;
            default -> HttpStatus.BAD_GATEWAY;
        };

        String description = ex.getStatus().getDescription();
        String message = (description != null && !description.isBlank())
                ? description
                : "Erreur gRPC product-service : " + code.name();
        return buildErrorResponse(httpStatus, message);
    }

    private ResponseEntity<Map<String, Object>> buildErrorResponse(HttpStatus status, String message) {
        Map<String, Object> body = new HashMap<>();
        body.put("timestamp", LocalDateTime.now().toString());
        body.put("status", status.value());
        body.put("error", status.getReasonPhrase());
        body.put("message", message);
        return ResponseEntity.status(status).body(body);
    }
}

