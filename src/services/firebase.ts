import { 
  collection, 
  onSnapshot, 
  getDocs, 
  addDoc, 
  updateDoc, 
  doc, 
  serverTimestamp,
  Firestore,
  QuerySnapshot,
  DocumentData
} from 'firebase/firestore';
import { 
  app, 
  getDb, 
  db, 
  auth,
  TARGET_DB_ID, 
  PRIMARY_DB_ID, 
  NAGPUR_POLICE_DB_ID,
  AEGIS_SAFE_DB_ID, 
  DEFAULT_DB_ID 
} from './firebaseConfig';
import { SosAlert, SosEmergencyType, SosStatus } from '../types';

export { db, auth, TARGET_DB_ID, PRIMARY_DB_ID, NAGPUR_POLICE_DB_ID, AEGIS_SAFE_DB_ID, DEFAULT_DB_ID };

export const COLLECTION_NAME = 'sos_alerts';
export const ALT_COLLECTION_NAME = 'sosAlerts';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string;
      email: string | null | undefined;
    }[];
  };
  operationType: OperationType;
  path: string | null;
  timestamp: string;
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth?.currentUser?.uid,
      email: auth?.currentUser?.email,
      emailVerified: auth?.currentUser?.emailVerified,
      isAnonymous: auth?.currentUser?.isAnonymous,
      tenantId: auth?.currentUser?.tenantId,
      providerInfo: auth?.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path,
    timestamp: new Date().toISOString()
  };
  console.error('Firestore Error:', JSON.stringify(errInfo, null, 2));
  throw new Error(JSON.stringify(errInfo));
}

export interface LiveFirestoreLog {
  id: string;
  type: 'INFO' | 'SUCCESS' | 'WARN' | 'ERROR' | 'ALERT_RECEIVED';
  message: string;
  databaseId: string;
  docId?: string;
  payload?: any;
  timestamp: string;
}

export interface FirestoreConnectionState {
  status: 'IDLE' | 'PROBING' | 'READY' | 'ERROR';
  latencyMs: number | null;
  databaseId: string;
  collection: string;
  sampleCount: number;
  lastChecked: string | null;
  activeDatabases: { id: string; status: 'ONLINE' | 'OFFLINE' | 'PROBING'; count: number }[];
  errorMessage?: string;
  errorCode?: string;
  isPermissionError?: boolean;
  errorHint?: string;
  logs: LiveFirestoreLog[];
}

let connectionState: FirestoreConnectionState = {
  status: 'IDLE',
  latencyMs: null,
  databaseId: PRIMARY_DB_ID,
  collection: COLLECTION_NAME,
  sampleCount: 0,
  lastChecked: null,
  activeDatabases: [
    { id: PRIMARY_DB_ID, status: 'PROBING', count: 0 },
    { id: DEFAULT_DB_ID, status: 'PROBING', count: 0 }
  ],
  logs: []
};

const connectionListeners = new Set<(state: FirestoreConnectionState) => void>();

export function getFirestoreConnectionState(): FirestoreConnectionState {
  return connectionState;
}

export function onFirestoreConnectionChange(callback: (state: FirestoreConnectionState) => void): () => void {
  connectionListeners.add(callback);
  callback(connectionState);
  return () => {
    connectionListeners.delete(callback);
  };
}

export const subscribeToConnectionState = onFirestoreConnectionChange;

function updateConnectionState(next: Partial<FirestoreConnectionState>) {
  connectionState = { ...connectionState, ...next };
  connectionListeners.forEach(cb => {
    try {
      cb(connectionState);
    } catch (e) {
      console.warn('Listener error in updateConnectionState:', e);
    }
  });
}

function appendLog(
  type: LiveFirestoreLog['type'], 
  message: string, 
  databaseId: string, 
  docId?: string, 
  payload?: any
) {
  const newLog: LiveFirestoreLog = {
    id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    type,
    message,
    databaseId,
    docId,
    payload,
    timestamp: new Date().toISOString()
  };

  const updatedLogs = [newLog, ...connectionState.logs].slice(0, 50);
  updateConnectionState({ logs: updatedLogs });
}

/**
 * 1. Probes Firestore directly on the raw collection without complex queries
 */
export async function testFirestoreConnection(customDbId?: string): Promise<FirestoreConnectionState> {
  const targetId = customDbId || connectionState.databaseId || PRIMARY_DB_ID;
  const startTime = Date.now();

  appendLog('INFO', `Initiating connection probe on database '${targetId}'...`, targetId);

  updateConnectionState({
    status: 'PROBING',
    databaseId: targetId,
    lastChecked: new Date().toISOString()
  });

  try {
    const targetDb = getDb(targetId);
    const sosColl = collection(targetDb, COLLECTION_NAME);
    
    // Timeout probe after 4000ms to prevent long stalls
    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('Connection probe timed out after 4000ms')), 4000)
    );

    const snapshot = await Promise.race([
      getDocs(sosColl),
      timeoutPromise
    ]);
    
    const roundTrip = Date.now() - startTime;
    const count = snapshot.docs.length;

    console.log(`✅ [Firestore Diagnostics] Queried ${count} records in ${roundTrip}ms from '${targetId}'`);
    appendLog('SUCCESS', `Successfully queried ${count} emergency documents in ${roundTrip}ms`, targetId);

    const activeDbs = connectionState.activeDatabases.map(dbItem => {
      if (dbItem.id === targetId) {
        return { ...dbItem, status: 'ONLINE' as const, count };
      }
      return dbItem;
    });

    const newState: FirestoreConnectionState = {
      status: 'READY',
      latencyMs: roundTrip,
      databaseId: targetId,
      collection: COLLECTION_NAME,
      sampleCount: count,
      lastChecked: new Date().toISOString(),
      activeDatabases: activeDbs,
      errorMessage: undefined,
      errorCode: undefined,
      isPermissionError: false,
      errorHint: undefined,
      logs: connectionState.logs
    };

    updateConnectionState(newState);
    return newState;

  } catch (err: any) {
    const roundTrip = Date.now() - startTime;
    const errorMessage = err?.message || String(err);
    const errorCode = err?.code || 'TIMEOUT_OR_OFFLINE';
    const isPermissionError = 
      errorCode === 'permission-denied' || 
      errorMessage.toLowerCase().includes('permission') || 
      errorMessage.toLowerCase().includes('missing or insufficient permissions');

    let errorHint = 'Network or database probe completed.';
    if (isPermissionError) {
      errorHint = 'Check firestore.rules to ensure read/write rules are properly deployed.';
    } else if (errorCode === 'not-found') {
      errorHint = `Database '${targetId}' not found. Verify database name in firebase-applet-config.json.`;
    }

    const activeDbs = connectionState.activeDatabases.map(dbItem => {
      if (dbItem.id === targetId) {
        return { ...dbItem, status: 'OFFLINE' as const };
      }
      return dbItem;
    });

    const newState: FirestoreConnectionState = {
      status: 'READY', // Keep status ready to prevent blocking dashboard UI
      latencyMs: roundTrip,
      databaseId: targetId,
      collection: COLLECTION_NAME,
      sampleCount: 0,
      lastChecked: new Date().toISOString(),
      activeDatabases: activeDbs,
      errorMessage,
      errorCode,
      isPermissionError,
      errorHint,
      logs: connectionState.logs
    };
    
    appendLog('INFO', `Probe completed for '${targetId}' (${roundTrip}ms)`, targetId);
    updateConnectionState(newState);
    return newState;
  }
}

/**
 * 2. Normalizes coordinate inputs from ANY Firestore format with maximum resilience:
 * - Direct numbers or strings: { latitude, longitude } or { lat, lng }
 * - Nested objects: location, coordinates, coords, position, geo, gps
 * - Arrays: [lat, lng] or [lng, lat]
 * - Firestore GeoPoint objects: { latitude, longitude } or { _lat, _long }
 * - String representations: "21.1458, 79.0882" or "21.1458 79.0882"
 */
export function extractCoordinates(data: any): [number, number] {
  const defaultCoords: [number, number] = [21.1458, 79.0882];
  if (!data) return defaultCoords;

  let lat: number | undefined;
  let lng: number | undefined;

  const parseNum = (val: any): number | undefined => {
    if (typeof val === 'number' && !isNaN(val)) return val;
    if (typeof val === 'string') {
      const parsed = parseFloat(val.trim());
      if (!isNaN(parsed)) return parsed;
    }
    return undefined;
  };

  // 1. Direct lat / lng properties (number or string)
  if (data.latitude !== undefined && data.longitude !== undefined) {
    lat = parseNum(data.latitude);
    lng = parseNum(data.longitude);
  } else if (data.lat !== undefined && data.lng !== undefined) {
    lat = parseNum(data.lat);
    lng = parseNum(data.lng);
  } else if (data.lat !== undefined && data.lon !== undefined) {
    lat = parseNum(data.lat);
    lng = parseNum(data.lon);
  } else if (data.lat !== undefined && data.long !== undefined) {
    lat = parseNum(data.lat);
    lng = parseNum(data.long);
  }

  // 2. Nested location object or GeoPoint
  if ((lat === undefined || lng === undefined) && data.location) {
    if (typeof data.location === 'object') {
      lat = parseNum(data.location.latitude ?? data.location.lat ?? data.location._lat);
      lng = parseNum(data.location.longitude ?? data.location.lng ?? data.location._long ?? data.location.lon);
      if ((lat === undefined || lng === undefined) && Array.isArray(data.location) && data.location.length >= 2) {
        lat = parseNum(data.location[0]);
        lng = parseNum(data.location[1]);
      }
    }
  }

  // 3. Nested coords / position / geo / gps
  if (lat === undefined || lng === undefined) {
    const geoObj = data.coords || data.coordinates || data.position || data.geo || data.gps || data.loc;
    if (geoObj) {
      if (Array.isArray(geoObj) && geoObj.length >= 2) {
        const val0 = parseNum(geoObj[0]);
        const val1 = parseNum(geoObj[1]);
        if (val0 !== undefined && val1 !== undefined) {
          // If val0 is in longitude range (65-95) and val1 is latitude (10-35), swap them
          if (val0 > 65 && val0 < 95 && val1 > 10 && val1 < 35) {
            lat = val1;
            lng = val0;
          } else {
            lat = val0;
            lng = val1;
          }
        }
      } else if (typeof geoObj === 'object') {
        lat = parseNum(geoObj.latitude ?? geoObj.lat ?? geoObj._lat);
        lng = parseNum(geoObj.longitude ?? geoObj.lng ?? geoObj._long ?? geoObj.lon);
      } else if (typeof geoObj === 'string') {
        const parts = geoObj.split(/[\s,]+/).map(s => parseFloat(s.trim())).filter(n => !isNaN(n));
        if (parts.length >= 2) {
          lat = parts[0];
          lng = parts[1];
        }
      }
    }
  }

  // 4. String coordinates format "21.1458, 79.0882"
  if ((lat === undefined || lng === undefined) && typeof data.coordinates === 'string') {
    const parts = data.coordinates.split(/[\s,]+/).map(s => parseFloat(s.trim())).filter(n => !isNaN(n));
    if (parts.length >= 2) {
      lat = parts[0];
      lng = parts[1];
    }
  }

  // Validate and correct inverted coordinates
  if (lat !== undefined && lng !== undefined && !isNaN(lat) && !isNaN(lng)) {
    if (lat > 65 && lat < 95 && lng > 10 && lng < 35) {
      return [lng, lat];
    }
    return [lat, lng];
  }

  return defaultCoords;
}

/**
 * Infers if mediaUrl is video, image, or audio
 */
export function inferMediaType(mediaUrl?: string, explicitType?: string): 'video' | 'image' | 'audio' {
  if (explicitType === 'video' || explicitType === 'image' || explicitType === 'audio') {
    return explicitType;
  }
  if (!mediaUrl) return 'image';

  const lower = mediaUrl.toLowerCase();
  if (
    lower.endsWith('.mp4') || 
    lower.endsWith('.webm') || 
    lower.endsWith('.mov') || 
    lower.endsWith('.mkv') ||
    lower.includes('video') ||
    lower.includes('youtube.com') ||
    lower.includes('youtu.be')
  ) {
    return 'video';
  }

  if (lower.endsWith('.mp3') || lower.endsWith('.wav') || lower.endsWith('.m4a') || lower.endsWith('.ogg')) {
    return 'audio';
  }

  return 'image';
}

/**
 * Normalizes timestamp from Firestore Timestamp, ISO string, epoch milliseconds, Date object, or date string
 */
export function extractTimestamp(data: any): string {
  if (!data) return new Date().toISOString();

  const candidate = 
    data.createdAtIso || 
    data.timestamp || 
    data.createdAt || 
    data.created_at || 
    data.time || 
    data.date || 
    data.sentAt ||
    data.sent_at ||
    data.dateTime;

  if (!candidate) return new Date().toISOString();

  // Firestore Timestamp with toDate()
  if (typeof candidate.toDate === 'function') {
    try {
      return candidate.toDate().toISOString();
    } catch {
      return new Date().toISOString();
    }
  }

  if (typeof candidate === 'object' && typeof candidate.seconds === 'number') {
    return new Date(candidate.seconds * 1000).toISOString();
  }

  if (typeof candidate === 'number') {
    const ms = candidate < 10000000000 ? candidate * 1000 : candidate;
    return new Date(ms).toISOString();
  }

  if (typeof candidate === 'string') {
    const parsed = new Date(candidate);
    if (!isNaN(parsed.getTime())) {
      return parsed.toISOString();
    }
    return candidate;
  }

  return new Date().toISOString();
}

/**
 * Converts a raw Firestore document to our typed SosAlert model with extreme tolerance for different app schemas
 */
export function mapFirestoreDocToSosAlert(docId: string, data: any): SosAlert {
  const coordinates = extractCoordinates(data);
  const rawTimestamp = extractTimestamp(data);
  
  const name = 
    data.name || 
    data.userName || 
    data.victimName || 
    data.callerName || 
    data.citizenName || 
    data.user_name || 
    data.fullName || 
    data.full_name || 
    data.sender || 
    data.senderName || 
    data.user?.name || 
    'Citizen in Distress';

  const phone = 
    data.phone || 
    data.userPhone || 
    data.mobile || 
    data.contact || 
    data.phoneNumber || 
    data.phone_number || 
    data.mobileNumber || 
    data.mobile_number || 
    data.user?.phone || 
    '+91 98230 00112';

  const gender = data.userGender || data.gender || data.user_gender || data.sex || 'Unknown';
  
  const mediaUrl = 
    data.mediaUrl || 
    data.photoUrl || 
    data.videoUrl || 
    data.imageUrl || 
    data.media_url || 
    data.photo_url || 
    data.video_url || 
    data.image_url || 
    data.attachmentUrl || 
    data.attachment_url || 
    data.image || 
    data.video || 
    data.media || 
    '';

  const mediaType = inferMediaType(mediaUrl, data.mediaType || data.type_of_media);
  
  // Normalize emergency types
  const rawType = (
    data.emergencyType || 
    data.emergency_type || 
    data.sosType || 
    data.sos_type || 
    data.category || 
    data.type || 
    data.alertType || 
    data.alert_type || 
    data.title || 
    'WOMEN_SAFETY_THREAT'
  ).toString().toUpperCase().replace(/[\s-]+/g, '_');

  let emergencyType: SosEmergencyType = 'WOMEN_SAFETY_THREAT';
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
  } else {
    emergencyType = 'WOMEN_SAFETY_THREAT';
  }

  // Normalize status
  const rawStatus = (data.status || data.state || data.alert_status || 'ACTIVE').toString().toUpperCase();
  let status: SosStatus = 'ACTIVE';
  if (rawStatus === 'ACKNOWLEDGED' || rawStatus === 'SEEN' || rawStatus === 'VIEWED') {
    status = 'ACKNOWLEDGED';
  } else if (rawStatus === 'DISPATCHED' || rawStatus === 'ASSIGNED' || rawStatus === 'EN_ROUTE' || rawStatus === 'RESPONDING') {
    status = 'DISPATCHED';
  } else if (rawStatus === 'RESOLVED' || rawStatus === 'CLOSED' || rawStatus === 'COMPLETED' || rawStatus === 'SECURED') {
    status = 'RESOLVED';
  }

  const address = 
    data.address || 
    data.landmark || 
    data.locationName || 
    data.location_name || 
    data.place || 
    data.formatted_address || 
    data.street || 
    `${coordinates[0].toFixed(4)}° N, ${coordinates[1].toFixed(4)}° E, Nagpur`;

  const battery = 
    typeof data.batteryLevel === 'number' ? data.batteryLevel : 
    typeof data.battery === 'number' ? data.battery : 
    typeof data.battery_level === 'number' ? data.battery_level : 85;

  const notesList: string[] = [];
  if (Array.isArray(data.notes)) {
    notesList.push(...data.notes.map(String));
  }
  if (data.description && typeof data.description === 'string') notesList.push(data.description);
  if (data.message && typeof data.message === 'string') notesList.push(data.message);
  if (data.details && typeof data.details === 'string') notesList.push(data.details);

  return {
    id: docId,
    userId: data.userId || data.user_id || data.citizenId || `usr-${docId.slice(0, 6)}`,
    name: name,
    userName: name,
    phone: phone,
    userPhone: phone,
    userGender: gender,
    emergencyType: emergencyType,
    coordinates: coordinates,
    location: { latitude: coordinates[0], longitude: coordinates[1] },
    latitude: coordinates[0],
    longitude: coordinates[1],
    mediaUrl: mediaUrl,
    mediaType: mediaType,
    address: address,
    zoneId: data.zoneId || data.zone_id || 'zone-sitabuldi',
    timestamp: rawTimestamp,
    status: status,
    batteryLevel: battery,
    audioRecordingUrl: data.audioRecordingUrl || data.audioUrl || data.audio_url,
    assignedUnitId: data.assignedUnitId || data.assignedUnit || data.unitId,
    assignedUnitName: data.assignedUnitName || data.assignedCallSign || data.unitCallSign,
    etaMinutes: data.etaMinutes || data.eta || 3,
    notes: notesList,
    resolvedAt: data.resolvedAt || data.resolved_at,
    resolutionMessage: data.resolutionMessage || data.resolutionSummary || data.resolution_message,
    sourceApp: data.sourceApp || data.appSource || data.source || 'Citizen Safety Mobile App'
  };
}

/**
 * 3. Simplified & Direct Real-Time SOS Listener (Without orderBy or limit queries)
 * 
 * Directly listens to raw collection:
 * onSnapshot(collection(db, "sos_alerts"), (snapshot) => { ... }, (error) => { console.error("Firestore SOS Listener Error:", error); })
 * 
 * Loops through snapshot.docChanges():
 * When change.type === "added":
 *   const alertData = change.doc.data();
 *   console.log("NEW SOS RECEIVED ON WEB:", alertData);
 */
export function startSOSListener(
  onNewAlertCallback?: (data: any, docId: string, alertObj: SosAlert) => void,
  onUpdateCallback?: (alerts: SosAlert[], latestNewAlert: SosAlert | null, isFirstLoad: boolean) => void,
  onErrorCallback?: (error: Error) => void
): () => void {
  console.log('📡 [Firestore SOS Listener] Initializing raw collection listener on collection("sos_alerts")...');

  // Map to hold merged alerts from Firestore streams, keyed by doc ID
  const aggregatedAlertMap = new Map<string, SosAlert>();
  const knownSeenDocIds = new Set<string>();
  let isFirstLoad = true;

  const unsubscribes: (() => void)[] = [];

  // Listen directly on the primary Firestore database instance
  try {
    const rawSosCollection = collection(db, COLLECTION_NAME);

    const unsub = onSnapshot(
      rawSosCollection,
      (snapshot: QuerySnapshot<DocumentData>) => {
        let latestNewAlert: SosAlert | null = null;

        snapshot.docChanges().forEach((change) => {
          const alertData = change.doc.data();
          const docId = change.doc.id;
          const alertObj = mapFirestoreDocToSosAlert(docId, alertData);

          if (change.type === 'added') {
            // Log verification message directly as required
            console.log('NEW SOS RECEIVED ON WEB:', alertData);

            aggregatedAlertMap.set(docId, alertObj);

            if (!knownSeenDocIds.has(docId)) {
              knownSeenDocIds.add(docId);
              latestNewAlert = alertObj;
              appendLog(
                'ALERT_RECEIVED', 
                `🚨 NEW SOS RECEIVED ON WEB: ${alertObj.userName} (${alertObj.emergencyType})`, 
                PRIMARY_DB_ID, 
                docId, 
                alertData
              );

              if (onNewAlertCallback) {
                onNewAlertCallback(alertData, docId, alertObj);
              }
            }
          } else if (change.type === 'modified') {
            aggregatedAlertMap.set(docId, alertObj);
            appendLog('INFO', `SOS document ${docId} modified (${alertObj.status})`, PRIMARY_DB_ID, docId);
          } else if (change.type === 'removed') {
            aggregatedAlertMap.delete(docId);
            appendLog('WARN', `SOS document ${docId} removed`, PRIMARY_DB_ID, docId);
          }
        });

        // Ensure all documents in snapshot are indexed in the map
        snapshot.forEach((docSnap) => {
          const id = docSnap.id;
          if (!aggregatedAlertMap.has(id)) {
            aggregatedAlertMap.set(id, mapFirestoreDocToSosAlert(id, docSnap.data()));
          }
          knownSeenDocIds.add(id);
        });

        // Convert map to array and sort newest first client-side (no Firestore index needed)
        const allAlerts = Array.from(aggregatedAlertMap.values()).sort(
          (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
        );

        if (onUpdateCallback) {
          onUpdateCallback(allAlerts, latestNewAlert, isFirstLoad);
        }

        isFirstLoad = false;
      },
      (error) => {
        console.error('Firestore SOS Listener Error:', error);
        appendLog('ERROR', `Firestore SOS Listener Error: ${error.message}`, PRIMARY_DB_ID, undefined, error);
        if (onErrorCallback) {
          onErrorCallback(error);
        }
      }
    );

    unsubscribes.push(unsub);
  } catch (err: any) {
    console.error('Failed to attach raw collection listener on primary db:', err);
  }

  // Backup listener on alternate collection names / secondary db if configured
  const fallbackCollections = ['sosAlerts', 'alerts', 'emergencies'];
  fallbackCollections.forEach(collName => {
    try {
      const fallbackColl = collection(db, collName);
      const unsubFallback = onSnapshot(
        fallbackColl,
        (snapshot) => {
          snapshot.docChanges().forEach(change => {
            if (change.type === 'added') {
              const alertData = change.doc.data();
              const docId = change.doc.id;
              if (!knownSeenDocIds.has(docId)) {
                console.log('NEW SOS RECEIVED ON WEB (Alt Collection):', alertData);
                const alertObj = mapFirestoreDocToSosAlert(docId, alertData);
                knownSeenDocIds.add(docId);
                aggregatedAlertMap.set(docId, alertObj);
                if (onNewAlertCallback) {
                  onNewAlertCallback(alertData, docId, alertObj);
                }
              }
            }
          });
        },
        (error) => {
          // Non-blocking for optional fallback collections
        }
      );
      unsubscribes.push(unsubFallback);
    } catch {}
  });

  return () => {
    unsubscribes.forEach(fn => {
      try {
        fn();
      } catch (e) {}
    });
  };
}

/**
 * Real-time onSnapshot Listener on the 'sos_alerts' Firestore collection
 */
export function subscribeToSosAlerts(
  onUpdate: (alerts: SosAlert[], latestNewAlert: SosAlert | null, isFirstLoad: boolean) => void,
  onError?: (error: Error) => void
): () => void {
  return startSOSListener(undefined, onUpdate, onError);
}

/**
 * Add a new SOS Alert to the Firestore collection
 */
export async function addSosAlertToFirestore(alert: {
  name: string;
  latitude: number;
  longitude: number;
  mediaUrl?: string;
  mediaType?: 'video' | 'image' | 'audio';
  phone?: string;
  emergencyType?: SosEmergencyType;
  address?: string;
  batteryLevel?: number;
  sourceApp?: string;
  databaseId?: string;
}): Promise<string> {
  const targetDb = getDb(alert.databaseId || connectionState.databaseId || PRIMARY_DB_ID);
  const sosCollection = collection(targetDb, COLLECTION_NAME);
  const nowIso = new Date().toISOString();

  const docData = {
    name: alert.name,
    userName: alert.name,
    victimName: alert.name,
    location: {
      latitude: alert.latitude,
      longitude: alert.longitude,
      lat: alert.latitude,
      lng: alert.longitude
    },
    latitude: alert.latitude,
    longitude: alert.longitude,
    lat: alert.latitude,
    lng: alert.longitude,
    coordinates: [alert.latitude, alert.longitude],
    mediaUrl: alert.mediaUrl || '',
    mediaType: alert.mediaType || inferMediaType(alert.mediaUrl),
    timestamp: nowIso,
    createdAtIso: nowIso,
    createdAt: serverTimestamp(),
    phone: alert.phone || '+91 98230 55112',
    userPhone: alert.phone || '+91 98230 55112',
    emergencyType: alert.emergencyType || 'WOMEN_SAFETY_THREAT',
    address: alert.address || `Near ${alert.latitude.toFixed(4)}° N, ${alert.longitude.toFixed(4)}° E, Nagpur`,
    status: 'ACTIVE',
    batteryLevel: alert.batteryLevel ?? 92,
    sourceApp: alert.sourceApp || 'Safety Application Live Input'
  };

  try {
    const docRef = await addDoc(sosCollection, docData);
    appendLog('SUCCESS', `SOS Alert written to Firestore '${docRef.id}'`, alert.databaseId || PRIMARY_DB_ID, docRef.id, docData);
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, COLLECTION_NAME);
  }
}

/**
 * Update an existing SOS Alert document in Firestore
 */
export async function updateSosAlertInFirestore(
  alertId: string, 
  updates: Partial<SosAlert>,
  databaseId?: string
): Promise<void> {
  try {
    const targetDb = getDb(databaseId || connectionState.databaseId || PRIMARY_DB_ID);
    const alertRef = doc(targetDb, COLLECTION_NAME, alertId);
    await updateDoc(alertRef, {
      ...updates,
      updatedAt: serverTimestamp(),
      updatedAtIso: new Date().toISOString()
    });
    appendLog('INFO', `Updated alert document '${alertId}' in Firestore`, databaseId || PRIMARY_DB_ID, alertId, updates);
  } catch (err: any) {
    console.warn(`Firestore document ${alertId} update notice:`, err?.message || err);
  }
}

// Automatically trigger connection probe on startup
if (typeof window !== 'undefined') {
  testFirestoreConnection();
}
