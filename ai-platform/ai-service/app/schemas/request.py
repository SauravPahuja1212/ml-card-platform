from pydantic import BaseModel
from typing import Dict, Literal, Optional


class BehavioralMetrics(BaseModel):
    time_spent: float
    keystrokes: int
    backspaces: int
    focus_count: int
    errors: Optional[int] = 0  # validation error count (email loop, etc.)
    step_index: Optional[float] = 1
    progress_ratio: Optional[float] = 0
    session_age_ms: Optional[float] = 0
    fields_touched: Optional[float] = 0
    consecutive_valid_inputs: Optional[float] = 0
    phase: Optional[Literal["pre_form", "in_form"]] = None
    active_field: Optional[str] = None
    field: Optional[str] = None


class PredictRequest(BaseModel):
    tenantId: str
    journey: str
    context: BehavioralMetrics
    decision_type: Optional[Literal["card_fit", "abandonment", "quality_guidance", "auto", "policy"]] = None
    candidate_action: Optional[Literal["SHOW_TOOLTIP", "MARK_OPTIONAL", "SHOW_NUDGE", "SHOW_CARD_FIT", "NONE"]] = None
    reward_weights: Optional[Dict[str, float]] = None
    ux_penalty: Optional[float] = 0.0
    feature_version: Optional[str] = None
    engineered_features: Optional[Dict[str, float]] = None
    shadow_mode: Optional[bool] = False
