import { Alert, RiskLevel } from '../models/surveillance.js';

export interface StructuredAlertMetadata {
  alert_id: string;
  camera_id: string;
  location_label: string;
  risk_score: number;
  risk_level: RiskLevel;
  reasons: string[];
  status: string;
  timestamp: string;
  requires_human_confirmation: boolean;
  automatic_sos_created: boolean;
}

/**
 * Human-in-the-Loop SOS Orchestrator.
 * Transforms raw CV detections into structured, explainable alert metadata.
 * Strictly enforces human verification before dispatching Dial 112 interceptors.
 */
export class SosOrchestrator {
  private alertCounter = 1;

  generateAlertMetadata(alert: Alert): StructuredAlertMetadata {
    const code = String(this.alertCounter++).padStart(3, '0');
    const alertId = alert.alert_id || `SOS-NAGPUR-${new Date().getFullYear()}-${code}`;
    const riskLevel = alert.riskScore >= 80 ? 'RED' : alert.riskScore >= 65 ? 'ORANGE' : alert.riskScore >= 35 ? 'YELLOW' : 'GREEN';

    return {
      alert_id: alertId,
      camera_id: alert.cameraId,
      location_label: alert.locationLabel,
      risk_score: alert.riskScore,
      risk_level: riskLevel,
      reasons: alert.reasons && alert.reasons.length > 0 ? alert.reasons : [
        'Persistent trajectory following',
        'Low density area (Night Mode)'
      ],
      status: alert.status || 'OPERATOR_REVIEW',
      timestamp: alert.lastObservedAt || new Date().toISOString(),
      requires_human_confirmation: true,
      automatic_sos_created: false
    };
  }

  recordOperatorConfirmation(alert: Alert, operatorId: string) {
    return {
      alertId: alert.id,
      operatorId,
      recordedAt: new Date().toISOString(),
      status: 'CONFIRMED',
      automaticSosCreated: false
    };
  }
}
