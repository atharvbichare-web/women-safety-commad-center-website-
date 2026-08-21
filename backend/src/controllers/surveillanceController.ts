import { Request, Response } from 'express';
import { Alert, Camera, RiskEvent } from '../models/surveillance.js';
import { AlertDebouncer } from '../services/alertDebouncer.js';
import { SosOrchestrator } from '../services/sosOrchestrator.js';

export const initialCameras: Camera[] = [
  { id: 'CAM-SIT-12', label: 'Sitabuldi Metro Gate & Interchange', zoneId: 'zone-sitabuldi', latitude: 21.1462, longitude: 79.0845, online: true, currentRiskLevel: 'GREEN', currentRiskScore: 12 },
  { id: 'CAM-LKS-04', label: 'Laxmi Nagar Square & Coaching Corridor', zoneId: 'zone-laxminagar', latitude: 21.1215, longitude: 79.0682, online: true, currentRiskLevel: 'GREEN', currentRiskScore: 18 },
  { id: 'CAM-CIV-01', label: 'Civil Lines High Court & VIP Corridor', zoneId: 'zone-civillines', latitude: 21.1558, longitude: 79.0712, online: true, currentRiskLevel: 'GREEN', currentRiskScore: 8 },
  { id: 'CAM-MAN-08', label: 'Manish Nagar Railway Underpass', zoneId: 'zone-manishnagar', latitude: 21.0965, longitude: 79.0825, online: true, currentRiskLevel: 'YELLOW', currentRiskScore: 42 },
  { id: 'CAM-ITP-03', label: 'IT Park & Gayatri Nagar Tech Corridor', zoneId: 'zone-itpark', latitude: 21.1255, longitude: 79.0520, online: true, currentRiskLevel: 'GREEN', currentRiskScore: 15 },
  { id: 'CAM-DHM-06', label: 'Dharampeth Children Traffic Park Road', zoneId: 'zone-dharampeth', latitude: 21.1410, longitude: 79.0590, online: true, currentRiskLevel: 'GREEN', currentRiskScore: 22 }
];

export const cameras: Camera[] = [...initialCameras];
export const alerts: Alert[] = [];
export const debouncer = new AlertDebouncer(60_000);
export const orchestrator = new SosOrchestrator();

const allowedSignals = new Set([
  'STALKING_TRAJECTORY',
  'VEHICLE_LOITERING_EGRESS',
  'ENCIRCLEMENT',
  'MOVEMENT_RESTRICTION',
  'DISTRESS_GESTURE'
]);

export const listCameras = (_req: Request, res: Response) => {
  res.json({ success: true, count: cameras.length, cameras });
};

export const addCamera = (req: Request, res: Response) => {
  const { id, label, zoneId, latitude, longitude, streamUrl } = req.body;
  if (!id || !label || !latitude || !longitude) {
    return res.status(400).json({ error: 'Missing required camera fields (id, label, latitude, longitude).' });
  }
  const existing = cameras.find(c => c.id === id);
  if (existing) {
    Object.assign(existing, { label, zoneId, latitude, longitude, streamUrl, online: true });
    return res.json({ success: true, camera: existing });
  }
  const newCam: Camera = {
    id,
    label,
    zoneId: zoneId || 'zone-sitabuldi',
    latitude: Number(latitude),
    longitude: Number(longitude),
    streamUrl: streamUrl || `rtsp://cctv.nagpurpolice.gov.in/${id.toLowerCase()}`,
    online: true,
    currentRiskLevel: 'GREEN',
    currentRiskScore: 10
  };
  cameras.push(newCam);
  res.status(201).json({ success: true, camera: newCam });
};

export const startCameraStream = (req: Request, res: Response) => {
  const cam = cameras.find(c => c.id === req.params.id);
  if (!cam) return res.status(404).json({ error: 'Camera stream profile not found.' });
  cam.online = true;
  res.json({ success: true, message: `Camera stream ${cam.id} (${cam.label}) started at 15 FPS.`, camera: cam });
};

export const listAlerts = (_req: Request, res: Response) => {
  res.json({
    success: true,
    total: alerts.length,
    activeCandidates: alerts.filter(a => a.status === 'ESCALATION_CANDIDATE' || a.status === 'OPERATOR_REVIEW').length,
    alerts: [...alerts]
  });
};

export const ingestRiskEvent = (publish?: (alert: Alert) => void) => (req: Request, res: Response) => {
  const event = req.body as RiskEvent;
  if (!event?.cameraId || !event.locationLabel || !Array.isArray(event.signals) || !event.signals.every(s => allowedSignals.has(s))) {
    return res.status(400).json({ error: 'Invalid behavior-only risk event.' });
  }

  const previous = alerts.find(a => a.cameraId === event.cameraId && Date.now() - Date.parse(a.lastObservedAt) < 10 * 60_000);
  const signals = [...new Set([...(previous?.signals || []), ...event.signals])];
  const firstObservedAt = previous?.firstObservedAt || event.observedAt || new Date().toISOString();
  const durationSeconds = Math.max(event.durationSeconds || 0, (Date.now() - Date.parse(firstObservedAt)) / 1000);

  const rawScore = event.riskScore || Math.round((signals.length * 28 + (event.confidence || 0.8) * 45) * 10) / 10;
  const riskScore = Math.min(100, rawScore);
  const riskLevel = riskScore >= 80 ? 'RED' : riskScore >= 65 ? 'ORANGE' : riskScore >= 35 ? 'YELLOW' : 'GREEN';

  const reasons = event.reasons && event.reasons.length > 0 ? event.reasons : [
    'Persistent trajectory following',
    'Low density area (Night Mode)'
  ];

  const qualifies = (signals.length >= 2 && durationSeconds >= 30 && event.confidence >= 0.75) || riskScore >= 80;

  const alert: Alert = {
    id: previous?.id || `risk-${Date.now()}`,
    alert_id: previous?.alert_id || `SOS-NAGPUR-${new Date().getFullYear()}-${String(alerts.length + 1).padStart(3, '0')}`,
    camera_id: event.cameraId,
    cameraId: event.cameraId,
    zoneId: event.zoneId || 'zone-sitabuldi',
    locationLabel: event.locationLabel,
    signals: signals as any,
    confidence: Math.max(previous?.confidence || 0, event.confidence || 0.85),
    durationSeconds,
    firstObservedAt,
    lastObservedAt: new Date().toISOString(),
    riskScore,
    risk_score: riskScore,
    riskLevel,
    risk_level: riskLevel,
    reasons,
    status: qualifies ? 'ESCALATION_CANDIDATE' : signals.length >= 2 ? 'OPERATOR_REVIEW' : 'MONITOR',
    requiresHumanConfirmation: true,
    automaticSosCreated: false
  };

  if (previous) {
    Object.assign(previous, alert);
  } else {
    alerts.unshift(alert);
  }

  // Update camera state
  const cam = cameras.find(c => c.id === event.cameraId);
  if (cam) {
    cam.currentRiskLevel = riskLevel;
    cam.currentRiskScore = riskScore;
    cam.lastUpdated = alert.lastObservedAt;
  }

  if (alert.status !== 'MONITOR' && debouncer.shouldEmit(`${alert.cameraId}:${alert.status}`)) {
    if (publish) publish({ ...alert, signals: [...alert.signals] });
  }

  const explainableMetadata = orchestrator.generateAlertMetadata(alert);

  res.status(202).json({
    success: true,
    alert,
    metadata: explainableMetadata,
    automaticSosCreated: false
  });
};

export const acknowledgeAlert = (req: Request, res: Response) => {
  const alert = alerts.find(a => a.id === req.params.id || a.alert_id === req.params.id);
  if (!alert) return res.status(404).json({ error: 'Alert record not found.' });
  alert.status = 'ACKNOWLEDGED';
  if (!alert.operatorNotes) alert.operatorNotes = [];
  alert.operatorNotes.push(`[ACKNOWLEDGED] Officer triage in progress (${new Date().toLocaleTimeString('en-IN')})`);
  res.json({ success: true, message: `Alert ${alert.id} acknowledged by operator.`, alert });
};

export const dispatchPatrolToAlert = (req: Request, res: Response) => {
  const alert = alerts.find(a => a.id === req.params.id || a.alert_id === req.params.id);
  if (!alert) return res.status(404).json({ error: 'Alert record not found.' });
  const { unitId, notes } = req.body;
  alert.status = 'DISPATCHED';
  alert.assignedPatrolUnitId = unitId || 'CHETAK-01';
  if (!alert.operatorNotes) alert.operatorNotes = [];
  alert.operatorNotes.push(`[DISPATCHED] Assigned patrol unit ${alert.assignedPatrolUnitId}. ${notes || 'Immediate intercept ordered.'}`);
  res.json({
    success: true,
    message: `Patrol unit ${alert.assignedPatrolUnitId} dispatched to camera location ${alert.locationLabel}.`,
    alert
  });
};

export const confirmAlert = (req: Request, res: Response) => {
  const alert = alerts.find(a => a.id === req.params.id || a.alert_id === req.params.id);
  if (!alert) return res.status(404).json({ error: 'Alert not found.' });
  alert.status = 'CONFIRMED';
  res.json({
    success: true,
    confirmation: orchestrator.recordOperatorConfirmation(alert, req.body.operatorId || 'officer-on-duty'),
    alert
  });
};

export const dismissAlert = (req: Request, res: Response) => {
  const alert = alerts.find(a => a.id === req.params.id || a.alert_id === req.params.id);
  if (!alert) return res.status(404).json({ error: 'Alert not found.' });
  alert.status = 'DISMISSED';
  if (!alert.operatorNotes) alert.operatorNotes = [];
  alert.operatorNotes.push(`[DISMISSED] Operator classified as benign interaction / false alarm: ${req.body.reason || 'Normal conversation / walk'}`);
  res.json({ success: true, message: `Alert ${alert.id} dismissed.`, alert });
};

export const analyzeVideoFootage = (req: Request, res: Response) => {
  const { cameraId, filename, durationSeconds, mockScenario } = req.body;
  const targetCamId = cameraId || 'CAM-SIT-12';
  const cam = cameras.find(c => c.id === targetCamId) || cameras[0];

  // Perform behavioral analysis evaluation on test footage
  let maxRisk = 18;
  let signals: any[] = [];
  let reasons: string[] = ['Normal pedestrian movement flow. Zero threat detected.'];

  if (mockScenario === 'STALKING') {
    maxRisk = 88.5;
    signals = ['STALKING_TRAJECTORY'];
    reasons = [
      'Low density area (Night Mode)',
      'Persistent trajectory following sustained over 5.2s at 1.4m',
      'Target pedestrian isolated'
    ];
  } else if (mockScenario === 'VEHICLE_LOITERING') {
    maxRisk = 91.0;
    signals = ['VEHICLE_LOITERING_EGRESS'];
    reasons = [
      'Repeated vehicle return within 300s window',
      'Stationary vehicle loitering near pedestrian (> 12s)',
      'Passenger egress toward isolated individual'
    ];
  } else if (mockScenario === 'ENCIRCLEMENT') {
    maxRisk = 86.0;
    signals = ['ENCIRCLEMENT', 'MOVEMENT_RESTRICTION'];
    reasons = [
      'Multi-subject encirclement detected (circular variance: 0.74)',
      'Target enclosed in convex perimeter of 3 subjects'
    ];
  } else if (mockScenario === 'DISTRESS_GESTURE') {
    maxRisk = 94.0;
    signals = ['DISTRESS_GESTURE'];
    reasons = [
      'Active distress / defensive raised-hands posture detected',
      'High confidence pose gesture classification'
    ];
  }

  const generatedAlert: Alert | null = maxRisk >= 65 ? {
    id: `video-alert-${Date.now()}`,
    alert_id: `SOS-NAGPUR-${new Date().getFullYear()}-${String(alerts.length + 1).padStart(3, '0')}`,
    cameraId: cam.id,
    camera_id: cam.id,
    zoneId: cam.zoneId,
    locationLabel: cam.label,
    signals,
    confidence: 0.94,
    durationSeconds: durationSeconds || 15.0,
    firstObservedAt: new Date().toISOString(),
    lastObservedAt: new Date().toISOString(),
    riskScore: maxRisk,
    risk_score: maxRisk,
    riskLevel: maxRisk >= 80 ? 'RED' : 'ORANGE',
    risk_level: maxRisk >= 80 ? 'RED' : 'ORANGE',
    reasons,
    status: 'ESCALATION_CANDIDATE',
    requiresHumanConfirmation: true,
    automaticSosCreated: false
  } : null;

  if (generatedAlert) {
    alerts.unshift(generatedAlert);
  }

  res.json({
    success: true,
    filename: filename || 'test_cctv_footage.mp4',
    cameraId: cam.id,
    durationSeconds: durationSeconds || 30,
    maxRiskScore: maxRisk,
    riskLevel: maxRisk >= 80 ? 'RED' : maxRisk >= 65 ? 'ORANGE' : maxRisk >= 35 ? 'YELLOW' : 'GREEN',
    reasons,
    signals,
    alertCreated: generatedAlert !== null,
    alert: generatedAlert
  });
};
