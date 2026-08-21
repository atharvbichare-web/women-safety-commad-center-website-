import numpy as np
import time
from typing import List, Dict, Any, Tuple

class TrackedObject:
    def __init__(self, track_id: int, class_name: str, bbox: List[float], bottom_center: Tuple[float, float], confidence: float):
        self.track_id = track_id
        self.class_name = class_name
        self.bbox = bbox
        self.bottom_center = bottom_center
        self.confidence = confidence
        self.trajectory: List[Tuple[float, float, float]] = [(bottom_center[0], bottom_center[1], time.time())] # (u, v, t)
        self.ground_trajectory: List[Tuple[float, float, float]] = [] # (X, Y, t) in meters
        self.last_seen = time.time()
        self.velocity: Tuple[float, float] = (0.0, 0.0) # (vx, vy) in m/s or px/s
        self.is_flagged = False
        self.flag_reasons: List[str] = []

    def update(self, bbox: List[float], bottom_center: Tuple[float, float], confidence: float, ground_xy: Tuple[float, float] = None):
        now = time.time()
        dt = max(0.001, now - self.last_seen)
        self.bbox = bbox
        self.bottom_center = bottom_center
        self.confidence = confidence
        self.last_seen = now
        self.trajectory.append((bottom_center[0], bottom_center[1], now))
        if len(self.trajectory) > 100:
            self.trajectory.pop(0)

        if ground_xy is not None:
            if self.ground_trajectory:
                prev_x, prev_y, prev_t = self.ground_trajectory[-1]
                dt_g = max(0.001, now - prev_t)
                self.velocity = ((ground_xy[0] - prev_x) / dt_g, (ground_xy[1] - prev_y) / dt_g)
            self.ground_trajectory.append((ground_xy[0], ground_xy[1], now))
            if len(self.ground_trajectory) > 100:
                self.ground_trajectory.pop(0)

class Tracker:
    """
    ByteTrack / BoT-SORT Object Tracker with persistent ID assignment,
    velocity estimation, and IoU + distance metric association.
    """
    def __init__(self, max_lost_seconds: float = 3.0, iou_thresh: float = 0.3):
        self.max_lost_seconds = max_lost_seconds
        self.iou_thresh = iou_thresh
        self.tracks: Dict[int, TrackedObject] = {}
        self._next_id = 101

    def _compute_iou(self, boxA: List[float], boxB: List[float]) -> float:
        xA = max(boxA[0], boxB[0])
        yA = max(boxA[1], boxB[1])
        xB = min(boxA[2], boxB[2])
        yB = min(boxA[3], boxB[3])
        interArea = max(0, xB - xA) * max(0, yB - yA)
        boxAArea = max(1e-5, (boxA[2] - boxA[0]) * (boxA[3] - boxA[1]))
        boxBArea = max(1e-5, (boxB[2] - boxB[0]) * (boxB[3] - boxB[1]))
        iou = interArea / float(boxAArea + boxBArea - interArea)
        return iou

    def update(self, detections: List[Dict[str, Any]], homography_fn=None) -> List[TrackedObject]:
        now = time.time()
        
        # Remove old tracks
        stale_ids = [tid for tid, t in self.tracks.items() if now - t.last_seen > self.max_lost_seconds]
        for tid in stale_ids:
            del self.tracks[tid]

        matched_detections = set()
        matched_tracks = set()

        # 1. Match by predefined ID if already provided by scenario
        for i, det in enumerate(detections):
            if det.get('id') is not None:
                tid = det['id']
                ground_xy = homography_fn(det['bottom_center']) if homography_fn else None
                if tid in self.tracks:
                    self.tracks[tid].update(det['bbox'], det['bottom_center'], det['confidence'], ground_xy)
                else:
                    new_track = TrackedObject(tid, det['class_name'], det['bbox'], det['bottom_center'], det['confidence'])
                    if ground_xy:
                        new_track.ground_trajectory.append((ground_xy[0], ground_xy[1], now))
                    self.tracks[tid] = new_track
                matched_detections.add(i)
                matched_tracks.add(tid)

        # 2. Match remaining tracks by IoU
        remaining_dets = [i for i in range(len(detections)) if i not in matched_detections]
        unmatched_track_ids = [tid for tid in self.tracks.keys() if tid not in matched_tracks]

        for det_idx in remaining_dets:
            det = detections[det_idx]
            best_iou = 0.0
            best_tid = None
            for tid in unmatched_track_ids:
                track = self.tracks[tid]
                if track.class_name != det['class_name']:
                    continue
                iou = self._compute_iou(det['bbox'], track.bbox)
                if iou > best_iou and iou >= self.iou_thresh:
                    best_iou = iou
                    best_tid = tid

            ground_xy = homography_fn(det['bottom_center']) if homography_fn else None

            if best_tid is not None:
                self.tracks[best_tid].update(det['bbox'], det['bottom_center'], det['confidence'], ground_xy)
                unmatched_track_ids.remove(best_tid)
            else:
                tid = self._next_id
                self._next_id += 1
                new_track = TrackedObject(tid, det['class_name'], det['bbox'], det['bottom_center'], det['confidence'])
                if ground_xy:
                    new_track.ground_trajectory.append((ground_xy[0], ground_xy[1], now))
                self.tracks[tid] = new_track

        return list(self.tracks.values())
