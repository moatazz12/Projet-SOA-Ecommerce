# Étape 1 : Build avec Maven
FROM maven:3.9-eclipse-temurin-17 AS build
WORKDIR /app
COPY pom.xml ../pom.xml
COPY notification-service/pom.xml ./pom.xml
COPY notification-service/src ./src
RUN mvn clean package -DskipTests -q

# Étape 2 : Runtime léger avec JRE 17
FROM eclipse-temurin:17-jre-alpine
WORKDIR /app
COPY --from=build /app/target/*.jar app.jar
EXPOSE 8083
ENTRYPOINT ["java", "-jar", "app.jar"]
