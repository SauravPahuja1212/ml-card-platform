package com.amex.aiplatform.aiservice.controller;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest
@AutoConfigureMockMvc
class PredictionControllerTest {

    private static final Path MODEL_DIR = createModelDir();

    @Autowired
    private MockMvc mockMvc;

    @DynamicPropertySource
    static void register(DynamicPropertyRegistry registry) {
        registry.add("app.model-path", () -> MODEL_DIR.toString());
        registry.add("app.bootstrap-models", () -> "true");
        registry.add("app.bootstrap-rows", () -> "1100");
        registry.add("app.bootstrap-policy-contexts", () -> "650");
        registry.add("app.model-reload-key", () -> "reload-secret");
    }

    @BeforeAll
    static void resetModelDir() throws IOException {
        if (Files.exists(MODEL_DIR)) {
            try (var stream = Files.list(MODEL_DIR)) {
                stream.forEach(path -> {
                    try {
                        Files.deleteIfExists(path);
                    } catch (IOException ignored) {
                    }
                });
            }
        }
    }

    @Test
    void shouldReturnHealth() throws Exception {
        mockMvc.perform(get("/health"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("ok"))
            .andExpect(jsonPath("$.service").value("ai-service"));
    }

    @Test
    void shouldPredictSuccessfully() throws Exception {
        mockMvc.perform(post("/predict")
                .contentType(MediaType.APPLICATION_JSON)
                .content(validPredictPayload()))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.score").exists())
            .andExpect(jsonPath("$.confidence").exists())
            .andExpect(jsonPath("$.action").exists())
            .andExpect(jsonPath("$.model_version").exists());
    }

    @Test
    void shouldReturn422ForMissingContext() throws Exception {
        mockMvc.perform(post("/predict")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"tenantId\":\"tenant-uk\",\"journey\":\"card-application\"}"))
            .andExpect(status().isUnprocessableEntity())
            .andExpect(jsonPath("$.detail").value("Validation failed"));
    }

    @Test
    void shouldProtectModelReloadEndpoint() throws Exception {
        mockMvc.perform(post("/admin/models/reload"))
            .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/admin/models/reload")
                .header("X-Model-Reload-Key", "reload-secret"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("ok"));
    }

    private String validPredictPayload() {
        return """
            {
              "tenantId": "tenant-uk",
              "journey": "card-application",
              "context": {
                "time_spent": 11000,
                "keystrokes": 15,
                "backspaces": 5,
                "focus_count": 4,
                "errors": 1,
                "step_index": 2,
                "progress_ratio": 0.45,
                "session_age_ms": 19000,
                "consecutive_valid_inputs": 8,
                "phase": "in_form",
                "field": "annualIncome"
              }
            }
            """;
    }

    private static Path createModelDir() {
        try {
            return Files.createTempDirectory("ai-service-java-models-");
        } catch (IOException e) {
            throw new RuntimeException(e);
        }
    }
}
