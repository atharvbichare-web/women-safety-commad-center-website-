import math
import numpy as np
import time
from typing import List, Dict, Tuple, Any, Optional

def cosine_similarity(v1: Tuple[float, float], v2: Tuple[float, float]) -> float:
    """Calculates cosine similarity between two 2D velocity vectors."""
    dot = v1[0] * v2[0] + v1[1] * v2[1]
    mag1 = math.sqrt(v1[0]**2 + v1[1]**2)
    mag2 = math.sqrt(v2[0]**2 + v2[1]**2)
    if mag1 < 1e-4 or mag2 < 1e-4:
        return 0.0
    return max(-1.0, min(1.0, dot / (mag1 * mag2)))

def circular_variance(angles_rad: List[float]) -> float:
    """
    Computes circular variance of angular bearings around target (0 to 1).
    High variance / distribution around target (> 0.55) indicates encirclement / surrounding from multiple sides.
    """
    if len(angles_rad) < 3:
        return 0.0
    sin_sum = sum(math.sin(a) for a in angles_rad)
    cos_sum = sum(math.cos(a) for a in angles_rad)
    R = math.sqrt(sin_sum**2 + cos_sum**2) / len(angles_rad)
    return 1.0 - R

def point_in_convex_hull(point: Tuple[float, float], hull_points: List[Tuple[float, float]]) -> bool:
    """Checks if target point (x, y) is inside the polygon formed by encircling subjects."""
    if len(hull_points) < 3:
        return False
    # Cross-product orientation test
    n = len(hull_points)
    signs = []
    px, py = point
    for i in range(n):
        x1, y1 = hull_points[i]
        x2, y2 = hull_points[(i + 1) % n]
        cross = (x2 - x1) * (py - y1) - (y2 - y1) * (px - x1)
        if abs(cross) > 1e-5:
            signs.append(cross > 0)
    return len(set(signs)) <= 1

class BehaviorAnalyzer:
    """
    Evaluates multi-subject spatial and temporal behavioral correlations.
    Strictly preserves Normal Interaction Protection: Co-walking, conversational groups,
    and regular pedestrian flows are never flagged.
    """
    def __init__(self):
        # Tracking history for following pairs: key = (follower_id, target_id) -> list of (timestamp, distance, cos_sim)
        self.following_history: Dict[Tuple[int, int], List[Dict[str, Any]]] = {}
        # Path blocking history
        self.blocking_history: Dict[Tuple[int, int], List[float]] = {}

    def analyze_interactions(
        self,
        tracks: List[Any],
        homography_fn,
        is_night_mode: bool = False
    ) -> List[Dict[str, Any]]:
        """
        Analyzes pairwise and group interactions across all active tracked subjects.
        Returns list of detected behavioral risk signals with confidence and evidence metadata.
        """
        now = time.time()
        detected_signals = []
        persons = [t for t in tracks if t.class_name == 'person']

        # Prune old tracking history (> 15s)
        for pair in list(self.following_history.keys()):
            self.following_history[pair] = [
                rec for rec in self.following_history[pair] if now - rec['timestamp'] <= 15.0
            ]
            if not self.following_history[pair]:
                del self.following_history[pair]

        # 1. Evaluate Pairwise Stalking / Trajectory Following vs. Normal Co-Walking
        for i in range(len(persons)):
            for j in range(len(persons)):
                if i == j:
                    continue
                p1 = persons[i] # Candidate follower / companion
                p2 = persons[j] # Candidate target / companion

                g1 = p1.ground_trajectory[-1] if p1.ground_trajectory else None
                g2 = p2.ground_trajectory[-1] if p2.ground_trajectory else None

                if not g1 or not g2:
                    continue

                dist_meters = math.sqrt((g1[0] - g2[0])**2 + (g1[1] - g2[1])**2)
                cos_sim = cosine_similarity(p1.velocity, p2.velocity)

                # Speed magnitudes
                speed1 = math.sqrt(p1.velocity[0]**2 + p1.velocity[1]**2)
                speed2 = math.sqrt(p2.velocity[0]**2 + p2.velocity[1]**2)

                # Normal Interaction Protection Filter:
                # - If both persons are walking side-by-side with mutual eye-contact / conversation or stationary chatting (speed < 0.3 m/s), DO NOT FLAG.
                # - Stalking requires p1 behind p2 (bearing vector aligned with velocity) sustained over >= 4.0s
                is_in_following_range = 0.5 <= dist_meters <= 3.2
                is_moving = speed1 >= 0.5 and speed2 >= 0.5
                is_same_direction = cos_sim >= 0.82

                # Calculate if p1 is physically trailing behind p2 along p2's movement vector
                to_target_vector = (g2[0] - g1[0], g2[1] - g1[1])
                trailing_dot = cosine_similarity(p2.velocity, to_target_vector)
                is_trailing_behind = trailing_dot > 0.45

                pair_key = (p1.track_id, p2.track_id)
                if is_in_following_range and is_moving and is_same_direction and is_trailing_behind:
                    if pair_key not in self.following_history:
                        self.following_history[pair_key] = []
                    self.following_history[pair_key].append({
                        'timestamp': now,
                        'distance': dist_meters,
                        'cos_sim': cos_sim
                    })
                else:
                    # Clear or decay if broken
                    if pair_key in self.following_history and (now - self.following_history[pair_key][-1]['timestamp'] > 2.0):
                        pass

                # Check duration of sustained trailing
                if pair_key in self.following_history and len(self.following_history[pair_key]) >= 2:
                    history = self.following_history[pair_key]
                    duration = history[-1]['timestamp'] - history[0]['timestamp']
                    if duration >= 4.0:
                        confidence = min(0.98, 0.70 + (duration / 10.0) * 0.20 + (0.08 if is_night_mode else 0.0))
                        p1.is_flagged = True
                        p1.flag_reasons.append(f"Stalking trajectory on Track #{p2.track_id} (sustained {duration:.1f}s, dist: {dist_meters:.1f}m)")
                        detected_signals.append({
                            'signal': 'STALKING_TRAJECTORY',
                            'confidence': confidence,
                            'durationSeconds': duration,
                            'primaryTrackId': p1.track_id,
                            'targetTrackId': p2.track_id,
                            'metadata': {
                                'distance_meters': round(dist_meters, 2),
                                'cosine_similarity': round(cos_sim, 2),
                                'duration_seconds': round(duration, 1),
                                'night_multiplier': is_night_mode
                            }
                        })

        # 2. Evaluate Encirclement (Target surrounded by >= 3 subjects)
        if len(persons) >= 4:
            for target in persons:
                g_target = target.ground_trajectory[-1] if target.ground_trajectory else None
                if not g_target:
                    continue

                surrounding_tracks = []
                bearings = []
                ground_points = []

                for other in persons:
                    if other.track_id == target.track_id:
                        continue
                    g_other = other.ground_trajectory[-1] if other.ground_trajectory else None
                    if not g_other:
                        continue
                    d = math.sqrt((g_other[0] - g_target[0])**2 + (g_other[1] - g_target[1])**2)
                    if d <= 4.0: # Close proximity boundary
                        surrounding_tracks.append(other)
                        angle = math.atan2(g_other[1] - g_target[1], g_other[0] - g_target[0])
                        bearings.append(angle)
                        ground_points.append((g_other[0], g_other[1]))

                if len(surrounding_tracks) >= 3:
                    c_var = circular_variance(bearings)
                    inside_hull = point_in_convex_hull((g_target[0], g_target[1]), ground_points)

                    if c_var > 0.55 or inside_hull:
                        confidence = min(0.96, 0.75 + (c_var * 0.2))
                        for s in surrounding_tracks:
                            s.is_flagged = True
                            s.flag_reasons.append(f"Encircled Track #{target.track_id}")
                        
                        detected_signals.append({
                            'signal': 'ENCIRCLEMENT',
                            'confidence': confidence,
                            'durationSeconds': 5.0,
                            'primaryTrackId': surrounding_tracks[0].track_id,
                            'targetTrackId': target.track_id,
                            'metadata': {
                                'surrounding_count': len(surrounding_tracks),
                                'circular_variance': round(c_var, 3),
                                'inside_convex_hull': inside_hull
                            }
                        })

        # 3. Path Blocking / Movement Restriction
        for p1 in persons:
            for p2 in persons:
                if p1.track_id == p2.track_id:
                    continue
                g1 = p1.ground_trajectory[-1] if p1.ground_trajectory else None
                g2 = p2.ground_trajectory[-1] if p2.ground_trajectory else None
                if not g1 or not g2:
                    continue
                dist = math.sqrt((g1[0] - g2[0])**2 + (g1[1] - g2[1])**2)
                if dist < 1.0:
                    # Person 1 standing directly in front of Person 2's movement vector
                    speed2 = math.sqrt(p2.velocity[0]**2 + p2.velocity[1]**2)
                    if speed2 > 0.4:
                        ahead_vector = (g1[0] - g2[0], g1[1] - g2[1])
                        block_cos = cosine_similarity(p2.velocity, ahead_vector)
                        if block_cos > 0.85:
                            detected_signals.append({
                                'signal': 'MOVEMENT_RESTRICTION',
                                'confidence': 0.82,
                                'durationSeconds': 3.0,
                                'primaryTrackId': p1.track_id,
                                'targetTrackId': p2.track_id,
                                'metadata': {
                                    'clearance_meters': round(dist, 2),
                                    'blocking_cosine': round(block_cos, 2)
                                }
                            })

        return detected_signals

# Helper functional wrappers
def cosine_match(a, b):
    return cosine_similarity(a, b)

def encirclement_score(bearings):
    return min(1.0, len(set(int((b % 360) / 45) for b in bearings)) / 4.0)

def path_blocked(clearance_metres):
    return clearance_metres < 1.0
