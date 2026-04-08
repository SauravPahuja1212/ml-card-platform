package com.amex.aiplatform.aiservice.controller;

import com.amex.aiplatform.aiservice.config.AppProperties;
import com.amex.aiplatform.aiservice.model.ModelLoaderService;
import com.fasterxml.jackson.annotation.JsonProperty;
import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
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
        boolean promote = body == null || body.promote == null || body.promote;

        Map<String, Object> trainSummary = modelLoaderService.retrainAndReload(rows, policyContexts, seed, promote);

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("status", "ok");
        response.put("retrained", true);
        response.putAll(trainSummary);
        response.putAll(modelLoaderService.registryStats());
        return response;
    }

    @GetMapping("/admin/models/registry")
    public Map<String, Object> registry(
        @RequestHeader(value = "X-Model-Reload-Key", required = false) String reloadKey
    ) {
        enforceKeyIfConfigured(reloadKey);
        Map<String, Object> response = new LinkedHashMap<>();
        response.put("status", "ok");
        response.putAll(modelLoaderService.registryStats());
        return response;
    }

    @PostMapping("/admin/models/promote")
    public Map<String, Object> promoteChallenger(
        @RequestHeader(value = "X-Model-Reload-Key", required = false) String reloadKey,
        @RequestBody PromoteRequest body
    ) {
        enforceKeyIfConfigured(reloadKey);
        String family = body == null ? null : body.family;
        Map<String, Object> result = modelLoaderService.promoteChallenger(family);
        if (!"ok".equals(result.get("status"))) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, String.valueOf(result.get("message")));
        }
        Map<String, Object> response = new LinkedHashMap<>();
        response.putAll(result);
        response.putAll(modelLoaderService.registryStats());
        return response;
    }

    @PostMapping("/admin/models/validate")
    public Map<String, Object> validateChallenger(
        @RequestHeader(value = "X-Model-Reload-Key", required = false) String reloadKey,
        @RequestBody PromoteRequest body
    ) {
        enforceKeyIfConfigured(reloadKey);
        String family = body == null ? null : body.family;
        Map<String, Object> result = modelLoaderService.evaluateChallenger(family);
        if (!"ok".equals(result.get("status"))) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, String.valueOf(result.get("message")));
        }
        Map<String, Object> response = new LinkedHashMap<>();
        response.putAll(result);
        response.putAll(modelLoaderService.registryStats());
        return response;
    }

    @PostMapping("/admin/models/rollback")
    public Map<String, Object> rollbackChampion(
        @RequestHeader(value = "X-Model-Reload-Key", required = false) String reloadKey,
        @RequestBody PromoteRequest body
    ) {
        enforceKeyIfConfigured(reloadKey);
        String family = body == null ? null : body.family;
        Map<String, Object> result = modelLoaderService.rollbackChampion(family);
        if (!"ok".equals(result.get("status"))) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, String.valueOf(result.get("message")));
        }
        Map<String, Object> response = new LinkedHashMap<>();
        response.putAll(result);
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

        @JsonProperty("promote")
        public Boolean promote;
    }

    public static class PromoteRequest {
        @JsonProperty("family")
        public String family;
    }
}
