import React from 'react';
import { Camera, MapPin, AlertTriangle, ShieldCheck, Flame, Navigation } from 'lucide-react';
import { CctvCamera, SurveillanceAlert } from '../../types';

interface TacticalMapPinsProps {
  cameras: CctvCamera[];
  alerts?: SurveillanceAlert[];
  onSelectCamera?: (cam: CctvCamera) => void;
}

/**
 * Overlay component for displaying CCTV camera status, live risk markers, and quick inspection popups.
 */
export const TacticalMapPins: React.FC<TacticalMapPinsProps> = ({
  cameras,
  alerts = [],
  onSelectCamera
}) => {
  return (
    <div className="flex gap-2 flex-wrap items-center">
      {cameras.map((cam) => {
        const isHigh = cam.currentRiskLevel === 'RED' || cam.currentRiskLevel === 'ORANGE';
        const activeAlert = alerts.find(a => a.cameraId === cam.id);

        return (
          <button
            key={cam.id}
            onClick={() => onSelectCamera && onSelectCamera(cam)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-mono transition-all ${
              isHigh
                ? 'bg-red-500/20 text-red-300 border border-red-500/40 animate-pulse hover:bg-red-500/30'
                : 'bg-slate-900/80 text-slate-300 border border-slate-800 hover:bg-slate-800'
            }`}
          >
            <Camera className={`w-3.5 h-3.5 ${isHigh ? 'text-red-400' : 'text-cyan-400'}`} />
            <span>{cam.id}</span>
            <span className={isHigh ? 'text-red-400 font-bold' : 'text-emerald-400'}>
              · {cam.currentRiskScore || 12}/100
            </span>
          </button>
        );
      })}
    </div>
  );
};
