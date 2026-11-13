package com.soa.product.config;

import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Contact;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.info.License;
import io.swagger.v3.oas.models.servers.Server;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.util.List;

@Configuration
public class OpenAPIConfig {

    @Value("${server.port:8081}")
    private String serverPort;

    @Bean
    public OpenAPI productServiceOpenAPI() {
        return new OpenAPI()
                .info(new Info()
                        .title("Product Service API - Catalogue Produits")
                        .description("API RESTful OpenAPI v3 pour la gestion du catalogue de produits, inventaire et filtrage multi-vendeurs avec persistance PostgreSQL et cache Redis.")
                        .version("v1.0.0")
                        .contact(new Contact()
                                .name("Équipe Projet SOA")
                                .email("contact@soa.com"))
                        .license(new License()
                                .name("Apache 2.0")
                                .url("https://www.apache.org/licenses/LICENSE-2.0")))
                .servers(List.of(
                        new Server().url("http://localhost:" + serverPort).description("Serveur Local Product Service"),
                        new Server().url("http://localhost:8080").description("Passerelle API Gateway")
                ));
    }
}
