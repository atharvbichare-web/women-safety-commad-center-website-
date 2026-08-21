import Pusher, { Channel } from 'pusher-js';
import { SosAlert, SosEmergencyType, SosStatus } from '../types';

export const PUSHER_KEY = 'ab04b3b7c15a9c9c5547';
export const PUSHER_CLUSTER = 'ap2';
export const PUSHER_CHANNEL = 'sos-channel';
export const PUSHER_EVENT = 'sos-alert';

export interface PusherConnectionState {
  status: 'initialized' | 'connecting' | 'connected' | 'disconnected' | 'unavailable' | 'failed';
  channelName: string;
  eventName: string;
  cluster: string;
  key: string;
  lastReceivedTimestamp: string | null;
  receivedCount: number;
}

type SosAlertCallback = (alert: SosAlert, rawPayload: any) => void;
type ConnectionStateCallback = (state: PusherConnectionState) => void;

class PusherSosService {
  private pusherClient: Pusher | null = null;
  private channel: Channel | null = null;
  private alertListeners: Set<SosAlertCallback> = new Set();
  private stateListeners: Set<ConnectionStateCallback> = new Set();
  
  private currentState: PusherConnectionState = {
    status: 'initialized',
    channelName: PUSHER_CHANNEL,
    eventName: PUSHER_EVENT,
    cluster: PUSHER_CLUSTER,
    key: PUSHER_KEY,
    lastReceivedTimestamp: null,
    receivedCount: 0
  };

  constructor() {
    this.initPusher();
  }

  private initPusher() {
    try {
      console.log(`📡 [Pusher] Initializing Pusher with key '${PUSHER_KEY}' on cluster '${PUSHER_CLUSTER}'...`);
      
      this.pusherClient = new Pusher(PUSHER_KEY, {
        cluster: PUSHER_CLUSTER,
        forceTLS: true
      });

      // Bind connection state changes
      this.pusherClient.connection.bind('state_change', (states: { previous: string; current: string }) => {
        console.log(`📡 [Pusher] Connection state changed: ${states.previous} -> ${states.current}`);
        this.currentState.status = states.current as any;
        this.notifyStateListeners();
      });

      this.pusherClient.connection.bind('connected', () => {
        console.log(`✅ [Pusher] Successfully connected to cluster '${PUSHER_CLUSTER}'`);
        this.currentState.status = 'connected';
        this.notifyStateListeners();
      });

      this.pusherClient.connection.bind('error', (err: any) => {
        console.error('❌ [Pusher] Connection error:', err);
      });

      // Subscribe to channel
      console.log(`📡 [Pusher] Subscribing to channel '${PUSHER_CHANNEL}'...`);
      this.channel = this.pusherClient.subscribe(PUSHER_CHANNEL);

      this.channel.bind('pusher:subscription_succeeded', () => {
        console.log(`✅ [Pusher] Subscribed successfully to channel '${PUSHER_CHANNEL}'`);
      });

      this.channel.bind('pusher:subscription_error', (status: any) => {
        console.error(`❌ [Pusher] Subscription error on '${PUSHER_CHANNEL}':`, status);
      });

      // Listen for 'sos-alert' event
      this.channel.bind(PUSHER_EVENT, (data: any) => {
        console.log(`🚨 [Pusher] Incoming '${PUSHER_EVENT}' event received on '${PUSHER_CHANNEL}':`, data);
        
        const mappedAlert = this.normalizeSosPayload(data);
        this.currentState.receivedCount += 1;
        this.currentState.lastReceivedTimestamp = new Date().toISOString();
        this.notifyStateListeners();

        // Dispatch to all registered alert listeners
        this.alertListeners.forEach(listener => {
          try {
            listener(mappedAlert, data);
          } catch (err) {
            console.error('[Pusher] Error in alert listener:', err);
          }
        });
      });

    } catch (error) {
      console.error('❌ [Pusher] Failed to initialize Pusher client:', error);
      this.currentState.status = 'failed';
      this.notifyStateListeners();
    }
  }

  /**
   * Normalizes incoming Pusher payload into a standard SosAlert interface
   */
  public normalizeSosPayload(data: any): SosAlert {
    const parsedData = typeof data === 'string' ? (() => {
      try { 
        return JSON.parse(data); 
      } catch { 
        return {}; 
      }
    })() : (data || {});

    const docId = parsedData.id || 
      parsedData._id || 
      parsedData.alertId || 
      parsedData.sosId || 
      `sos-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    
    // 1. Citizen / Victim Name
    const name = parsedData.name || 
      parsedData.userName || 
      parsedData.victimName || 
      parsedData.fullName || 
      parsedData.citizenName ||
      parsedData.user?.name || 
      parsedData.victim?.name || 
      'Citizen in Distress';

    // 2. Phone Number
    const phone = parsedData.phone || 
      parsedData.userPhone || 
      parsedData.phoneNumber || 
      parsedData.mobile || 
      parsedData.contact || 
      parsedData.user?.phone || 
      '+91 98230 00000';

    // 3. Gender
    const gender = parsedData.gender || parsedData.userGender || 'Female';

    // 4. Emergency Category / Type
    let emergencyType: SosEmergencyType = 'WOMEN_SAFETY_THREAT';
    const rawType = String(
      parsedData.category || 
      parsedData.emergencyType || 
      parsedData.type || 
      ''
    ).toUpperCase();

    if (rawType.includes('ASSAULT') || rawType.includes('PHYSICAL') || rawType.includes('ATTACK')) {
      emergencyType = 'PHYSICAL_ASSAULT';
    } else if (rawType.includes('ROBBERY') || rawType.includes('SNATCH') || rawType.includes('THEFT')) {
      emergencyType = 'ROBBERY_SNATCHING';
    } else if (rawType.includes('ACCIDENT') || rawType.includes('CRASH') || rawType.includes('ROAD') || rawType.includes('COLLISION')) {
      emergencyType = 'ROAD_ACCIDENT';
    } else if (rawType.includes('MEDICAL') || rawType.includes('HEALTH') || rawType.includes('AMBULANCE') || rawType.includes('CARDIAC')) {
      emergencyType = 'MEDICAL_DISTRESS';
    } else if (rawType.includes('STALK') || rawType.includes('SUSPICIOUS') || rawType.includes('FOLLOW')) {
      emergencyType = 'STALKING_SUSPICION';
    } else {
      emergencyType = 'WOMEN_SAFETY_THREAT';
    }

    // 5. Location / Coordinates
    let lat = 21.1458; // Default Nagpur Central Sector
    let lng = 79.0882;
    let addressStr = '';

    // Handle nested location object
    if (parsedData.location && typeof parsedData.location === 'object') {
      if (typeof parsedData.location.latitude === 'number') lat = parsedData.location.latitude;
      else if (typeof parsedData.location.lat === 'number') lat = parsedData.location.lat;
      
      if (typeof parsedData.location.longitude === 'number') lng = parsedData.location.longitude;
      else if (typeof parsedData.location.lng === 'number') lng = parsedData.location.lng;

      if (parsedData.location.address && typeof parsedData.location.address === 'string') {
        addressStr = parsedData.location.address;
      }
    } else if (typeof parsedData.location === 'string') {
      addressStr = parsedData.location;
    }

    // Direct coordinates / lat / lng props
    if (Array.isArray(parsedData.coordinates) && parsedData.coordinates.length >= 2) {
      lat = Number(parsedData.coordinates[0]) || lat;
      lng = Number(parsedData.coordinates[1]) || lng;
    } else if (typeof parsedData.latitude === 'number' && typeof parsedData.longitude === 'number') {
      lat = parsedData.latitude;
      lng = parsedData.longitude;
    } else if (typeof parsedData.lat === 'number' && typeof parsedData.lng === 'number') {
      lat = parsedData.lat;
      lng = parsedData.lng;
    } else if (parsedData.coords && typeof parsedData.coords === 'object') {
      lat = Number(parsedData.coords.latitude || parsedData.coords.lat) || lat;
      lng = Number(parsedData.coords.longitude || parsedData.coords.lng) || lng;
    }

    if (!addressStr) {
      addressStr = parsedData.address || 
        parsedData.locationName || 
        parsedData.placeName || 
        parsedData.landmark || 
        `Sector GPS: ${lat.toFixed(4)}° N, ${lng.toFixed(4)}° E, Nagpur`;
    }

    // 6. Device Battery
    let battery = 85;
    if (typeof parsedData.battery === 'number') {
      battery = parsedData.battery;
    } else if (typeof parsedData.batteryLevel === 'number') {
      battery = parsedData.batteryLevel;
    } else if (typeof parsedData.battery_level === 'number') {
      battery = parsedData.battery_level;
    } else if (parsedData.battery && !isNaN(Number(parsedData.battery))) {
      battery = Number(parsedData.battery);
    }

    // 7. Status
    let status: SosStatus = 'ACTIVE';
    const rawStatus = String(parsedData.status || '').toUpperCase();
    if (['ACTIVE', 'ACKNOWLEDGED', 'DISPATCHED', 'RESOLVED'].includes(rawStatus)) {
      status = rawStatus as SosStatus;
    }

    // 8. Timestamp
    let timestamp = new Date().toISOString();
    if (parsedData.timestamp) {
      try {
        timestamp = new Date(parsedData.timestamp).toISOString();
      } catch {
        timestamp = new Date().toISOString();
      }
    } else if (parsedData.createdAt) {
      try {
        timestamp = new Date(parsedData.createdAt).toISOString();
      } catch {
        timestamp = new Date().toISOString();
      }
    } else if (parsedData.time) {
      try {
        timestamp = new Date(parsedData.time).toISOString();
      } catch {
        timestamp = new Date().toISOString();
      }
    }

    // Media attachments if provided
    const mediaUrl = parsedData.mediaUrl || parsedData.imageUrl || parsedData.videoUrl || parsedData.photo || parsedData.image;
    let mediaType: 'image' | 'video' | 'audio' | undefined = parsedData.mediaType;
    if (!mediaType && mediaUrl) {
      if (mediaUrl.endsWith('.mp4') || mediaUrl.endsWith('.webm') || mediaUrl.includes('video')) {
        mediaType = 'video';
      } else if (mediaUrl.endsWith('.mp3') || mediaUrl.endsWith('.wav') || mediaUrl.includes('audio')) {
        mediaType = 'audio';
      } else {
        mediaType = 'image';
      }
    }

    return {
      id: docId,
      userId: parsedData.userId || parsedData.citizenId || `usr-${docId.slice(0, 6)}`,
      name: name,
      userName: name,
      phone: phone,
      userPhone: phone,
      userGender: gender,
      emergencyType: emergencyType,
      coordinates: [lat, lng],
      location: { latitude: lat, longitude: lng },
      latitude: lat,
      longitude: lng,
      mediaUrl: mediaUrl,
      mediaType: mediaType,
      address: addressStr,
      zoneId: parsedData.zoneId || 'zone-sitabuldi',
      timestamp: timestamp,
      status: status,
      batteryLevel: battery,
      audioRecordingUrl: parsedData.audioRecordingUrl || parsedData.audioUrl,
      assignedUnitId: parsedData.assignedUnitId,
      assignedUnitName: parsedData.assignedUnitName,
      etaMinutes: parsedData.etaMinutes || 3,
      notes: Array.isArray(parsedData.notes) ? parsedData.notes.map(String) : [],
      sourceApp: parsedData.sourceApp || 'Citizen App (Pusher)'
    };
  }

  /**
   * Subscribe to incoming SOS alerts from Pusher
   */
  public onSosAlert(callback: SosAlertCallback): () => void {
    this.alertListeners.add(callback);
    return () => {
      this.alertListeners.delete(callback);
    };
  }

  /**
   * Subscribe to Pusher connection state changes
   */
  public onStateChange(callback: ConnectionStateCallback): () => void {
    this.stateListeners.add(callback);
    callback(this.currentState);
    return () => {
      this.stateListeners.delete(callback);
    };
  }

  public getConnectionState(): PusherConnectionState {
    return { ...this.currentState };
  }

  private notifyStateListeners() {
    this.stateListeners.forEach(cb => {
      try {
        cb(this.getConnectionState());
      } catch (err) {
        console.error('[Pusher] Error notifying state listener:', err);
      }
    });
  }

  public disconnect() {
    if (this.pusherClient) {
      if (this.channel) {
        this.pusherClient.unsubscribe(PUSHER_CHANNEL);
        this.channel = null;
      }
      this.pusherClient.disconnect();
      this.pusherClient = null;
    }
    this.currentState.status = 'disconnected';
    this.notifyStateListeners();
  }
}

export const pusherSosService = new PusherSosService();
