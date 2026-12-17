package com.shop.config;

import java.io.IOException;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.io.ClassPathResource;
import org.springframework.core.io.Resource;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;
import org.springframework.web.servlet.resource.PathResourceResolver;

@Configuration
public class WebConfig implements WebMvcConfigurer {

    private final ShopProperties shop;

    WebConfig(ShopProperties shop) {
        this.shop = shop;
    }

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        String uploads = shop.uploadDir().toUri().toString();
        registry.addResourceHandler("/uploads/**")
                .addResourceLocations(uploads.endsWith("/") ? uploads : uploads + "/");

        // Serves the built React app. Addresses like /product/3 exist only inside React,
        // so anything that is not a real file gets index.html.
        registry.addResourceHandler("/**")
                .addResourceLocations("classpath:/static/")
                .resourceChain(true)
                .addResolver(new PathResourceResolver() {
                    @Override
                    protected Resource getResource(String path, Resource location) throws IOException {
                        Resource file = super.getResource(path, location);
                        if (file != null || path.startsWith("api/") || path.startsWith("assets/")) {
                            return file;
                        }
                        Resource index = new ClassPathResource("/static/index.html");
                        return index.exists() ? index : null;
                    }
                });
    }
}
