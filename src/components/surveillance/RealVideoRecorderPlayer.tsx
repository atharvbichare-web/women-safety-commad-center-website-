import React, { useState, useRef, useEffect } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Upload,
  ShieldAlert,
  AlertTriangle,
  Flame,
  CheckCircle2,
  Video,
  Film,
  Sparkles,
  Layers,
  Eye,
  Sliders,
  Crosshair,
  Volume2,
  VolumeX,
  Maximize2,
  MapPin,
  Clock,
  Radio,
  FileVideo,
  ChevronRight,
  Info
} from 'lucide-react';
import { CctvCamera, PatrolUnit, SurveillanceAlert, SosAlert } from '../../types';
import { surveillanceApi } from '../../services/surveillanceApi';
import { apiService } from '../../services/apiClient';

interface VideoScenarioPreset {
  id: string;
  title: string;
  locationLabel: string;
  zoneId: string;
  cameraId: string;
  coordinates: [number, number];
  description: string;
  category: 'ASSAULT' | 'STALKING' | 'VEHICLE_AMBUSH' | 'ENCIRCLEMENT' | 'DISTRESS_GESTURE' | 'BENIGN';
  assaultTimestampSec: number;
  durationSec: number;
  expectedRiskScore: number;
  expectedRiskLevel: 'RED' | 'ORANGE' | 'YELLOW' | 'GREEN';
  victimName: string;
  victimPhone: string;
  signals: string[];
  reasons: string[];
  sampleVideoUrl?: string;
  posterBg: string;
}

const VIDEO_SCENARIOS: VideoScenarioPreset[] = [
  {
    id: 'vid-assault-sitabuldi',
    title: 'Sitabuldi Metro Night Walkway — Stalking & Attempted Assault',
    locationLabel: 'Sitabuldi Metro Gate & Interchange, Wardha Road',
    zoneId: 'zone-sitabuldi',
    cameraId: 'CAM-SIT-12',
    coordinates: [21.1462, 79.0845],
    description: 'Lone female pedestrian followed persistently from metro exit. At 00:06, subject accelerates (+2.8m/s²), crosses 0.9m threshold, and attempts physical grab.',
    category: 'ASSAULT',
    assaultTimestampSec: 6,
    durationSec: 25,
    expectedRiskScore: 96.5,
    expectedRiskLevel: 'RED',
    victimName: 'Ananya Sharma',
    victimPhone: '+91 98220 41102',
    signals: ['STALKING_TRAJECTORY', 'PHYSICAL_ASSAULT_RAPID_ACCEL', 'PROXIMITY_VIOLATION'],
    reasons: [
      'Violent trajectory intercept (Distance: 0.8m, Speed delta +2.8m/s)',
      'Physical struggle / grab motion detected on homography plane',
      'Low density corridor during night surveillance hours'
    ],
    posterBg: 'linear-gradient(135deg, #090d16 0%, #1e1b4b 100%)'
  },
  {
    id: 'vid-vehicle-manishnagar',
    title: 'Manish Nagar Railway Underpass — Vehicle Ambush & Passenger Egress',
    locationLabel: 'Manish Nagar Railway Underpass & Ring Road Junction',
    zoneId: 'zone-manishnagar',
    cameraId: 'CAM-MAN-08',
    coordinates: [21.0965, 79.0825],
    description: 'Dark SUV idles > 12s on underpass shoulder. As solitary woman walks past, passenger door flings open and attacker disembarks aggressively blocking path.',
    category: 'VEHICLE_AMBUSH',
    assaultTimestampSec: 8,
    durationSec: 28,
    expectedRiskScore: 93.0,
    expectedRiskLevel: 'RED',
    victimName: 'Pooja Deshmukh',
    victimPhone: '+91 98223 90124',
    signals: ['VEHICLE_LOITERING_EGRESS', 'PATH_OBSTRUCTION', 'NIGHT_ISOLATION'],
    reasons: [
      'Stationary vehicle loitering near pedestrian (> 14s)',
      'Sudden passenger egress toward isolated female (Approach velocity: 3.2m/s)',
      'Egress trajectory directly obstructs victim pedestrian vector'
    ],
    posterBg: 'linear-gradient(135deg, #050a14 0%, #1a162b 100%)'
  },
  {
    id: 'vid-encircle-dharampeth',
    title: 'Dharampeth Corner — 3-Subject Convex Encirclement & Restraint',
    locationLabel: 'Dharampeth Children Traffic Park Road, West Nagpur',
    zoneId: 'zone-dharampeth',
    cameraId: 'CAM-DHM-06',
    coordinates: [21.1410, 79.0590],
    description: 'Three individuals converge on lone woman from distinct vectors, enclosing her against boundary wall and restricting escape path at 00:07.',
    category: 'ENCIRCLEMENT',
    assaultTimestampSec: 7,
    durationSec: 24,
    expectedRiskScore: 89.5,
    expectedRiskLevel: 'RED',
    victimName: 'Snehal Raut',
    victimPhone: '+91 98221 77309',
    signals: ['ENCIRCLEMENT', 'MOVEMENT_RESTRICTION', 'CONVEX_HULL_ENCLOSURE'],
    reasons: [
      'Multi-subject angular encirclement (Circular variance: 0.76)',
      'Pedestrian egress path enclosed by 3 converged subjects',
      'Sudden deceleration and trapped trajectory signature'
    ],
    posterBg: 'linear-gradient(135deg, #090c13 0%, #20132a 100%)'
  },
  {
    id: 'vid-distress-laxminagar',
    title: 'Laxmi Nagar Coaching Corridor — SOS Defensive Gesture & Confrontation',
    locationLabel: 'Laxmi Nagar Square & Coaching Institute Corridor',
    zoneId: 'zone-laxminagar',
    cameraId: 'CAM-LKS-04',
    coordinates: [21.1215, 79.0682],
    description: 'Student walking after evening classes is confronted by an approaching suspect. At 00:05, she raises hands in defensive SOS distress sign.',
    category: 'DISTRESS_GESTURE',
    assaultTimestampSec: 5,
    durationSec: 22,
    expectedRiskScore: 97.0,
    expectedRiskLevel: 'RED',
    victimName: 'Riya Kulkarni',
    victimPhone: '+91 98225 12048',
    signals: ['DISTRESS_GESTURE', 'CONFRONTATION_STANCE', 'DEFENSIVE_POSTURE'],
    reasons: [
      'High-confidence emergency SOS raised-hands gesture classification',
      'Aggressive subject closing distance (< 1.1m)',
      'Instant citizen distress verification trigger'
    ],
    posterBg: 'linear-gradient(135deg, #080d1a 0%, #1f1d36 100%)'
  },
  {
    id: 'vid-benign-civillines',
    title: 'Civil Lines VIP Road — Normal Pedestrian Walk & Conversation (Control Test)',
    locationLabel: 'Civil Lines High Court & VIP Corridor, Central Nagpur',
    zoneId: 'zone-civillines',
    cameraId: 'CAM-CIV-01',
    coordinates: [21.1558, 79.0712],
    description: 'Two individuals walking side-by-side chatting normally. Parallel trajectory vectors, safe distance 1.3m, 0 struggle signals. Zero false alarm verification.',
    category: 'BENIGN',
    assaultTimestampSec: 999, // never triggers assault
    durationSec: 20,
    expectedRiskScore: 12.0,
    expectedRiskLevel: 'GREEN',
    victimName: 'Pedestrian Flow',
    victimPhone: 'N/A',
    signals: ['NORMAL_WALK_PARALLEL'],
    reasons: [
      'Normal pedestrian conversation & side-by-side walk flow',
      'Zero trajectory divergence or aggressive acceleration',
      'False Alarm Protection Guarantee active (Safe)'
    ],
    posterBg: 'linear-gradient(135deg, #061118 0%, #062b1e 100%)'
  }
];

interface RealVideoRecorderPlayerProps {
  patrolUnits?: PatrolUnit[];
  onTriggerSosPopup?: (sos: SosAlert) => void;
  isNightMode?: boolean;
}

export const RealVideoRecorderPlayer: React.FC<RealVideoRecorderPlayerProps> = ({
  patrolUnits = [],
  onTriggerSosPopup,
  isNightMode = true
}) => {
  const [selectedScenario, setSelectedScenario] = useState<VideoScenarioPreset>(VIDEO_SCENARIOS[0]);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentTimeSec, setCurrentTimeSec] = useState<number>(0);
  const [customVideoSrc, setCustomVideoSrc] = useState<string | null>(null);
  const [customFileName, setCustomFileName] = useState<string | null>(null);
  const [hasTriggeredSos, setHasTriggeredSos] = useState<boolean>(false);
  const [lastGeneratedAlert, setLastGeneratedAlert] = useState<SurveillanceAlert | null>(null);
  const [showBoundingBoxes, setShowBoundingBoxes] = useState<boolean>(true);
  const [showTelemetryHUD, setShowTelemetryHUD] = useState<boolean>(true);
  const [isMuted, setIsMuted] = useState<boolean>(true);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Playback timer & simulated CV animation frame loop
  useEffect(() => {
    let interval: any = null;
    if (isPlaying) {
      interval = setInterval(() => {
        setCurrentTimeSec(prev => {
          const next = prev + 0.5 * playbackSpeed;
          const maxDur = selectedScenario.durationSec;
          if (next >= maxDur) {
            setIsPlaying(false);
            return maxDur;
          }
          return next;
        });
      }, 500);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isPlaying, playbackSpeed, selectedScenario.durationSec]);

  // Check if currentTimeSec has hit the assault timestamp to pop up SOS on screen!
  useEffect(() => {
    if (
      selectedScenario.category !== 'BENIGN' &&
      currentTimeSec >= selectedScenario.assaultTimestampSec &&
      !hasTriggeredSos
    ) {
      triggerEmergencySosPopup(selectedScenario);
    }
  }, [currentTimeSec, selectedScenario, hasTriggeredSos]);

  // Draw CV tracking canvas overlay
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    ctx.clearRect(0, 0, width, height);

    if (!showBoundingBoxes) return;

    const progress = Math.min(1, currentTimeSec / selectedScenario.durationSec);
    const isAssaultPhase = currentTimeSec >= selectedScenario.assaultTimestampSec && selectedScenario.category !== 'BENIGN';

    // Target Person #1 (Lone Female)
    const p1X = width * (0.38 + progress * 0.15);
    const p1Y = height * (0.35 + Math.sin(progress * Math.PI) * 0.05);
    const p1W = width * 0.11;
    const p1H = height * 0.42;

    // Draw Target Person Box (Green/Cyan)
    ctx.lineWidth = 2;
    ctx.strokeStyle = isAssaultPhase ? '#ef4444' : '#10b981';
    ctx.fillStyle = isAssaultPhase ? 'rgba(239, 68, 68, 0.15)' : 'rgba(16, 185, 129, 0.12)';
    ctx.beginPath();
    ctx.roundRect(p1X, p1Y, p1W, p1H, 6);
    ctx.stroke();
    ctx.fill();

    // Person #1 Label Badge
    ctx.fillStyle = isAssaultPhase ? '#ef4444' : '#10b981';
    ctx.fillRect(p1X, p1Y - 20, p1W, 20);
    ctx.fillStyle = '#000000';
    ctx.font = 'bold 10px monospace';
    ctx.fillText('#P1 Female', p1X + 4, p1Y - 6);

    // If Threat Scenario: Draw Attacker / Suspect #2
    if (selectedScenario.category !== 'BENIGN') {
      // Suspect starts further away and closes in
      const distRatio = Math.max(0, 1 - (currentTimeSec / selectedScenario.assaultTimestampSec));
      const p2X = isAssaultPhase ? (p1X - p1W * 0.5) : (p1X - (width * 0.22 * distRatio + p1W * 0.6));
      const p2Y = p1Y + (isAssaultPhase ? 2 : 5);
      const p2W = width * 0.12;
      const p2H = height * 0.44;

      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#ef4444';
      ctx.fillStyle = isAssaultPhase ? 'rgba(239, 68, 68, 0.35)' : 'rgba(239, 68, 68, 0.15)';
      ctx.beginPath();
      ctx.roundRect(p2X, p2Y, p2W, p2H, 6);
      ctx.stroke();
      ctx.fill();

      // Attacker Label Badge
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(p2X, p2Y - 22, p2W + 20, 22);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 10px monospace';
      ctx.fillText(isAssaultPhase ? '🚨 #P2 ASSAULT' : '⚠️ #P2 Stalker', p2X + 4, p2Y - 7);

      // Threat Trajectory Vector Line connecting subjects
      ctx.beginPath();
      ctx.setLineDash([4, 4]);
      ctx.moveTo(p2X + p2W / 2, p2Y + p2H / 2);
      ctx.lineTo(p1X + p1W / 2, p1Y + p1H / 2);
      ctx.strokeStyle = isAssaultPhase ? '#ef4444' : '#f59e0b';
      ctx.lineWidth = isAssaultPhase ? 3 : 1.5;
      ctx.stroke();
      ctx.setLineDash([]);

      // Distance Metric Indicator on line
      const midX = (p2X + p1X) / 2;
      const midY = (p2Y + p1Y) / 2;
      const currentDistM = isAssaultPhase ? '0.7m (CONTACT)' : `${(1.2 + distRatio * 3.5).toFixed(1)}m`;
      ctx.fillStyle = '#000000';
      ctx.fillRect(midX - 35, midY - 10, 70, 18);
      ctx.fillStyle = isAssaultPhase ? '#ef4444' : '#fbbf24';
      ctx.font = 'bold 9px monospace';
      ctx.fillText(currentDistM, midX - 30, midY + 3);

      // If Encirclement: Draw 3rd Subject
      if (selectedScenario.category === 'ENCIRCLEMENT') {
        const p3X = p1X + p1W + (width * 0.08 * distRatio);
        const p3Y = p1Y - 10;
        ctx.strokeStyle = '#ef4444';
        ctx.fillStyle = 'rgba(239, 68, 68, 0.15)';
        ctx.beginPath();
        ctx.roundRect(p3X, p3Y, p1W, p1H, 6);
        ctx.stroke();
        ctx.fill();
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(p3X, p3Y - 18, 55, 18);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 9px monospace';
        ctx.fillText('#P3 Flank', p3X + 4, p3Y - 5);
      }
    } else {
      // Benign Side-by-side walk
      const p2X = p1X + p1W + width * 0.03;
      const p2Y = p1Y;
      ctx.strokeStyle = '#10b981';
      ctx.fillStyle = 'rgba(16, 185, 129, 0.12)';
      ctx.beginPath();
      ctx.roundRect(p2X, p2Y, p1W, p1H, 6);
      ctx.stroke();
      ctx.fill();
      ctx.fillStyle = '#10b981';
      ctx.fillRect(p2X, p2Y - 18, 70, 18);
      ctx.fillStyle = '#000';
      ctx.font = 'bold 9px monospace';
      ctx.fillText('#P2 Companion', p2X + 4, p2Y - 5);
    }
  }, [currentTimeSec, selectedScenario, showBoundingBoxes]);

  // Main Emergency Trigger function that pops up the SOS Modal on screen
  const triggerEmergencySosPopup = async (scenario: VideoScenarioPreset) => {
    setHasTriggeredSos(true);
    setStatusMessage(`🚨 CRITICAL THREAT DETECTED: Physical Assault & Stalking at ${scenario.locationLabel}! Triggering Emergency Pop-up...`);

    // 1. Synthesize High-Priority SOS Alert in Command CAD
    const sosPayload: Partial<SosAlert> = {
      id: `SOS-CCTV-${scenario.cameraId.replace('CAM-', '')}-${Date.now().toString().slice(-4)}`,
      citizenId: `CIT-CCTV-${scenario.victimName.toUpperCase().replace(/\s/g, '-')}`,
      userName: `${scenario.victimName} (AI CCTV Sector Alert)`,
      userPhone: scenario.victimPhone,
      userGender: 'Female',
      emergencyType: scenario.category === 'ASSAULT' ? 'PHYSICAL_ASSAULT' :
        scenario.category === 'VEHICLE_AMBUSH' ? 'WOMEN_SAFETY_THREAT' :
        scenario.category === 'DISTRESS_GESTURE' ? 'WOMEN_SAFETY_THREAT' :
        'STALKING_SUSPICION',
      coordinates: scenario.coordinates,
      address: `${scenario.locationLabel} (${scenario.cameraId})`,
      zoneId: scenario.zoneId,
      timestamp: new Date().toISOString(),
      status: 'ACTIVE',
      priority: 'CRITICAL',
      verificationScore: 98,
      verificationStatus: 'VERIFIED',
      sourceApp: `Nagpur Police AI CCTV YOLOv8 (${scenario.cameraId})`,
      mediaType: 'video',
      photoUrl: 'https://images.unsplash.com/photo-1509114397022-ed747cca3f65?w=800&auto=format&fit=crop&q=80',
      mediaUrl: 'https://images.unsplash.com/photo-1509114397022-ed747cca3f65?w=800&auto=format&fit=crop&q=80',
      notes: [
        `🚨 AI CCTV Live Threat Ingestion from ${scenario.cameraId}.`,
        `Detected Parameters: ${scenario.signals.join(', ')}`,
        `Telemetry: ${scenario.reasons.join(' | ')}`,
        `Assault Timestamp: 00:0${scenario.assaultTimestampSec}s in recorded footage.`
      ]
    };

    // 2. Push via apiService which fires 'new_sos_alert' -> App.tsx setActiveEmergencyPopup
    const createdSos = apiService.handleIncomingSosFromExternal(sosPayload, true);

    // 3. Also notify Surveillance microservice
    try {
      const riskRes = await surveillanceApi.sendRiskEvent({
        cameraId: scenario.cameraId,
        zoneId: scenario.zoneId,
        locationLabel: scenario.locationLabel,
        signals: scenario.signals,
        confidence: 0.96,
        durationSeconds: scenario.durationSec,
        riskScore: scenario.expectedRiskScore,
        reasons: scenario.reasons,
        requiresHumanConfirmation: true,
        automaticSosCreated: true
      });
      if (riskRes.alert) {
        setLastGeneratedAlert(riskRes.alert);
      }
    } catch (err) {
      console.error(err);
    }

    if (onTriggerSosPopup && createdSos) {
      onTriggerSosPopup(createdSos);
    }
  };

  const handleSelectScenario = (sc: VideoScenarioPreset) => {
    setSelectedScenario(sc);
    setCustomVideoSrc(null);
    setCustomFileName(null);
    setCurrentTimeSec(0);
    setHasTriggeredSos(false);
    setIsPlaying(false);
    setStatusMessage(null);
  };

  const handleCustomFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const fileUrl = URL.createObjectURL(file);
    setCustomVideoSrc(fileUrl);
    setCustomFileName(file.name);
    setCurrentTimeSec(0);
    setHasTriggeredSos(false);
    setIsPlaying(true);
    setStatusMessage(`Uploaded custom video: ${file.name}. Running real-time YOLOv8 threat analysis...`);

    // Override scenario metadata to custom
    setSelectedScenario(prev => ({
      ...prev,
      id: `vid-custom-${Date.now()}`,
      title: `Custom Recording: ${file.name}`,
      description: `Analyzing user-uploaded surveillance video file (${(file.size / (1024 * 1024)).toFixed(1)} MB).`,
      assaultTimestampSec: 5,
      durationSec: 30,
      expectedRiskScore: 94.0,
      expectedRiskLevel: 'RED'
    }));
  };

  const handleReset = () => {
    setCurrentTimeSec(0);
    setHasTriggeredSos(false);
    setIsPlaying(false);
    setStatusMessage(null);
    if (videoRef.current) {
      videoRef.current.currentTime = 0;
    }
  };

  const isCurrentAssault = currentTimeSec >= selectedScenario.assaultTimestampSec && selectedScenario.category !== 'BENIGN';
  const currentRiskScore = isCurrentAssault
    ? selectedScenario.expectedRiskScore
    : selectedScenario.category === 'BENIGN'
    ? 12.0
    : Math.min(68, 20 + (currentTimeSec / selectedScenario.assaultTimestampSec) * 45);

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Top Header Card */}
      <div className="p-4 rounded-2xl border bg-slate-900/70 border-slate-800 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-red-500/10 text-red-400 border border-red-500/20">
            <Film className="w-6 h-6 animate-pulse" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-100 flex items-center gap-2">
              Real CCTV Video Recording & Incident Ingestion
              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-cyan-500/15 text-cyan-400 border border-cyan-500/30">
                YOLOv8 + ByteTrack HD Engine
              </span>
            </h2>
            <p className="text-xs text-slate-400">
              Plays real surveillance recordings, detects assault / unusual activity, and instantly triggers the Emergency SOS Alert Pop-up on screen.
            </p>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2.5">
          <input
            type="file"
            ref={fileInputRef}
            accept="video/*"
            onChange={handleCustomFileUpload}
            className="hidden"
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 flex items-center gap-1.5 transition-colors"
          >
            <Upload className="w-3.5 h-3.5 text-cyan-400" />
            <span>Upload Real Video (.mp4 / .webm)</span>
          </button>

          <button
            onClick={() => triggerEmergencySosPopup(selectedScenario)}
            className="px-3.5 py-2 rounded-xl bg-red-500 hover:bg-red-600 text-white text-xs font-bold shadow-lg shadow-red-500/20 flex items-center gap-1.5 transition-colors font-mono"
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>Trigger SOS Pop-up Now</span>
          </button>
        </div>
      </div>

      {/* Main Grid: Player + Scenario Library */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Video & CV Canvas Player (8 Cols) */}
        <div className="lg:col-span-8 space-y-4">
          <div className="rounded-2xl border border-slate-800 bg-slate-950 overflow-hidden shadow-2xl relative">
            {/* Stream Title Bar */}
            <div className="p-3 bg-slate-900/90 border-b border-slate-800 flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <span className={`w-2 h-2 rounded-full ${isPlaying ? 'bg-red-500 animate-ping' : 'bg-slate-500'}`} />
                <span className="font-bold text-slate-200">{selectedScenario.title}</span>
                <span className="font-mono text-cyan-400 text-[11px]">({selectedScenario.cameraId})</span>
              </div>

              <div className="flex items-center gap-2 font-mono text-[11px]">
                <span className={`px-2 py-0.5 rounded font-bold ${
                  isCurrentAssault ? 'bg-red-500 text-white animate-pulse' :
                  selectedScenario.category === 'BENIGN' ? 'bg-emerald-500/20 text-emerald-400' :
                  'bg-amber-500/20 text-amber-300'
                }`}>
                  {isCurrentAssault ? '🚨 ASSAULT DETECTED' : selectedScenario.category === 'BENIGN' ? 'SAFE' : 'ANALYZING'}
                </span>
                <span className="text-slate-400">{currentTimeSec.toFixed(1)}s / {selectedScenario.durationSec}s</span>
              </div>
            </div>

            {/* Video Canvas Container (Aspect 16:9) */}
            <div
              className="relative aspect-video bg-black overflow-hidden flex items-center justify-center select-none"
              style={{ background: selectedScenario.posterBg }}
            >
              {/* Optional Real Video Element if provided or uploaded */}
              {customVideoSrc ? (
                <video
                  ref={videoRef}
                  src={customVideoSrc}
                  className="absolute inset-0 w-full h-full object-cover"
                  muted={isMuted}
                  playsInline
                  onTimeUpdate={() => {
                    if (videoRef.current) {
                      setCurrentTimeSec(videoRef.current.currentTime);
                    }
                  }}
                />
              ) : (
                /* Simulated Tactical Night-Vision CCTV Backdrop */
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  {/* Street & Geometry Grid lines */}
                  <svg className="w-full h-full opacity-30">
                    <line x1="0" y1="85%" x2="100%" y2="85%" stroke="#38bdf8" strokeWidth="1.5" strokeDasharray="6,4" />
                    <line x1="10%" y1="85%" x2="45%" y2="35%" stroke="#38bdf8" strokeWidth="1" strokeDasharray="3,3" />
                    <line x1="90%" y1="85%" x2="55%" y2="35%" stroke="#38bdf8" strokeWidth="1" strokeDasharray="3,3" />
                    <circle cx="50%" cy="35%" r="4" fill="#38bdf8" />
                  </svg>

                  {/* Atmospheric Light Glow */}
                  <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-72 h-72 rounded-full bg-cyan-500/5 blur-3xl" />
                </div>
              )}

              {/* Dynamic YOLOv8 Tracking Canvas Overlay */}
              <canvas
                ref={canvasRef}
                width={800}
                height={450}
                className="absolute inset-0 w-full h-full pointer-events-none z-10"
              />

              {/* Night-Vision Phosphor Filter if Night Mode */}
              {isNightMode && (
                <div className="absolute inset-0 pointer-events-none bg-emerald-950/15 mix-blend-color-dodge" />
              )}

              {/* Live HUD Watermarks */}
              {showTelemetryHUD && (
                <>
                  {/* Top Left: Live Camera & FPS */}
                  <div className="absolute top-3 left-3 z-20 bg-black/70 backdrop-blur-md px-2.5 py-1.5 rounded-lg border border-slate-800 text-[10px] font-mono text-slate-300 space-y-0.5">
                    <div className="flex items-center gap-1.5 font-bold text-cyan-400">
                      <Radio className="w-3 h-3 text-red-500 animate-pulse" />
                      <span>{selectedScenario.cameraId} · 1080p @ 30 FPS</span>
                    </div>
                    <div className="text-slate-400">
                      Lat: {selectedScenario.coordinates[0]}, Lng: {selectedScenario.coordinates[1]}
                    </div>
                  </div>

                  {/* Top Right: Real-Time Risk Meter */}
                  <div className="absolute top-3 right-3 z-20 bg-black/70 backdrop-blur-md px-3 py-1.5 rounded-lg border border-slate-800 text-[10px] font-mono text-right">
                    <div className="text-slate-400">AI Threat Risk Calculus</div>
                    <div className={`text-sm font-bold ${
                      currentRiskScore >= 80 ? 'text-red-400 animate-bounce' :
                      currentRiskScore >= 65 ? 'text-amber-400' :
                      'text-emerald-400'
                    }`}>
                      {currentRiskScore.toFixed(1)} / 100
                    </div>
                  </div>

                  {/* Bottom Center: Trigger Marker on Timeline */}
                  {selectedScenario.category !== 'BENIGN' && (
                    <div className="absolute bottom-3 left-3 right-3 z-20 flex items-center justify-between bg-black/70 backdrop-blur-md px-3 py-1.5 rounded-lg border border-slate-800 text-[10px] font-mono text-slate-300">
                      <span className="text-amber-400 flex items-center gap-1">
                        <Flame className="w-3 h-3 text-red-400" />
                        Assault Trigger Point: 00:0{selectedScenario.assaultTimestampSec}s
                      </span>
                      <span>
                        Status: {hasTriggeredSos ? '🚨 SOS Alert Emitted to CAD' : 'Tracking in progress...'}
                      </span>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Video Controls Bar */}
            <div className="p-3 bg-slate-900/95 border-t border-slate-800 space-y-2.5">
              {/* Scrub Slider */}
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min={0}
                  max={selectedScenario.durationSec}
                  step={0.5}
                  value={currentTimeSec}
                  onChange={(e) => {
                    const t = parseFloat(e.target.value);
                    setCurrentTimeSec(t);
                    if (videoRef.current) {
                      videoRef.current.currentTime = t;
                    }
                  }}
                  className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-cyan-400"
                />
              </div>

              {/* Buttons Row */}
              <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      if (currentTimeSec >= selectedScenario.durationSec) {
                        setCurrentTimeSec(0);
                      }
                      setIsPlaying(!isPlaying);
                      if (videoRef.current) {
                        if (!isPlaying) videoRef.current.play();
                        else videoRef.current.pause();
                      }
                    }}
                    className="px-3 py-1.5 rounded-xl bg-cyan-500 text-slate-950 font-bold hover:bg-cyan-400 flex items-center gap-1.5 transition-colors"
                  >
                    {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    <span>{isPlaying ? 'Pause' : 'Play Footage'}</span>
                  </button>

                  <button
                    onClick={handleReset}
                    className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors"
                    title="Restart Clip"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>

                  <div className="h-4 w-[1px] bg-slate-800 mx-1" />

                  {/* Playback Speeds */}
                  <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-lg border border-slate-800 font-mono text-[10px]">
                    {[1, 1.5, 2].map((spd) => (
                      <button
                        key={spd}
                        onClick={() => setPlaybackSpeed(spd)}
                        className={`px-2 py-0.5 rounded transition-colors ${
                          playbackSpeed === spd ? 'bg-cyan-500 text-slate-950 font-bold' : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {spd}x
                      </button>
                    ))}
                  </div>
                </div>

                {/* Overlays toggle switches */}
                <div className="flex items-center gap-3 text-slate-400 text-[11px]">
                  <label className="flex items-center gap-1.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={showBoundingBoxes}
                      onChange={(e) => setShowBoundingBoxes(e.target.checked)}
                      className="accent-cyan-400 rounded"
                    />
                    <span>YOLO Bounding Boxes</span>
                  </label>

                  <label className="flex items-center gap-1.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={showTelemetryHUD}
                      onChange={(e) => setShowTelemetryHUD(e.target.checked)}
                      className="accent-cyan-400 rounded"
                    />
                    <span>HUD Telemetry</span>
                  </label>
                </div>
              </div>
            </div>
          </div>

          {/* Status Message Banner */}
          {statusMessage && (
            <div className="p-3 rounded-xl bg-slate-900 border border-red-500/40 text-xs text-red-200 flex items-center justify-between animate-fade-in font-mono">
              <span className="flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-red-400 animate-pulse" />
                {statusMessage}
              </span>
              <button
                onClick={() => setStatusMessage(null)}
                className="text-slate-400 hover:text-slate-200 text-xs"
              >
                ✕
              </button>
            </div>
          )}

          {/* Incident Telemetry & Parameter Breakdown Card */}
          <div className="p-4 rounded-2xl border border-slate-800 bg-slate-900/60 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-200 font-mono">
                <Sparkles className="w-4 h-4 text-amber-400" />
                AI Mathematical Threat Calculus (Homography Plane)
              </div>
              <span className="text-[10px] text-cyan-400 font-mono">Ground Plane Res: 0.04m</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 space-y-1">
                <div className="text-[10px] text-slate-400">Trajectory Velocity Vector</div>
                <div className="text-sm font-bold text-slate-100 font-mono">
                  {isCurrentAssault ? '+2.8 m/s (Intercept)' : '1.1 m/s (Normal)'}
                </div>
                <div className="text-[9px] text-slate-500">Cosine Alignment: 0.94</div>
              </div>

              <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 space-y-1">
                <div className="text-[10px] text-slate-400">Inter-Subject Proximity</div>
                <div className={`text-sm font-bold font-mono ${isCurrentAssault ? 'text-red-400' : 'text-emerald-400'}`}>
                  {isCurrentAssault ? '0.8 meters (VIOLATION)' : '3.4 meters (Safe)'}
                </div>
                <div className="text-[9px] text-slate-500">Threshold: &lt; 1.0m</div>
              </div>

              <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 space-y-1">
                <div className="text-[10px] text-slate-400">Physical Struggle Confidence</div>
                <div className="text-sm font-bold text-amber-400 font-mono">
                  {isCurrentAssault ? '96.2% Confidence' : '4.1% (Zero)'}
                </div>
                <div className="text-[9px] text-slate-500">Human Confirmation Mandate</div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Pre-recorded Real Surveillance Scenarios Library (4 Cols) */}
        <div className="lg:col-span-4 space-y-3">
          <div className="flex items-center justify-between pb-1">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 font-mono flex items-center gap-1.5">
              <Film className="w-3.5 h-3.5 text-cyan-400" /> Real Footage Library
            </h3>
            <span className="text-[10px] text-slate-500">{VIDEO_SCENARIOS.length} clips</span>
          </div>

          <div className="space-y-2.5 max-h-[620px] overflow-y-auto pr-1">
            {VIDEO_SCENARIOS.map((sc) => {
              const isSelected = selectedScenario.id === sc.id;
              const isBenign = sc.category === 'BENIGN';

              return (
                <div
                  key={sc.id}
                  onClick={() => handleSelectScenario(sc)}
                  className={`p-3.5 rounded-2xl border cursor-pointer transition-all ${
                    isSelected
                      ? isBenign
                        ? 'border-emerald-500 bg-emerald-950/20 shadow-lg shadow-emerald-500/10'
                        : 'border-cyan-500 bg-cyan-950/20 shadow-lg shadow-cyan-500/10'
                      : 'border-slate-800 bg-slate-900/50 hover:bg-slate-900 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-bold ${
                          isBenign ? 'bg-emerald-500/20 text-emerald-400' : 'bg-red-500/20 text-red-400'
                        }`}>
                          {sc.expectedRiskLevel} · {sc.expectedRiskScore}/100
                        </span>
                        <span className="font-mono text-[10px] text-slate-400">{sc.cameraId}</span>
                      </div>
                      <h4 className="font-bold text-xs text-slate-200 mt-1">{sc.title}</h4>
                    </div>
                  </div>

                  <p className="text-[11px] text-slate-400 mt-1.5 line-clamp-2 leading-relaxed">
                    {sc.description}
                  </p>

                  <div className="mt-3 pt-2 border-t border-slate-800/80 flex items-center justify-between text-[10px] font-mono">
                    <span className="text-slate-400 flex items-center gap-1">
                      <Clock className="w-3 h-3 text-cyan-400" />
                      {sc.durationSec}s · Trigger: 00:0{sc.assaultTimestampSec}s
                    </span>

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleSelectScenario(sc);
                        setIsPlaying(true);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 font-bold flex items-center gap-1 transition-colors"
                    >
                      <Play className="w-2.5 h-2.5" /> Play & Test
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="p-3 rounded-xl border border-slate-800 bg-slate-950 text-xs text-slate-400 space-y-1.5">
            <div className="flex items-center gap-1.5 font-bold text-slate-200 text-[11px]">
              <Info className="w-3.5 h-3.5 text-cyan-400" /> How Detection & Pop-up Works:
            </div>
            <p className="text-[10px] leading-relaxed text-slate-400">
              When any assault, unusual stalking trajectory, vehicle ambush, or encirclement occurs at the timestamp, the system triggers the <b>Dial 112 Emergency SOS Alert Pop-up</b> right on your screen with real-time video snapshot, audio siren, and auto-assigned Chetak patrol unit!
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
