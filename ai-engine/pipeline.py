import time
import numpy as np
from typing import Dict, List, Any, Optional

from detection.detector import Detector
from detection.tracker import Tracker
from analysis.homography import HomographyMapper
from analysis.behavior import BehaviorAnalyzer
from analysis.vehicle_analyzer import VehicleAnalyzer
from analysis.pose_gesture import PoseGestureAnalyzer
from analysis.density import calculate_crowd_density, evaluate_isolation
from events.temporal_engine import TemporalEngine
from risk.risk_engine import RiskEngine

class CameraPipeline:
    """
    Unified multi-threaded camera stream processing pipeline.
    Orchestrates detection, tracking, homography mapping, behavior FSMs,
    temporal correlation, and compound risk calculus.
    """
    def __init__(self, camera_id: str, camera_profile: Dict[str, Any] = None):
        self.camera_id = camera_id
        self.profile = camera_profile or {}
        
        # Initialize sub-modules
        self.detector = Detector()
        self.tracker = Tracker()
        
        homography_matrix = self.profile.get('homography')
        self.homography = HomographyMapper(homography_matrix)
        
        self.behavior = BehaviorAnalyzer()
        self.vehicle_analyzer = VehicleAnalyzer()
        self.pose_analyzer = PoseGestureAnalyzer()
        self.temporal = TemporalEngine()
        self.risk_engine = RiskEngine()

        self.last_frame_time = time.time()
        self.fps_counter = 0

    def process_frame(
        self,
        frame: Optional[np.ndarray] = None,
        scenario_detections: Optional[List[Dict[str, Any]]] = None,
        is_night_mode: bool = False,
        passenger_egress_flag: bool = False
    ) -> Dict[str, Any]:
        """
        Process a single CCTV frame (or simulated scene step).
        Returns complete structured telemetry payload.
        """
        now = time.time()
        
        # 1. Detection
        detections = self.detector.detect(frame, scenario_data=scenario_detections)
        
        # 2. Tracking with ground-plane homography projection
        tracks = self.tracker.update(detections, homography_fn=self.homography.pixel_to_ground)
        
        persons = [t for t in tracks if t.class_name == 'person']
        vehicles = [t for t in tracks if t.class_name in ['car', 'motorcycle', 'bus', 'truck']]

        # 3. Density & Isolation analysis
        ground_xys = [t.ground_trajectory[-1] for t in tracks if t.ground_trajectory]
        density_val = calculate_crowd_density(len(persons), 120.0)
        
        is_any_isolated = False
        for p in persons:
            if p.ground_trajectory:
                iso_result = evaluate_isolation(p.ground_trajectory[-1], ground_xys, isolation_radius_m=8.0)
                p.is_isolated = iso_result['is_isolated']
                if p.is_isolated:
                    is_any_isolated = True

        # 4. Behavioral interactions (Stalking, Encirclement, Path Blocking)
        behavior_signals = self.behavior.analyze_interactions(tracks, self.homography.pixel_to_ground, is_night_mode=is_night_mode)

        # 5. Vehicle State Machine & Loitering
        for v in vehicles:
            v_state, v_signals = self.vehicle_analyzer.update_vehicle(
                v,
                persons,
                is_passenger_egressing=passenger_egress_flag
            )
            behavior_signals.extend(v_signals)

        # 6. Pose & Gesture analysis
        for d in detections:
            if d.get('pose_keypoints'):
                pose_res = self.pose_analyzer.evaluate_pose(d['pose_keypoints'])
                if pose_res['is_distress']:
                    behavior_signals.append({
                        'signal': 'DISTRESS_GESTURE',
                        'confidence': pose_res['distress_score'],
                        'durationSeconds': 4.0,
                        'primaryTrackId': d.get('id', 101),
                        'metadata': {'gesture': pose_res['gesture']}
                    })

        # 7. Temporal buffer & Rolling window correlation
        temporal_correlation = {'signals': [], 'durationSeconds': 0.0, 'qualifies': False}
        for sig_item in behavior_signals:
            temporal_correlation = self.temporal.add_event(self.camera_id, sig_item, timestamp=now)

        # 8. Compound Risk Calculus
        risk_score, risk_level, reasons = self.risk_engine.compute_compound_risk(
            signals=temporal_correlation.get('history', behavior_signals),
            is_isolated=is_any_isolated,
            night_mode=is_night_mode,
            now=now
        )

        # Format tracks for telemetry serialization
        serialized_tracks = []
        for t in tracks:
            g_pt = t.ground_trajectory[-1] if t.ground_trajectory else (0.0, 0.0)
            serialized_tracks.append({
                'track_id': t.track_id,
                'class_name': t.class_name,
                'bbox': [round(x, 1) for x in t.bbox],
                'bottom_center': [round(x, 1) for x in t.bottom_center],
                'ground_xy': [round(g_pt[0], 2), round(g_pt[1], 2)],
                'velocity': [round(t.velocity[0], 2), round(t.velocity[1], 2)],
                'confidence': round(t.confidence, 2),
                'is_flagged': t.is_flagged or risk_level in ['ORANGE', 'RED'],
                'flag_reasons': t.flag_reasons
            })

        telemetry = {
            'camera_id': self.camera_id,
            'timestamp': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime(now)),
            'tracks': serialized_tracks,
            'person_count': len(persons),
            'vehicle_count': len(vehicles),
            'density': round(density_val, 3),
            'is_isolated': is_any_isolated,
            'night_mode': is_night_mode,
            'signals': temporal_correlation.get('signals', [s['signal'] for s in behavior_signals]),
            'risk_score': risk_score,
            'risk_level': risk_level,
            'reasons': reasons,
            'qualifies_for_alert': risk_level == 'RED' or (risk_level == 'ORANGE' and len(reasons) >= 2),
            'requires_human_confirmation': True,
            'automatic_sos_created': False
        }

        return telemetry

    # Backward compatibility
    def observe(self, signal: str, confidence: float, now: float):
        sig_item = {'signal': signal, 'confidence': confidence, 'timestamp': now}
        res = self.temporal.add_event(self.camera_id, sig_item, timestamp=now)
        return res
