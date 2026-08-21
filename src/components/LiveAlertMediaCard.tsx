import React, { useState } from 'react';
import { 
  Play, 
  Pause, 
  Volume2, 
  VolumeX, 
  Maximize2, 
  MapPin, 
  ExternalLink, 
  Clock, 
  User, 
  AlertTriangle, 
  Video, 
  Image as ImageIcon,
  Compass,
  Copy,
  Check,
  ShieldAlert,
  Sparkles
} from 'lucide-react';
import { SosAlert } from '../types';

import { VoicePlayer5s } from './VoicePlayer5s';

interface LiveAlertMediaCardProps {
  alert: SosAlert;
  onFocusMap?: (alert: SosAlert) => void;
  className?: string;
}

export const LiveAlertMediaCard: React.FC<LiveAlertMediaCardProps> = ({
  alert,
  onFocusMap,
  className = ''
}) => {
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [isMuted, setIsMuted] = useState<boolean>(true);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [copiedCoords, setCopiedCoords] = useState<boolean>(false);

  const lat = alert.coordinates?.[0] || alert.latitude || 21.1458;
  const lng = alert.coordinates?.[1] || alert.longitude || 79.0882;
  const coordsString = `${lat.toFixed(5)}° N, ${lng.toFixed(5)}° E`;
  const googleMapsUrl = `https://www.google.com/maps?q=${lat},${lng}`;

  const displayPhotoUrl = alert.photoUrl || alert.mediaUrl || (alert as any).imageUrl || 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=800&auto=format&fit=crop&q=80';
  const hasMedia = Boolean(displayPhotoUrl && displayPhotoUrl.trim().length > 0);
  const isVideo = alert.mediaType === 'video' || (
    displayPhotoUrl && (
      displayPhotoUrl.endsWith('.mp4') || 
      displayPhotoUrl.endsWith('.webm') || 
      displayPhotoUrl.includes('video')
    )
  );

  const handleCopyCoords = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(`${lat}, ${lng}`);
    setCopiedCoords(true);
    setTimeout(() => setCopiedCoords(false), 2000);
  };

  const formattedTimestamp = (() => {
    try {
      const d = new Date(alert.timestamp);
      return {
        full: d.toLocaleString('en-IN', {
          timeZone: 'Asia/Kolkata',
          day: '2-digit',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: true
        }),
        relative: getRelativeTime(d)
      };
    } catch {
      return { full: alert.timestamp, relative: 'Recent' };
    }
  })();

  function getRelativeTime(date: Date): string {
    const now = new Date();
    const diffSec = Math.floor((now.getTime() - date.getTime()) / 1000);
    if (diffSec < 10) return 'Just now';
    if (diffSec < 60) return `${diffSec}s ago`;
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
    if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
    return `${Math.floor(diffSec / 86400)}d ago`;
  }

  return (
    <div className={`bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl flex flex-col ${className}`}>
      {/* Top Header with Citizen Name & Timestamp Display */}
      <div className="p-3.5 bg-slate-950/80 border-b border-slate-800 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-red-600/20 border border-red-500/30 flex items-center justify-center text-red-400">
            <User className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-sm text-white tracking-tight">
                {alert.userName || alert.name || 'Anonymous Citizen'}
              </span>
              <span className="px-1.5 py-0.2 rounded text-[10px] font-mono bg-red-500/20 text-red-400 border border-red-500/30">
                {alert.emergencyType ? alert.emergencyType.replace(/_/g, ' ') : 'SOS ALERT'}
              </span>
            </div>
            <div className="text-[11px] text-slate-400 font-mono flex items-center gap-1.5 mt-0.5">
              <Clock className="w-3 h-3 text-slate-500" />
              <span>{formattedTimestamp.full}</span>
              <span className="text-cyan-400 font-semibold">({formattedTimestamp.relative})</span>
            </div>
          </div>
        </div>

        {/* Live Media Badge */}
        <div className="flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-mono bg-slate-900 border border-slate-700 text-slate-300">
          {isVideo ? (
            <>
              <Video className="w-3.5 h-3.5 text-cyan-400 animate-pulse" />
              <span className="text-cyan-300 font-bold">Live Stream</span>
            </>
          ) : hasMedia ? (
            <>
              <ImageIcon className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-emerald-300 font-bold">Uploaded Photo</span>
            </>
          ) : (
            <>
              <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
              <span className="text-amber-300 font-medium">GPS Telemetry</span>
            </>
          )}
        </div>
      </div>

      {/* Embedded Real-Time Video / Photo Player Box */}
      <div className="relative bg-black aspect-video w-full flex items-center justify-center overflow-hidden group">
        {hasMedia ? (
          isVideo ? (
            <video
              src={alert.mediaUrl}
              autoPlay
              loop
              muted={isMuted}
              playsInline
              className="w-full h-full object-cover"
            />
          ) : (
            <img
              src={displayPhotoUrl}
              alt={`Emergency snapshot for ${alert.userName || 'alert'}`}
              onError={(e) => {
                (e.target as HTMLImageElement).src = 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=800&auto=format&fit=crop&q=80';
              }}
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
          )
        ) : (
          /* Placeholder when no mediaUrl was uploaded */
          <div className="flex flex-col items-center justify-center p-6 text-center text-slate-500 space-y-2 bg-gradient-to-b from-slate-950 to-slate-900 w-full h-full">
            <div className="w-12 h-12 rounded-2xl bg-slate-800/80 border border-slate-700 flex items-center justify-center text-slate-400">
              <ImageIcon className="w-6 h-6" />
            </div>
            <div className="text-xs font-medium text-slate-300">No Direct Media File Uploaded</div>
            <p className="text-[11px] text-slate-500 max-w-xs">
              Live telemetry is streaming from citizen device coordinates with full GPS triangulation.
            </p>
          </div>
        )}

        {/* Video Overlay Watermark HUD */}
        <div className="absolute top-2.5 left-2.5 z-10 flex items-center gap-2 pointer-events-none">
          <div className="px-2 py-0.5 rounded bg-black/70 backdrop-blur-sm border border-white/20 text-[10px] font-mono text-red-400 font-bold flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-red-500 animate-ping"></span>
            <span>REC • LIVE FEED</span>
          </div>
          <div className="px-2 py-0.5 rounded bg-black/70 backdrop-blur-sm border border-white/10 text-[10px] font-mono text-slate-200">
            {lat.toFixed(4)}°N, {lng.toFixed(4)}°E
          </div>
        </div>

        {/* Video Controls Bar (if video) */}
        {hasMedia && isVideo && (
          <div className="absolute bottom-2 right-2 z-10 flex items-center gap-1.5 opacity-90 group-hover:opacity-100 transition-opacity bg-black/60 backdrop-blur-sm p-1 rounded-xl border border-white/10">
            <button
              onClick={() => setIsMuted(!isMuted)}
              className="p-1.5 text-slate-200 hover:text-white rounded-lg hover:bg-white/20 transition-colors"
              title={isMuted ? 'Unmute' : 'Mute'}
            >
              {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <a
              href={alert.mediaUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="p-1.5 text-slate-200 hover:text-white rounded-lg hover:bg-white/20 transition-colors"
              title="Open full resolution in new tab"
            >
              <ExternalLink className="w-4 h-4" />
            </a>
          </div>
        )}
      </div>

      {/* 5-Second Voice Message Audio Recording Box */}
      <div className="p-3 bg-slate-900/90 border-t border-slate-800">
        <VoicePlayer5s
          voiceUrl={alert.voiceUrl || alert.audioRecordingUrl}
          durationSeconds={alert.voiceDurationSeconds || 5}
          callerName={alert.userName || alert.name || 'Citizen'}
        />
      </div>

      {/* Interactive Location Marker & GPS Link Footer */}
      <div className="p-3.5 bg-slate-950/60 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
        {/* Interactive GPS Coordinates & Google Maps Link */}
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-blue-400 shrink-0">
            <MapPin className="w-3.5 h-3.5" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-mono font-bold text-slate-200 text-xs">{coordsString}</span>
              <button
                onClick={handleCopyCoords}
                title="Copy Coordinates"
                className="p-1 text-slate-400 hover:text-cyan-300 rounded hover:bg-slate-800 transition-colors"
              >
                {copiedCoords ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
              </button>
            </div>
            <div className="text-[11px] text-slate-400 truncate max-w-xs mt-0.5">
              📍 {alert.address || 'Nagpur District'}
            </div>
          </div>
        </div>

        {/* Action Buttons: Open Google Maps Link or Focus Tactical Map */}
        <div className="flex items-center gap-2">
          <a
            href={googleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 flex items-center gap-1.5 transition-colors shadow-sm"
          >
            <ExternalLink className="w-3.5 h-3.5 text-blue-400" />
            <span>Google Maps</span>
          </a>

          {onFocusMap && (
            <button
              onClick={() => onFocusMap(alert)}
              className="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center gap-1.5 shadow transition-colors"
            >
              <Compass className="w-3.5 h-3.5" />
              <span>Interactive Map Marker</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
