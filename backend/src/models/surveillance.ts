export type BehaviourSignal =
  | 'STALKING_TRAJECTORY'
  | 'VEHICLE_LOITERING_EGRESS'
  | 'ENCIRCLEMENT'
  | 'MOVEMENT_RESTRICTION'
  | 'DISTRESS_GESTURE';

export type AlertStatus =
  | 'MONITOR'
  | 'OPERATOR_REVIEW'
  | 'ESCALATION_CANDIDATE'
  | 'ACKNOWLEDGED'
  | 'DISPATCHED'
  | 'CONFIRMED'
  | 'DISMISSED';

export type RiskLevel = 'GREEN' | 'YELLOW' | 'ORANGE' | 'RED';

export interface CameraZone {
  id: string;
  name: string;
  policeStation: string;
  district: string;
  isHighRiskZone: boolean;
}

export interface Camera {
  id: string;
  label: string;
  zoneId: string;
  latitude: number;
  longitude: number;
  online: boolean;
  streamUrl?: string;
  currentRiskLevel?: RiskLevel;
  currentRiskScore?: number;
  activeTrackCount?: number;
  lastUpdated?: string;
}

export interface TrackedSubject {
  track_id: number;
  class_name: 'person' | 'car' | 'motorcycle' | 'bus' | 'truck';
  bbox: [number, number, number, number]; // [x1, y1, x2, y2]
  bottom_center: [number, number];
  ground_xy: [number, number];
  velocity: [number, number];
  confidence: number;
  is_flagged: boolean;
  flag_reasons: string[];
}

export interface RiskEvent {
  cameraId: string;
  zoneId: string;
  locationLabel: string;
  signals: BehaviourSignal[];
  confidence: number;
  durationSeconds: number;
  evidenceRefs?: string[];
  observedAt?: string;
  riskScore?: number;
  riskLevel?: RiskLevel;
  reasons?: string[];
}

export interface Alert extends RiskEvent {
  id: string;
  alert_id?: string;
  camera_id?: string;
  status: AlertStatus;
  firstObservedAt: string;
  lastObservedAt: string;
  riskScore: number;
  risk_score?: number;
  risk_level?: RiskLevel;
  reasons: string[];
  assignedPatrolUnitId?: string;
  operatorNotes?: string[];
  requiresHumanConfirmation: true;
  automaticSosCreated: false;
}
