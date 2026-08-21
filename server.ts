import express, { Request, Response } from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = parseInt(process.env.PORT || '3001', 10);

// Enable CORS for all external web & mobile applications (including AI Studio Citizen Apps)
app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'X-Citizen-App-ID', 'Accept']
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// --- In-Memory Datastore & Real-Time Dispatch Engine ---
interface ServerSosAlert {
  id: string;
  userId: string;
  userName: string;
  userPhone: string;
  userGender?: string;
  emergencyType: string;
  coordinates: [number, number];
  address: string;
  zoneId: string;
  timestamp: string;
  status: 'ACTIVE' | 'ACKNOWLEDGED' | 'DISPATCHED' | 'RESOLVED';
  batteryLevel: number;
  assignedUnitId?: string;
  assignedUnitName?: string;
  etaMinutes?: number;
  notes: string[];
  resolvedAt?: string;
  resolutionMessage?: string;
  sourceApp?: string;
  liveTracking?: {
    assignedUnitCallSign: string;
    vehicleNumber: string;
    officerInCharge: string;
    currentLocation: [number, number];
    speedKmph: number;
    heading: number;
    remainingDistanceKm: number;
    remainingSeconds: number;
    etaMinutes: number;
    progressPercent: number;
    isArrived: boolean;
  };
}

interface ServerPatrolUnit {
  id: string;
  callSign: string;
  vehicleNumber: string;
  type: string;
  currentLocation: [number, number];
  speedKmph: number;
  status: 'ON_PATROL' | 'DISPATCHED' | 'IDLE';
  officerInCharge: string;
  contactNumber: string;
  assignedSosId?: string;
  heading?: number;
  activeMission?: {
    type: 'SOS_DISPATCH' | 'PATROL_ROUTE';
    targetId: string;
    targetName: string;
    progressPercent: number;
    currentWaypointIndex: number;
    totalWaypoints: number;
    remainingDistanceKm: number;
    remainingSeconds: number;
    speedMultiplier: number;
    pathPoints: [number, number][];
    isCompleted: boolean;
  };
}

// Initial patrol fleet distributed around key sectors in Nagpur
let patrolUnits: ServerPatrolUnit[] = [
  {
    id: 'unit-chetak-01',
    callSign: 'CHETAK-01 (PCR Interceptor)',
    vehicleNumber: 'MH-31-BP-1001',
    type: 'FOUR_WHEELER',
    currentLocation: [21.1510, 79.0820],
    speedKmph: 52,
    status: 'ON_PATROL',
    officerInCharge: 'PSI Sachin Kale',
    contactNumber: '+91 98221 00101',
    heading: 135
  },
  {
    id: 'unit-garuda-04',
    callSign: 'GARUDA-04 (Quick Response Bike)',
    vehicleNumber: 'MH-31-EB-4004',
    type: 'TWO_WHEELER',
    currentLocation: [21.1410, 79.0620],
    speedKmph: 48,
    status: 'ON_PATROL',
    officerInCharge: 'HC Ramesh Shinde',
    contactNumber: '+91 98221 00104',
    heading: 45
  },
  {
    id: 'unit-damini-02',
    callSign: 'DAMINI-02 (Women Safety Squad)',
    vehicleNumber: 'MH-31-DM-2002',
    type: 'FOUR_WHEELER',
    currentLocation: [21.1620, 79.0840],
    speedKmph: 45,
    status: 'ON_PATROL',
    officerInCharge: 'PSI Meera Deshmukh',
    contactNumber: '+91 98221 00102',
    heading: 180
  },
  {
    id: 'unit-pcr-07',
    callSign: 'PCR-07 (Highway Patrol)',
    vehicleNumber: 'MH-31-HP-7007',
    type: 'FOUR_WHEELER',
    currentLocation: [21.1120, 79.0550],
    speedKmph: 60,
    status: 'ON_PATROL',
    officerInCharge: 'ASI Vikram Rathod',
    contactNumber: '+91 98221 00107',
    heading: 90
  },
  {
    id: 'unit-chetak-03',
    callSign: 'CHETAK-03 (East Division)',
    vehicleNumber: 'MH-31-BP-1003',
    type: 'FOUR_WHEELER',
    currentLocation: [21.1440, 79.1120],
    speedKmph: 50,
    status: 'ON_PATROL',
    officerInCharge: 'HC Suresh Tidke',
    contactNumber: '+91 98221 00103',
    heading: 270
  }
];

let sosAlerts: ServerSosAlert[] = [
  {
    id: 'sos-ngp-9012',
    userId: 'usr-cit-101',
    userName: 'Pooja Sharma',
    userPhone: '+91 98234 11201',
    userGender: 'Female',
    emergencyType: 'WOMEN_SAFETY_THREAT',
    coordinates: [21.1462, 79.0845],
    address: 'Near Variety Square, Sitabuldi Main Road, Nagpur',
    zoneId: 'zone-sitabuldi',
    timestamp: new Date(Date.now() - 1000 * 60 * 6).toISOString(),
    status: 'ACTIVE',
    batteryLevel: 68,
    notes: ['Citizen reported suspicious stalking near metro gate.'],
    sourceApp: 'https://ai.studio/apps/beaf30e3-a068-4727-80e1-09fa88d06c73'
  }
];

// Server-Sent Events subscribers list
const sseClients: Set<Response> = new Set();

function broadcastEvent(type: string, data: any) {
  const payload = `data: ${JSON.stringify({ type, data, timestamp: new Date().toISOString() })}\n\n`;
  sseClients.forEach(client => {
    try {
      client.write(payload);
    } catch (e) {
      sseClients.delete(client);
    }
  });
}

// Distance helper (Haversine formula in KM)
function calculateDistanceKm(coord1: [number, number], coord2: [number, number]): number {
  const R = 6371; // Earth's radius in km
  const dLat = (coord2[0] - coord1[0]) * Math.PI / 180;
  const dLon = (coord2[1] - coord1[1]) * Math.PI / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(coord1[0] * Math.PI / 180) * Math.cos(coord2[0] * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(2));
}

// Bearing helper
function calculateBearing(start: [number, number], end: [number, number]): number {
  const startLat = start[0] * Math.PI / 180;
  const startLng = start[1] * Math.PI / 180;
  const endLat = end[0] * Math.PI / 180;
  const endLng = end[1] * Math.PI / 180;
  const dLng = endLng - startLng;
  const y = Math.sin(dLng) * Math.cos(endLat);
  const x = Math.cos(startLat) * Math.sin(endLat) - Math.sin(startLat) * Math.cos(endLat) * Math.cos(dLng);
  let brng = Math.atan2(y, x) * 180 / Math.PI;
  return Math.round((brng + 360) % 360);
}

// Interpolate GPS points along path
function interpolatePath(start: [number, number], end: [number, number], steps: number = 25): [number, number][] {
  const points: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const frac = i / steps;
    // Add minor realistic road curves
    const wobble = Math.sin(frac * Math.PI) * 0.0006 * (Math.random() > 0.5 ? 1 : -1);
    const lat = Number((start[0] + (end[0] - start[0]) * frac + wobble).toFixed(5));
    const lng = Number((start[1] + (end[1] - start[1]) * frac + wobble * 0.8).toFixed(5));
    points.push([lat, lng]);
  }
  return points;
}

// --- API ENDPOINTS FIRST ---

// 1. Health check
app.get('/api/health', (req: Request, res: Response) => {
  res.json({
    status: 'ok',
    service: 'Nagpur Police Command Center Dial 112 Dispatch API',
    activeSosCount: sosAlerts.filter(s => s.status !== 'RESOLVED').length,
    activePatrolUnits: patrolUnits.length,
    timestamp: new Date().toISOString()
  });
});

// 2. Server-Sent Events (SSE) Stream for real-time live events
app.get('/api/v1/events', (req: Request, res: Response) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.flushHeaders();

  sseClients.add(res);

  // Send initial snapshot
  res.write(`data: ${JSON.stringify({ type: 'init', sosAlerts, patrolUnits, timestamp: new Date().toISOString() })}\n\n`);

  req.on('close', () => {
    sseClients.delete(res);
  });
});

// Also alias /api/sos/stream
app.get('/api/sos/stream', (req: Request, res: Response) => {
  res.redirect('/api/v1/events');
});

// 3. Citizen App SOS Ingestion Endpoint (POST /api/v1/sos & POST /api/sos)
const handleIncomingSos = (req: Request, res: Response) => {
  const body = req.body || {};

  // Extract coordinates with maximum flexibility (supports array, object, lat/lng, latitude/longitude)
  let lat = 21.1458;
  let lng = 79.0882;

  if (Array.isArray(body.coordinates) && body.coordinates.length >= 2) {
    lat = Number(body.coordinates[0]);
    lng = Number(body.coordinates[1]);
  } else if (body.coordinates && typeof body.coordinates === 'object') {
    lat = Number(body.coordinates.lat || body.coordinates.latitude || lat);
    lng = Number(body.coordinates.lng || body.coordinates.longitude || lng);
  } else if (body.latitude !== undefined && body.longitude !== undefined) {
    lat = Number(body.latitude);
    lng = Number(body.longitude);
  } else if (body.lat !== undefined && body.lng !== undefined) {
    lat = Number(body.lat);
    lng = Number(body.lng);
  }

  // Fallback defaults for testing
  const userName = body.name || body.userName || body.victimName || body.callerName || 'Citizen in Distress';
  const userPhone = body.phone || body.userPhone || body.phoneNumber || '+91 98000 11200';
  const emergencyType = body.emergencyType || body.type || 'WOMEN_SAFETY_THREAT';
  const address = body.address || body.locationName || body.landmark || `Near Zero Mile / Sitabuldi, Nagpur (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
  const batteryLevel = Number(body.batteryLevel || body.battery || Math.floor(Math.random() * 40 + 55));
  const sourceApp = body.sourceApp || req.headers['x-citizen-app-id']?.toString() || 'https://ai.studio/apps/beaf30e3-a068-4727-80e1-09fa88d06c73';
  const autoDispatch = body.autoDispatch !== false; // Default true for instant quick-response

  // Find closest patrol unit
  let closestUnit: ServerPatrolUnit | null = null;
  let minDistance = Infinity;

  patrolUnits.forEach(unit => {
    const dist = calculateDistanceKm(unit.currentLocation, [lat, lng]);
    if (dist < minDistance) {
      minDistance = dist;
      closestUnit = unit;
    }
  });

  const sosId = body.id || `sos-ngp-${Date.now().toString().slice(-4)}`;
  const etaMinutes = Math.max(1, Math.round((minDistance / 45) * 60));

  const newSos: ServerSosAlert = {
    id: sosId,
    userId: body.userId || `usr-${Date.now()}`,
    userName,
    userPhone,
    userGender: body.gender || body.userGender || 'Female',
    emergencyType,
    coordinates: [lat, lng],
    address,
    zoneId: 'zone-sitabuldi',
    timestamp: body.timestamp || new Date().toISOString(),
    status: autoDispatch && closestUnit ? 'DISPATCHED' : 'ACTIVE',
    batteryLevel,
    assignedUnitId: closestUnit ? (closestUnit as ServerPatrolUnit).id : undefined,
    assignedUnitName: closestUnit ? (closestUnit as ServerPatrolUnit).callSign : undefined,
    etaMinutes,
    notes: [
      `Emergency SOS received from Citizen App (${sourceApp}).`,
      closestUnit ? `Automatically assigned closest interceptor ${(closestUnit as ServerPatrolUnit).callSign} (ETA: ~${etaMinutes} mins).` : 'Awaiting dispatcher assignment.'
    ],
    sourceApp
  };

  // If auto-dispatching, start the live route animation on the unit
  if (autoDispatch && closestUnit) {
    const unit = closestUnit as ServerPatrolUnit;
    const pathPoints = interpolatePath(unit.currentLocation, [lat, lng], 24);
    unit.status = 'DISPATCHED';
    unit.assignedSosId = sosId;
    unit.speedKmph = 58;
    unit.activeMission = {
      type: 'SOS_DISPATCH',
      targetId: sosId,
      targetName: `${userName} (${emergencyType})`,
      progressPercent: 0,
      currentWaypointIndex: 0,
      totalWaypoints: pathPoints.length,
      remainingDistanceKm: minDistance,
      remainingSeconds: Math.round(minDistance * 65),
      speedMultiplier: 2.0,
      pathPoints,
      isCompleted: false
    };

    newSos.liveTracking = {
      assignedUnitCallSign: unit.callSign,
      vehicleNumber: unit.vehicleNumber,
      officerInCharge: unit.officerInCharge,
      currentLocation: unit.currentLocation,
      speedKmph: unit.speedKmph,
      heading: unit.heading || 0,
      remainingDistanceKm: minDistance,
      remainingSeconds: Math.round(minDistance * 65),
      etaMinutes,
      progressPercent: 0,
      isArrived: false
    };
  }

  // Prepend to list
  sosAlerts = [newSos, ...sosAlerts.filter(s => s.id !== sosId)];

  // Broadcast to Command Center and Citizen clients
  broadcastEvent('NEW_SOS_ALERT', newSos);
  broadcastEvent('PATROL_UNITS_UPDATE', patrolUnits);

  return res.status(201).json({
    success: true,
    sosId: newSos.id,
    status: newSos.status,
    userName: newSos.userName,
    emergencyType: newSos.emergencyType,
    assignedUnit: closestUnit ? {
      id: (closestUnit as ServerPatrolUnit).id,
      callSign: (closestUnit as ServerPatrolUnit).callSign,
      vehicleNumber: (closestUnit as ServerPatrolUnit).vehicleNumber,
      officerInCharge: (closestUnit as ServerPatrolUnit).officerInCharge,
      contactNumber: (closestUnit as ServerPatrolUnit).contactNumber
    } : null,
    etaMinutes: newSos.etaMinutes,
    trackingUrl: `/api/v1/sos/${newSos.id}/tracking`,
    message: `Dial 112 Command Center has received your emergency alert. ${closestUnit ? `Police Interceptor ${(closestUnit as ServerPatrolUnit).callSign} dispatched!` : 'Dispatching nearest unit.'}`
  });
};

app.post('/api/v1/sos', handleIncomingSos);
app.post('/api/sos', handleIncomingSos);
app.post('/api/v1/alerts', handleIncomingSos);
app.post('/api/alerts', handleIncomingSos);
app.post('/api/v1/emergency', handleIncomingSos);
app.post('/api/emergency', handleIncomingSos);
app.post('/api/v1/sos-alert', handleIncomingSos);
app.post('/api/sos-alert', handleIncomingSos);
app.post('/api/v1/sos/create', handleIncomingSos);
app.post('/api/sos/create', handleIncomingSos);
app.post('/api/webhook/citizen-sos', handleIncomingSos);
app.post('/api/v1/webhook/citizen-sos', handleIncomingSos);

// 4. Get all SOS Alerts (GET /api/v1/sos & GET /api/sos)
app.get(['/api/v1/sos', '/api/sos', '/api/v1/alerts', '/api/alerts', '/api/v1/emergency', '/api/emergency'], (req: Request, res: Response) => {
  const statusFilter = req.query.status as string;
  let results = sosAlerts;
  if (statusFilter && statusFilter !== 'ALL') {
    results = results.filter(s => s.status === statusFilter);
  }
  res.json({
    success: true,
    total: results.length,
    activeCount: results.filter(s => s.status !== 'RESOLVED').length,
    alerts: results
  });
});

// 5. Get Live Tracking details for single SOS (GET /api/v1/sos/:id & GET /api/v1/sos/:id/tracking)
app.get(['/api/v1/sos/:id', '/api/v1/sos/:id/tracking', '/api/sos/:id', '/api/sos/:id/tracking'], (req: Request, res: Response) => {
  const sosId = req.params.id;
  const alert = sosAlerts.find(s => s.id === sosId);

  if (!alert) {
    return res.status(404).json({ success: false, error: 'SOS record not found' });
  }

  const assignedUnit = alert.assignedUnitId ? patrolUnits.find(u => u.id === alert.assignedUnitId) : null;
  const mission = assignedUnit?.activeMission;

  const responseData = {
    success: true,
    id: alert.id,
    status: alert.status,
    userName: alert.userName,
    userPhone: alert.userPhone,
    emergencyType: alert.emergencyType,
    coordinates: alert.coordinates,
    address: alert.address,
    timestamp: alert.timestamp,
    batteryLevel: alert.batteryLevel,
    isResolved: alert.status === 'RESOLVED',
    resolvedAt: alert.resolvedAt || null,
    resolutionMessage: alert.resolutionMessage || (alert.status === 'RESOLVED' ? alert.notes?.slice(-1)[0] : null),
    assignedUnit: assignedUnit ? {
      id: assignedUnit.id,
      callSign: assignedUnit.callSign,
      vehicleNumber: assignedUnit.vehicleNumber,
      officerInCharge: assignedUnit.officerInCharge,
      contactNumber: assignedUnit.contactNumber,
      currentLocation: assignedUnit.currentLocation,
      speedKmph: assignedUnit.speedKmph,
      heading: assignedUnit.heading || 0
    } : null,
    liveTracking: mission ? {
      remainingDistanceKm: mission.remainingDistanceKm,
      remainingSeconds: mission.remainingSeconds,
      etaMinutes: Math.max(1, Math.round(mission.remainingSeconds / 60)),
      progressPercent: mission.progressPercent,
      isArrived: mission.isCompleted,
      unitCoordinates: assignedUnit?.currentLocation
    } : alert.liveTracking || null,
    notes: alert.notes
  };

  res.json(responseData);
});

// 6. Dispatch Unit to SOS (POST /api/v1/sos/:id/dispatch)
app.post(['/api/v1/sos/:id/dispatch', '/api/sos/:id/dispatch'], (req: Request, res: Response) => {
  const sosId = req.params.id;
  const unitId = req.body.unitId;

  const alert = sosAlerts.find(s => s.id === sosId);
  if (!alert) return res.status(404).json({ success: false, error: 'SOS alert not found' });

  let unit = unitId ? patrolUnits.find(u => u.id === unitId) : null;
  if (!unit) {
    // Find closest
    let minDist = Infinity;
    patrolUnits.forEach(u => {
      const d = calculateDistanceKm(u.currentLocation, alert.coordinates);
      if (d < minDist) {
        minDist = d;
        unit = u;
      }
    });
  }

  if (!unit) return res.status(400).json({ success: false, error: 'No available patrol unit' });

  const targetUnit = unit as ServerPatrolUnit;
  const distKm = calculateDistanceKm(targetUnit.currentLocation, alert.coordinates);
  const pathPoints = interpolatePath(targetUnit.currentLocation, alert.coordinates, 24);

  targetUnit.status = 'DISPATCHED';
  targetUnit.assignedSosId = alert.id;
  targetUnit.speedKmph = 58;
  targetUnit.activeMission = {
    type: 'SOS_DISPATCH',
    targetId: alert.id,
    targetName: `${alert.userName} (${alert.emergencyType})`,
    progressPercent: 0,
    currentWaypointIndex: 0,
    totalWaypoints: pathPoints.length,
    remainingDistanceKm: distKm,
    remainingSeconds: Math.round(distKm * 65),
    speedMultiplier: 2.0,
    pathPoints,
    isCompleted: false
  };

  alert.status = 'DISPATCHED';
  alert.assignedUnitId = targetUnit.id;
  alert.assignedUnitName = targetUnit.callSign;
  alert.etaMinutes = Math.max(1, Math.round(distKm / 45 * 60));
  alert.notes.push(`[DISPATCH] Assigned unit ${targetUnit.callSign}. Live GPS response route engaged.`);

  broadcastEvent('SOS_STATUS_CHANGED', alert);
  broadcastEvent('PATROL_UNITS_UPDATE', patrolUnits);

  res.json({
    success: true,
    alert,
    assignedUnit: targetUnit,
    message: `Unit ${targetUnit.callSign} dispatched to ${alert.userName}. Live tracking engaged.`
  });
});

// 7. Resolve Emergency (POST /api/v1/sos/:id/resolve)
app.post(['/api/v1/sos/:id/resolve', '/api/sos/:id/resolve'], (req: Request, res: Response) => {
  const sosId = req.params.id;
  const summary = req.body.summary || req.body.resolutionSummary || 'Situation stabilized by attending patrol team. Citizen is safe.';

  const alert = sosAlerts.find(s => s.id === sosId);
  if (!alert) return res.status(404).json({ success: false, error: 'SOS alert not found' });

  alert.status = 'RESOLVED';
  alert.resolvedAt = new Date().toISOString();
  alert.resolutionMessage = summary;
  alert.notes.push(`[RESOLVED] ${summary}`);

  if (alert.assignedUnitId) {
    const unit = patrolUnits.find(u => u.id === alert.assignedUnitId);
    if (unit) {
      unit.status = 'ON_PATROL';
      unit.assignedSosId = undefined;
      unit.activeMission = undefined;
    }
  }

  broadcastEvent('SOS_STATUS_CHANGED', alert);
  broadcastEvent('PATROL_UNITS_UPDATE', patrolUnits);
  broadcastEvent('EMERGENCY_RESOLVED', {
    sosId: alert.id,
    userName: alert.userName,
    resolutionMessage: summary,
    timestamp: alert.resolvedAt
  });

  res.json({
    success: true,
    alert,
    message: `Emergency ${alert.id} marked as RESOLVED. Scene secured.`
  });
});

// 7b. Dismiss Fake Emergency (POST /api/v1/sos/:id/dismiss)
app.post(['/api/v1/sos/:id/dismiss', '/api/sos/:id/dismiss'], (req: Request, res: Response) => {
  const sosId = req.params.id;
  const reason = req.body.reason || 'Alert assessed as fake or accidental trigger by police triage.';

  const alert = sosAlerts.find(s => s.id === sosId);
  if (!alert) return res.status(404).json({ success: false, error: 'SOS alert not found' });

  (alert as any).status = 'DISMISSED';
  alert.notes.push(`[DISMISSED / FAKE] ${reason}`);

  if (alert.assignedUnitId) {
    const unit = patrolUnits.find(u => u.id === alert.assignedUnitId);
    if (unit) {
      unit.status = 'ON_PATROL';
      unit.assignedSosId = undefined;
      unit.activeMission = undefined;
    }
  }

  broadcastEvent('SOS_STATUS_CHANGED', alert);
  broadcastEvent('PATROL_UNITS_UPDATE', patrolUnits);

  res.json({
    success: true,
    alert,
    message: `Emergency ${alert.id} marked as FAKE / DISMISSED.`
  });
});

// 8. Get Patrol Units (GET /api/v1/units)
app.get(['/api/v1/units', '/api/units'], (req: Request, res: Response) => {
  res.json({
    success: true,
    total: patrolUnits.length,
    units: patrolUnits
  });
});

// --- CCTV SURVEILLANCE & AI PIPELINE DATASTORE & GATEWAY ---
interface ServerCctvCamera {
  id: string;
  label: string;
  zoneId: string;
  latitude: number;
  longitude: number;
  online: boolean;
  streamUrl?: string;
  currentRiskLevel: 'GREEN' | 'YELLOW' | 'ORANGE' | 'RED';
  currentRiskScore: number;
  activeTrackCount: number;
  lastUpdated: string;
  fps: number;
}

interface ServerSurveillanceAlert {
  id: string;
  alert_id: string;
  cameraId: string;
  camera_id: string;
  zoneId: string;
  locationLabel: string;
  signals: string[];
  confidence: number;
  durationSeconds: number;
  firstObservedAt: string;
  lastObservedAt: string;
  riskScore: number;
  risk_score: number;
  riskLevel: 'GREEN' | 'YELLOW' | 'ORANGE' | 'RED';
  risk_level: 'GREEN' | 'YELLOW' | 'ORANGE' | 'RED';
  reasons: string[];
  status: 'MONITOR' | 'OPERATOR_REVIEW' | 'ESCALATION_CANDIDATE' | 'ACKNOWLEDGED' | 'DISPATCHED' | 'CONFIRMED' | 'DISMISSED';
  requiresHumanConfirmation: boolean;
  automaticSosCreated: boolean;
  assignedPatrolUnitId?: string;
  operatorNotes?: string[];
}

let cctvCameras: ServerCctvCamera[] = [
  { id: 'CAM-SIT-12', label: 'Sitabuldi Metro Gate & Interchange', zoneId: 'zone-sitabuldi', latitude: 21.1462, longitude: 79.0845, online: true, currentRiskLevel: 'GREEN', currentRiskScore: 14, activeTrackCount: 6, lastUpdated: new Date().toISOString(), fps: 15 },
  { id: 'CAM-LKS-04', label: 'Laxmi Nagar Square & Coaching Corridor', zoneId: 'zone-laxminagar', latitude: 21.1215, longitude: 79.0682, online: true, currentRiskLevel: 'GREEN', currentRiskScore: 18, activeTrackCount: 4, lastUpdated: new Date().toISOString(), fps: 15 },
  { id: 'CAM-CIV-01', label: 'Civil Lines High Court & VIP Corridor', zoneId: 'zone-civillines', latitude: 21.1558, longitude: 79.0712, online: true, currentRiskLevel: 'GREEN', currentRiskScore: 8, activeTrackCount: 3, lastUpdated: new Date().toISOString(), fps: 15 },
  { id: 'CAM-MAN-08', label: 'Manish Nagar Railway Underpass', zoneId: 'zone-manishnagar', latitude: 21.0965, longitude: 79.0825, online: true, currentRiskLevel: 'YELLOW', currentRiskScore: 42, activeTrackCount: 5, lastUpdated: new Date().toISOString(), fps: 15 },
  { id: 'CAM-ITP-03', label: 'IT Park & Gayatri Nagar Tech Corridor', zoneId: 'zone-itpark', latitude: 21.1255, longitude: 79.0520, online: true, currentRiskLevel: 'GREEN', currentRiskScore: 15, activeTrackCount: 2, lastUpdated: new Date().toISOString(), fps: 15 },
  { id: 'CAM-DHM-06', label: 'Dharampeth Children Traffic Park Road', zoneId: 'zone-dharampeth', latitude: 21.1410, longitude: 79.0590, online: true, currentRiskLevel: 'GREEN', currentRiskScore: 20, activeTrackCount: 7, lastUpdated: new Date().toISOString(), fps: 15 }
];

let surveillanceAlerts: ServerSurveillanceAlert[] = [
  {
    id: 'cctv-alert-man-01',
    alert_id: 'SOS-NAGPUR-2026-004',
    cameraId: 'CAM-MAN-08',
    camera_id: 'CAM-MAN-08',
    zoneId: 'zone-manishnagar',
    locationLabel: 'Manish Nagar Railway Underpass',
    signals: ['VEHICLE_LOITERING_EGRESS'],
    confidence: 0.88,
    durationSeconds: 38,
    firstObservedAt: new Date(Date.now() - 1000 * 60 * 4).toISOString(),
    lastObservedAt: new Date(Date.now() - 1000 * 60 * 1).toISOString(),
    riskScore: 68.5,
    risk_score: 68.5,
    riskLevel: 'ORANGE',
    risk_level: 'ORANGE',
    reasons: [
      'Stationary vehicle loitering near pedestrian (> 14s)',
      'Low density area (Night Mode)'
    ],
    status: 'OPERATOR_REVIEW',
    requiresHumanConfirmation: true,
    automaticSosCreated: false,
    operatorNotes: ['Surveillance AI flagged loitering sedan near unlit underpass walkway.']
  }
];

const alertDebounceMap = new Map<string, number>();
const ALERT_COOLDOWN_MS = 60_000;

// 9. CCTV Cameras Endpoints
app.get(['/api/cameras', '/api/v1/cameras'], (req: Request, res: Response) => {
  res.json({
    success: true,
    count: cctvCameras.length,
    cameras: cctvCameras
  });
});

app.post(['/api/cameras', '/api/v1/cameras'], (req: Request, res: Response) => {
  const { id, label, zoneId, latitude, longitude, streamUrl } = req.body || {};
  if (!id || !label || !latitude || !longitude) {
    return res.status(400).json({ error: 'Missing required camera fields (id, label, latitude, longitude).' });
  }
  const existing = cctvCameras.find(c => c.id === id);
  if (existing) {
    Object.assign(existing, { label, zoneId, latitude: Number(latitude), longitude: Number(longitude), streamUrl, online: true });
    return res.json({ success: true, camera: existing });
  }
  const newCam: ServerCctvCamera = {
    id,
    label,
    zoneId: zoneId || 'zone-sitabuldi',
    latitude: Number(latitude),
    longitude: Number(longitude),
    streamUrl: streamUrl || `rtsp://cctv.nagpurpolice.gov.in/${id.toLowerCase()}`,
    online: true,
    currentRiskLevel: 'GREEN',
    currentRiskScore: 10,
    activeTrackCount: 3,
    lastUpdated: new Date().toISOString(),
    fps: 15
  };
  cctvCameras.push(newCam);
  broadcastEvent('CAMERAS_UPDATE', cctvCameras);
  res.status(201).json({ success: true, camera: newCam });
});

app.post('/api/cameras/:id/start', (req: Request, res: Response) => {
  const cam = cctvCameras.find(c => c.id === req.params.id);
  if (!cam) return res.status(404).json({ error: 'Camera not found.' });
  cam.online = true;
  cam.lastUpdated = new Date().toISOString();
  broadcastEvent('CAMERAS_UPDATE', cctvCameras);
  res.json({ success: true, message: `Camera stream ${cam.id} started.`, camera: cam });
});

// 10. Surveillance Alerts Endpoints
app.get(['/api/surveillance/alerts', '/api/v1/surveillance/alerts'], (req: Request, res: Response) => {
  res.json({
    success: true,
    total: surveillanceAlerts.length,
    activeCandidates: surveillanceAlerts.filter(a => a.status === 'ESCALATION_CANDIDATE' || a.status === 'OPERATOR_REVIEW').length,
    alerts: surveillanceAlerts
  });
});

// 11. Ingest Risk Events from AI Engine
app.post(['/api/risk-events', '/api/v1/risk-events'], (req: Request, res: Response) => {
  const event = req.body || {};
  const cameraId = event.cameraId || event.camera_id;
  if (!cameraId) {
    return res.status(400).json({ error: 'Missing cameraId in risk event.' });
  }

  const locationLabel = event.locationLabel || cctvCameras.find(c => c.id === cameraId)?.label || 'Nagpur Hotspot';
  const signals = Array.isArray(event.signals) ? event.signals : ['STALKING_TRAJECTORY'];
  const confidence = Number(event.confidence || 0.88);
  const durationSeconds = Number(event.durationSeconds || 30);
  const riskScore = Number(event.riskScore || (signals.length * 28 + confidence * 45));
  const riskLevel = riskScore >= 80 ? 'RED' : riskScore >= 65 ? 'ORANGE' : riskScore >= 35 ? 'YELLOW' : 'GREEN';

  const reasons = Array.isArray(event.reasons) && event.reasons.length > 0 ? event.reasons : [
    'Persistent trajectory following (sustained at 1.4m)',
    'Low density area (Night Mode)'
  ];

  const previous = surveillanceAlerts.find(a => a.cameraId === cameraId && Date.now() - Date.parse(a.lastObservedAt) < 10 * 60_000);
  const qualifies = riskScore >= 80 || (signals.length >= 2 && durationSeconds >= 30);

  const alert: ServerSurveillanceAlert = {
    id: previous?.id || `cctv-alert-${Date.now()}`,
    alert_id: previous?.alert_id || `SOS-NAGPUR-${new Date().getFullYear()}-${String(surveillanceAlerts.length + 1).padStart(3, '0')}`,
    cameraId,
    camera_id: cameraId,
    zoneId: event.zoneId || 'zone-sitabuldi',
    locationLabel,
    signals,
    confidence,
    durationSeconds,
    firstObservedAt: previous?.firstObservedAt || event.observedAt || new Date().toISOString(),
    lastObservedAt: new Date().toISOString(),
    riskScore: Math.round(riskScore * 10) / 10,
    risk_score: Math.round(riskScore * 10) / 10,
    riskLevel,
    risk_level: riskLevel,
    reasons,
    status: qualifies ? 'ESCALATION_CANDIDATE' : 'OPERATOR_REVIEW',
    requiresHumanConfirmation: true,
    automaticSosCreated: false,
    operatorNotes: previous?.operatorNotes || []
  };

  if (previous) {
    Object.assign(previous, alert);
  } else {
    surveillanceAlerts.unshift(alert);
  }

  // Update camera state
  const cam = cctvCameras.find(c => c.id === cameraId);
  if (cam) {
    cam.currentRiskLevel = riskLevel;
    cam.currentRiskScore = riskScore;
    cam.lastUpdated = alert.lastObservedAt;
  }

  // Check 60s cooldown debouncer
  const debounceKey = `${alert.cameraId}:${alert.status}`;
  const lastTime = alertDebounceMap.get(debounceKey) || 0;
  const nowTime = Date.now();

  if (nowTime - lastTime >= ALERT_COOLDOWN_MS) {
    alertDebounceMap.set(debounceKey, nowTime);
    broadcastEvent('SURVEILLANCE_ALERT', alert);
  }

  broadcastEvent('CAMERAS_UPDATE', cctvCameras);

  res.status(202).json({
    success: true,
    alert,
    metadata: {
      alert_id: alert.alert_id,
      camera_id: alert.cameraId,
      risk_score: alert.riskScore,
      risk_level: alert.riskLevel,
      reasons: alert.reasons,
      status: alert.status
    },
    automaticSosCreated: false
  });
});

// 12. Acknowledge Alert
app.post(['/api/alerts/:id/acknowledge', '/api/v1/alerts/:id/acknowledge', '/api/surveillance/alerts/:id/acknowledge'], (req: Request, res: Response) => {
  const alertId = req.params.id;
  const alert = surveillanceAlerts.find(a => a.id === alertId || a.alert_id === alertId);
  if (!alert) return res.status(404).json({ error: 'Alert not found.' });
  alert.status = 'ACKNOWLEDGED';
  if (!alert.operatorNotes) alert.operatorNotes = [];
  alert.operatorNotes.push(`[ACKNOWLEDGED] Officer triage in progress (${new Date().toLocaleTimeString('en-IN')})`);
  broadcastEvent('SURVEILLANCE_ALERT_UPDATED', alert);
  res.json({ success: true, message: `Alert ${alert.id} acknowledged.`, alert });
});

// 13. Dispatch Patrol to Surveillance Alert
app.post(['/api/alerts/:id/dispatch', '/api/v1/alerts/:id/dispatch', '/api/surveillance/alerts/:id/dispatch'], (req: Request, res: Response) => {
  const alertId = req.params.id;
  const alert = surveillanceAlerts.find(a => a.id === alertId || a.alert_id === alertId);
  if (!alert) return res.status(404).json({ error: 'Alert not found.' });
  
  const cam = cctvCameras.find(c => c.id === alert.cameraId) || cctvCameras[0];
  const unitId = req.body.unitId;
  let targetUnit = unitId ? patrolUnits.find(u => u.id === unitId) : null;
  if (!targetUnit) {
    let minDist = Infinity;
    patrolUnits.forEach(u => {
      const d = calculateDistanceKm(u.currentLocation, [cam.latitude, cam.longitude]);
      if (d < minDist) {
        minDist = d;
        targetUnit = u;
      }
    });
  }

  if (targetUnit) {
    const distKm = calculateDistanceKm(targetUnit.currentLocation, [cam.latitude, cam.longitude]);
    const pathPoints = interpolatePath(targetUnit.currentLocation, [cam.latitude, cam.longitude], 24);
    targetUnit.status = 'DISPATCHED';
    targetUnit.assignedSosId = alert.id;
    targetUnit.speedKmph = 56;
    targetUnit.activeMission = {
      type: 'SOS_DISPATCH',
      targetId: alert.id,
      targetName: `AI CCTV ${alert.locationLabel}`,
      progressPercent: 0,
      currentWaypointIndex: 0,
      totalWaypoints: pathPoints.length,
      remainingDistanceKm: distKm,
      remainingSeconds: Math.round(distKm * 65),
      speedMultiplier: 2.0,
      pathPoints,
      isCompleted: false
    };

    alert.assignedPatrolUnitId = targetUnit.id;
  }

  alert.status = 'DISPATCHED';
  if (!alert.operatorNotes) alert.operatorNotes = [];
  alert.operatorNotes.push(`[DISPATCHED] Assigned patrol unit ${alert.assignedPatrolUnitId || 'CHETAK-01'} to CCTV sector.`);

  // Also create a linked high-priority SOS record in the command CAD
  const linkedSos: ServerSosAlert = {
    id: `sos-cctv-${alert.alert_id.toLowerCase().replace(/[^a-z0-9]/g, '-')}`,
    userId: 'cctv-ai-agent',
    userName: `AI Threat Flag (${alert.locationLabel})`,
    userPhone: 'CCTV HOTSPOT-112',
    userGender: 'Female',
    emergencyType: 'STALKING_SUSPICION',
    coordinates: [cam.latitude, cam.longitude],
    address: `${alert.locationLabel}, Nagpur Police Sector`,
    zoneId: cam.zoneId,
    timestamp: new Date().toISOString(),
    status: 'DISPATCHED',
    batteryLevel: 100,
    assignedUnitId: targetUnit?.id,
    assignedUnitName: targetUnit?.callSign,
    etaMinutes: 2,
    notes: [
      `Automated AI Surveillance escalation verified by Dispatcher.`,
      `Correlated Threats: ${alert.reasons.join('; ')}`
    ],
    sourceApp: 'Nagpur AI CCTV Pipeline'
  };

  sosAlerts = [linkedSos, ...sosAlerts.filter(s => s.id !== linkedSos.id)];

  broadcastEvent('NEW_SOS_ALERT', linkedSos);
  broadcastEvent('SURVEILLANCE_ALERT_UPDATED', alert);
  broadcastEvent('PATROL_UNITS_UPDATE', patrolUnits);

  res.json({
    success: true,
    message: `Patrol unit ${targetUnit?.callSign || 'CHETAK-01'} dispatched to ${alert.locationLabel}.`,
    alert,
    assignedUnit: targetUnit,
    linkedSos
  });
});

// 14. Confirm Alert
app.post(['/api/alerts/:id/confirm', '/api/v1/alerts/:id/confirm'], (req: Request, res: Response) => {
  const alertId = req.params.id;
  const alert = surveillanceAlerts.find(a => a.id === alertId || a.alert_id === alertId);
  if (!alert) return res.status(404).json({ error: 'Alert not found.' });
  alert.status = 'CONFIRMED';
  broadcastEvent('SURVEILLANCE_ALERT_UPDATED', alert);
  res.json({ success: true, alert });
});

// 15. Dismiss Alert
app.post(['/api/alerts/:id/dismiss', '/api/v1/alerts/:id/dismiss', '/api/surveillance/alerts/:id/dismiss'], (req: Request, res: Response) => {
  const alertId = req.params.id;
  const alert = surveillanceAlerts.find(a => a.id === alertId || a.alert_id === alertId);
  if (!alert) return res.status(404).json({ error: 'Alert not found.' });
  alert.status = 'DISMISSED';
  if (!alert.operatorNotes) alert.operatorNotes = [];
  alert.operatorNotes.push(`[DISMISSED] Operator triage classified as benign/normal: ${req.body.reason || 'Normal interaction'}`);
  
  const cam = cctvCameras.find(c => c.id === alert.cameraId);
  if (cam) {
    cam.currentRiskLevel = 'GREEN';
    cam.currentRiskScore = 12;
  }

  broadcastEvent('SURVEILLANCE_ALERT_UPDATED', alert);
  broadcastEvent('CAMERAS_UPDATE', cctvCameras);
  res.json({ success: true, message: `Alert ${alert.id} dismissed.`, alert });
});

// 16. Video Analysis Endpoint (POST /api/videos/analyze)
app.post(['/api/videos/analyze', '/api/v1/videos/analyze'], (req: Request, res: Response) => {
  const { cameraId, filename, mockScenario, durationSeconds } = req.body || {};
  const targetCamId = cameraId || 'CAM-SIT-12';
  const cam = cctvCameras.find(c => c.id === targetCamId) || cctvCameras[0];

  let maxRisk = 16.5;
  let signals: string[] = [];
  let reasons: string[] = ['Normal pedestrian flow. Zero threat detected.'];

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

  const generatedAlert: ServerSurveillanceAlert | null = maxRisk >= 65 ? {
    id: `cctv-alert-${Date.now()}`,
    alert_id: `SOS-NAGPUR-${new Date().getFullYear()}-${String(surveillanceAlerts.length + 1).padStart(3, '0')}`,
    cameraId: cam.id,
    camera_id: cam.id,
    zoneId: cam.zoneId,
    locationLabel: cam.label,
    signals,
    confidence: 0.94,
    durationSeconds: durationSeconds || 25,
    firstObservedAt: new Date().toISOString(),
    lastObservedAt: new Date().toISOString(),
    riskScore: maxRisk,
    risk_score: maxRisk,
    riskLevel: maxRisk >= 80 ? 'RED' : 'ORANGE',
    risk_level: maxRisk >= 80 ? 'RED' : 'ORANGE',
    reasons,
    status: 'ESCALATION_CANDIDATE',
    requiresHumanConfirmation: true,
    automaticSosCreated: false,
    operatorNotes: [`Ingested from test video analysis: ${filename || 'surveillance_clip.mp4'}`]
  } : null;

  if (generatedAlert) {
    surveillanceAlerts.unshift(generatedAlert);
    cam.currentRiskLevel = generatedAlert.riskLevel;
    cam.currentRiskScore = generatedAlert.riskScore;
    broadcastEvent('SURVEILLANCE_ALERT', generatedAlert);
    broadcastEvent('CAMERAS_UPDATE', cctvCameras);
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
});


// --- Server-side Live Vehicle Physics & Navigation Simulator ---
setInterval(() => {
  let updated = false;

  patrolUnits.forEach(unit => {
    if (unit.activeMission && unit.activeMission.pathPoints.length > 0) {
      const mission = unit.activeMission;
      const points = mission.pathPoints;
      const step = Math.max(1, Math.round(mission.speedMultiplier || 1));
      const nextIdx = Math.min(points.length - 1, mission.currentWaypointIndex + step);

      const currentPt = points[mission.currentWaypointIndex];
      const nextPt = points[nextIdx];

      if (currentPt && nextPt) {
        unit.currentLocation = nextPt;
        unit.heading = calculateBearing(currentPt, nextPt);
        mission.currentWaypointIndex = nextIdx;
        mission.progressPercent = Math.min(100, Math.round((nextIdx / (points.length - 1)) * 100));

        let remDist = 0;
        const remaining = points.slice(nextIdx);
        for (let i = 0; i < remaining.length - 1; i++) {
          remDist += calculateDistanceKm(remaining[i], remaining[i + 1]);
        }
        mission.remainingDistanceKm = Number(remDist.toFixed(2));
        mission.remainingSeconds = Math.max(0, Math.round((remDist / Math.max(20, unit.speedKmph)) * 3600));

        // Update SOS tracking snapshot
        if (mission.type === 'SOS_DISPATCH') {
          const sos = sosAlerts.find(s => s.id === mission.targetId);
          if (sos && sos.status === 'DISPATCHED') {
            sos.liveTracking = {
              assignedUnitCallSign: unit.callSign,
              vehicleNumber: unit.vehicleNumber,
              officerInCharge: unit.officerInCharge,
              currentLocation: unit.currentLocation,
              speedKmph: unit.speedKmph,
              heading: unit.heading || 0,
              remainingDistanceKm: mission.remainingDistanceKm,
              remainingSeconds: mission.remainingSeconds,
              etaMinutes: Math.max(1, Math.round(mission.remainingSeconds / 60)),
              progressPercent: mission.progressPercent,
              isArrived: nextIdx >= points.length - 1
            };
          }
        }

        updated = true;

        // Check if arrived at scene
        if (nextIdx >= points.length - 1 && !mission.isCompleted) {
          mission.isCompleted = true;

          if (mission.type === 'SOS_DISPATCH') {
            const sos = sosAlerts.find(s => s.id === mission.targetId);
            if (sos && sos.status !== 'RESOLVED') {
              const resolutionMsg = `Patrol unit ${unit.callSign} arrived at the emergency site. Citizen ${sos.userName} secured and Dial 112 emergency response successfully resolved.`;
              sos.status = 'RESOLVED';
              sos.resolvedAt = new Date().toISOString();
              sos.resolutionMessage = resolutionMsg;
              sos.notes.push(`[RESOLVED] ${resolutionMsg}`);

              broadcastEvent('EMERGENCY_RESOLVED', {
                sosId: sos.id,
                userName: sos.userName,
                unitCallSign: unit.callSign,
                resolutionMessage: resolutionMsg,
                timestamp: sos.resolvedAt
              });
              broadcastEvent('SOS_STATUS_CHANGED', sos);
            }
          }
        }
      }
    }
  });

  if (updated && sseClients.size > 0) {
    broadcastEvent('PATROL_UNITS_UPDATE', patrolUnits);
  }
}, 800);

// --- Vite Middleware Integration ---
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
    app.use('*', async (req: Request, res: Response, next) => {
      const url = req.originalUrl;
      try {
        let template = fs.readFileSync(path.resolve(__dirname, 'index.html'), 'utf-8');
        template = await vite.transformIndexHtml(url, template);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(template);
      } catch (e: any) {
        vite.ssrFixStacktrace(e);
        next(e);
      }
    });
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Nagpur Police Command Center Server running on http://0.0.0.0:${PORT}`);
    console.log(`Citizen App SOS Webhook API active at POST /api/v1/sos`);
  });
}

startServer();
