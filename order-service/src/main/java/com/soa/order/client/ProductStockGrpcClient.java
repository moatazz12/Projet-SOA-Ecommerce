package com.soa.order.client;

import com.soa.product.grpc.generated.ProductStockGrpcServiceGrpc.ProductStockGrpcServiceBlockingStub;
import com.soa.product.grpc.generated.StockRequest;
import com.soa.product.grpc.generated.StockResponse;
import net.devh.boot.grpc.client.inject.GrpcClient;
import org.springframework.stereotype.Component;

import java.util.concurrent.TimeUnit;

@Component
public class ProductStockGrpcClient {

    @GrpcClient("product-service")
    private ProductStockGrpcServiceBlockingStub productStockStub;

    public StockResponse reserveStock(String productId, int quantity) {
        return productStockStub.withDeadlineAfter(3, TimeUnit.SECONDS)
                .reserveStock(createRequest(productId, quantity));
    }

    public StockResponse releaseStock(String productId, int quantity) {
        return productStockStub.withDeadlineAfter(3, TimeUnit.SECONDS)
                .releaseStock(createRequest(productId, quantity));
    }

    private StockRequest createRequest(String productId, int quantity) {
        return StockRequest.newBuilder()
                .setProductId(productId)
                .setQuantity(quantity)
                .build();
    }
}
