package com.amex.aiplatform.aiservice;

import com.amex.aiplatform.aiservice.config.AppProperties;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.EnableConfigurationProperties;

@SpringBootApplication
@EnableConfigurationProperties(AppProperties.class)
public class AiServiceJavaApplication {
    public static void main(String[] args) {
        SpringApplication.run(AiServiceJavaApplication.class, args);
    }
}
