# 1) Compila Angular (sale en frontend/dist/panda-bobba/browser)
FROM node:24-alpine AS frontend
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
RUN npm run build

# 2) Compila Spring Boot, corre las pruebas con H2 y empaqueta el JAR con Angular adentro
FROM maven:3.9.9-eclipse-temurin-17 AS backend
WORKDIR /app
COPY pom.xml ./
RUN mvn -B -q -DskipTests dependency:go-offline
COPY src ./src
COPY --from=frontend /app/frontend/dist/panda-bobba/browser ./frontend/dist/panda-bobba/browser
RUN mvn -B package

# 3) Imagen final: solo el JRE y el JAR
FROM eclipse-temurin:17-jre
WORKDIR /app
COPY --from=backend /app/target/*.jar app.jar
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.jar"]
