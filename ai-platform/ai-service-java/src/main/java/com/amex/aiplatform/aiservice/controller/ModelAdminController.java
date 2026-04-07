package com.amex.aiplatform.aiservice.controller;

import com.amex.aiplatform.aiservice.config.AppProperties;
import com.amex.aiplatform.aiservice.model.ModelLoaderService;
import com.fasterxml.jackson.annotation.JsonProperty;
import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
public class ModelAdminController {

    private final ModelLoaderService modelLoaderService;
    private final AppProperties appProperties;

    public ModelAdminController(ModelLoaderService modelLoaderService, AppProperties appProperties) {
        this.modelLoaderService = modelLoaderService;
        this.appProperties = appProperties;
    }

    @PostMapping("/admin/models/reload")
    public Map<String, Object> reloadModels(
        @RequestHeader(value = "X-Model-Reload-Key", required = false) String reloadKey
    ) {
        enforceKeyIfConfigured(reloadKey);
        modelLoaderService.reloadModels();

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("status", "ok");
        response.putAll(modelLoaderService.registryStats());
        return response;
    }

    @PostMapping("/admin/models/retrain")
    @ResponseStatus(HttpStatus.OK)
    public Map<String, Object> retrain(
        @RequestHeader(value = "X-Model-Reload-Key", required = false) String reloadKey,
        @RequestBody(required = false) RetrainRequest body
    ) {
        enforceKeyIfConfigured(reloadKey);
        Integer rows = body == null ? null : body.rows;
        Integer policyContexts = body == null ? null : body.policyContexts;
        Long seed = body == null ? null : body.seed;

        modelLoaderService.retrainAndReload(rows, policyContexts, seed);

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("status", "ok");
        response.put("retrained", true);
        response.putAll(modelLoaderService.registryStats());
        return response;
    }

    private void enforceKeyIfConfigured(String providedKey) {
        String configured = appProperties.getModelReloadKey();
        if (configured != null && !configured.isBlank()) {
            if (providedKey == null || !configured.equals(providedKey)) {
                throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Unauthorized");
            }
        }
    }

    public static class RetrainRequest {
        @JsonProperty("rows")
        public Integer rows;

        @JsonProperty("policy_contexts")
        public Integer policyContexts;

        @JsonProperty("seed")
        public Long seed;
    }
}
