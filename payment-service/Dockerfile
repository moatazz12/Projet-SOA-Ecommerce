# Étape 1 : Build avec Maven
FROM eclipse-temurin:17-jdk-alpine AS build
WORKDIR /app
COPY pom.xml ../pom.xml
COPY payment-service/pom.xml ./pom.xml
COPY payment-service/src ./src
RUN apk add --no-cache maven && \
    mvn clean package -DskipTests -q

# Étape 2 : Runtime léger avec JRE 17
FROM eclipse-temurin:17-jre-alpine
WORKDIR /app
COPY --from=build /app/target/*.jar app.jar
EXPOSE 8082
ENTRYPOINT ["java", "-jar", "app.jar"]
