package com.soa.product.grpc;

import com.soa.product.dto.ProductResponseDTO;
import com.soa.product.exception.InsufficientStockException;
import com.soa.product.exception.ProductNotFoundException;
import com.soa.product.grpc.generated.StockRequest;
import com.soa.product.grpc.generated.StockResponse;
import com.soa.product.service.ProductService;
import io.grpc.Status;
import io.grpc.StatusRuntimeException;
import io.grpc.stub.StreamObserver;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@DisplayName("Tests du serveur gRPC interne - ProductStockGrpcServiceImpl")
class ProductStockGrpcServiceImplTest {

    private ProductService productService;
    private ProductStockGrpcServiceImpl grpcService;

    @BeforeEach
    void setUp() {
        productService = mock(ProductService.class);
        grpcService = new ProductStockGrpcServiceImpl(productService);
    }

    @Test
    @DisplayName("reserveStock - Devrait retourner success=true et le stock restant")
    void reserveStockSucceeds() {
        ProductResponseDTO updated = new ProductResponseDTO(
                1L, "MacBook Pro", new BigDecimal("1999.99"), 17, "seller-1", "Ordinateurs");
        when(productService.reserveStock(1L, 3)).thenReturn(updated);

        RecordingObserver<StockResponse> observer = new RecordingObserver<>();
        grpcService.reserveStock(StockRequest.newBuilder()
                .setProductId("1")
                .setQuantity(3)
                .build(), observer);

        assertTrue(observer.completed);
        assertNull(observer.error);
        assertNotNull(observer.value);
        assertTrue(observer.value.getSuccess());
        assertEquals(17, observer.value.getRemainingStock());
        verify(productService).reserveStock(1L, 3);
    }

    @Test
    @DisplayName("reserveStock - Devrait retourner NOT_FOUND si le produit n'existe pas")
    void reserveStockReturnsNotFoundWhenProductMissing() {
        when(productService.reserveStock(999L, 2)).thenThrow(new ProductNotFoundException(999L));

        RecordingObserver<StockResponse> observer = new RecordingObserver<>();
        grpcService.reserveStock(StockRequest.newBuilder()
                .setProductId("999")
                .setQuantity(2)
                .build(), observer);

        assertFalse(observer.completed);
        StatusRuntimeException ex = assertInstanceOf(StatusRuntimeException.class, observer.error);
        assertEquals(Status.Code.NOT_FOUND, ex.getStatus().getCode());
    }

    @Test
    @DisplayName("reserveStock - Devrait retourner FAILED_PRECONDITION si stock insuffisant")
    void reserveStockReturnsFailedPreconditionWhenInsufficientStock() {
        when(productService.reserveStock(1L, 50)).thenThrow(new InsufficientStockException(1L, 50, 5));

        RecordingObserver<StockResponse> observer = new RecordingObserver<>();
        grpcService.reserveStock(StockRequest.newBuilder()
                .setProductId("1")
                .setQuantity(50)
                .build(), observer);

        assertFalse(observer.completed);
        StatusRuntimeException ex = assertInstanceOf(StatusRuntimeException.class, observer.error);
        assertEquals(Status.Code.FAILED_PRECONDITION, ex.getStatus().getCode());
    }

    @Test
    @DisplayName("reserveStock - Devrait retourner INVALID_ARGUMENT si product_id ou quantity invalide")
    void reserveStockRejectsInvalidRequests() {
        StockRequest[] invalidRequests = new StockRequest[]{
                StockRequest.newBuilder().setProductId(" ").setQuantity(1).build(),
                StockRequest.newBuilder().setProductId("abc").setQuantity(1).build(),
                StockRequest.newBuilder().setProductId("-5").setQuantity(1).build(),
                StockRequest.newBuilder().setProductId("1").setQuantity(0).build(),
                StockRequest.newBuilder().setProductId("1").setQuantity(-2).build()
        };

        for (StockRequest req : invalidRequests) {
            RecordingObserver<StockResponse> observer = new RecordingObserver<>();
            grpcService.reserveStock(req, observer);
            assertFalse(observer.completed);
            StatusRuntimeException ex = assertInstanceOf(StatusRuntimeException.class, observer.error);
            assertEquals(Status.Code.INVALID_ARGUMENT, ex.getStatus().getCode());
        }
        verifyNoInteractions(productService);
    }

    @Test
    @DisplayName("releaseStock - Devrait ré-incrémenter le stock et retourner success=true")
    void releaseStockSucceeds() {
        ProductResponseDTO updated = new ProductResponseDTO(
                1L, "MacBook Pro", new BigDecimal("1999.99"), 20, "seller-1", "Ordinateurs");
        when(productService.releaseStock(1L, 3)).thenReturn(updated);

        RecordingObserver<StockResponse> observer = new RecordingObserver<>();
        grpcService.releaseStock(StockRequest.newBuilder()
                .setProductId("1")
                .setQuantity(3)
                .build(), observer);

        assertTrue(observer.completed);
        assertNull(observer.error);
        assertNotNull(observer.value);
        assertTrue(observer.value.getSuccess());
        assertEquals(20, observer.value.getRemainingStock());
        verify(productService).releaseStock(1L, 3);
    }

    @Test
    @DisplayName("releaseStock - Devrait retourner NOT_FOUND si le produit n'existe pas")
    void releaseStockReturnsNotFoundWhenProductMissing() {
        when(productService.releaseStock(404L, 1)).thenThrow(new ProductNotFoundException(404L));

        RecordingObserver<StockResponse> observer = new RecordingObserver<>();
        grpcService.releaseStock(StockRequest.newBuilder()
                .setProductId("404")
                .setQuantity(1)
                .build(), observer);

        assertFalse(observer.completed);
        StatusRuntimeException ex = assertInstanceOf(StatusRuntimeException.class, observer.error);
        assertEquals(Status.Code.NOT_FOUND, ex.getStatus().getCode());
    }

    private static class RecordingObserver<T> implements StreamObserver<T> {
        private T value;
        private Throwable error;
        private boolean completed;

        @Override
        public void onNext(T value) {
            this.value = value;
        }

        @Override
        public void onError(Throwable error) {
            this.error = error;
        }

        @Override
        public void onCompleted() {
            this.completed = true;
        }
    }
}

