# Builds the whole shop into one small server image: the website (React) and the Java app that serves it.
# Used by Render (see render.yaml); works on any host that runs Docker images.

# 1. The website
FROM node:22-alpine AS website
WORKDIR /frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
RUN npx vite build --outDir /static --emptyOutDir

# 2. The Java app, with the website inside it
FROM eclipse-temurin:17-jdk AS server
WORKDIR /backend
COPY backend/.mvn .mvn
COPY backend/mvnw backend/pom.xml ./
RUN sed -i 's/\r$//' mvnw && chmod +x mvnw
COPY backend/src src
COPY --from=website /static src/main/resources/static
RUN ./mvnw -B -q -DskipTests package

# 3. What runs
FROM eclipse-temurin:17-jre
RUN useradd --system --create-home shop
WORKDIR /app
COPY --from=server /backend/target/shop.jar shop.jar
RUN mkdir data && chown shop data
USER shop
# Tuned for a 512 MB server: a small heap, the lightest garbage collector, and smaller thread stacks.
ENV JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=60 -XX:+UseSerialGC -Xss512k -XX:ReservedCodeCacheSize=64m -XX:MaxMetaspaceSize=160m -XX:TieredStopAtLevel=1 -XX:+ExitOnOutOfMemoryError" \
    SERVER_TOMCAT_THREADS_MAX=40
EXPOSE 8080
CMD ["java", "-jar", "shop.jar"]
