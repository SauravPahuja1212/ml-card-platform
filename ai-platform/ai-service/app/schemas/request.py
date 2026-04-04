from pydantic import BaseModel


class BehavioralMetrics(BaseModel):
    time_spent: float
    keystrokes: int
    backspaces: int
    focus_count: int


class PredictRequest(BaseModel):
    tenantId: str
    journey: str
    context: BehavioralMetrics
