package com.soa.product.grpc;

import com.soa.product.dto.ProductResponseDTO;
import com.soa.product.exception.InsufficientStockException;
import com.soa.product.exception.ProductNotFoundException;
import com.soa.product.grpc.generated.ProductStockGrpcServiceGrpc;
import com.soa.product.grpc.generated.StockRequest;
import com.soa.product.grpc.generated.StockResponse;
import com.soa.product.service.ProductService;
import io.grpc.Status;
import io.grpc.stub.StreamObserver;
import net.devh.boot.grpc.server.service.GrpcService;

/**
 * Endpoint gRPC interne (port 9091) appelé par {@code order-service}
 * pour réserver ou libérer le stock d'un produit.
 */
@GrpcService
public class ProductStockGrpcServiceImpl extends ProductStockGrpcServiceGrpc.ProductStockGrpcServiceImplBase {

    private final ProductService productService;

    public ProductStockGrpcServiceImpl(ProductService productService) {
        this.productService = productService;
    }

    @Override
    public void reserveStock(StockRequest request, StreamObserver<StockResponse> responseObserver) {
        Long productId = parseAndValidateRequest(request, responseObserver);
        if (productId == null) {
            return;
        }

        try {
            ProductResponseDTO updated = productService.reserveStock(productId, request.getQuantity());
            responseObserver.onNext(StockResponse.newBuilder()
                    .setSuccess(true)
                    .setRemainingStock(updated.getStock())
                    .setMessage("Stock réservé avec succès pour le produit " + productId)
                    .build());
            responseObserver.onCompleted();
        } catch (ProductNotFoundException ex) {
            responseObserver.onError(Status.NOT_FOUND
                    .withDescription(ex.getMessage())
                    .asRuntimeException());
        } catch (InsufficientStockException ex) {
            responseObserver.onError(Status.FAILED_PRECONDITION
                    .withDescription(ex.getMessage())
                    .asRuntimeException());
        } catch (IllegalArgumentException ex) {
            responseObserver.onError(Status.INVALID_ARGUMENT
                    .withDescription(ex.getMessage())
                    .asRuntimeException());
        }
    }

    @Override
    public void releaseStock(StockRequest request, StreamObserver<StockResponse> responseObserver) {
        Long productId = parseAndValidateRequest(request, responseObserver);
        if (productId == null) {
            return;
        }

        try {
            ProductResponseDTO updated = productService.releaseStock(productId, request.getQuantity());
            responseObserver.onNext(StockResponse.newBuilder()
                    .setSuccess(true)
                    .setRemainingStock(updated.getStock())
                    .setMessage("Stock libéré avec succès pour le produit " + productId)
                    .build());
            responseObserver.onCompleted();
        } catch (ProductNotFoundException ex) {
            responseObserver.onError(Status.NOT_FOUND
                    .withDescription(ex.getMessage())
                    .asRuntimeException());
        } catch (IllegalArgumentException ex) {
            responseObserver.onError(Status.INVALID_ARGUMENT
                    .withDescription(ex.getMessage())
                    .asRuntimeException());
        }
    }

    private Long parseAndValidateRequest(StockRequest request, StreamObserver<StockResponse> responseObserver) {
        if (request.getProductId().isBlank() || request.getQuantity() <= 0) {
            responseObserver.onError(Status.INVALID_ARGUMENT
                    .withDescription("product_id et quantity (> 0) sont obligatoires")
                    .asRuntimeException());
            return null;
        }

        try {
            long id = Long.parseLong(request.getProductId().trim());
            if (id <= 0) {
                responseObserver.onError(Status.INVALID_ARGUMENT
                        .withDescription("product_id doit être un entier positif : " + request.getProductId())
                        .asRuntimeException());
                return null;
            }
            return id;
        } catch (NumberFormatException ex) {
            responseObserver.onError(Status.INVALID_ARGUMENT
                    .withDescription("product_id invalide : " + request.getProductId())
                    .asRuntimeException());
            return null;
        }
    }
}

