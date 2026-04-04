from pydantic import BaseModel


class PredictResponse(BaseModel):
    score: float
    confidence: float
    action: str
    model_version: str
