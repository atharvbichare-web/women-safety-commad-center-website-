import math
import time
import json
import os
from typing import List, Dict, Any, Tuple

class RiskEngine:
    """
    Decaying compound risk calculus engine:
    R(t) = min(100, sum(W_i * S_i * exp(-lambda_i * dt)) * 100)
    
    Features:
    - Day Mode (06:00-20:59) vs Night Mode (21:00-05:59) scheduling
    - Risk states: GREEN (0-34), YELLOW (35-64), ORANGE (65-79), RED (80-100)
    - Explainable human-readable causal threat justifications
    """
    def __init__(self, config_path: str = None):
        self.weights = {
            'day': {
                'STALKING_TRAJECTORY': 0.35,
                'VEHICLE_LOITERING_EGRESS': 0.30,
                'ENCIRCLEMENT': 0.50,
                'MOVEMENT_RESTRICTION': 0.55,
                'DISTRESS_GESTURE': 0.70,
                'isolation_mult': 1.10
            },
            'night': {
                'STALKING_TRAJECTORY': 0.45,
                'VEHICLE_LOITERING_EGRESS': 0.40,
                'ENCIRCLEMENT': 0.60,
                'MOVEMENT_RESTRICTION': 0.65,
                'DISTRESS_GESTURE': 0.80,
                'isolation_mult': 1.45
            }
        }
        self.half_life_seconds = 180.0 # 3 minutes exponential decay
        self.decay_constant = math.log(2) / self.half_life_seconds

        if config_path and os.path.exists(config_path):
            try:
                with open(config_path, 'r') as f:
                    cfg = json.load(f)
                    if 'half_life_seconds' in cfg:
                        self.half_life_seconds = cfg['half_life_seconds']
                        self.decay_constant = math.log(2) / self.half_life_seconds
            except Exception as e:
                print(f"[RiskEngine] Using default risk weights ({e})")

    def is_night_mode(self, override_hour: int = None) -> bool:
        if override_hour is not None:
            return override_hour >= 21 or override_hour < 6
        # Check current local time (Asia/Kolkata / UTC+5:30)
        current_hour = (time.gmtime().tm_hour + 5) % 24 # rough approx or use system local
        return current_hour >= 21 or current_hour < 6

    def compute_compound_risk(
        self,
        signals: List[Dict[str, Any]],
        is_isolated: bool = False,
        night_mode: bool = False,
        now: float = None
    ) -> Tuple[float, str, List[str]]:
        """
        Calculates decaying compound risk score (0 - 100), risk level (GREEN, YELLOW, ORANGE, RED),
        and list of human-readable explainability reasons.
        """
        if now is None:
            now = time.time()

        schedule = 'night' if night_mode else 'day'
        w_map = self.weights[schedule]
        isolation_factor = w_map['isolation_mult'] if is_isolated else 1.0

        raw_score = 0.0
        reasons = []

        if is_isolated and night_mode:
            reasons.append("Isolated area in Night Mode surveillance zone")
        elif is_isolated:
            reasons.append("Target pedestrian is isolated (> 8m from bystanders)")

        for item in signals:
            sig = item.get('signal')
            conf = float(item.get('confidence', 0.8))
            item_ts = item.get('timestamp', now)
            dt = max(0.0, now - item_ts)

            # Exponential decay: e^(-lambda * dt)
            decay = math.exp(-self.decay_constant * dt)
            base_weight = w_map.get(sig, 0.35)

            contribution = base_weight * conf * decay * isolation_factor
            raw_score += contribution

            # Generate explainable reason
            if sig == 'STALKING_TRAJECTORY':
                meta = item.get('metadata', {})
                reasons.append(f"Persistent trajectory following (sustained {meta.get('duration_seconds', 4.0)}s at {meta.get('distance_meters', 1.5)}m)")
            elif sig == 'VEHICLE_LOITERING_EGRESS':
                meta = item.get('metadata', {})
                reasons.append(f"Vehicle loitering & passenger egress near isolated pedestrian ({meta.get('loiter_seconds', 10)}s)")
            elif sig == 'ENCIRCLEMENT':
                reasons.append("Multi-subject encirclement detected (high angular variance)")
            elif sig == 'MOVEMENT_RESTRICTION':
                reasons.append("Pedestrian path obstructed / movement restriction")
            elif sig == 'DISTRESS_GESTURE':
                reasons.append("Active distress / defensive gesture detected")

        # Scale into 0-100 range with non-linear saturation
        risk_score = round(min(100.0, raw_score * 100.0), 1)

        # Categorize risk level
        if risk_score >= 80.0:
            level = 'RED'
        elif risk_score >= 65.0:
            level = 'ORANGE'
        elif risk_score >= 35.0:
            level = 'YELLOW'
        else:
            level = 'GREEN'

        # If zero reasons or low score, ensure clean benign output
        if not reasons and risk_score < 35.0:
            reasons.append("Normal pedestrian traffic flow (Zero threat detected)")

        # Remove duplicate reasons
        unique_reasons = list(dict.fromkeys(reasons))

        return risk_score, level, unique_reasons

def decayed_risk(events, now, half_life=300):
    engine = RiskEngine()
    score, _, _ = engine.compute_compound_risk(events, now=now)
    return score / 100.0
