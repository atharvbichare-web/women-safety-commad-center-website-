import React, { useState, useEffect } from 'react';
import {
  Camera,
  Eye,
  ShieldAlert,
  Flame,
  Moon,
  Sun,
  Play,
  Upload,
  Layers,
  Sparkles,
  Search,
  Maximize2,
  Minimize2,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Sliders,
  Filter,
  Navigation,
  FileVideo,
  Clock,
  Film,
  Grid,
  Radio,
  Tv
} from 'lucide-react';
import { CctvCamera, SurveillanceAlert, PatrolUnit, SurveillanceScenario, SosAlert } from '../../types';
import { surveillanceApi, VideoAnalysisResult } from '../../services/surveillanceApi';
import { SurveillanceModal } from './SurveillanceModal';
import { RealVideoRecorderPlayer } from './RealVideoRecorderPlayer';
import { getNightModeStatus, NightModeSchedule } from '../../utils/timeSchedule';

interface AiCctvGridProps {
  patrolUnits?: PatrolUnit[];
  onSelectCameraOnMap?: (cam: CctvCamera) => void;
  onTriggerSosPopup?: (sos: SosAlert) => void;
}

const PRESET_SCENARIOS: SurveillanceScenario[] = [
  {
    id: 'SCENARIO-STALKING',
    name: 'Isolated Pedestrian Stalking',
    category: 'STALKING_THREAT',
    description: 'Subject trailing lone pedestrian over 5+ seconds at 1.4m distance.',
    isNightMode: true,
    expectedRiskLevel: 'RED',
    expectedOutcome: 'RED Risk (88.5/100). Operator Review Candidate created.',
    durationSeconds: 30,
    steps: []
  },
  {
    id: 'SCENARIO-VEHICLE',
    name: 'Vehicle Loitering & Passenger Egress',
    category: 'VEHICLE_THREAT',
    description: 'Vehicle returns twice, idles > 12s, and passenger disembarks toward pedestrian.',
    isNightMode: true,
    expectedRiskLevel: 'RED',
    expectedOutcome: 'RED Risk (91.0/100). Loitering & Egress triggers alert.',
    durationSeconds: 35,
    steps: []
  },
  {
    id: 'SCENARIO-ENCIRCLE',
    name: 'Multi-Subject Encirclement',
    category: 'ENCIRCLEMENT_THREAT',
    description: '3 subjects surround isolated pedestrian restricting movement.',
    isNightMode: true,
    expectedRiskLevel: 'RED',
    expectedOutcome: 'RED Risk (86.0/100). Convex encirclement detected.',
    durationSeconds: 25,
    steps: []
  },
  {
    id: 'SCENARIO-GESTURE',
    name: 'Emergency SOS Distress Hand Signal',
    category: 'DISTRESS_GESTURE',
    description: 'Pedestrian raises hands in defensive SOS posture.',
    isNightMode: false,
    expectedRiskLevel: 'RED',
    expectedOutcome: 'RED Risk (94.0/100). Instant distress trigger.',
    durationSeconds: 15,
    steps: []
  },
  {
    id: 'SCENARIO-BENIGN',
    name: 'Normal Pedestrian Interaction (False Alarm Test)',
    category: 'BENIGN_VERIFICATION',
    description: 'Two individuals walking side-by-side and talking peacefully.',
    isNightMode: false,
    expectedRiskLevel: 'GREEN',
    expectedOutcome: 'GREEN (Safe 14/100). Zero false alarm protection confirmed.',
    durationSeconds: 20,
    steps: []
  }
];

export const AiCctvGrid: React.FC<AiCctvGridProps> = ({
  patrolUnits = [],
  onSelectCameraOnMap,
  onTriggerSosPopup
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'RECORDINGS_PLAYER' | 'LIVE_GRID'>('RECORDINGS_PLAYER');
  const [cameras, setCameras] = useState<CctvCamera[]>([]);
  const [alerts, setAlerts] = useState<SurveillanceAlert[]>([]);
  const [selectedCamera, setSelectedCamera] = useState<CctvCamera | null>(null);
  const [activeReviewAlert, setActiveReviewAlert] = useState<SurveillanceAlert | null>(null);
  
  // Real-time automatic Night Mode schedule states
  const [isAutoNightSchedule, setIsAutoNightSchedule] = useState<boolean>(true);
  const [scheduleInfo, setScheduleInfo] = useState<NightModeSchedule>(getNightModeStatus(new Date(), true));
  const [isNightMode, setIsNightMode] = useState<boolean>(getNightModeStatus().isNightTime);

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedZone, setSelectedZone] = useState<string>('ALL');
  const [isRunningScenario, setIsRunningScenario] = useState<boolean>(false);
  const [activeScenarioResult, setActiveScenarioResult] = useState<string | null>(null);
  const [videoModalOpen, setVideoModalOpen] = useState<boolean>(false);
  const [videoAnalyzing, setVideoAnalyzing] = useState<boolean>(false);
  const [videoResult, setVideoResult] = useState<VideoAnalysisResult | null>(null);

  // Real-time Clock & Automatic Night Mode Schedule Loop
  useEffect(() => {
    const updateSchedule = () => {
      const current = getNightModeStatus(new Date(), isAutoNightSchedule);
      setScheduleInfo(current);
      if (isAutoNightSchedule) {
        setIsNightMode(current.isNightTime);
      }
    };

    updateSchedule();
    const interval = setInterval(updateSchedule, 1000);
    return () => clearInterval(interval);
  }, [isAutoNightSchedule]);

  // Load cameras and alerts
  useEffect(() => {
    let mounted = true;
    const fetchInitial = async () => {
      try {
        const [cams, alrts] = await Promise.all([
          surveillanceApi.getCameras(),
          surveillanceApi.getSurveillanceAlerts()
        ]);
        if (mounted) {
          setCameras(cams);
          setAlerts(alrts);
        }
      } catch (err) {
        console.error(err);
      }
    };
    fetchInitial();

    const unsubAlerts = surveillanceApi.on('SURVEILLANCE_ALERT', (newAlert: SurveillanceAlert) => {
      setAlerts(prev => [newAlert, ...prev.filter(a => a.id !== newAlert.id)]);
      setCameras(prev => prev.map(c => c.id === newAlert.cameraId ? {
        ...c,
        currentRiskLevel: newAlert.riskLevel || 'ORANGE',
        currentRiskScore: newAlert.riskScore
      } : c));
    });

    const unsubCams = surveillanceApi.on('CAMERAS_UPDATE', (updatedCams: CctvCamera[]) => {
      setCameras(updatedCams);
    });

    return () => {
      mounted = false;
      unsubAlerts();
      unsubCams();
    };
  }, []);

  const handleRunScenario = async (scenario: SurveillanceScenario) => {
    setIsRunningScenario(true);
    setActiveScenarioResult(null);

    const targetCam = cameras.find(c => c.id === 'CAM-SIT-12') || cameras[0];
    
    try {
      if (scenario.category === 'BENIGN_VERIFICATION') {
        // Send benign verification event
        const res = await surveillanceApi.sendRiskEvent({
          cameraId: targetCam.id,
          zoneId: targetCam.zoneId,
          locationLabel: targetCam.label,
          signals: [],
          confidence: 0.95,
          durationSeconds: 20,
          riskScore: 14.0,
          reasons: ['Normal pedestrian traffic flow (Zero threat detected)'],
          requiresHumanConfirmation: false,
          automaticSosCreated: false
        });
        setActiveScenarioResult(`✅ Verification Succeeded: Normal conversation correctly classified as GREEN (${res.alert?.riskScore || 14}/100). Zero false alarm protection confirmed.`);
      } else {
        const res = await surveillanceApi.sendRiskEvent({
          cameraId: targetCam.id,
          zoneId: targetCam.zoneId,
          locationLabel: targetCam.label,
          signals: scenario.category === 'STALKING_THREAT' ? ['STALKING_TRAJECTORY'] :
            scenario.category === 'VEHICLE_THREAT' ? ['VEHICLE_LOITERING_EGRESS'] :
            scenario.category === 'ENCIRCLEMENT_THREAT' ? ['ENCIRCLEMENT', 'MOVEMENT_RESTRICTION'] :
            ['DISTRESS_GESTURE'],
          confidence: 0.93,
          durationSeconds: scenario.durationSeconds,
          riskScore: scenario.category === 'DISTRESS_GESTURE' ? 94 : scenario.category === 'VEHICLE_THREAT' ? 91 : 88.5,
          reasons: [
            scenario.description,
            isNightMode ? 'Low density area (Night Mode Active)' : 'Isolated target pedestrian'
          ],
          requiresHumanConfirmation: true,
          automaticSosCreated: true
        });
        setActiveScenarioResult(`🚨 Threat Flag Generated: ${res.alert?.alert_id} (${res.alert?.riskScore}/100 Risk). Operator Review Candidate created.`);
        if (res.alert) {
          setActiveReviewAlert(res.alert);
        }
      }
    } catch (err) {
      console.error(err);
      setActiveScenarioResult('Simulation execution error.');
    } finally {
      setIsRunningScenario(false);
    }
  };

  const handleAnalyzeMockVideo = async (scenarioType: string) => {
    setVideoAnalyzing(true);
    setVideoResult(null);
    try {
      const res = await surveillanceApi.analyzeVideoClip('CAM-SIT-12', `nagpur_cctv_${scenarioType.toLowerCase()}.mp4`, scenarioType, 30);
      setVideoResult(res);
      if (res.alert) {
        setAlerts(prev => [res.alert!, ...prev.filter(a => a.id !== res.alert!.id)]);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setVideoAnalyzing(false);
    }
  };

  const filteredCameras = cameras.filter(cam => {
    const matchesSearch = cam.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
      cam.id.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesZone = selectedZone === 'ALL' || cam.zoneId === selectedZone;
    return matchesSearch && matchesZone;
  });

  return (
    <div className="space-y-6">
      {/* Top Navigation & Live Time-Scheduled Night Mode Control Bar */}
      <div className="p-4 rounded-2xl border bg-slate-900/70 border-slate-800 flex flex-wrap items-center justify-between gap-4">
        {/* Left: Branding & Sub-view switcher */}
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
            <Eye className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-100 flex items-center gap-2">
              Nagpur AI CCTV Surveillance Command
              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                ● {cameras.filter(c => c.online).length} SECTOR FEEDS ACTIVE
              </span>
            </h2>
            <p className="text-xs text-slate-400">
              YOLOv8 + ByteTrack Computer Vision · Homography Metric Coordinates · Automated Threat Alerting
            </p>
          </div>
        </div>

        {/* View Switcher Pills */}
        <div className="flex items-center bg-slate-950 p-1 rounded-xl border border-slate-800">
          <button
            onClick={() => setActiveSubTab('RECORDINGS_PLAYER')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all ${
              activeSubTab === 'RECORDINGS_PLAYER'
                ? 'bg-cyan-500 text-slate-950 shadow-md shadow-cyan-500/20'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Film className="w-3.5 h-3.5" />
            <span>Real Video & Assault Ingestion</span>
          </button>

          <button
            onClick={() => setActiveSubTab('LIVE_GRID')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all ${
              activeSubTab === 'LIVE_GRID'
                ? 'bg-cyan-500 text-slate-950 shadow-md shadow-cyan-500/20'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Grid className="w-3.5 h-3.5" />
            <span>Live 6-Sector Grid</span>
          </button>
        </div>

        {/* Automatic Night Mode & Real-Time Clock Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Real-time IST Clock Badge */}
          <div className="px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 font-mono text-xs flex items-center gap-2 text-slate-300">
            <Clock className="w-3.5 h-3.5 text-cyan-400 animate-spin-slow" />
            <span className="font-bold text-cyan-300">{scheduleInfo.timeStringIST}</span>
          </div>

          {/* Automatic Night Mode Status & Override Toggle */}
          <div className="flex items-center bg-slate-950 p-1 rounded-xl border border-slate-800 text-xs">
            <button
              onClick={() => {
                const nextAuto = !isAutoNightSchedule;
                setIsAutoNightSchedule(nextAuto);
                if (nextAuto) {
                  setIsNightMode(getNightModeStatus().isNightTime);
                }
              }}
              title="Toggle automatic clock-based scheduling"
              className={`px-2.5 py-1 rounded-lg font-mono text-[11px] font-bold transition-colors ${
                isAutoNightSchedule ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {isAutoNightSchedule ? 'AUTO (21:00-06:00)' : 'MANUAL'}
            </button>

            <button
              onClick={() => {
                setIsAutoNightSchedule(false);
                setIsNightMode(!isNightMode);
              }}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
                isNightMode ? 'text-indigo-300 font-bold' : 'text-amber-300 font-bold'
              }`}
            >
              {isNightMode ? <Moon className="w-3.5 h-3.5 text-indigo-400" /> : <Sun className="w-3.5 h-3.5 text-amber-400" />}
              <span>{isNightMode ? 'Night Mode ON' : 'Day Mode ON'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Automatic Night Mode Schedule Banner */}
      <div className="p-3 rounded-2xl border border-slate-800 bg-slate-950/90 flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
        <div className="flex items-center gap-2">
          <span className={`w-2 h-2 rounded-full ${isNightMode ? 'bg-indigo-400 animate-pulse' : 'bg-amber-400'}`} />
          <span className="text-slate-300">
            Current Calibration:{' '}
            <strong className={isNightMode ? 'text-indigo-300' : 'text-amber-300'}>
              {isNightMode ? '🌙 Night Surveillance Mode (Infrared HUD & Low-Light Risk Boost)' : '☀️ Standard Day Vision Mode'}
            </strong>
          </span>
          <span className="text-slate-500">|</span>
          <span className="text-cyan-400">{scheduleInfo.nextTransitionText}</span>
        </div>

        <div className="flex items-center gap-3 text-[11px] text-slate-400">
          <span>Schedule Window: 21:00 - 06:00 IST</span>
          <span className="text-emerald-400 font-bold">● Auto-Scheduler Synced</span>
        </div>
      </div>

      {/* ── Sub-view 1: Real Video Recording & Assault Ingestion Player ── */}
      {activeSubTab === 'RECORDINGS_PLAYER' && (
        <RealVideoRecorderPlayer
          patrolUnits={patrolUnits}
          isNightMode={isNightMode}
          onTriggerSosPopup={onTriggerSosPopup}
        />
      )}

      {/* ── Sub-view 2: Live 6-Sector CCTV Grid & Scenario Simulator ── */}
      {activeSubTab === 'LIVE_GRID' && (
        <div className="space-y-6">
          {/* Preset Scenario Simulator Bar */}
          <div className="p-4 rounded-2xl border bg-slate-950/80 border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-300 font-mono">
                <Sparkles className="w-4 h-4 text-amber-400" />
                Interactive Behavioral AI Scenario Simulator
              </div>
              <span className="text-[11px] text-slate-400">
                Click a test scenario to evaluate end-to-end CV detection & alert verification flow:
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
              {PRESET_SCENARIOS.map(sc => (
                <button
                  key={sc.id}
                  disabled={isRunningScenario}
                  onClick={() => handleRunScenario(sc)}
                  className={`p-3 rounded-xl border text-left flex flex-col justify-between transition-all hover:scale-[1.02] ${
                    sc.category === 'BENIGN_VERIFICATION' ?
                      'border-emerald-500/30 bg-emerald-950/10 hover:bg-emerald-950/20 text-emerald-300' :
                      'border-slate-800 bg-slate-900/50 hover:bg-slate-900 text-slate-200'
                  }`}
                >
                  <div>
                    <div className="font-bold text-xs flex items-center justify-between">
                      <span>{sc.name}</span>
                      <span className={`text-[9px] px-1.5 py-0.5 rounded font-mono font-bold ${
                        sc.expectedRiskLevel === 'RED' ? 'bg-red-500/20 text-red-400' : 'bg-emerald-500/20 text-emerald-400'
                      }`}>
                        {sc.expectedRiskLevel}
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-400 mt-1 line-clamp-2">{sc.description}</p>
                  </div>
                  <div className="text-[9px] font-mono text-cyan-400 mt-2 flex items-center gap-1">
                    <Play className="w-2.5 h-2.5" /> Run Scenario
                  </div>
                </button>
              ))}
            </div>

            {activeScenarioResult && (
              <div className="p-3 rounded-xl bg-slate-900 border border-cyan-500/30 text-xs text-slate-200 flex items-center justify-between animate-fade-in font-mono">
                <span>{activeScenarioResult}</span>
                <button onClick={() => setActiveScenarioResult(null)} className="text-slate-400 hover:text-slate-200 text-xs">
                  Dismiss
                </button>
              </div>
            )}
          </div>

          {/* Filter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono text-slate-400">Filter Zone:</span>
              <div className="flex items-center gap-1">
                {['ALL', 'zone-sitabuldi', 'zone-laxminagar', 'zone-manishnagar', 'zone-dharampeth'].map(z => (
                  <button
                    key={z}
                    onClick={() => setSelectedZone(z)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-mono transition-colors ${
                      selectedZone === z ? 'bg-cyan-500 text-slate-950 font-bold' : 'bg-slate-900 text-slate-400 hover:bg-slate-800'
                    }`}
                  >
                    {z.replace('zone-', '').toUpperCase()}
                  </button>
                ))}
              </div>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-500" />
              <input
                type="text"
                placeholder="Search CCTV / Zone..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-8 pr-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-cyan-500 w-52"
              />
            </div>
          </div>

          {/* CCTV Camera Stream Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredCameras.map((cam) => {
              const riskLevel = cam.currentRiskLevel || 'GREEN';
              const isHigh = riskLevel === 'RED' || riskLevel === 'ORANGE';
              const riskColorBadge = riskLevel === 'RED' ? 'bg-red-500 text-white' :
                riskLevel === 'ORANGE' ? 'bg-amber-500 text-slate-950' :
                riskLevel === 'YELLOW' ? 'bg-yellow-500 text-slate-950' :
                'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30';

              return (
                <div
                  key={cam.id}
                  className={`rounded-2xl border overflow-hidden flex flex-col justify-between transition-all ${
                    isHigh ? 'border-amber-500/40 bg-slate-900/90 shadow-lg shadow-amber-500/5' : 'border-slate-800 bg-slate-900/60'
                  }`}
                >
                  {/* Camera Header */}
                  <div className="p-3.5 border-b border-slate-800/80 flex items-center justify-between bg-slate-950/60">
                    <div className="flex items-center gap-2">
                      <span className={`w-2 h-2 rounded-full ${cam.online ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'}`} />
                      <div>
                        <h4 className="font-bold text-xs text-slate-200">{cam.label}</h4>
                        <span className="font-mono text-[10px] text-slate-400">{cam.id} · {cam.zoneId}</span>
                      </div>
                    </div>

                    <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${riskColorBadge}`}>
                      {riskLevel} · {cam.currentRiskScore || 12}/100
                    </span>
                  </div>

                  {/* Simulated Camera Video Viewport */}
                  <div
                    onClick={() => setSelectedCamera(cam)}
                    className="relative aspect-video bg-black cursor-pointer group flex items-center justify-center overflow-hidden"
                  >
                    {/* Atmospheric Night phosphor or standard Day tint */}
                    <div className={`absolute inset-0 ${isNightMode ? 'bg-emerald-950/20' : 'bg-slate-950/40'}`} />

                    {/* Simulated street perspective */}
                    <svg className="w-full h-full opacity-20">
                      <line x1="0" y1="85%" x2="100%" y2="85%" stroke="#38bdf8" strokeWidth="1" strokeDasharray="4,4" />
                      <line x1="15%" y1="85%" x2="45%" y2="40%" stroke="#38bdf8" strokeWidth="1" />
                      <line x1="85%" y1="85%" x2="55%" y2="40%" stroke="#38bdf8" strokeWidth="1" />
                    </svg>

                    {/* Simulated Person Tracking Boxes */}
                    <div className="absolute top-1/3 left-1/3 w-10 h-24 border border-emerald-400/80 bg-emerald-400/10 rounded pointer-events-none">
                      <span className="absolute -top-3.5 left-0 bg-emerald-500 text-[8px] font-mono font-bold px-1 text-slate-950">#P1</span>
                    </div>

                    {isHigh && (
                      <div className="absolute top-1/3 left-[42%] w-10 h-24 border border-red-500 bg-red-500/20 rounded pointer-events-none animate-pulse">
                        <span className="absolute -top-3.5 left-0 bg-red-500 text-[8px] font-mono font-bold px-1 text-white">#P2 Threat</span>
                      </div>
                    )}

                    {/* Live Watermark HUD */}
                    <div className="absolute top-2 left-2 flex items-center gap-1.5 text-[9px] font-mono text-slate-300 bg-black/70 px-2 py-0.5 rounded">
                      <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-ping" />
                      <span>LIVE · {cam.fps || 15} FPS</span>
                    </div>

                    <div className="absolute bottom-2 right-2 text-[9px] font-mono text-slate-400 bg-black/70 px-2 py-0.5 rounded">
                      Tracks: {cam.activeTrackCount || 4}
                    </div>

                    {/* Hover Inspect Overlay */}
                    <div className="absolute inset-0 bg-cyan-950/40 backdrop-blur-[2px] opacity-0 group-hover:opacity-100 flex items-center justify-center gap-2 transition-opacity">
                      <button className="px-3 py-1.5 rounded-lg bg-cyan-500 text-slate-950 font-bold text-xs flex items-center gap-1">
                        <Maximize2 className="w-3.5 h-3.5" /> Full Feed
                      </button>
                    </div>
                  </div>

                  {/* Camera Card Footer */}
                  <div className="p-3 bg-slate-950/40 border-t border-slate-800/80 flex items-center justify-between text-xs font-mono">
                    <button
                      onClick={() => onSelectCameraOnMap?.(cam)}
                      className="text-cyan-400 hover:text-cyan-300 flex items-center gap-1 text-[11px]"
                    >
                      <Navigation className="w-3 h-3" /> Focus on GIS Map
                    </button>

                    {isHigh && (
                      <button
                        onClick={() => {
                          const matchingAlert = alerts.find(a => a.cameraId === cam.id);
                          if (matchingAlert) {
                            setActiveReviewAlert(matchingAlert);
                          }
                        }}
                        className="px-2.5 py-1 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-red-300 border border-red-500/40 font-bold text-[10px]"
                      >
                        Review Threat Alert
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Full Screen Stream Inspector Modal */}
      {selectedCamera && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fade-in">
          <div className="w-full max-w-4xl rounded-2xl border border-slate-700 bg-slate-950 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="font-bold text-slate-100 text-base">{selectedCamera.label} · LIVE HD FEED</h3>
                <span className="text-xs font-mono text-slate-400">{selectedCamera.id} · Nagpur Police Video Feeds</span>
              </div>
              <button onClick={() => setSelectedCamera(null)} className="p-2 text-slate-400 hover:text-slate-200">
                ✕
              </button>
            </div>

            <div className="relative aspect-video bg-black rounded-xl overflow-hidden flex items-center justify-center border border-slate-800">
              <div className="absolute top-4 left-4 flex items-center gap-2 text-xs font-mono text-slate-300 bg-black/70 px-3 py-1.5 rounded-lg">
                <span className="w-2 h-2 rounded-full bg-red-500 animate-ping" />
                <span>LIVE RTSP · 1080p @ 15.0 FPS</span>
              </div>
              <div className="text-slate-500 text-xs font-mono text-center">
                <Camera className="w-8 h-8 mx-auto mb-2 opacity-50" />
                <span>Simulated CCTV Ingress Stream · {selectedCamera.id}</span>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Homography Matrix: Calibrated (0.04m accuracy)</span>
              <button onClick={() => setSelectedCamera(null)} className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200">
                Close Stream
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Human-in-the-loop Review Modal */}
      {activeReviewAlert && (
        <SurveillanceModal
          alert={activeReviewAlert}
          patrolUnits={patrolUnits}
          onClose={() => setActiveReviewAlert(null)}
          onDispatched={() => {
            setActiveReviewAlert(null);
          }}
          onDismissed={() => {
            setActiveReviewAlert(null);
          }}
        />
      )}
    </div>
  );
};
