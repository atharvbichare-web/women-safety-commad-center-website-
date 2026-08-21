from collections import defaultdict, deque
import time
from typing import Dict, List, Any, Optional

class TemporalEngine:
    """
    Rolling 30s to 10m sliding window sequence evaluator.
    Maintains temporal event buffers per camera and aggregates multi-factor correlation over time.
    """
    def __init__(self, window_seconds: float = 600.0):
        self.window_seconds = window_seconds
        # camera_id -> deque of (timestamp, event_dict)
        self.events: Dict[str, deque] = defaultdict(deque)

    def add_event(self, camera_id: str, event: Dict[str, Any], timestamp: Optional[float] = None) -> Dict[str, Any]:
        now = timestamp if timestamp is not None else time.time()
        q = self.events[camera_id]
        q.append((now, event))

        # Evict events outside the rolling window (default 10 minutes)
        while q and (now - q[0][0] > self.window_seconds):
            q.popleft()

        all_signals = set()
        signal_records = []
        for ts, ev in q:
            sig = ev.get('signal')
            if sig:
                all_signals.add(sig)
                signal_records.append({
                    'signal': sig,
                    'confidence': ev.get('confidence', 0.8),
                    'timestamp': ts,
                    'age_seconds': round(now - ts, 1),
                    'metadata': ev.get('metadata', {})
                })

        first_ts = q[0][0] if q else now
        duration_seconds = max(0.0, now - first_ts)

        # Multi-factor criteria: >= 2 distinct signals OR high-confidence distress gesture sustained over time
        qualifies = (len(all_signals) >= 2 and duration_seconds >= 30.0) or ('DISTRESS_GESTURE' in all_signals and duration_seconds >= 3.0)

        return {
            'signals': list(all_signals),
            'history': signal_records,
            'durationSeconds': round(duration_seconds, 1),
            'firstObservedAt': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime(first_ts)),
            'lastObservedAt': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime(now)),
            'qualifies': qualifies
        }

    # Backward compatibility
    def add(self, camera_id, event, now):
        return self.add_event(camera_id, event, now)
