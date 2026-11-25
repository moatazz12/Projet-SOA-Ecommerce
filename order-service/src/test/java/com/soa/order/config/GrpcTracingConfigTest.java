package com.soa.order.config;

import brave.Tracing;
import brave.grpc.GrpcTracing;
import io.grpc.ClientInterceptor;
import io.grpc.ServerInterceptor;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertNotNull;

class GrpcTracingConfigTest {

    @Test
    void grpcTracingConfig_shouldCreateClientAndServerInterceptors() {
        try (Tracing tracing = Tracing.newBuilder().localServiceName("order-service").build()) {
            GrpcTracingConfig config = new GrpcTracingConfig();

            GrpcTracing grpcTracing = config.grpcTracing(tracing);
            ClientInterceptor clientInterceptor = config.grpcTracingClientInterceptor(grpcTracing);
            ServerInterceptor serverInterceptor = config.grpcTracingServerInterceptor(grpcTracing);

            assertNotNull(grpcTracing);
            assertNotNull(clientInterceptor);
            assertNotNull(serverInterceptor);
        }
    }
}
