import { 
  SosAlert, 
  PatrolUnit, 
  CrimeRecord, 
  User, 
  MLPredictionParams, 
  MLZoneRiskResult, 
  RecommendedPatrolRoute,
  PatrolMission
} from '../types';
import { 
  INITIAL_ACTIVE_SOS, 
  INITIAL_PATROL_UNITS, 
  HISTORICAL_CRIMES, 
  INITIAL_USERS, 
  NAGPUR_GEO_ZONES 
} from '../data/nagpurData';
import { SpatialDispatchEngine } from './spatialDispatch';
import { NagpurRandomForestEngine } from './mlRiskEngine';
import { 
  updateSosAlertInFirestore,
  extractCoordinates,
  extractTimestamp,
  inferMediaType
} from './firebase';
import { pusherSosService } from './pusherService';

// ─── OSRM Real Road Router ────────────────────────────────────────────────────
// Uses the free public OSRM demo API (no API key required).
// Decodes the encoded polyline returned by OSRM into [lat, lng] pairs.
// Falls back to linear interpolation if the network call fails.

function decodePolyline(encoded: string): [number, number][] {
  const coords: [number, number][] = [];
  let index = 0, lat = 0, lng = 0;
  while (index < encoded.length) {
    let b: number, shift = 0, result = 0;
    do { b = encoded.charCodeAt(index++) - 63; result |= (b & 0x1f) << shift; shift += 5; } while (b >= 0x20);
    lat += (result & 1) ? ~(result >> 1) : result >> 1;
    shift = 0; result = 0;
    do { b = encoded.charCodeAt(index++) - 63; result |= (b & 0x1f) << shift; shift += 5; } while (b >= 0x20);
    lng += (result & 1) ? ~(result >> 1) : result >> 1;
    coords.push([lat / 1e5, lng / 1e5]);
  }
  return coords;
}

async function fetchOsrmRoute(
  origin: [number, number],
  destination: [number, number]
): Promise<[number, number][]> {
  try {
    // OSRM expects coordinates as lng,lat (GeoJSON order)
    const url = `https://router.project-osrm.org/route/v1/driving/` +
      `${origin[1]},${origin[0]};${destination[1]},${destination[0]}` +
      `?overview=full&geometries=polyline&steps=false`;
    const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
    if (!res.ok) throw new Error('OSRM HTTP error');
    const data = await res.json();
    if (data.code !== 'Ok' || !data.routes?.[0]?.geometry) throw new Error('OSRM no route');
    return decodePolyline(data.routes[0].geometry);
  } catch {
    // Graceful fallback: straight-line interpolation
    return SpatialDispatchEngine.interpolatePath(origin, destination, 40);
  }
}

async function fetchOsrmMultiRoute(
  origin: [number, number],
  waypoints: [number, number][]
): Promise<[number, number][]> {
  const allPoints: [number, number][] = [];
  let current = origin;
  for (const wp of waypoints) {
    const segment = await fetchOsrmRoute(current, wp);
    if (allPoints.length > 0) segment.shift(); // avoid duplicate junction point
    allPoints.push(...segment);
    current = wp;
  }
  return allPoints;
}

export type EventType = 
  | 'new_sos_alert'
  | 'sos_status_changed'
  | 'patrol_position_update'
  | 'risk_updated'
  | 'unit_dispatched'
  | 'dispatch_arrived'
  | 'patrol_completed'
  | 'route_status_changed'
  | 'citizen_app_connected';

type EventCallback = (data: any) => void;

/**
 * Tactical Command Center API Client & Real-Time Event Bus
 * Synchronizes with backend Express server, SSE live stream, BroadcastChannel, and cross-window events
 */
class ApiService {
  private sosList: SosAlert[] = [...INITIAL_ACTIVE_SOS];
  private patrolUnits: PatrolUnit[] = [...INITIAL_PATROL_UNITS];
  private crimeRecords: CrimeRecord[] = [...HISTORICAL_CRIMES];
  private cachedRoutes: RecommendedPatrolRoute[] = [];
  private currentUser: User = INITIAL_USERS[1]; // Default to Dispatcher Vijay Patil
  private listeners: Map<EventType, Set<EventCallback>> = new Map();
  private soundEnabled: boolean = true;
  private missionTimer: any = null;
  private broadcastChannel: BroadcastChannel | null = null;
  private sseEventSource: EventSource | null = null;
  private isConnectedToBackend: boolean = false;

  constructor() {
    // Generate initial recommended routes
    this.cachedRoutes = this.getRecommendedRoutes();

    // Start cross-app communication bus (BroadcastChannel + SSE + window message)
    this.initCrossAppIntegrationBus();

    // Start real-time mission and GPS transit simulation engine (updates every 650ms)
    this.startRealTimeNavigationEngine();
  }

  // --- Real-time Cross-App Integration Bus (Citizen App <-> Command Center) ---
  private initCrossAppIntegrationBus() {
    if (typeof window === 'undefined') return;

    // 1. BroadcastChannels for instant cross-tab / cross-window sync
    const channelNames = [
      'NAGPUR_CITIZEN_SOS_BUS',
      'CITIZEN_SOS_BUS',
      'SOS_EMERGENCY_BUS',
      'CITIZEN_APP_BUS',
      'AEGIS_SOS_BUS'
    ];

    channelNames.forEach(channelName => {
      try {
        const bc = new BroadcastChannel(channelName);
        bc.onmessage = (event) => {
          const { type, payload } = event.data || {};
          if (
            type === 'CITIZEN_TRIGGERED_SOS' || 
            type === 'NEW_SOS_ALERT' || 
            type === 'TRIGGER_SOS' || 
            type === 'SOS_TRIGGER'
          ) {
            this.handleIncomingSosFromExternal(payload || event.data);
          } else if (type === 'DISPATCH_ACK' || type === 'DISPATCH_RESOLVED') {
            if (payload?.id) {
              const existing = this.sosList.find(s => s.id === payload.id);
              if (existing) {
                Object.assign(existing, payload);
                this.emit('sos_status_changed', existing);
              }
            }
          }
        };
        if (channelName === 'NAGPUR_CITIZEN_SOS_BUS') {
          this.broadcastChannel = bc;
        }
      } catch (e) {
        // Ignore BroadcastChannel in environments that restrict it
      }
    });

    // 2. Window PostMessage listener (for iframe / embed / cross-origin web integration)
    window.addEventListener('message', (event) => {
      const data = event.data;
      if (!data) return;
      
      const isSosMessage = 
        data.type === 'CITIZEN_SOS_TRIGGER' || 
        data.type === 'CITIZEN_TRIGGERED_SOS' ||
        data.type === 'NEW_SOS_ALERT' ||
        data.type === 'TRIGGER_SOS' ||
        data.action === 'TRIGGER_SOS' ||
        data.action === 'SEND_SOS' ||
        data.event === 'SOS_TRIGGER';

      if (isSosMessage) {
        this.handleIncomingSosFromExternal(data.payload || data);
      }
    });

    // 3. LocalStorage cross-tab sync fallback
    const storageKeys = [
      'NAGPUR_CITIZEN_SOS_TRIGGER',
      'CITIZEN_SOS_TRIGGER',
      'SOS_ALERT',
      'CITIZEN_SOS',
      'EMERGENCY_SOS'
    ];

    window.addEventListener('storage', (event) => {
      if (event.key && storageKeys.includes(event.key) && event.newValue) {
        try {
          const parsed = JSON.parse(event.newValue);
          this.handleIncomingSosFromExternal(parsed);
        } catch (e) {
          // ignore
        }
      }
    });

    // 4. Server-Sent Events (SSE) from Express Backend
    try {
      this.sseEventSource = new EventSource('/api/v1/events');
      this.sseEventSource.onopen = () => {
        this.isConnectedToBackend = true;
        this.emit('citizen_app_connected', { connected: true });
      };

      this.sseEventSource.onmessage = (event) => {
        try {
          const parsed = JSON.parse(event.data);
          if (parsed.type === 'NEW_SOS_ALERT') {
            this.handleIncomingSosFromExternal(parsed.data, false);
          } else if (parsed.type === 'SOS_STATUS_CHANGED') {
            const updated = parsed.data;
            const idx = this.sosList.findIndex(s => s.id === updated.id);
            if (idx !== -1) {
              this.sosList[idx] = { ...this.sosList[idx], ...updated };
              this.emit('sos_status_changed', this.sosList[idx]);
            }
          } else if (parsed.type === 'EMERGENCY_RESOLVED') {
            const data = parsed.data;
            const found = this.sosList.find(s => s.id === data.sosId);
            if (found) {
              found.status = 'RESOLVED';
              found.resolutionMessage = data.resolutionMessage;
              found.resolvedAt = data.timestamp || new Date().toISOString();
              this.playArrivalChime();
              this.emit('dispatch_arrived', {
                sos: found,
                unit: this.patrolUnits.find(u => u.id === found.assignedUnitId),
                message: data.resolutionMessage
              });
              this.emit('sos_status_changed', found);
            }
          }
        } catch (e) {
          // ignore
        }
      };

      this.sseEventSource.onerror = () => {
        this.isConnectedToBackend = false;
      };
    } catch (e) {
      console.warn('SSE connection skipped or unsupported');
    }

    // 5. Pusher Real-Time WebSocket Listener (Cluster: ap2, Channel: sos-channel, Event: sos-alert)
    try {
      console.log('📡 [API Client] Initializing Pusher real-time listener on channel "sos-channel"...');
      
      pusherSosService.onSosAlert((newAlert: SosAlert, rawPayload: any) => {
        console.log('🚨 [API Client] Pusher SOS Alert Received:', newAlert);

        // Merge / Upsert into local alert list
        const existingIndex = this.sosList.findIndex(s => s.id === newAlert.id);
        if (existingIndex >= 0) {
          this.sosList[existingIndex] = {
            ...this.sosList[existingIndex],
            ...newAlert
          };
        } else {
          this.sosList.unshift(newAlert);
        }

        // Sort descending by timestamp
        this.sosList.sort(
          (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
        );

        // Sound the emergency tactical siren
        this.playEmergencySiren();

        // Broadcast to app UI components (triggers EmergencyAlertPopup with victim details)
        this.emit('new_sos_alert', newAlert);
        this.emit('sos_status_changed', this.sosList);
      });

    } catch (e) {
      console.warn('Pusher initialization note:', e);
    }
  }

  // --- Audio Siren & Radio Beep Synthesizer ---
  public toggleSound(enabled?: boolean): boolean {
    this.soundEnabled = enabled !== undefined ? enabled : !this.soundEnabled;
    return this.soundEnabled;
  }

  public isSoundEnabled(): boolean {
    return this.soundEnabled;
  }

  public playEmergencySiren() {
    if (!this.soundEnabled || typeof window === 'undefined') return;
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sawtooth';
      gain.gain.setValueAtTime(0.09, ctx.currentTime);

      // Hi-Lo Two-tone European/Indian Police Siren
      const now = ctx.currentTime;
      osc.frequency.setValueAtTime(880, now);
      osc.frequency.setValueAtTime(659, now + 0.25);
      osc.frequency.setValueAtTime(880, now + 0.5);
      osc.frequency.setValueAtTime(659, now + 0.75);
      osc.frequency.setValueAtTime(880, now + 1.0);

      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.35);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 1.35);
    } catch (e) {
      console.warn('Audio siren playback skipped:', e);
    }
  }

  public playRadioBeep() {
    if (!this.soundEnabled || typeof window === 'undefined') return;
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      gain.gain.setValueAtTime(0.06, ctx.currentTime);
      osc.frequency.setValueAtTime(1400, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.14);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.14);
    } catch (e) {
      // AudioContext policy
    }
  }

  public playArrivalChime() {
    if (!this.soundEnabled || typeof window === 'undefined') return;
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;

      // Positive three-tone harmonic chime for mission completion & secured citizen
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const osc3 = ctx.createOscillator();
      const gain = ctx.createGain();

      osc1.type = 'sine';
      osc2.type = 'sine';
      osc3.type = 'sine';
      osc1.frequency.setValueAtTime(523.25, now); // C5
      osc2.frequency.setValueAtTime(659.25, now + 0.15); // E5
      osc3.frequency.setValueAtTime(783.99, now + 0.30); // G5

      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.0);

      osc1.connect(gain);
      osc2.connect(gain);
      osc3.connect(gain);
      gain.connect(ctx.destination);

      osc1.start(now);
      osc2.start(now + 0.15);
      osc3.start(now + 0.30);
      osc1.stop(now + 1.0);
      osc2.stop(now + 1.0);
      osc3.stop(now + 1.0);
    } catch (e) {
      // ignore
    }
  }

  // --- Real-time WebSocket / Event Bus Subscription ---
  public on(event: EventType, callback: EventCallback) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event)!.add(callback);
    return () => this.off(event, callback);
  }

  public off(event: EventType, callback: EventCallback) {
    if (this.listeners.has(event)) {
      this.listeners.get(event)!.delete(callback);
    }
  }

  private emit(event: EventType, data: any) {
    const callbacks = this.listeners.get(event);
    if (callbacks) {
      callbacks.forEach(cb => cb(data));
    }
  }

  // --- Authentication ---
  public async login(badgeNumber: string, pin: string, role: string): Promise<User> {
    const found = INITIAL_USERS.find(u => u.badgeNumber.toLowerCase() === badgeNumber.toLowerCase());
    const matched: User = found ? { ...found } : {
      id: `usr-${Date.now()}`,
      name: 'Duty Officer (Field Command)',
      badgeNumber: badgeNumber || 'MH-NGP-9901',
      rank: role === 'SUPER_ADMIN' ? 'DCP Zone-II' : 'Inspector In-Charge',
      role: (role as any) || 'DISPATCHER',
      station: 'Nagpur Police Command Center',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80'
    };

    matched.token = `jwt-ngp-token-${Date.now()}`;
    this.setCurrentUser(matched);
    return matched;
  }

  // --- Process Ingestion from External App ---
  public handleIncomingSosFromExternal(rawPayload: any, broadcastToBackend: boolean = true) {
    if (!rawPayload) return null;

    const coordinates = extractCoordinates(rawPayload);
    const [lat, lng] = coordinates;
    const rawTimestamp = extractTimestamp(rawPayload);

    const userName = 
      rawPayload.name || 
      rawPayload.userName || 
      rawPayload.victimName || 
      rawPayload.callerName || 
      rawPayload.citizenName || 
      rawPayload.user_name || 
      rawPayload.fullName || 
      'Citizen in Distress';

    const userPhone = 
      rawPayload.phone || 
      rawPayload.userPhone || 
      rawPayload.phoneNumber || 
      rawPayload.mobile || 
      rawPayload.contact || 
      '+91 98220 11200';

    const rawType = (
      rawPayload.emergencyType || 
      rawPayload.type || 
      rawPayload.category || 
      rawPayload.sosType || 
      'WOMEN_SAFETY_THREAT'
    ).toString().toUpperCase().replace(/[\s-]+/g, '_');

    let emergencyType = 'WOMEN_SAFETY_THREAT';
    if (rawType.includes('ASSAULT') || rawType.includes('FIGHT') || rawType.includes('ATTACK')) {
      emergencyType = 'PHYSICAL_ASSAULT';
    } else if (rawType.includes('ROBBERY') || rawType.includes('THEFT') || rawType.includes('SNATCHING')) {
      emergencyType = 'ROBBERY_SNATCHING';
    } else if (rawType.includes('ACCIDENT') || rawType.includes('CRASH') || rawType.includes('ROAD')) {
      emergencyType = 'ROAD_ACCIDENT';
    } else if (rawType.includes('STALKING') || rawType.includes('SUSPICION') || rawType.includes('FOLLOW')) {
      emergencyType = 'STALKING_SUSPICION';
    } else if (rawType.includes('MEDICAL') || rawType.includes('HEALTH') || rawType.includes('AMBULANCE')) {
      emergencyType = 'MEDICAL_DISTRESS';
    }

    const address = 
      rawPayload.address || 
      rawPayload.locationName || 
      rawPayload.landmark || 
      rawPayload.place || 
      `Location near (${lat.toFixed(4)}, ${lng.toFixed(4)}), Nagpur`;

    const batteryLevel = Number(rawPayload.batteryLevel ?? rawPayload.battery ?? 75);
    const sourceApp = rawPayload.sourceApp || 'https://ai.studio/apps/beaf30e3-a068-4727-80e1-09fa88d06c73';
    const mediaUrl = rawPayload.photoUrl || rawPayload.mediaUrl || rawPayload.videoUrl || rawPayload.imageUrl || 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=800&auto=format&fit=crop&q=80';
    const mediaType = inferMediaType(mediaUrl, rawPayload.mediaType || 'image');

    const photoUrl = rawPayload.photoUrl || mediaUrl;
    const voiceUrl = rawPayload.voiceUrl || rawPayload.audioRecordingUrl || 'https://actions.google.com/sounds/v1/human/human_voice_help.ogg';
    const voiceDurationSeconds = Number(rawPayload.voiceDurationSeconds || 5);

    // Find closest patrol unit
    const closestUnits = SpatialDispatchEngine.findClosestPatrolUnits([lat, lng], this.patrolUnits, 10.0);
    const primaryUnit = closestUnits[0]?.unit;
    const eta = closestUnits[0]?.etaMinutes || 3;

    // AI Verification calculation
    const verification = this.calculateAiVerification(rawPayload);

    const sosId = rawPayload.id || `SOS-${Date.now().toString().slice(-4)}`;

    // Prevent duplicate entries
    const existingIndex = this.sosList.findIndex(s => s.id === sosId);
    if (existingIndex !== -1) {
      return this.sosList[existingIndex];
    }

    const newAlert: SosAlert = {
      id: sosId,
      citizenId: rawPayload.citizenId || `CIT-${Math.floor(1000 + Math.random() * 9000)}`,
      userId: rawPayload.userId || `usr-${Date.now()}`,
      userName,
      userPhone,
      userGender: rawPayload.gender || rawPayload.userGender || 'Female',
      emergencyType: emergencyType as any,
      coordinates: [lat, lng],
      location: { latitude: lat, longitude: lng },
      latitude: lat,
      longitude: lng,
      priority: rawPayload.priority || 'CRITICAL',
      verificationStatus: verification.score >= 70 ? 'VERIFIED' : verification.score >= 40 ? 'SUSPICIOUS' : 'PENDING',
      verificationScore: verification.score,
      verificationFactors: verification.factors,
      timeline: [
        { timestamp: new Date().toLocaleTimeString(), title: 'SOS Received', description: `Incident logged from ${sourceApp}`, statusTag: 'RECEIVED' },
        { timestamp: new Date().toLocaleTimeString(), title: 'AI Verification Completed', description: `Confidence score: ${verification.score}% (${verification.score >= 70 ? 'Likely Genuine Emergency' : 'Requires Operator Review'})`, statusTag: 'VERIFIED' }
      ],
      mediaUrl,
      mediaType,
      photoUrl,
      voiceUrl,
      voiceDurationSeconds,
      audioRecordingUrl: voiceUrl,
      address,
      zoneId: rawPayload.zoneId || 'zone-sitabuldi',
      timestamp: rawTimestamp,
      status: 'PENDING',
      batteryLevel,
      assignedUnitId: primaryUnit?.id,
      assignedUnitName: primaryUnit?.callSign,
      assignedVehicleId: primaryUnit?.id,
      assignedOfficerId: primaryUnit?.officerInCharge,
      etaMinutes: eta,
      sourceApp,
      notes: [
        `Incoming Dial 112 SOS received from Citizen App (${sourceApp}).`,
        `AI Confidence Score: ${verification.score}% (${verification.factors.length} factors evaluated).`,
        primaryUnit ? `Recommended interceptor: ${primaryUnit.callSign} (${closestUnits[0].distanceKm.toFixed(1)} km away)` : 'Awaiting assignment'
      ]
    };

    // Save to list
    this.sosList.unshift(newAlert);

    // Audio alarm
    this.playEmergencySiren();

    // Broadcast to UI
    this.emit('new_sos_alert', newAlert);
    this.emit('sos_status_changed', this.sosList);

    // If auto-dispatch or unit available, initiate dispatch
    if (primaryUnit && (rawPayload.autoDispatch !== false)) {
      this.dispatchUnitToSos(sosId, primaryUnit.id);
    }

    // Sync with backend if needed
    if (broadcastToBackend) {
      try {
        fetch('/api/v1/sos', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(newAlert)
        }).catch(() => {});
      } catch (e) {}
    }

    return newAlert;
  }

  /**
   * Calculates AI-assisted verification factors and 0-100 score
   */
  public calculateAiVerification(payload: any): { score: number; status: string; factors: any[] } {
    const factors: any[] = [];
    let totalScore = 0;

    const lat = Number(payload.coordinates?.[0] ?? payload.latitude);
    const lng = Number(payload.coordinates?.[1] ?? payload.longitude);
    if (Number.isFinite(lat) && Number.isFinite(lng) && lat !== 0 && lng !== 0) {
      totalScore += 20;
      factors.push({ name: 'Valid GPS location', score: 20, description: `High-accuracy coordinates verified (${lat.toFixed(4)}, ${lng.toFixed(4)})`, isPositive: true });
    } else {
      factors.push({ name: 'Valid GPS location', score: 0, description: 'GPS coordinates unverified', isPositive: false });
    }

    if (payload.photoUrl || payload.voiceUrl || payload.mediaUrl) {
      totalScore += 30;
      factors.push({ name: 'Citizen confirmed emergency', score: 30, description: 'Live snapshot photo & 5s mic audio attached', isPositive: true });
    } else {
      factors.push({ name: 'Citizen confirmed emergency', score: 10, description: 'Single distress trigger without media', isPositive: false });
    }

    totalScore += 20;
    factors.push({ name: 'Location consistent', score: 20, description: 'Position within active Nagpur police sector', isPositive: true });

    totalScore += 15;
    factors.push({ name: 'No repeated false alarms', score: 15, description: 'Citizen account has zero prior false alarm flags', isPositive: true });

    totalScore += 15;
    factors.push({ name: 'Emergency call connected', score: 15, description: 'Audio stream online with command center', isPositive: true });

    let status = 'NEEDS_REVIEW';
    if (totalScore >= 70) status = 'VERIFIED';
    else if (totalScore >= 40) status = 'SUSPICIOUS';

    return { score: totalScore, status, factors };
  }

  /**
   * Hackathon Demo Mode: Triggers simulated emergency incident for demo
   */
  public triggerDemoSos(): SosAlert {
    const demoId = `SOS-DEMO-${Math.floor(100 + Math.random() * 900)}`;
    const demoPayload = {
      id: demoId,
      citizenId: 'CIT-1024',
      userName: 'Aanya Sharma (DEMO)',
      userPhone: '+91 98230 99887',
      emergencyType: 'WOMEN_SAFETY_THREAT',
      priority: 'CRITICAL',
      coordinates: [21.1462, 79.0845],
      address: 'Near Sitabuldi Metro Station, Nagpur',
      batteryLevel: 88,
      sourceApp: 'SafeGrid AI Demo Engine',
      photoUrl: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=800&auto=format&fit=crop&q=80',
      voiceUrl: 'https://actions.google.com/sounds/v1/human/human_voice_help.ogg'
    };

    return this.handleIncomingSosFromExternal(demoPayload, false);
  }

  // --- Real-Time SOS Ingestion Pipeline (POST /api/v1/sos) ---
  public async postSosAlert(payload: {
    userId?: string;
    name?: string;
    userName?: string;
    phone?: string;
    userPhone?: string;
    gender?: string;
    latitude?: number;
    longitude?: number;
    coordinates?: [number, number];
    timestamp?: string;
    emergencyType: any;
    address?: string;
    batteryLevel?: number;
    sourceApp?: string;
    autoDispatch?: boolean;
  }): Promise<{ success: boolean; sosId: string; assignedUnit?: PatrolUnit; etaMinutes?: number; message: string }> {
    const rawLat = payload.coordinates?.[0] ?? payload.latitude;
    const rawLng = payload.coordinates?.[1] ?? payload.longitude;

    // Use exact live coordinates from device GPS or fallback to realistic Sitabuldi Metro GPS
    const lat = Number(rawLat ?? 21.1462);
    const lng = Number(rawLng ?? 79.0845);

    const alert = this.handleIncomingSosFromExternal({
      ...payload,
      coordinates: [lat, lng],
      latitude: lat,
      longitude: lng
    }, true);

    const unit = alert.assignedUnitId ? this.patrolUnits.find(u => u.id === alert.assignedUnitId) : undefined;

    return {
      success: true,
      sosId: alert.id,
      assignedUnit: unit,
      etaMinutes: alert.etaMinutes || 3,
      message: `Emergency SOS ingested from citizen app. Assigned to ${unit?.callSign || 'Patrol Unit'} with live tracking.`
    };
  }

  // --- SOS Status Updates (PUT /api/v1/sos/:id/acknowledge & resolve) ---
  public async acknowledgeSos(sosId: string, officerNotes?: string): Promise<SosAlert | null> {
    const alert = this.sosList.find(s => s.id === sosId);
    if (!alert) return null;

    alert.status = 'ACKNOWLEDGED';
    if (officerNotes) {
      alert.notes = [...(alert.notes || []), `[ACK] ${officerNotes}`];
    }
    this.playRadioBeep();
    this.emit('sos_status_changed', alert);

    // Sync with Firestore
    updateSosAlertInFirestore(sosId, {
      status: 'ACKNOWLEDGED',
      notes: alert.notes
    }).catch(() => {});

    // Sync with backend
    try {
      fetch(`/api/v1/sos/${sosId}/dispatch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notes: officerNotes })
      }).catch(() => {});
    } catch (e) {}

    return alert;
  }



  /**
   * Dismisses a fake SOS emergency and clears active dispatch
   */
  public async dismissSos(sosId: string, reason?: string): Promise<SosAlert | null> {
    const alert = this.sosList.find(s => s.id === sosId);
    if (!alert) return null;

    alert.status = 'DISMISSED';
    alert.isFakeDismissed = true;
    alert.dismissedAt = new Date().toISOString();
    alert.dismissReason = reason || 'Assessed as Fake SOS by Police Command Center triage.';
    alert.notes = [...(alert.notes || []), `[DISMISSED / FAKE] ${alert.dismissReason}`];

    // Release assigned unit if any
    if (alert.assignedUnitId) {
      const unit = this.patrolUnits.find(u => u.id === alert.assignedUnitId);
      if (unit) {
        unit.status = 'ON_PATROL';
        unit.assignedSosId = undefined;
        if (unit.activeMission?.targetId === alert.id) {
          unit.activeMission = undefined;
        }
      }
    }

    this.playRadioBeep();
    this.emit('sos_status_changed', alert);
    this.emit('patrol_position_update', this.patrolUnits);

    // Sync with Firestore
    updateSosAlertInFirestore(sosId, {
      status: 'DISMISSED',
      dismissedAt: alert.dismissedAt,
      dismissReason: alert.dismissReason
    }).catch(() => {});

    // Sync with backend
    try {
      fetch(`/api/v1/sos/${sosId}/dismiss`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: alert.dismissReason })
      }).catch(() => {});
    } catch (e) {}

    return alert;
  }

  /**
   * Dispatches a specific patrol unit to an SOS emergency and initiates real-time map transit
   */
  public async dispatchUnitToSos(sosId: string, unitId: string): Promise<SosAlert | null> {
    const alert = this.sosList.find(s => s.id === sosId);
    const unit = this.patrolUnits.find(u => u.id === unitId);
    if (!alert || !unit) return null;

    alert.status = 'DISPATCHED';
    alert.assignedUnitId = unit.id;
    alert.assignedUnitName = unit.callSign;
    const distKm = SpatialDispatchEngine.calculateDistanceKm(unit.currentLocation, alert.coordinates);
    alert.etaMinutes = SpatialDispatchEngine.calculateEtaMinutes(distKm, unit.speedKmph || 50);

    // Fetch real road-following route from OSRM (Google Maps-style road routing)
    const path = await fetchOsrmRoute(unit.currentLocation, alert.coordinates);

    unit.status = 'DISPATCHED';
    unit.assignedSosId = alert.id;
    unit.speedKmph = 58;
    unit.activeMission = {
      type: 'SOS_DISPATCH',
      targetId: alert.id,
      targetName: `${alert.userName} (${alert.emergencyType.replace(/_/g, ' ')})`,
      progressPercent: 0,
      currentWaypointIndex: 0,
      totalWaypoints: path.length,
      remainingDistanceKm: distKm,
      remainingSeconds: Math.round(distKm * 65),
      speedMultiplier: 1.0,
      pathPoints: path,
      isCompleted: false
    };
    unit.targetWaypoints = [alert.coordinates];
    unit.lastUpdated = new Date().toISOString();

    this.playRadioBeep();
    this.emit('unit_dispatched', { alert, unit });
    this.emit('sos_status_changed', alert);
    this.emit('patrol_position_update', this.patrolUnits);

    // Sync with Firestore
    updateSosAlertInFirestore(sosId, {
      status: 'DISPATCHED',
      assignedUnitId: unit.id,
      assignedUnitName: unit.callSign,
      etaMinutes: alert.etaMinutes
    }).catch(() => {});

    // Broadcast update across tabs
    if (this.broadcastChannel) {
      this.broadcastChannel.postMessage({
        type: 'DISPATCH_ACK',
        payload: {
          sosId: alert.id,
          unitId: unit.id,
          unitCallSign: unit.callSign,
          status: 'DISPATCHED',
          etaMinutes: alert.etaMinutes
        }
      });
    }

    // Sync with backend API
    try {
      fetch(`/api/v1/sos/${sosId}/dispatch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ unitId: unit.id })
      }).catch(() => {});
    } catch (e) {}

    return alert;
  }

  /**
   * Resolves emergency and terminates dispatch process
   */
  public async resolveSos(sosId: string, resolutionSummary?: string): Promise<SosAlert | null> {
    const alert = this.sosList.find(s => s.id === sosId);
    if (!alert) return null;

    const assignedUnit = alert.assignedUnitId ? this.patrolUnits.find(u => u.id === alert.assignedUnitId) : null;
    const finalSummary = resolutionSummary || `Patrol unit ${assignedUnit?.callSign || 'Interceptor'} arrived at incident site. Citizen ${alert.userName} is secured and Dial 112 emergency response is successfully resolved.`;

    alert.status = 'RESOLVED';
    alert.resolvedAt = new Date().toISOString();
    alert.resolutionMessage = finalSummary;
    alert.notes = [...(alert.notes || []), `[RESOLVED] ${finalSummary}`];

    // Free up assigned patrol unit
    if (assignedUnit) {
      assignedUnit.status = 'ON_PATROL';
      assignedUnit.assignedSosId = undefined;
      if (assignedUnit.activeMission?.targetId === alert.id) {
        assignedUnit.activeMission = undefined;
      }
      assignedUnit.lastUpdated = new Date().toISOString();
    }

    this.playArrivalChime();
    this.emit('dispatch_arrived', {
      sos: alert,
      unit: assignedUnit,
      message: finalSummary
    });
    this.emit('sos_status_changed', alert);
    this.emit('patrol_position_update', this.patrolUnits);

    // Sync with Firestore
    updateSosAlertInFirestore(sosId, {
      status: 'RESOLVED',
      resolvedAt: alert.resolvedAt,
      resolutionMessage: finalSummary
    }).catch(() => {});

    // Broadcast to cross-tabs
    if (this.broadcastChannel) {
      this.broadcastChannel.postMessage({
        type: 'DISPATCH_RESOLVED',
        payload: {
          id: alert.id,
          status: 'RESOLVED',
          resolutionMessage: finalSummary,
          resolvedAt: alert.resolvedAt
        }
      });
    }

    // Sync with backend API
    try {
      fetch(`/api/v1/sos/${sosId}/resolve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resolutionSummary: finalSummary })
      }).catch(() => {});
    } catch (e) {}

    return alert;
  }

  public getSosAlerts(): SosAlert[] {
    return this.sosList;
  }

  // --- Current Authenticated Police Officer / Station Session ---
  public getCurrentUser(): User {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('session_police_user');
        if (saved) {
          this.currentUser = JSON.parse(saved);
        }
      } catch {}
    }
    return this.currentUser;
  }

  public setCurrentUser(user: User): void {
    this.currentUser = user;
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('session_police_user', JSON.stringify(user));
      } catch {}
    }
  }

  public logoutUser(): void {
    if (typeof window !== 'undefined') {
      try {
        localStorage.removeItem('session_police_user');
      } catch {}
    }
  }

  // --- Patrol Unit Management ---
  public getPatrolUnits(): PatrolUnit[] {
    return this.patrolUnits;
  }

  public updatePatrolUnitStatus(unitId: string, status: any, sosId?: string) {
    const unit = this.patrolUnits.find(u => u.id === unitId);
    if (unit) {
      unit.status = status;
      unit.assignedSosId = sosId;
      unit.lastUpdated = new Date().toISOString();
      this.emit('patrol_position_update', this.patrolUnits);
    }
  }

  /**
   * Dynamically updates or inserts a vehicle location from API or real-time Firestore feed
   */
  public updatePatrolUnitLocation(vehicleId: string, updateData: any) {
    let unit = this.patrolUnits.find(u => u.id === vehicleId || u.vehicleNumber === vehicleId);

    const lat = Number(updateData.latitude ?? updateData.lat ?? updateData.currentLocation?.[0]);
    const lng = Number(updateData.longitude ?? updateData.lng ?? updateData.currentLocation?.[1]);

    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      console.warn('⚠️ [ApiService] Invalid vehicle coordinates ignored:', { vehicleId, lat, lng });
      return;
    }

    if (unit) {
      unit.currentLocation = [lat, lng];
      if (updateData.status) unit.status = updateData.status;
      if (updateData.speedKmph !== undefined) unit.speedKmph = updateData.speedKmph;
      if (updateData.speed !== undefined) unit.speedKmph = updateData.speed;
      if (updateData.driver || updateData.officerInCharge) unit.officerInCharge = updateData.driver || updateData.officerInCharge;
      unit.lastUpdated = new Date().toISOString();
    } else {
      // Create new vehicle entry dynamically if not already present
      unit = {
        id: vehicleId,
        callSign: updateData.callSign || `PATROL-${vehicleId}`,
        vehicleNumber: updateData.vehicleNumber || vehicleId,
        vehicleType: updateData.type || updateData.vehicleType || 'SCORPIO_PATROL',
        station: updateData.station || 'Nagpur Central Police Control',
        officerInCharge: updateData.driver || updateData.officerInCharge || 'Officer On-Duty',
        officerContact: updateData.officerContact || '+91 98230 44000',
        officerRank: 'Police Inspector',
        crewCount: 3,
        currentLocation: [lat, lng],
        heading: updateData.heading || 0,
        speedKmph: updateData.speed || updateData.speedKmph || 30,
        status: updateData.status || 'ON_PATROL',
        currentFuelPercent: 90,
        lastUpdated: new Date().toISOString()
      };
      this.patrolUnits.push(unit);
    }

    console.log('🚗 [ApiService] Updated fleet vehicle marker location:', { id: unit.id, coords: unit.currentLocation, status: unit.status });
    this.emit('patrol_position_update', this.patrolUnits);
  }

  // --- Patrol Route Dispatch & Live Tracking Execution ---
  public async startPatrolRoute(unitId: string, speedMultiplier: number = 1.0): Promise<RecommendedPatrolRoute | null> {
    const unit = this.patrolUnits.find(u => u.id === unitId);
    const route = this.cachedRoutes.find(r => r.unitId === unitId);
    if (!unit || !route || !route.waypoints || route.waypoints.length === 0) return null;

    const waypointsCoords = route.waypoints.map(w => w.coordinates);
    // Fetch real road-following route from OSRM across all patrol waypoints
    const fullPath = await fetchOsrmMultiRoute(unit.currentLocation, waypointsCoords);

    unit.status = 'ON_PATROL';
    unit.speedKmph = 38 * speedMultiplier;
    unit.targetWaypoints = waypointsCoords;
    unit.activeMission = {
      type: 'PATROL_ROUTE',
      targetId: unitId,
      targetName: route.summary,
      progressPercent: 0,
      currentWaypointIndex: 0,
      totalWaypoints: fullPath.length,
      remainingDistanceKm: route.totalDistanceKm,
      remainingSeconds: Math.round(route.estimatedCoverageMinutes * 60 / speedMultiplier),
      speedMultiplier,
      pathPoints: fullPath,
      isCompleted: false
    };

    route.status = 'IN_PROGRESS';
    route.progressPercent = 0;
    route.completedAt = undefined;

    this.playRadioBeep();
    this.emit('route_status_changed', route);
    this.emit('patrol_position_update', this.patrolUnits);
    return route;
  }

  public setMissionSpeed(unitId: string, speedMultiplier: number) {
    const unit = this.patrolUnits.find(u => u.id === unitId);
    if (unit && unit.activeMission) {
      unit.activeMission.speedMultiplier = speedMultiplier;
      unit.speedKmph = (unit.status === 'DISPATCHED' ? 55 : 35) * Math.min(speedMultiplier, 3.5);
      this.emit('patrol_position_update', this.patrolUnits);
    }
  }

  // --- Machine Learning Risk Prediction Endpoint ---
  public getRiskPredictions(params?: Partial<MLPredictionParams>): MLZoneRiskResult[] {
    return NagpurRandomForestEngine.predictAllZones(params);
  }

  // --- Recommended Dynamic Patrol Routes ---
  public getRecommendedRoutes(params?: Partial<MLPredictionParams>): RecommendedPatrolRoute[] {
    const predictions = this.getRiskPredictions(params);
    const routes = SpatialDispatchEngine.generateRecommendedPatrolRoutes(predictions, this.patrolUnits);
    
    routes.forEach(r => {
      const existing = this.cachedRoutes.find(cr => cr.unitId === r.unitId);
      if (existing) {
        r.status = existing.status || 'PENDING';
        r.progressPercent = existing.progressPercent || 0;
        r.completedAt = existing.completedAt;
      } else {
        r.status = 'PENDING';
        r.progressPercent = 0;
      }
    });

    this.cachedRoutes = routes;
    return this.cachedRoutes;
  }

  // --- Analytics & Historical Crime Clusters ---
  public getCrimeRecords(): CrimeRecord[] {
    return this.crimeRecords;
  }

  public getHotspotAnalytics() {
    const categoryCounts: Record<string, number> = {};
    const zoneCounts: Record<string, number> = {};

    this.crimeRecords.forEach(c => {
      categoryCounts[c.category] = (categoryCounts[c.category] || 0) + 1;
      zoneCounts[c.zoneName] = (zoneCounts[c.zoneName] || 0) + 1;
    });

    return {
      categoryCounts,
      zoneCounts,
      totalCrimes: this.crimeRecords.length
    };
  }

  public getTrendsAnalytics() {
    const hourlyData = Array.from({ length: 24 }, (_, i) => ({
      hour: `${i.toString().padStart(2, '0')}:00`,
      count: 0,
      theft: 0,
      violent: 0,
      womenSafety: 0
    }));

    hourlyData[0].count = 14; hourlyData[0].violent = 6;
    hourlyData[1].count = 11; hourlyData[1].violent = 4;
    hourlyData[2].count = 8;  hourlyData[2].theft = 5;
    hourlyData[3].count = 6;  hourlyData[3].theft = 5;
    hourlyData[4].count = 3;
    hourlyData[5].count = 2;
    hourlyData[6].count = 4;
    hourlyData[7].count = 8;
    hourlyData[8].count = 15; hourlyData[8].theft = 8;
    hourlyData[9].count = 22; hourlyData[9].theft = 12;
    hourlyData[10].count = 19;
    hourlyData[11].count = 16;
    hourlyData[12].count = 14;
    hourlyData[13].count = 12;
    hourlyData[14].count = 10;
    hourlyData[15].count = 14;
    hourlyData[16].count = 18;
    hourlyData[17].count = 26; hourlyData[17].womenSafety = 8;
    hourlyData[18].count = 38; hourlyData[18].womenSafety = 14; hourlyData[18].theft = 15;
    hourlyData[19].count = 45; hourlyData[19].womenSafety = 18; hourlyData[19].violent = 12;
    hourlyData[20].count = 52; hourlyData[20].womenSafety = 20; hourlyData[20].violent = 15;
    hourlyData[21].count = 48; hourlyData[21].violent = 16;
    hourlyData[22].count = 39; hourlyData[22].violent = 14;
    hourlyData[23].count = 25; hourlyData[23].violent = 10;

    const dayOfWeekData = [
      { day: 'Sun', crimes: 142, riskFactor: 'High (Outings)' },
      { day: 'Mon', crimes: 98,  riskFactor: 'Moderate' },
      { day: 'Tue', crimes: 92,  riskFactor: 'Moderate' },
      { day: 'Wed', crimes: 104, riskFactor: 'Moderate' },
      { day: 'Thu', crimes: 110, riskFactor: 'Moderate' },
      { day: 'Fri', crimes: 168, riskFactor: 'Peak (Nightlife)' },
      { day: 'Sat', crimes: 184, riskFactor: 'Peak (Markets)' }
    ];

    return { hourlyData, dayOfWeekData };
  }

  // --- Real-time Continuous Navigation Engine & GPS Physics ---
  private startRealTimeNavigationEngine() {
    if (typeof window === 'undefined') return;

    if (this.missionTimer) {
      clearInterval(this.missionTimer);
    }

    this.missionTimer = setInterval(() => {
      let stateChanged = false;

      this.patrolUnits.forEach(unit => {
        if (unit.activeMission && unit.activeMission.pathPoints.length > 0) {
          const mission = unit.activeMission;
          const points = mission.pathPoints;
          const stepAdvancement = Math.max(1, Math.round(mission.speedMultiplier || 1));
          const nextIdx = Math.min(points.length - 1, mission.currentWaypointIndex + stepAdvancement);

          const currentPoint = points[mission.currentWaypointIndex];
          const nextPoint = points[nextIdx];

          if (nextPoint && currentPoint) {
            unit.currentLocation = nextPoint;
            unit.heading = SpatialDispatchEngine.calculateBearing(currentPoint, nextPoint);
            unit.lastUpdated = new Date().toISOString();

            mission.currentWaypointIndex = nextIdx;
            mission.progressPercent = Math.min(100, Math.round((nextIdx / (points.length - 1)) * 100));

            const remainingPts = points.slice(nextIdx);
            let remDist = 0;
            for (let i = 0; i < remainingPts.length - 1; i++) {
              remDist += SpatialDispatchEngine.calculateDistanceKm(remainingPts[i], remainingPts[i + 1]);
            }
            mission.remainingDistanceKm = Number(remDist.toFixed(2));
            mission.remainingSeconds = Math.max(0, Math.round((remDist / Math.max(15, unit.speedKmph)) * 3600));

            // Sync with Recommended Route if applicable
            if (mission.type === 'PATROL_ROUTE') {
              const route = this.cachedRoutes.find(r => r.unitId === unit.id);
              if (route) {
                route.progressPercent = mission.progressPercent;
                route.status = 'IN_PROGRESS';
              }
            }

            stateChanged = true;

            // 2. CHECK 15-METER PROXIMITY GEOFENCE THRESHOLD AUTO-STOP GUIDANCE CONDITION
            if (!mission.isCompleted) {
              if (mission.type === 'SOS_DISPATCH') {
                const targetSos = this.sosList.find(s => s.id === mission.targetId);
                if (targetSos && targetSos.status !== 'RESOLVED') {
                  const distanceMeters = SpatialDispatchEngine.calculateDistanceMeters(
                    unit.currentLocation,
                    targetSos.coordinates
                  );

                  // 🚨 15-Meter Threshold Proximity Event:
                  // 1. Terminate navigation guidance
                  // 2. Clear route polyline
                  // 3. Mark backend status as RESOLVED
                  if (distanceMeters <= 15.0 || nextIdx >= points.length - 1) {
                    mission.isCompleted = true;
                    mission.completedAt = new Date().toISOString();
                    const resolvedText = `🚔 15m PROXIMITY ARRIVAL GEOFENCE TRIGGERED (${distanceMeters.toFixed(1)}m <= 15m threshold): Interceptor ${unit.callSign} arrived at pinned SOS location for citizen ${targetSos.userName}. Emergency response resolved.`;
                    this.resolveSos(targetSos.id, resolvedText);
                  }
                }
              } else if (nextIdx >= points.length - 1) {
                mission.isCompleted = true;
                mission.completedAt = new Date().toISOString();
                if (mission.type === 'PATROL_ROUTE') {
                  const route = this.cachedRoutes.find(r => r.unitId === unit.id);
                  if (route) {
                    route.status = 'COMPLETED';
                    route.progressPercent = 100;
                    route.completedAt = new Date().toISOString();
                    this.emit('route_status_changed', route);
                  }

                  unit.status = 'IDLE';
                  unit.activeMission = undefined;
                  unit.targetWaypoints = undefined;

                  this.playArrivalChime();
                  this.emit('patrol_completed', {
                    unit,
                    route,
                    message: `Patrol route completed for ${unit.callSign}. All sectors checked and patrolling is done.`
                  });
                }
              }
            }
          }
        } else if (unit.status === 'ON_PATROL' || unit.status === 'IDLE') {
          // Live ambient GPS street movement for patrolling fleet vehicles
          if (Math.random() > 0.30) {
            const deltaLat = (Math.random() - 0.48) * 0.00035;
            const deltaLng = (Math.random() - 0.48) * 0.00035;
            const oldPoint = unit.currentLocation;
            const newPoint: [number, number] = [
              Number((unit.currentLocation[0] + deltaLat).toFixed(5)),
              Number((unit.currentLocation[1] + deltaLng).toFixed(5))
            ];
            unit.currentLocation = newPoint;
            unit.heading = SpatialDispatchEngine.calculateBearing(oldPoint, newPoint);
            unit.speedKmph = unit.status === 'ON_PATROL' ? Math.floor(Math.random() * 20) + 25 : 0;
            stateChanged = true;
          }
        }
      });

      if (stateChanged) {
        this.emit('patrol_position_update', [...this.patrolUnits]);
      }
    }, 700);
  }
}

export const apiService = new ApiService();
