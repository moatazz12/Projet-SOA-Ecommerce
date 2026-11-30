package com.soa.product.config;

import brave.Tracing;
import brave.grpc.GrpcTracing;
import io.grpc.ServerInterceptor;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertNotNull;

class GrpcTracingConfigTest {

    @Test
    void grpcTracingConfig_shouldCreateServerInterceptor() {
        try (Tracing tracing = Tracing.newBuilder().localServiceName("product-service").build()) {
            GrpcTracingConfig config = new GrpcTracingConfig();

            GrpcTracing grpcTracing = config.grpcTracing(tracing);
            ServerInterceptor serverInterceptor = config.grpcTracingServerInterceptor(grpcTracing);

            assertNotNull(grpcTracing);
            assertNotNull(serverInterceptor);
        }
    }
}
