import { CctvCamera, SurveillanceAlert, CctvTelemetryFrame } from '../types';

export interface VideoAnalysisResult {
  success: boolean;
  filename: string;
  cameraId: string;
  durationSeconds: number;
  maxRiskScore: number;
  riskLevel: 'GREEN' | 'YELLOW' | 'ORANGE' | 'RED';
  reasons: string[];
  signals: string[];
  alertCreated: boolean;
  alert?: SurveillanceAlert;
}

class SurveillanceApiService {
  private eventListeners: Map<string, Set<(data: any) => void>> = new Map();
  private eventSource: EventSource | null = null;

  constructor() {
    this.initEventStream();
  }

  private initEventStream() {
    if (typeof window === 'undefined') return;
    
    try {
      this.eventSource = new EventSource('/api/v1/events');
      
      this.eventSource.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data);
          if (payload.type) {
            this.emit(payload.type, payload.data);
          }
        } catch {
          // ignore
        }
      };

      this.eventSource.onerror = () => {
        // will auto retry
      };
    } catch {
      // ignore
    }
  }

  public on(event: string, callback: (data: any) => void): () => void {
    if (!this.eventListeners.has(event)) {
      this.eventListeners.set(event, new Set());
    }
    this.eventListeners.get(event)!.add(callback);
    return () => {
      this.eventListeners.get(event)?.delete(callback);
    };
  }

  private emit(event: string, data: any) {
    this.eventListeners.get(event)?.forEach(cb => {
      try {
        cb(data);
      } catch (err) {
        console.error(`[SurveillanceApi] Event handler error for ${event}:`, err);
      }
    });
  }

  async getCameras(): Promise<CctvCamera[]> {
    try {
      const res = await fetch('/api/cameras');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      return data.cameras || [];
    } catch {
      return [
        { id: 'CAM-SIT-12', label: 'Sitabuldi Metro Gate & Interchange', zoneId: 'zone-sitabuldi', latitude: 21.1462, longitude: 79.0845, online: true, currentRiskLevel: 'GREEN', currentRiskScore: 14, activeTrackCount: 6, fps: 15 },
        { id: 'CAM-LKS-04', label: 'Laxmi Nagar Square & Coaching Corridor', zoneId: 'zone-laxminagar', latitude: 21.1215, longitude: 79.0682, online: true, currentRiskLevel: 'GREEN', currentRiskScore: 18, activeTrackCount: 4, fps: 15 },
        { id: 'CAM-CIV-01', label: 'Civil Lines High Court & VIP Corridor', zoneId: 'zone-civillines', latitude: 21.1558, longitude: 79.0712, online: true, currentRiskLevel: 'GREEN', currentRiskScore: 8, activeTrackCount: 3, fps: 15 },
        { id: 'CAM-MAN-08', label: 'Manish Nagar Railway Underpass', zoneId: 'zone-manishnagar', latitude: 21.0965, longitude: 79.0825, online: true, currentRiskLevel: 'YELLOW', currentRiskScore: 42, activeTrackCount: 5, fps: 15 },
        { id: 'CAM-ITP-03', label: 'IT Park & Gayatri Nagar Tech Corridor', zoneId: 'zone-itpark', latitude: 21.1255, longitude: 79.0520, online: true, currentRiskLevel: 'GREEN', currentRiskScore: 15, activeTrackCount: 2, fps: 15 },
        { id: 'CAM-DHM-06', label: 'Dharampeth Children Traffic Park Road', zoneId: 'zone-dharampeth', latitude: 21.1410, longitude: 79.0590, online: true, currentRiskLevel: 'GREEN', currentRiskScore: 20, activeTrackCount: 7, fps: 15 }
      ];
    }
  }

  async getSurveillanceAlerts(): Promise<SurveillanceAlert[]> {
    try {
      const res = await fetch('/api/surveillance/alerts');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      return data.alerts || [];
    } catch {
      return [];
    }
  }

  async sendRiskEvent(eventData: Partial<SurveillanceAlert>): Promise<any> {
    const res = await fetch('/api/risk-events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(eventData)
    });
    return res.json();
  }

  async acknowledgeAlert(alertId: string): Promise<any> {
    const res = await fetch(`/api/alerts/${alertId}/acknowledge`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    });
    return res.json();
  }

  async dispatchPatrolToAlert(alertId: string, unitId?: string, notes?: string): Promise<any> {
    const res = await fetch(`/api/alerts/${alertId}/dispatch`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ unitId, notes })
    });
    return res.json();
  }

  async confirmAlert(alertId: string, operatorId: string = 'officer-on-duty'): Promise<any> {
    const res = await fetch(`/api/alerts/${alertId}/confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ operatorId })
    });
    return res.json();
  }

  async dismissAlert(alertId: string, reason: string = 'Normal pedestrian interaction'): Promise<any> {
    const res = await fetch(`/api/alerts/${alertId}/dismiss`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason })
    });
    return res.json();
  }

  async analyzeVideoClip(cameraId: string, filename: string, mockScenario?: string, durationSeconds: number = 30): Promise<VideoAnalysisResult> {
    const res = await fetch('/api/videos/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cameraId, filename, mockScenario, durationSeconds })
    });
    return res.json();
  }
}

export const surveillanceApi = new SurveillanceApiService();

// Backward compatibility export functions
export const getSurveillanceAlerts = () => surveillanceApi.getSurveillanceAlerts();
export const subscribeToSurveillance = (onAlert: (alert: SurveillanceAlert) => void) => {
  return surveillanceApi.on('SURVEILLANCE_ALERT', onAlert);
};
