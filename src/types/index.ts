export type Role = 'SUPER_ADMIN' | 'DISPATCHER' | 'PATROL_COMMANDER' | 'FIELD_OFFICER';

export interface User {
  id: string;
  name: string;
  badgeNumber: string;
  rank: string;
  role: Role;
  station: string;
  avatar: string;
  token?: string;
}

export type RiskLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export interface GeoZone {
  id: string;
  name: string;
  code: string;
  policeStation: string;
  division: 'Zone 1 (West)' | 'Zone 2 (Central)' | 'Zone 3 (East)' | 'Zone 4 (South)' | 'Zone 5 (North)';
  center: [number, number]; // [lat, lng]
  polygon: [number, number][]; // Array of [lat, lng]
  baselineRisk: number; // 0.0 - 1.0
  currentRiskScore: number;
  currentRiskLevel: RiskLevel;
  crimeDensityPerSqKm: number;
  areaSqKm?: number; // Calculated spatial footprint
  coverageRadiusMeters?: number; // Circular area radius
  vulnerabilityFactors: string[];
  keyLandmarks: string[];
  cctvCount: number;
  activePatrols: number;
}

export type CrimeCategory = 
  | 'VEHICLE_THEFT'
  | 'HOUSE_BREAKING'
  | 'CHAIN_SNATCHING'
  | 'ASSAULT'
  | 'WOMEN_SAFETY_EVE_TEASING'
  | 'NARCOTICS'
  | 'DRUNKEN_DRIVING'
  | 'CYBER_FRAUD';

export interface CrimeRecord {
  id: string;
  firNumber: string;
  category: CrimeCategory;
  title: string;
  timestamp: string;
  dayOfWeek: number; // 0 (Sun) to 6 (Sat)
  hourOfDay: number; // 0 to 23
  coordinates: [number, number];
  zoneId: string;
  zoneName: string;
  severityScore: number; // 1 to 5
  status: 'UNDER_INVESTIGATION' | 'CHARGE_SHEET_FILED' | 'CLOSED';
}

export type SosEmergencyType = 
  | 'WOMEN_SAFETY_THREAT'
  | 'PHYSICAL_ASSAULT'
  | 'ROBBERY_SNATCHING'
  | 'ROAD_ACCIDENT'
  | 'MEDICAL_DISTRESS'
  | 'STALKING_SUSPICION';

export type SosStatus = 
  | 'PENDING' 
  | 'VERIFYING' 
  | 'VERIFIED' 
  | 'DISPATCHED' 
  | 'EN_ROUTE' 
  | 'ON_SCENE' 
  | 'RESOLVED' 
  | 'FALSE_ALARM'
  | 'ACTIVE' 
  | 'ACKNOWLEDGED' 
  | 'DISMISSED';

export type SosPriority = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';

export interface VerificationFactor {
  name: string;
  score: number;
  description?: string;
  isPositive: boolean;
}

export interface IncidentTimelineEvent {
  timestamp: string;
  title: string;
  description: string;
  statusTag?: string;
}

export interface SosAlert {
  id: string;
  citizenId?: string;
  userId?: string;
  name?: string;
  userName: string;
  phone?: string;
  userPhone: string;
  userGender?: string;
  emergencyType: SosEmergencyType;
  coordinates: [number, number]; // [lat, lng]
  location?: { latitude: number; longitude: number } | [number, number];
  latitude?: number;
  longitude?: number;
  priority?: SosPriority;
  verificationStatus?: 'PENDING' | 'VERIFYING' | 'VERIFIED' | 'SUSPICIOUS' | 'NEEDS_REVIEW' | 'FALSE_ALARM';
  verificationScore?: number; // 0 to 100 (0-39: Needs Verification, 40-69: Suspicious, 70-100: High Confidence)
  verificationFactors?: VerificationFactor[];
  timeline?: IncidentTimelineEvent[];
  mediaUrl?: string;
  mediaType?: 'image' | 'video' | 'audio';
  photoUrl?: string;
  voiceUrl?: string;
  voiceDurationSeconds?: number;
  address: string;
  zoneId?: string;
  timestamp: string;
  status: SosStatus;
  batteryLevel?: number;
  audioRecordingUrl?: string;
  assignedUnitId?: string;
  assignedUnitName?: string;
  assignedVehicleId?: string;
  assignedOfficerId?: string;
  dispatchTime?: string;
  resolvedTime?: string;
  etaMinutes?: number;
  notes?: string[];
  resolvedAt?: string;
  resolutionMessage?: string;
  dismissedAt?: string;
  dismissReason?: string;
  isVerifiedReal?: boolean;
  isFakeDismissed?: boolean;
  sourceApp?: string;
}

export type VehicleType = 'SCORPIO_PATROL' | 'BOLERO_PCR' | 'ERTIGA_INTERCEPTOR' | 'BEAT_BIKE';
export type PatrolStatus = 'IDLE' | 'ON_PATROL' | 'DISPATCHED' | 'MAINTENANCE';

export interface PatrolMission {
  type: 'SOS_DISPATCH' | 'PATROL_ROUTE';
  targetId: string; // sosId or routeId
  targetName: string;
  progressPercent: number; // 0 to 100
  currentWaypointIndex: number;
  totalWaypoints: number;
  remainingDistanceKm: number;
  remainingSeconds: number;
  speedMultiplier: number;
  pathPoints: [number, number][];
  isCompleted: boolean;
  completedAt?: string;
}

export interface PatrolUnit {
  id: string;
  callSign: string;
  vehicleNumber: string;
  vehicleType: VehicleType;
  station: string;
  officerInCharge: string;
  officerContact: string;
  officerRank: string;
  crewCount: number;
  currentLocation: [number, number];
  heading: number;
  speedKmph: number;
  status: PatrolStatus;
  assignedSosId?: string;
  activeMission?: PatrolMission;
  targetWaypoints?: [number, number][];
  currentFuelPercent: number;
  lastUpdated: string;
}

export interface RecommendedPatrolRoute {
  id?: string;
  unitId: string;
  unitCallSign: string;
  suggestedAreaName?: string;
  targetZoneId?: string;
  priorityScore: number;
  estimatedCoverageMinutes: number;
  totalDistanceKm: number;
  status?: 'PENDING' | 'IN_PROGRESS' | 'COMPLETED';
  progressPercent?: number;
  completedAt?: string;
  waypoints: {
    name: string;
    coordinates: [number, number];
    riskScore: number;
    riskReason: string;
  }[];
  summary: string;
}

export type WeatherType = 'CLEAR' | 'RAIN' | 'HEATWAVE' | 'FOG';

export interface MLPredictionParams {
  timestamp?: string;
  dayOfWeek: number;
  hourOfDay: number;
  month: number;
  isFestival: boolean;
  weatherCondition: WeatherType;
}

export interface MLZoneRiskResult {
  zoneId: string;
  zoneName: string;
  riskScore: number; // 0.0 - 1.0
  riskLevel: RiskLevel;
  confidence: number;
  areaSqKm: number; // calculated area of zone
  coverageRadiusMeters: number; // dynamic circle radius in meters
  threatDensity: number; // risk per sq km
  projectedIncidents: number; // estimated count based on risk & density
  topRiskFactors: string[];
  suggestedPatrolFrequency: string;
}

export type BehaviourSignalType =
  | 'STALKING_TRAJECTORY'
  | 'VEHICLE_LOITERING_EGRESS'
  | 'ENCIRCLEMENT'
  | 'MOVEMENT_RESTRICTION'
  | 'DISTRESS_GESTURE';

export type SurveillanceRiskLevel = 'GREEN' | 'YELLOW' | 'ORANGE' | 'RED';

export interface CctvCamera {
  id: string;
  label: string;
  zoneId: string;
  latitude: number;
  longitude: number;
  online: boolean;
  streamUrl?: string;
  currentRiskLevel?: SurveillanceRiskLevel;
  currentRiskScore?: number;
  activeTrackCount?: number;
  lastUpdated?: string;
  fps?: number;
  resolution?: [number, number];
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
  is_isolated?: boolean;
}

export interface SurveillanceAlert {
  id: string;
  alert_id?: string;
  cameraId: string;
  camera_id?: string;
  zoneId?: string;
  locationLabel: string;
  signals: BehaviourSignalType[] | string[];
  confidence: number;
  durationSeconds?: number;
  firstObservedAt?: string;
  lastObservedAt?: string;
  riskScore: number;
  risk_score?: number;
  riskLevel?: SurveillanceRiskLevel;
  risk_level?: SurveillanceRiskLevel;
  reasons: string[];
  status: 'MONITOR' | 'OPERATOR_REVIEW' | 'ESCALATION_CANDIDATE' | 'ACKNOWLEDGED' | 'DISPATCHED' | 'CONFIRMED' | 'DISMISSED';
  requiresHumanConfirmation: boolean;
  automaticSosCreated: boolean;
  assignedPatrolUnitId?: string;
  operatorNotes?: string[];
  snapshotUrl?: string;
}

export interface CctvTelemetryFrame {
  camera_id: string;
  timestamp: string;
  tracks: TrackedSubject[];
  person_count: number;
  vehicle_count: number;
  density: number;
  is_isolated: boolean;
  night_mode: boolean;
  signals: string[];
  risk_score: number;
  risk_level: SurveillanceRiskLevel;
  reasons: string[];
  qualifies_for_alert: boolean;
  requires_human_confirmation: boolean;
  automatic_sos_created: boolean;
}

export interface SurveillanceScenario {
  id: string;
  name: string;
  description: string;
  category: 'BENIGN_VERIFICATION' | 'STALKING_THREAT' | 'VEHICLE_THREAT' | 'ENCIRCLEMENT_THREAT' | 'DISTRESS_GESTURE';
  isNightMode: boolean;
  expectedRiskLevel: SurveillanceRiskLevel;
  expectedOutcome: string;
  durationSeconds: number;
  steps: {
    timeSec: number;
    description: string;
    tracks: Partial<TrackedSubject>[];
    passengerEgress?: boolean;
  }[];
}

