import math
from typing import List, Tuple, Any

def calculate_crowd_density(person_count: int, area_sq_meters: float = 100.0) -> float:
    """Calculates people per square meter."""
    return person_count / max(area_sq_meters, 1.0)

def evaluate_isolation(target_ground_xy: Tuple[float, float], all_ground_xys: List[Tuple[float, float]], isolation_radius_m: float = 8.0) -> Dict[str, Any]:
    """
    Evaluates whether an individual is isolated in the surveillance field of view.
    Zero other pedestrians within isolation_radius_m (default 8 meters) flags high isolation.
    """
    tx, ty = target_ground_xy
    nearby_count = 0
    nearest_dist = float('inf')

    for gx, gy in all_ground_xys:
        if abs(gx - tx) < 1e-4 and abs(gy - ty) < 1e-4:
            continue
        dist = math.sqrt((gx - tx)**2 + (gy - ty)**2)
        if dist < nearest_dist:
            nearest_dist = dist
        if dist <= isolation_radius_m:
            nearby_count += 1

    is_isolated = nearby_count == 0
    isolation_score = 1.0 if is_isolated else max(0.0, 1.0 - (nearby_count / 4.0))

    return {
        'is_isolated': is_isolated,
        'nearby_pedestrians': nearby_count,
        'nearest_distance_m': round(nearest_dist, 2) if nearest_dist != float('inf') else 99.0,
        'isolation_score': round(isolation_score, 2)
    }

# Backward compatibility
def density(person_count, area_sq_m):
    return calculate_crowd_density(person_count, area_sq_m)

def isolation_score(neighbours, radius_m):
    return 1.0 if neighbours == 0 and radius_m >= 8 else 0.0
