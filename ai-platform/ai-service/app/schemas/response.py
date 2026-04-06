from pydantic import BaseModel
from typing import List, Optional


class FeatureImpact(BaseModel):
    feature: str
    impact: str


class ShadowPrediction(BaseModel):
    action: str
    confidence: float
    model_version: str


class PredictResponse(BaseModel):
    score: float
    confidence: float
    action: str
    model_version: str
    message: str = ""
    drop_off_risk: Optional[float] = None      # 0.0–1.0 from binary drop-off model
    drop_off_confidence: Optional[str] = None  # "LOW" | "MEDIUM" | "HIGH"
    expected_reward: Optional[float] = None
    feature_version: Optional[str] = None
    top_factors: Optional[List[FeatureImpact]] = None
    shadow: Optional[ShadowPrediction] = None
