package com.soa.gateway;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.cloud.gateway.route.RouteDefinition;
import org.springframework.cloud.gateway.route.RouteDefinitionLocator;

import java.time.Duration;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

@SpringBootTest(
        classes = GatewayApplication.class,
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {
                "spring.main.web-application-type=reactive",
                "jwt.secret=test-jwt-secret-key-for-ci-cd-minimum-32-characters-long"
        })
class GatewayRoutesIntegrationTest {

    @Autowired
    private RouteDefinitionLocator routeDefinitionLocator;

    @Test
    void loadsAllFiveGatewayRoutesWithExpectedDestinationsAndPathPredicates() {
        Map<String, RouteDefinition> routes = routeDefinitionLocator.getRouteDefinitions()
                .collectList()
                .block(Duration.ofSeconds(5))
                .stream()
                .collect(Collectors.toMap(RouteDefinition::getId, Function.identity()));

        assertEquals(5, routes.size());
        assertRoute(routes, "product-service-route", "http://localhost:8081");
        assertRoute(routes, "product-graphql-route", "http://localhost:8081");
        assertRoute(routes, "order-service-route", "http://localhost:8084");
        assertRoute(routes, "payment-service-route", "http://localhost:8082");
        assertRoute(routes, "notification-service-route", "http://localhost:8083");
    }

    private void assertRoute(Map<String, RouteDefinition> routes, String id, String expectedUri) {
        RouteDefinition route = routes.get(id);
        assertTrue(route != null, "Route manquante : " + id);
        assertEquals(expectedUri, route.getUri().toString());
        assertTrue(route.getPredicates().stream().anyMatch(predicate -> "Path".equals(predicate.getName())),
                "La route " + id + " doit avoir un prédicat Path");
    }
}
