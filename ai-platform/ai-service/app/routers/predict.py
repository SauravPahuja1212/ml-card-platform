"""
POST /predict router.

Requirements: 5.1, 5.3, 5.4, 5.5, 8.3
"""

import time

from fastapi import APIRouter, Header, HTTPException, Request
from fastapi.responses import JSONResponse

from app.logger import bind_request_context, get_logger
from app.models import loader
from app.models import predictor
from app.schemas.request import PredictRequest
from app.schemas.response import PredictResponse

router = APIRouter()
logger = get_logger(__name__)


@router.post("/predict", response_model=PredictResponse)
async def predict_endpoint(
    request: PredictRequest,
    x_request_id: str = Header(default="", alias="X-Request-ID"),
) -> PredictResponse:
    # Bind request context for structured logging
    bind_request_context(x_request_id, request.journey)

    # Check model availability
    if not loader.model_available:
        return JSONResponse(status_code=503, content={"detail": "Model not available"})

    # Run prediction and measure latency
    start = time.monotonic()
    try:
        result = predictor.predict(request)
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc))
    latency_ms = round((time.monotonic() - start) * 1000, 2)

    # Emit structured log
    logger.info(
        "prediction_complete",
        requestId=x_request_id,
        journey=request.journey,
        score=result.score,
        confidence=result.confidence,
        latencyMs=latency_ms,
    )

    return result
