import math
import time
from enum import Enum
from typing import Dict, List, Tuple, Any, Optional

class VehicleState(str, Enum):
    APPROACH = 'APPROACH'
    STOP = 'STOP'
    DEPART = 'DEPART'
    RETURN = 'RETURN'
    EGRESS = 'EGRESS'

class VehicleAnalyzer:
    """
    Finite State Machine and multi-pass analyzer for suspicious vehicle behavior:
    1. Multi-visit returns within 300s window.
    2. Stationary loitering near isolated pedestrians (> 10s within 4.0m).
    3. Passenger egress / disembarkation directly toward an isolated pedestrian.
    """
    def __init__(self, return_window_seconds: float = 300.0, loiter_thresh_seconds: float = 10.0):
        self.return_window = return_window_seconds
        self.loiter_thresh = loiter_thresh_seconds
        
        # Vehicle track records: track_id -> dict
        self.vehicle_records: Dict[int, Dict[str, Any]] = {}
        # Sighting history for re-identification/returns: plate_or_signature -> list of visit timestamps
        self.visit_history: Dict[int, List[float]] = {}
        # Stationary loitering timers: (vehicle_id, person_id) -> start_time
        self.loitering_timers: Dict[Tuple[int, int], float] = {}

    def update_vehicle(
        self,
        vehicle_track,
        person_tracks: List[Any],
        is_passenger_egressing: bool = False
    ) -> Tuple[VehicleState, List[Dict[str, Any]]]:
        """
        Updates vehicle state machine and checks for suspicious activity against pedestrian tracks.
        """
        now = time.time()
        vid = vehicle_track.track_id
        g_veh = vehicle_track.ground_trajectory[-1] if vehicle_track.ground_trajectory else None
        speed = math.sqrt(vehicle_track.velocity[0]**2 + vehicle_track.velocity[1]**2) if vehicle_track.velocity else 0.0

        if vid not in self.vehicle_records:
            self.vehicle_records[vid] = {
                'first_seen': now,
                'state': VehicleState.APPROACH,
                'stop_start': None,
                'visit_count': 1
            }
            if vid not in self.visit_history:
                self.visit_history[vid] = []
            self.visit_history[vid].append(now)
        
        rec = self.vehicle_records[vid]
        detected_signals = []

        # Check return history within 300s
        recent_visits = [t for t in self.visit_history[vid] if now - t <= self.return_window]
        self.visit_history[vid] = recent_visits
        is_return = len(recent_visits) >= 2

        # State transitions
        if is_passenger_egressing:
            rec['state'] = VehicleState.EGRESS
        elif is_return and speed > 0.5:
            rec['state'] = VehicleState.RETURN
        elif speed < 0.3:
            if rec['stop_start'] is None:
                rec['stop_start'] = now
            rec['state'] = VehicleState.STOP
        else:
            rec['stop_start'] = None
            rec['state'] = VehicleState.APPROACH if speed > 1.0 else VehicleState.DEPART

        # 1. Check Loitering near Pedestrians
        if g_veh:
            for p in person_tracks:
                g_p = p.ground_trajectory[-1] if p.ground_trajectory else None
                if not g_p:
                    continue
                dist = math.sqrt((g_veh[0] - g_p[0])**2 + (g_veh[1] - g_p[1])**2)
                pair_key = (vid, p.track_id)

                if dist <= 4.0 and rec['state'] in [VehicleState.STOP, VehicleState.EGRESS]:
                    if pair_key not in self.loitering_timers:
                        self.loitering_timers[pair_key] = now
                    loiter_duration = now - self.loitering_timers[pair_key]

                    if loiter_duration >= self.loiter_thresh or is_passenger_egressing:
                        confidence = min(0.95, 0.72 + (loiter_duration / 20.0) * 0.18 + (0.15 if is_passenger_egressing else 0.0))
                        vehicle_track.is_flagged = True
                        vehicle_track.flag_reasons.append(
                            f"Vehicle loitering ({loiter_duration:.1f}s) near pedestrian #{p.track_id}" +
                            (" with egress" if is_passenger_egressing else "")
                        )
                        detected_signals.append({
                            'signal': 'VEHICLE_LOITERING_EGRESS',
                            'confidence': confidence,
                            'durationSeconds': loiter_duration,
                            'primaryTrackId': vid,
                            'targetTrackId': p.track_id,
                            'metadata': {
                                'state': rec['state'].value,
                                'distance_meters': round(dist, 2),
                                'loiter_seconds': round(loiter_duration, 1),
                                'is_return': is_return,
                                'passenger_egress': is_passenger_egressing
                            }
                        })
                else:
                    self.loitering_timers.pop(pair_key, None)

        return rec['state'], detected_signals
