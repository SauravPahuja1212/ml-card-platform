package com.amex.aiplatform.aiservice.controller;

import com.amex.aiplatform.aiservice.dto.PredictRequest;
import com.amex.aiplatform.aiservice.dto.PredictResponse;
import com.amex.aiplatform.aiservice.service.PredictionService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class PredictionController {

    private final PredictionService predictionService;

    public PredictionController(PredictionService predictionService) {
        this.predictionService = predictionService;
    }

    @PostMapping("/predict")
    public PredictResponse predict(
        @Valid @RequestBody PredictRequest request,
        @RequestHeader(value = "X-Request-ID", required = false) String requestId
    ) {
        return predictionService.predict(request);
    }
}
