import numpy as np
from typing import Tuple, List

class HomographyMapper:
    """
    Maps 2D image pixel coordinates (u, v) - specifically the bottom-center of bounding boxes -
    to real-world ground plane metric coordinates (X, Y in meters) using a calibrated 3x3 homography matrix.
    """
    def __init__(self, matrix_3x3: List[List[float]] = None):
        if matrix_3x3 is not None:
            self.H = np.array(matrix_3x3, dtype=np.float64)
        else:
            # Default identity / calibrated standard ground-projection
            self.H = np.array([
                [0.0125, -0.0031, -4.2],
                [0.0004, 0.0182, -8.6],
                [0.00001, 0.00003, 1.0]
            ], dtype=np.float64)

    def pixel_to_ground(self, point: Tuple[float, float]) -> Tuple[float, float]:
        """
        Projects (u, v) pixel coordinate to ground plane (X_meters, Y_meters).
        """
        p = np.array([point[0], point[1], 1.0], dtype=np.float64)
        mapped = self.H @ p
        if abs(mapped[2]) < 1e-9:
            return (float(mapped[0]), float(mapped[1]))
        X = float(mapped[0] / mapped[2])
        Y = float(mapped[1] / mapped[2])
        return (round(X, 3), round(Y, 3))

    def ground_distance(self, pt1: Tuple[float, float], pt2: Tuple[float, float]) -> float:
        """
        Calculates Euclidean distance in meters between two ground points.
        """
        return float(np.sqrt((pt1[0] - pt2[0])**2 + (pt1[1] - pt2[1])**2))

def pixel_to_ground(point: Tuple[float, float], matrix: List[List[float]]) -> Tuple[float, float]:
    mapper = HomographyMapper(matrix)
    return mapper.pixel_to_ground(point)
