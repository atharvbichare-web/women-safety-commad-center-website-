import React, { useState } from 'react';
import { 
  X, 
  MapPin, 
  ExternalLink, 
  Clock, 
  User, 
  Phone, 
  Radio, 
  Navigation, 
  ShieldAlert, 
  Volume2, 
  VolumeX, 
  Maximize2, 
  Video, 
  Image as ImageIcon,
  Battery,
  AlertTriangle,
  Send,
  CheckCircle2,
  ShieldCheck,
  Ban
} from 'lucide-react';
import { SosAlert, SosEmergencyType, PatrolUnit } from '../types';
import { VoicePlayer5s } from './VoicePlayer5s';

interface EmergencyAlertPopupProps {
  alert: SosAlert;
  patrolUnits?: PatrolUnit[];
  onClose: () => void;
  onDispatch?: (sosId: string, unitId: string) => void;
  onDismiss?: (sosId: string) => void;
  onFocusMap?: (alert: SosAlert) => void;
  onAcknowledge?: (sosId: string) => void;
}

export const EmergencyAlertPopup: React.FC<EmergencyAlertPopupProps> = ({
  alert,
  patrolUnits = [],
  onClose,
  onDispatch,
  onDismiss,
  onFocusMap,
  onAcknowledge
}) => {
  const [isMuted, setIsMuted] = useState<boolean>(true);
  const [selectedUnitId, setSelectedUnitId] = useState<string>(
    alert.assignedUnitId || patrolUnits[0]?.id || ''
  );

  const lat = alert.coordinates?.[0] || alert.latitude || 21.1458;
  const lng = alert.coordinates?.[1] || alert.longitude || 79.0882;
  const googleMapsUrl = `https://www.google.com/maps?q=${lat},${lng}`;

  const displayPhotoUrl = alert.photoUrl || alert.mediaUrl || (alert as any).imageUrl || 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=800&auto=format&fit=crop&q=80';
  const hasMedia = Boolean(displayPhotoUrl && displayPhotoUrl.trim().length > 0);
  const isVideo = alert.mediaType === 'video' || (
    displayPhotoUrl && (
      displayPhotoUrl.endsWith('.mp4') || 
      displayPhotoUrl.endsWith('.webm') || 
      displayPhotoUrl.includes('video') ||
      displayPhotoUrl.includes('youtube')
    )
  );

  const formattedTimestamp = (() => {
    try {
      const d = new Date(alert.timestamp);
      return {
        dateStr: d.toLocaleDateString('en-IN', {
          day: '2-digit',
          month: 'short',
          year: 'numeric'
        }),
        timeStr: d.toLocaleTimeString('en-IN', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: true
        }),
        relative: getRelativeTime(d)
      };
    } catch {
      return { dateStr: '', timeStr: alert.timestamp, relative: 'Just now' };
    }
  })();

  function getRelativeTime(date: Date): string {
    const now = new Date();
    const diffSec = Math.floor((now.getTime() - date.getTime()) / 1000);
    if (diffSec < 10) return 'Just now';
    if (diffSec < 60) return `${diffSec}s ago`;
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
    return `${Math.floor(diffSec / 3600)}h ago`;
  }

  const getEmergencyBadge = (type: SosEmergencyType) => {
    switch (type) {
      case 'WOMEN_SAFETY_THREAT':
        return <span className="bg-pink-500/20 text-pink-300 border border-pink-500/40 px-2.5 py-0.5 rounded-full text-xs font-bold">Women Safety Threat</span>;
      case 'PHYSICAL_ASSAULT':
        return <span className="bg-red-500/20 text-red-300 border border-red-500/40 px-2.5 py-0.5 rounded-full text-xs font-bold">Physical Assault</span>;
      case 'ROBBERY_SNATCHING':
        return <span className="bg-amber-500/20 text-amber-300 border border-amber-500/40 px-2.5 py-0.5 rounded-full text-xs font-bold">Robbery / Snatching</span>;
      case 'ROAD_ACCIDENT':
        return <span className="bg-orange-500/20 text-orange-300 border border-orange-500/40 px-2.5 py-0.5 rounded-full text-xs font-bold">Road Accident</span>;
      case 'STALKING_SUSPICION':
        return <span className="bg-purple-500/20 text-purple-300 border border-purple-500/40 px-2.5 py-0.5 rounded-full text-xs font-bold">Stalking / Suspicion</span>;
      case 'MEDICAL_DISTRESS':
        return <span className="bg-blue-500/20 text-blue-300 border border-blue-500/40 px-2.5 py-0.5 rounded-full text-xs font-bold">Medical Emergency</span>;
      default:
        return <span className="bg-red-500/20 text-red-300 border border-red-500/40 px-2.5 py-0.5 rounded-full text-xs font-bold">SOS Distress Alert</span>;
    }
  };

  const handleDispatch = () => {
    if (onDispatch && selectedUnitId) {
      onDispatch(alert.id, selectedUnitId);
      onClose();
    }
  };

  return (
    <div 
      id="emergency-alert-popup-overlay"
      className="fixed inset-0 z-[999] flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md animate-in fade-in duration-200"
    >
      <div 
        id="emergency-alert-popup-modal"
        className="bg-slate-900 border-2 border-red-500/90 rounded-2xl max-w-2xl w-full overflow-hidden shadow-[0_0_50px_rgba(239,68,68,0.35)] flex flex-col max-h-[92vh]"
      >
        {/* Flashing Emergency Header Banner */}
        <div className="bg-gradient-to-r from-red-700 via-red-600 to-rose-700 p-4 text-white flex items-center justify-between shadow-md">
          <div className="flex items-center gap-3">
            <div className="relative flex items-center justify-center w-10 h-10 rounded-xl bg-white/20 border border-white/30 text-white shadow-inner">
              <span className="absolute w-full h-full rounded-xl bg-red-400 animate-ping opacity-60"></span>
              <ShieldAlert className="w-6 h-6 relative z-10 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-[11px] uppercase tracking-wider bg-black/40 px-2 py-0.5 rounded font-bold text-red-200 border border-red-400/30 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping"></span>
                  LIVE PUSHER SOS BROADCAST
                </span>
                <span className="font-mono text-xs text-red-100">#{alert.id.slice(0, 10)}</span>
              </div>
              <h2 className="text-lg font-bold tracking-tight text-white flex items-center gap-2 mt-0.5">
                <span>Emergency Distress Broadcast</span>
              </h2>
            </div>
          </div>

          <button
            id="close-emergency-popup-btn"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-black/20 hover:bg-black/40 text-white/90 hover:text-white transition-colors"
            title="Close Alert Popup"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content Body */}
        <div className="p-5 overflow-y-auto space-y-4">
          
          {/* 1. Victim Name & Live Timestamp Section */}
          <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-red-500/10 border border-red-500/30 flex items-center justify-center text-red-400 shrink-0">
                <User className="w-6 h-6" />
              </div>
              <div>
                <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">Distressed Citizen / Victim</div>
                <div className="text-lg font-bold text-white flex items-center gap-2">
                  <span>{alert.name || alert.userName || 'Citizen in Distress'}</span>
                  {alert.userGender && (
                    <span className="text-xs font-normal text-slate-400 font-mono">({alert.userGender})</span>
                  )}
                </div>
                <div className="flex items-center gap-3 text-xs text-slate-300 mt-0.5 font-mono">
                  <span className="flex items-center gap-1 text-cyan-300">
                    <Phone className="w-3.5 h-3.5" />
                    {alert.phone || alert.userPhone || '+91 98220 11200'}
                  </span>
                  {(alert.batteryLevel !== undefined || (alert as any).battery !== undefined) && (
                    <span className="flex items-center gap-1 text-emerald-400">
                      <Battery className="w-3.5 h-3.5" />
                      {alert.batteryLevel ?? (alert as any).battery}% Battery
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Timestamp Box */}
            <div className="text-right bg-slate-900/80 px-3.5 py-2.5 rounded-lg border border-slate-800">
              <div className="flex items-center gap-1.5 text-xs text-slate-400 justify-end">
                <Clock className="w-3.5 h-3.5 text-slate-500" />
                <span className="font-mono text-cyan-400 font-semibold">{formattedTimestamp.relative}</span>
              </div>
              <div className="text-xs font-mono font-bold text-slate-200 mt-0.5">
                {formattedTimestamp.timeStr}
              </div>
              <div className="text-[10px] font-mono text-slate-500">
                {formattedTimestamp.dateStr}
              </div>
            </div>
          </div>

          {/* Emergency Category & Status */}
          <div className="flex items-center justify-between px-1 bg-slate-950/60 p-2.5 rounded-xl border border-slate-800">
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono text-slate-400">Category:</span>
              {getEmergencyBadge(alert.emergencyType || ((alert as any).category as SosEmergencyType))}
            </div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 text-[10px] font-mono font-bold flex items-center gap-1">
                <MapPin className="w-3 h-3 text-cyan-400" /> Live Location Pinned
              </span>
              <div className="text-xs font-mono text-slate-400 flex items-center gap-1.5">
                <span>Status:</span>
                <span className="px-2 py-0.5 rounded bg-red-500/20 text-red-400 border border-red-500/40 font-bold uppercase text-[11px]">
                  {alert.status || 'ACTIVE'}
                </span>
              </div>
            </div>
          </div>

          {/* 2. Embedded Real-Time Photo/Video Player */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-mono px-1">
              <span className="text-slate-300 font-semibold flex items-center gap-1.5">
                {isVideo ? <Video className="w-4 h-4 text-cyan-400" /> : <ImageIcon className="w-4 h-4 text-emerald-400" />}
                {isVideo ? 'Embedded Incident Video Feed' : 'Uploaded Evidence Photo'}
              </span>
              {hasMedia && (
                <span className="text-[10px] text-slate-400">
                  {isVideo ? 'Continuous Loop' : 'High Resolution'}
                </span>
              )}
            </div>

            <div className="relative bg-black rounded-xl border border-slate-800 overflow-hidden aspect-video flex items-center justify-center group shadow-inner">
              {hasMedia ? (
                isVideo ? (
                  <video
                    id="emergency-video-player"
                    src={alert.mediaUrl}
                    controls
                    autoPlay
                    loop
                    muted={isMuted}
                    playsInline
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <img
                    id="emergency-photo-viewer"
                    src={displayPhotoUrl}
                    alt={`Emergency evidence for ${alert.userName}`}
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=800&auto=format&fit=crop&q=80';
                    }}
                    className="w-full h-full object-cover"
                  />
                )
              ) : (
                <div className="flex flex-col items-center justify-center p-6 text-center text-slate-500 space-y-2 bg-gradient-to-b from-slate-950 to-slate-900 w-full h-full">
                  <div className="w-12 h-12 rounded-2xl bg-slate-800 border border-slate-700 flex items-center justify-center text-slate-400">
                    <ImageIcon className="w-6 h-6" />
                  </div>
                  <div className="text-sm font-semibold text-slate-300">No Photo/Video Attachment in Document</div>
                  <p className="text-xs text-slate-400 max-w-sm">
                    Distress signal was triggered via instant one-tap SOS. Live GPS coordinates and device sensors active.
                  </p>
                </div>
              )}

              {/* Watermark Overlay */}
              <div className="absolute top-2.5 left-2.5 z-10 flex items-center gap-2 pointer-events-none">
                <div className="px-2 py-0.5 rounded bg-black/70 backdrop-blur-sm border border-red-500/40 text-[10px] font-mono text-red-400 font-bold flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-red-500 animate-ping"></span>
                  <span>LIVE EMERGENCY STREAM</span>
                </div>
              </div>

              {/* Media Controls */}
              {hasMedia && isVideo && (
                <div className="absolute bottom-2.5 right-2.5 z-10 flex items-center gap-1.5 bg-black/70 backdrop-blur-sm p-1 rounded-lg border border-white/10">
                  <button
                    onClick={() => setIsMuted(!isMuted)}
                    className="p-1.5 text-slate-200 hover:text-white rounded hover:bg-white/20 transition-colors"
                    title={isMuted ? 'Unmute Audio' : 'Mute Audio'}
                  >
                    {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 text-cyan-300" />}
                  </button>
                  <a
                    href={alert.mediaUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-1.5 text-slate-200 hover:text-white rounded hover:bg-white/20 transition-colors"
                    title="Open Full Resolution"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </a>
                </div>
              )}
            </div>

            {/* 5-Second Voice Message Player */}
            <VoicePlayer5s
              voiceUrl={alert.voiceUrl || alert.audioRecordingUrl}
              durationSeconds={alert.voiceDurationSeconds || 5}
              callerName={alert.name || alert.userName || 'Citizen'}
            />
          </div>

          {/* 3. Incident Notes & AI Surveillance Telemetry Panel */}
          {alert.notes && alert.notes.length > 0 && (
            <div className="bg-slate-950 p-3.5 rounded-xl border border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-xs font-mono font-bold text-slate-200">
                <span className="flex items-center gap-1.5 text-cyan-400">
                  <ShieldAlert className="w-3.5 h-3.5" />
                  Correlated Telemetry & Incident Intelligence
                </span>
                <span className="text-[10px] text-slate-400 font-normal">
                  Source: {alert.sourceApp || 'Citizen Mobile CAD'}
                </span>
              </div>
              <div className="space-y-1 text-xs font-mono text-slate-300">
                {alert.notes.map((note, idx) => (
                  <div key={idx} className="flex items-start gap-1.5">
                    <span className="text-cyan-400 shrink-0">•</span>
                    <span className="text-slate-300">{note}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 4. Clickable Google Maps Link & Coordinates Section */}
          <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-2.5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-blue-500/10 border border-blue-500/30 flex items-center justify-center text-blue-400 shrink-0 mt-0.5">
                  <MapPin className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-[11px] font-mono uppercase text-slate-400">Incident Location & Address</div>
                  <div className="text-sm font-semibold text-white mt-0.5">
                    {alert.address || `${lat.toFixed(5)}° N, ${lng.toFixed(5)}° E, Nagpur`}
                  </div>
                  <div className="text-xs font-mono text-cyan-400 mt-0.5">
                    Lat: {lat.toFixed(5)}, Lng: {lng.toFixed(5)}
                  </div>
                </div>
              </div>

              {/* Prominent Clickable Google Maps Button */}
              <a
                id="google-maps-emergency-link"
                href={googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-md hover:shadow-blue-500/20 transition-all border border-blue-400/40 shrink-0"
              >
                <span>Google Maps</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>

            {/* Direct URL text display */}
            <div className="pt-2 border-t border-slate-900 flex items-center justify-between text-[11px] font-mono text-slate-400">
              <span className="truncate max-w-md text-slate-500">
                Maps Link: <a href={googleMapsUrl} target="_blank" rel="noopener noreferrer" className="text-blue-400 hover:underline">{googleMapsUrl}</a>
              </span>
            </div>
          </div>

          {/* Police Triage Assessment & Dispatch Section */}
          <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-xs font-mono text-slate-200 font-bold flex items-center gap-1.5">
                <Radio className="w-4 h-4 text-cyan-400" />
                <span>Police Command Triage Assessment</span>
              </div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-blue-500/20 text-cyan-300 border border-blue-500/30">
                Inspect Snapshot Photo & 5s Audio above
              </span>
            </div>

            {/* Patrol Unit Selection */}
            {patrolUnits.length > 0 && onDispatch && alert.status !== 'RESOLVED' && alert.status !== 'DISMISSED' && (
              <div className="flex items-center gap-2 pt-1">
                <span className="text-xs font-mono text-slate-400 shrink-0">Select Team:</span>
                <select
                  value={selectedUnitId}
                  onChange={(e) => setSelectedUnitId(e.target.value)}
                  className="flex-1 bg-slate-900 border border-slate-700 text-white text-xs rounded-xl px-3 py-2 focus:ring-2 focus:ring-red-500 focus:outline-none"
                >
                  {patrolUnits.map(unit => (
                    <option key={unit.id} value={unit.id}>
                      {unit.callSign} ({unit.type}) • {unit.status.replace(/_/g, ' ')}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Dual Triage Action Buttons: Fake (Dismiss) vs Real (Dispatch) */}
            <div className="grid grid-cols-2 gap-3 pt-1">
              {/* Fake SOS Button */}
              <button
                id="fake-sos-dismiss-btn"
                onClick={() => {
                  if (onDismiss) {
                    onDismiss(alert.id);
                  }
                  onClose();
                }}
                className="px-4 py-2.5 bg-red-950/80 hover:bg-red-900 text-red-300 hover:text-white border border-red-800/80 font-bold text-xs rounded-xl flex items-center justify-center gap-2 transition-all shadow-md group"
              >
                <Ban className="w-4 h-4 text-red-400 group-hover:scale-110 transition-transform" />
                <span>Fake SOS (Dismiss Alert)</span>
              </button>

              {/* Real SOS Dispatch Button */}
              <button
                id="real-sos-dispatch-btn"
                onClick={() => {
                  if (onDispatch && selectedUnitId) {
                    onDispatch(alert.id, selectedUnitId);
                    if (onFocusMap) {
                      onFocusMap(alert);
                    }
                    onClose();
                  }
                }}
                className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-2 transition-all shadow-lg hover:shadow-emerald-500/20 group"
              >
                <ShieldCheck className="w-4 h-4 text-emerald-200 group-hover:scale-110 transition-transform" />
                <span>Real SOS (Dispatch Team)</span>
              </button>
            </div>
          </div>

        </div>

        {/* Footer Actions */}
        <div className="p-4 bg-slate-950 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-400 font-mono">
            {alert.assignedUnitName ? (
              <span className="text-emerald-400 font-semibold">✓ Dispatched: {alert.assignedUnitName}</span>
            ) : (
              <span className="text-amber-400">⚡ Awaiting unit assignment</span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {onFocusMap && (
              <button
                id="view-on-tactical-map-btn"
                onClick={() => {
                  onFocusMap(alert);
                  onClose();
                }}
                className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs rounded-xl flex items-center gap-1.5 border border-slate-700 transition-colors"
              >
                <Navigation className="w-3.5 h-3.5 text-cyan-400" />
                <span>Track on Map</span>
              </button>
            )}

            {onAcknowledge && alert.status === 'ACTIVE' && (
              <button
                id="acknowledge-sos-btn"
                onClick={() => {
                  onAcknowledge(alert.id);
                  onClose();
                }}
                className="px-4 py-2 bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs rounded-xl transition-colors"
              >
                Acknowledge
              </button>
            )}

            <button
              id="dismiss-popup-btn"
              onClick={onClose}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white font-semibold text-xs rounded-xl border border-slate-700 transition-colors"
            >
              Dismiss
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
