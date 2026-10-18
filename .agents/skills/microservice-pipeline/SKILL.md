---
name: microservice-pipeline
description: >-
  Compétence modulaire décrivant le workflow complet de création, configuration,
  conteneurisation et déploiement d'un microservice Spring Boot dans le cadre
  du projet SOA e-commerce. Utiliser cette skill quand l'utilisateur demande
  de créer un nouveau service, de configurer Docker, ou de mettre en place
  le pipeline de données entre services.
---

# Microservice Pipeline — Workflow de Création et Déploiement

Ce skill décrit le processus complet pour créer, configurer, conteneuriser et intégrer un microservice dans l'architecture du projet SOA e-commerce.

---

## Phase 1 : Initialisation du Service

### 1.1 Créer le projet Spring Boot

Utiliser Spring Initializr (https://start.spring.io/) avec les paramètres suivants :

```yaml
project: maven
language: java
springBoot: 3.3.x
packaging: jar
java: 17
group: com.soa
artifact: <service-name>
```

### 1.2 Dépendances par style de service

**Pour un service REST :**
```xml
<dependencies>
    <dependency>
        <groupId>org.springframework.boot</groupId>
        <artifactId>spring-boot-starter-web</artifactId>
    </dependency>
    <dependency>
        <groupId>org.springframework.boot</groupId>
        <artifactId>spring-boot-starter-data-jpa</artifactId>
    </dependency>
    <dependency>
        <groupId>org.springframework.boot</groupId>
        <artifactId>spring-boot-starter-validation</artifactId>
    </dependency>
    <dependency>
        <groupId>org.springframework.boot</groupId>
        <artifactId>spring-boot-starter-actuator</artifactId>
    </dependency>
    <dependency>
        <groupId>org.springdoc</groupId>
        <artifactId>springdoc-openapi-starter-webmvc-ui</artifactId>
        <version>2.3.0</version>
    </dependency>
</dependencies>
```

**Pour un service gRPC :**
```xml
<dependencies>
    <dependency>
        <groupId>net.devh</groupId>
        <artifactId>grpc-spring-boot-starter</artifactId>
        <version>3.1.0.RELEASE</version>
    </dependency>
    <dependency>
        <groupId>io.grpc</groupId>
        <artifactId>grpc-protobuf</artifactId>
    </dependency>
    <dependency>
        <groupId>io.grpc</groupId>
        <artifactId>grpc-stub</artifactId>
    </dependency>
    <dependency>
        <groupId>org.springframework.boot</groupId>
        <artifactId>spring-boot-starter-data-jpa</artifactId>
    </dependency>
    <dependency>
        <groupId>org.springframework.boot</groupId>
        <artifactId>spring-boot-starter-actuator</artifactId>
    </dependency>
</dependencies>
```

**Pour un service SOAP :**
```xml
<dependencies>
    <dependency>
        <groupId>org.springframework.boot</groupId>
        <artifactId>spring-boot-starter-web-services</artifactId>
    </dependency>
    <dependency>
        <groupId>org.springframework.boot</groupId>
        <artifactId>spring-boot-starter-data-jpa</artifactId>
    </dependency>
    <dependency>
        <groupId>org.springframework.boot</groupId>
        <artifactId>spring-boot-starter-actuator</artifactId>
    </dependency>
    <dependency>
        <groupId>wsdl4j</groupId>
        <artifactId>wsdl4j</artifactId>
    </dependency>
</dependencies>
```

### 1.3 Structure des packages

```
src/main/java/com/soa/<service>/
├── config/          # @Configuration beans
├── controller/      # @RestController / @GrpcService / @Endpoint
├── service/         # @Service — logique métier
├── repository/      # @Repository — JPA
├── model/           # @Entity — JPA entities
├── dto/             # Request/Response DTOs
├── exception/       # Custom exceptions + @RestControllerAdvice
├── event/           # RabbitMQ publishers/listeners (si applicable)
└── <ServiceName>Application.java
```

---

## Phase 2 : Implémentation des Contrats

### 2.1 Contrat REST (OpenAPI)

Créer le fichier `src/main/resources/openapi/<service>-api-v1.yaml` :

```yaml
openapi: 3.0.3
info:
  title: <Service Name> API
  version: v1
  description: API REST pour la gestion des <ressources>
servers:
  - url: http://localhost:8081/api/v1
paths:
  /<resources>:
    get:
      summary: Liste toutes les <ressources>
      # ...
    post:
      summary: Crée une nouvelle <ressource>
      # ...
  /<resources>/{id}:
    get:
      summary: Récupère une <ressource> par ID
      # ...
    put:
      summary: Met à jour une <ressource>
      # ...
    delete:
      summary: Supprime une <ressource>
      # ...
```

### 2.2 Contrat gRPC (.proto)

Créer le fichier `src/main/proto/<service>/v1/<service>_service.proto` :

```protobuf
syntax = "proto3";

package <service>.v1;

option java_multiple_files = true;
option java_package = "com.soa.<service>.grpc.generated";

service <ServiceName>Service {
  // RPC Unaire
  rpc Get<Resource>(Get<Resource>Request) returns (Get<Resource>Response);
  
  // RPC Streaming serveur
  rpc Stream<Resources>(Stream<Resources>Request) returns (stream <Resource>Event);
}

message Get<Resource>Request {
  string id = 1;
}

message Get<Resource>Response {
  string id = 1;
  string name = 2;
  // ... autres champs
}
```

### 2.3 Contrat SOAP (XSD)

Créer le fichier `src/main/resources/xsd/<service>.xsd` **AVANT** d'écrire le code Java :

```xml
<?xml version="1.0" encoding="UTF-8"?>
<xs:schema xmlns:xs="http://www.w3.org/2001/XMLSchema"
           xmlns:tns="http://soa.com/<service>"
           targetNamespace="http://soa.com/<service>"
           elementFormDefault="qualified">

    <xs:element name="process<Resource>Request">
        <xs:complexType>
            <xs:sequence>
                <xs:element name="id" type="xs:string"/>
                <!-- ... autres champs -->
            </xs:sequence>
        </xs:complexType>
    </xs:element>

    <xs:element name="process<Resource>Response">
        <xs:complexType>
            <xs:sequence>
                <xs:element name="status" type="xs:string"/>
                <xs:element name="message" type="xs:string"/>
            </xs:sequence>
        </xs:complexType>
    </xs:element>
</xs:schema>
```

---

## Phase 3 : Configuration et Externalisation

### 3.1 Application YAML

Chaque service doit avoir un `application.yml` avec des variables d'environnement :

```yaml
server:
  port: ${SERVICE_PORT:8081}

spring:
  application:
    name: <service-name>
  datasource:
    url: jdbc:postgresql://${DB_HOST:localhost}:${DB_PORT:5432}/${DB_NAME:service_db}
    username: ${DB_USERNAME:postgres}
    password: ${DB_PASSWORD:postgres}
  jpa:
    hibernate:
      ddl-auto: update
    show-sql: false

management:
  endpoints:
    web:
      exposure:
        include: health,info,metrics
  endpoint:
    health:
      show-details: always
```

### 3.2 Fichier `.env` à la racine

```env
# Product Service
PRODUCT_DB_HOST=product-db
PRODUCT_DB_PORT=5432
PRODUCT_DB_NAME=products_db
PRODUCT_DB_USERNAME=postgres
PRODUCT_DB_PASSWORD=secret_product

# Order Service
ORDER_DB_HOST=order-db
ORDER_DB_PORT=5432
ORDER_DB_NAME=orders_db
ORDER_DB_USERNAME=postgres
ORDER_DB_PASSWORD=secret_order

# Payment Service
PAYMENT_DB_HOST=payment-db
PAYMENT_DB_PORT=3306
PAYMENT_DB_NAME=payments_db
PAYMENT_DB_USERNAME=root
PAYMENT_DB_PASSWORD=secret_payment

# Notification Service
NOTIFICATION_DB_HOST=notification-db
NOTIFICATION_DB_PORT=27017
NOTIFICATION_DB_NAME=notifications_db

# RabbitMQ
RABBITMQ_HOST=rabbitmq
RABBITMQ_PORT=5672
RABBITMQ_USERNAME=guest
RABBITMQ_PASSWORD=guest

# JWT
JWT_SECRET=my-super-secret-key-for-jwt-tokens-minimum-256-bits
JWT_EXPIRATION=86400000
```

---

## Phase 4 : Conteneurisation Docker

### 4.1 Dockerfile Multi-Stage (Template)

```dockerfile
# === STAGE 1: Build ===
FROM eclipse-temurin:17-jdk-alpine AS build
WORKDIR /app
COPY pom.xml .
COPY src ./src
RUN apk add --no-cache maven && \
    mvn clean package -DskipTests -q

# === STAGE 2: Runtime ===
FROM eclipse-temurin:17-jre-alpine
WORKDIR /app
COPY --from=build /app/target/*.jar app.jar

# Créer un utilisateur non-root
RUN addgroup -S appgroup && adduser -S appuser -G appgroup
USER appuser

EXPOSE ${SERVICE_PORT}
HEALTHCHECK --interval=30s --timeout=10s --retries=3 \
    CMD wget -qO- http://localhost:${SERVICE_PORT}/actuator/health || exit 1

ENTRYPOINT ["java", "-jar", "app.jar"]
```

### 4.2 Docker Compose (Template de service)

```yaml
  <service-name>:
    build:
      context: ./<service-name>
      dockerfile: Dockerfile
    container_name: <service-name>
    ports:
      - "${SERVICE_PORT}:${SERVICE_PORT}"
    environment:
      - SPRING_DATASOURCE_URL=jdbc:postgresql://<service-name>-db:5432/${DB_NAME}
      - SPRING_DATASOURCE_USERNAME=${DB_USERNAME}
      - SPRING_DATASOURCE_PASSWORD=${DB_PASSWORD}
    depends_on:
      <service-name>-db:
        condition: service_healthy
    networks:
      - soa-network
    restart: unless-stopped
```

---

## Phase 5 : Intégration Inter-Services

### 5.1 Appel gRPC (Order → Product)

```java
@Service
public class ProductGrpcClient {
    
    private final ProductServiceGrpc.ProductServiceBlockingStub blockingStub;
    
    public ProductGrpcClient(
            @GrpcClient("product-service") Channel channel) {
        this.blockingStub = ProductServiceGrpc.newBlockingStub(channel)
                .withDeadlineAfter(5, TimeUnit.SECONDS);  // DEADLINE obligatoire
    }
    
    public ProductResponse checkStock(String productId) {
        GetProductRequest request = GetProductRequest.newBuilder()
                .setId(productId)
                .build();
        return blockingStub.getProduct(request);
    }
}
```

### 5.2 Appel SOAP (Order → Payment)

```java
@Service
public class PaymentSoapClient extends WebServiceGatewaySupport {
    
    public ProcessPaymentResponse processPayment(ProcessPaymentRequest request) {
        return (ProcessPaymentResponse) getWebServiceTemplate()
                .marshalSendAndReceive(
                    "http://payment-service:8082/ws/payment",
                    request
                );
    }
}
```

### 5.3 Événement RabbitMQ (Order → Notification)

**Publisher (Order Service) :**
```java
@Service
public class OrderEventPublisher {
    
    private final RabbitTemplate rabbitTemplate;
    
    public void publishOrderCreated(OrderCreatedEvent event) {
        rabbitTemplate.convertAndSend(
            "order.exchange", 
            "order.created", 
            event
        );
    }
}
```

**Consumer (Notification Service) :**
```java
@Service
public class OrderEventListener {
    
    @RabbitListener(queues = "order.created.queue")
    public void handleOrderCreated(OrderCreatedEvent event) {
        // Créer et persister la notification
        notificationService.createNotification(event);
    }
}
```

---

## Phase 6 : Résilience (Resilience4j)

### 6.1 Configuration

```yaml
resilience4j:
  circuitbreaker:
    instances:
      productService:
        slidingWindowSize: 10
        failureRateThreshold: 50
        waitDurationInOpenState: 30s
        permittedNumberOfCallsInHalfOpenState: 5
  retry:
    instances:
      productService:
        maxAttempts: 3
        waitDuration: 1s
        exponentialBackoffMultiplier: 2
```

### 6.2 Utilisation avec Fallback

```java
@Service
public class OrderService {
    
    @CircuitBreaker(name = "productService", fallbackMethod = "fallbackCheckStock")
    @Retry(name = "productService")
    public ProductResponse checkStock(String productId) {
        return productGrpcClient.checkStock(productId);
    }
    
    private ProductResponse fallbackCheckStock(String productId, Throwable t) {
        log.warn("Product service unavailable, using fallback for product: {}", productId);
        return ProductResponse.newBuilder()
                .setId(productId)
                .setAvailable(false)
                .setMessage("Service temporarily unavailable")
                .build();
    }
}
```

---

## Phase 7 : Tests

### 7.1 Test Unitaire (Template)

```java
@ExtendWith(MockitoExtension.class)
class ProductServiceTest {

    @Mock
    private ProductRepository productRepository;

    @InjectMocks
    private ProductService productService;

    @Test
    void shouldCreateProductSuccessfully() {
        // Given
        ProductRequestDTO request = new ProductRequestDTO("Laptop", "Electronics", 999.99, 50);
        Product savedProduct = new Product(1L, "Laptop", "Electronics", 999.99, 50);
        when(productRepository.save(any())).thenReturn(savedProduct);

        // When
        ProductResponseDTO response = productService.createProduct(request);

        // Then
        assertThat(response.getName()).isEqualTo("Laptop");
        verify(productRepository).save(any());
    }
}
```

### 7.2 Test d'Intégration REST (Template)

```java
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@AutoConfigureMockMvc
class ProductControllerIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Test
    void shouldCreateAndRetrieveProduct() throws Exception {
        String json = """
            {"name": "Laptop", "category": "Electronics", "price": 999.99, "stock": 50}
            """;

        mockMvc.perform(post("/api/v1/products")
                .contentType(MediaType.APPLICATION_JSON)
                .content(json))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.name").value("Laptop"));
    }
}
```

---

## Checklist de Validation

Avant de considérer un service comme terminé, vérifier :

- [ ] Le service démarre sans erreur avec `docker compose up`
- [ ] Les endpoints de santé répondent (`/actuator/health`)
- [ ] Le contrat (OpenAPI / .proto / XSD+WSDL) est fourni et à jour
- [ ] Les tests unitaires passent (`mvn test`)
- [ ] Au moins un test d'intégration passe
- [ ] La configuration est externalisée (pas de secrets en dur)
- [ ] Les logs sortent sur stdout
- [ ] Le Dockerfile est multi-stage et l'image est légère
- [ ] Le service est ajouté au `docker-compose.yml` avec healthcheck
