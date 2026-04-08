package com.amex.aiplatform.aiservice.controller;

import com.amex.aiplatform.aiservice.model.ModelLoaderService;
import java.time.OffsetDateTime;
import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class HealthController {

    private final ModelLoaderService modelLoaderService;

    public HealthController(ModelLoaderService modelLoaderService) {
        this.modelLoaderService = modelLoaderService;
    }

    @GetMapping("/health")
    public Map<String, Object> health() {
        return Map.of(
            "status", "ok",
            "service", "ai-service",
            "timestamp", OffsetDateTime.now().toString()
        );
    }

    @GetMapping("/health/ready")
    public ResponseEntity<Map<String, Object>> ready() {
        Map<String, Object> stats = modelLoaderService.registryStats();
        boolean modelAvailable = Boolean.TRUE.equals(stats.get("model_available"));
        boolean hasDropoff = Boolean.TRUE.equals(stats.get("has_dropoff"));
        boolean hasPolicy = Boolean.TRUE.equals(stats.get("has_policy"));
        boolean ready = modelAvailable && hasDropoff && hasPolicy;

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("status", ready ? "ok" : "error");
        body.put("service", "ai-service");
        body.put("ready", ready);
        body.putAll(stats);
        body.put("timestamp", OffsetDateTime.now().toString());

        return new ResponseEntity<>(body, ready ? HttpStatus.OK : HttpStatus.SERVICE_UNAVAILABLE);
    }
}
