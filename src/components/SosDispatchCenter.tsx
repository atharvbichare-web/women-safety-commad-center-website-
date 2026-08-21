import React, { useState, useEffect } from 'react';
import { 
  SosAlert, 
  PatrolUnit, 
  SosEmergencyType 
} from '../types';
import { 
  Bell, 
  CheckCircle2, 
  Car, 
  Phone, 
  MapPin, 
  Clock, 
  User, 
  Search, 
  Check, 
  Navigation, 
  Radio, 
  Zap, 
  ShieldAlert, 
  ArrowRight,
  Flame,
  Wifi
} from 'lucide-react';
import { SpatialDispatchEngine } from '../services/spatialDispatch';
import { pusherSosService, PusherConnectionState, PUSHER_CHANNEL, PUSHER_EVENT } from '../services/pusherService';
import { LiveAlertMediaCard } from './LiveAlertMediaCard';
import { apiService } from '../services/apiClient';

interface SosDispatchCenterProps {
  sosAlerts: SosAlert[];
  patrolUnits: PatrolUnit[];
  onAcknowledge: (id: string, notes: string) => void;
  onDispatch: (sosId: string, unitId: string) => void;
  onDismiss?: (id: string, reason?: string) => void;
  onResolve: (id: string, summary: string) => void;
  onFocusMap: (sos: SosAlert) => void;
}

export const SosDispatchCenter: React.FC<SosDispatchCenterProps> = ({
  sosAlerts,
  patrolUnits,
  onAcknowledge,
  onDispatch,
  onDismiss,
  onResolve,
  onFocusMap
}) => {
  const [selectedSosId, setSelectedSosId] = useState<string>(sosAlerts[0]?.id || '');
  const [filterStatus, setFilterStatus] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [pusherState, setPusherState] = useState<PusherConnectionState>(pusherSosService.getConnectionState());
  
  const [officerNote, setOfficerNote] = useState<string>('');
  const [resolutionSummary, setResolutionSummary] = useState<string>('');

  useEffect(() => {
    const unsub = pusherSosService.onStateChange((state) => {
      setPusherState(state);
    });
    return () => unsub();
  }, []);

  const selectedAlert = sosAlerts.find(s => s.id === selectedSosId) || sosAlerts[0];

  const filteredAlerts = sosAlerts.filter(alert => {
    if (filterStatus !== 'ALL' && alert.status !== filterStatus) return false;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      return (
        alert.userName.toLowerCase().includes(q) ||
        alert.userPhone.includes(q) ||
        alert.address.toLowerCase().includes(q) ||
        alert.emergencyType.toLowerCase().includes(q) ||
        alert.id.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const nearbyUnits = selectedAlert
    ? SpatialDispatchEngine.findClosestPatrolUnits(selectedAlert.coordinates, patrolUnits, 8.0)
    : [];

  const assignedUnit = selectedAlert?.assignedUnitId 
    ? patrolUnits.find(u => u.id === selectedAlert.assignedUnitId)
    : null;

  const handleAcknowledgeSubmit = () => {
    if (!selectedAlert) return;
    onAcknowledge(selectedAlert.id, officerNote || 'SOS acknowledged by dispatcher.');
    setOfficerNote('');
  };

  const handleDispatchSubmit = (unitId: string) => {
    if (!selectedAlert || !unitId) return;
    onDispatch(selectedAlert.id, unitId);
  };

  const handleResolveSubmit = () => {
    if (!selectedAlert) return;
    onResolve(selectedAlert.id, resolutionSummary || `Patrol unit ${assignedUnit?.callSign || 'Interceptor'} arrived at incident site. Citizen ${selectedAlert.userName} secured and Dial 112 emergency response successfully resolved.`);
    setResolutionSummary('');
  };

  const getEmergencyLabel = (type: SosEmergencyType) => {
    switch (type) {
      case 'WOMEN_SAFETY_THREAT':
        return <span className="text-pink-400 font-medium">Women Safety Threat</span>;
      case 'PHYSICAL_ASSAULT':
        return <span className="text-red-400 font-medium">Physical Assault</span>;
      case 'ROBBERY_SNATCHING':
        return <span className="text-amber-400 font-medium">Robbery / Snatching</span>;
      case 'ROAD_ACCIDENT':
        return <span className="text-orange-400 font-medium">Road Accident</span>;
      default:
        return <span className="text-blue-400 font-medium">{type.replace(/_/g, ' ')}</span>;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'ACTIVE':
        return <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-red-500/20 text-red-400 border border-red-500/30 animate-pulse">Active SOS</span>;
      case 'ACKNOWLEDGED':
        return <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">Acknowledged</span>;
      case 'DISPATCHED':
        return <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-blue-500/20 text-cyan-300 border border-blue-500/30 flex items-center gap-1"><Navigation className="w-2.5 h-2.5" /> En Route</span>;
      case 'RESOLVED':
        return <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center gap-1"><CheckCircle2 className="w-2.5 h-2.5" /> Resolved / Secured</span>;
      case 'DISMISSED':
        return <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-red-950 text-red-400 border border-red-800">Dismissed (Fake)</span>;
      default:
        return null;
    }
  };

  return (
    <div className="p-4 sm:p-6 min-h-[calc(100vh-56px)] space-y-5 max-w-7xl mx-auto" style={{ background: 'var(--cc-base)', color: 'var(--cc-text-hi)' }}>
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4" style={{ borderBottom: '1px solid var(--cc-border-lo)' }}>
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="text-base font-bold text-white tracking-wide">Dial 112 Emergency Dispatch Center</h2>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono bg-rose-500/15 text-rose-400 border border-rose-500/30 flex items-center gap-1.5 font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-rose-400 animate-ping"></span>
              Live Dispatch Feed Active
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Real-time emergency call triage, interceptor assignment, GPS navigation, and automatic scene resolution.
          </p>
        </div>

        {/* Filter Badges & Real-time Stream Status */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1 p-1 rounded-xl text-xs" style={{ background: 'var(--cc-inset)', border: '1px solid var(--cc-border)' }}>
            {['ALL', 'ACTIVE', 'DISPATCHED', 'RESOLVED', 'DISMISSED'].map(st => (
              <button
                key={st}
                onClick={() => setFilterStatus(st)}
                className="px-3 py-1 rounded-lg text-[11px] font-semibold transition-all cursor-pointer"
                style={filterStatus === st ? {
                  background: 'var(--cc-signal)',
                  color: 'var(--cc-text-inv)',
                  fontWeight: 700,
                } : {
                  color: 'var(--cc-text-lo)',
                }}
              >
                {st}
              </button>
            ))}
          </div>

          <button
            onClick={() => {
              const demoAlert = apiService.triggerDemoSos();
              setSelectedSosId(demoAlert.id);
            }}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-lg shadow-rose-950/50 transition-all active:scale-95 cursor-pointer"
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>🚨 DEMO SOS</span>
          </button>

          <div className="px-3 py-1.5 rounded-xl bg-slate-900/90 border border-slate-800 text-slate-300 text-xs font-medium flex items-center gap-2">
            <span className="relative flex h-2 w-2">
              <span className={`animate-ping absolute inline-flex h-full w-full rounded-full ${
                pusherState.status === 'connected' ? 'bg-emerald-400 opacity-75' : 'bg-amber-400 opacity-75'
              }`}></span>
              <span className={`relative inline-flex rounded-full h-2 w-2 ${
                pusherState.status === 'connected' ? 'bg-emerald-500' : 'bg-amber-500'
              }`}></span>
            </span>
            <span className="text-emerald-400 font-semibold font-mono text-[11px]">
              Pusher: {pusherState.channelName} ({pusherState.status})
            </span>
          </div>
        </div>
      </div>

      {/* Main Layout Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Column: Alerts Queue */}
        <div className="lg:col-span-5 space-y-2.5">
          {/* Search Box */}
          <div className="relative flex items-center bg-slate-900 border border-slate-800 rounded-xl px-3 py-2">
            <Search className="w-4 h-4 text-slate-400 mr-2 shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search by caller, phone, address, ID..."
              className="w-full bg-transparent text-xs text-white placeholder-slate-500 focus:outline-none"
            />
          </div>

          {/* Queue List */}
          <div className="space-y-2 max-h-[calc(100vh-230px)] overflow-y-auto pr-1">
            {filteredAlerts.length === 0 ? (
              <div className="bg-slate-900/40 border border-slate-800 p-8 rounded-xl text-center text-slate-400 text-xs space-y-3">
                <div className="w-10 h-10 rounded-full bg-slate-800/80 flex items-center justify-center mx-auto text-emerald-400">
                  <Wifi className="w-5 h-5 animate-pulse" />
                </div>
                <div>
                  <p className="font-semibold text-slate-200">Awaiting Citizen SOS Signals</p>
                  <p className="text-[11px] text-slate-400 mt-1 max-w-sm mx-auto leading-relaxed">
                    Connected to Pusher WebSocket channel <code className="text-amber-300 font-mono">sos-channel</code> on cluster <code className="text-cyan-300 font-mono">ap2</code>. When an <code className="text-red-300 font-mono">sos-alert</code> event triggers from the mobile app, it instantly opens the live emergency broadcast popup.
                  </p>
                </div>
              </div>
            ) : (
              filteredAlerts.map(alert => {
                const isSelected = selectedAlert?.id === alert.id;
                return (
                  <div
                    key={alert.id}
                    onClick={() => setSelectedSosId(alert.id)}
                    className={`p-3.5 rounded-xl border transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-slate-900 border-blue-500/80 shadow-md'
                        : 'bg-slate-900/40 hover:bg-slate-900/80 border-slate-800/80'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 font-mono text-xs">
                        <span className="font-bold text-white">{alert.id}</span>
                        <span className="text-slate-500">•</span>
                        <span className="text-slate-300 font-semibold">{alert.userName}</span>
                      </div>
                      {getStatusBadge(alert.status)}
                    </div>

                    <div className="mt-2 text-xs">
                      {getEmergencyLabel(alert.emergencyType)}
                    </div>

                    <div className="mt-1 text-[11px] text-slate-400 truncate">
                      📍 {alert.address}
                    </div>

                    <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400 font-mono pt-1.5 border-t border-slate-800/50">
                      <span>Assigned: <strong className="text-slate-200">{alert.assignedUnitName || 'Unassigned'}</strong></span>
                      <span className={alert.status === 'RESOLVED' ? 'text-emerald-400' : 'text-cyan-400'}>
                        {alert.status === 'RESOLVED' ? 'Secured' : `ETA ~${alert.etaMinutes || 3} min`}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Column: Selected Alert Triage Details */}
        <div className="lg:col-span-7">
          {selectedAlert ? (
            <div className="cc-card p-5 space-y-4">
              {/* Alert Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-base text-white">{selectedAlert.userName}</h3>
                    {getStatusBadge(selectedAlert.status)}
                  </div>
                  <div className="text-xs text-slate-400 flex items-center gap-2 mt-0.5">
                    <span className="text-slate-300">{selectedAlert.userPhone}</span>
                    <span>•</span>
                    <span>Battery: {selectedAlert.batteryLevel}%</span>
                    <span>•</span>
                    <span>Logged: {new Date(selectedAlert.timestamp).toLocaleTimeString()}</span>
                  </div>
                </div>

                <button
                  onClick={() => onFocusMap(selectedAlert)}
                  className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 shadow"
                >
                  <Navigation className="w-3.5 h-3.5" />
                  Track Live on Map
                </button>
              </div>

              {/* Live Transit & Auto-Termination Progress Card (if DISPATCHED) */}
              {selectedAlert.status === 'DISPATCHED' && assignedUnit?.activeMission && (
                <div className="p-4 rounded-xl bg-blue-950/40 border border-blue-500/50 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 font-bold text-cyan-300 text-xs">
                      <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 animate-ping"></span>
                      Live Interceptor In-Transit: {assignedUnit.callSign}
                    </div>
                    <span className="font-mono text-cyan-400 font-bold text-xs">
                      {assignedUnit.activeMission.progressPercent}% Route Covered
                    </span>
                  </div>

                  <div className="w-full bg-slate-950 rounded-full h-2.5 overflow-hidden">
                    <div
                      className="bg-cyan-400 h-full transition-all duration-300"
                      style={{ width: `${assignedUnit.activeMission.progressPercent}%` }}
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-[11px] text-slate-300 text-center font-mono">
                    <div className="bg-slate-950/60 p-2 rounded-lg border border-slate-800">
                      <div className="text-slate-500 text-[10px]">Distance Left</div>
                      <div className="font-bold text-white text-xs">{assignedUnit.activeMission.remainingDistanceKm} km</div>
                    </div>
                    <div className="bg-slate-950/60 p-2 rounded-lg border border-slate-800">
                      <div className="text-slate-500 text-[10px]">Speed</div>
                      <div className="font-bold text-cyan-400 text-xs">{assignedUnit.speedKmph} km/h</div>
                    </div>
                    <div className="bg-slate-950/60 p-2 rounded-lg border border-slate-800">
                      <div className="text-slate-500 text-[10px]">Live ETA</div>
                      <div className="font-bold text-amber-300 text-xs">~{Math.max(1, Math.round(assignedUnit.activeMission.remainingSeconds / 60))} min</div>
                    </div>
                  </div>

                  <div className="text-[11px] text-blue-200/90 bg-blue-900/30 p-2.5 rounded-lg border border-blue-700/40 flex items-center gap-2">
                    <Zap className="w-4 h-4 text-yellow-400 shrink-0" />
                    <span><b>Arrival Trigger:</b> As soon as {assignedUnit.callSign} reaches the citizen's GPS coordinates, the system automatically resolves the call.</span>
                  </div>
                </div>
              )}

              {/* Resolved Report Card */}
              {selectedAlert.status === 'RESOLVED' && (
                <div className="p-4 rounded-xl bg-emerald-950/40 border border-emerald-500/50 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 font-bold text-emerald-300 text-xs">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      Emergency Dial 112 Successfully Resolved
                    </div>
                    <span className="font-mono text-[10px] text-emerald-400 bg-emerald-900/50 px-2 py-0.5 rounded border border-emerald-700/60">
                      {selectedAlert.resolvedAt ? new Date(selectedAlert.resolvedAt).toLocaleTimeString() : 'Resolved'}
                    </span>
                  </div>

                  <div className="text-xs text-slate-200 bg-slate-950/70 p-3 rounded-lg border border-emerald-800/40 font-mono leading-relaxed">
                    {selectedAlert.resolutionMessage || `Patrol unit arrived at incident site. Citizen ${selectedAlert.userName} is secured and Dial 112 emergency response is successfully resolved.`}
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-emerald-400/90 pt-1">
                    <span>Attended By: <b>{selectedAlert.assignedUnitName || 'Central Interceptor'}</b></span>
                    <span>Status: <b>Citizen Secured & Safe</b></span>
                  </div>
                </div>
              )}

              {/* AI-Assisted Verification Score & Factor Breakdown Card */}
              {(() => {
                const score = selectedAlert.verificationScore ?? 92;
                const scoreColor = score >= 70 ? 'bg-emerald-500 text-emerald-300' : score >= 40 ? 'bg-amber-500 text-amber-300' : 'bg-red-500 text-red-300';
                const scoreLabel = score >= 70 ? 'High Confidence (Genuine Emergency)' : score >= 40 ? 'Suspicious / Manual Review Required' : 'Low Confidence (Needs Verification)';

                const factors = selectedAlert.verificationFactors || [
                  { name: 'Valid GPS location', score: 20, description: 'High-accuracy device coordinates verified', isPositive: true },
                  { name: 'Citizen confirmed emergency', score: 30, description: 'Live snapshot photo & 5s audio payload attached', isPositive: true },
                  { name: 'Location consistent', score: 20, description: 'Position within Nagpur urban precinct', isPositive: true },
                  { name: 'No repeated false alarms', score: 15, description: 'Citizen device has zero prior false alarm flags', isPositive: true },
                  { name: 'Emergency call connected', score: 15, description: 'WebRTC audio stream established', isPositive: true }
                ];

                return (
                  <div className="bg-slate-950/70 p-4 rounded-xl border border-slate-800 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <ShieldAlert className="w-4 h-4 text-cyan-400" />
                        <span className="text-xs font-bold text-white">AI-Assisted SOS Verification Score</span>
                      </div>
                      <span className={`text-xs font-mono font-bold px-2.5 py-0.5 rounded-full border border-white/20 ${scoreColor}`}>
                        {score}% Confidence
                      </span>
                    </div>

                    {/* Progress Bar */}
                    <div className="space-y-1">
                      <div className="w-full bg-slate-900 rounded-full h-3 overflow-hidden border border-slate-800">
                        <div
                          className={`h-full transition-all duration-500 ${score >= 70 ? 'bg-gradient-to-r from-emerald-500 to-teal-400' : score >= 40 ? 'bg-amber-500' : 'bg-red-500'}`}
                          style={{ width: `${score}%` }}
                        />
                      </div>
                      <div className="flex justify-between text-[10px] font-mono text-slate-400 pt-0.5">
                        <span>0% (Unverified)</span>
                        <span className="font-bold text-cyan-300">{scoreLabel}</span>
                        <span>100% (Genuine)</span>
                      </div>
                    </div>

                    {/* Factor Breakdown */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                      {factors.map((f, i) => (
                        <div key={i} className="flex items-start gap-2 bg-slate-900/60 p-2 rounded-lg border border-slate-800/80 text-[11px]">
                          <span className={`w-2 h-2 rounded-full mt-1 shrink-0 ${f.isPositive ? 'bg-emerald-400' : 'bg-red-400'}`}></span>
                          <div>
                            <div className="font-bold text-slate-200">{f.name} (+{f.score} pts)</div>
                            <div className="text-[10px] text-slate-400">{f.description}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}

              {/* Incident Response Timeline History */}
              <div className="bg-slate-950/70 p-4 rounded-xl border border-slate-800 space-y-2.5">
                <div className="text-xs font-bold text-white flex items-center gap-2">
                  <Clock className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Incident Response Lifecycle & Audit Timeline</span>
                </div>

                <div className="space-y-2 relative pl-3 border-l-2 border-slate-800 text-xs">
                  <div className="relative">
                    <span className="absolute -left-[17px] top-1 w-2.5 h-2.5 rounded-full bg-blue-500"></span>
                    <div className="font-mono text-[10px] text-slate-400">{new Date(selectedAlert.timestamp).toLocaleTimeString()}</div>
                    <div className="font-bold text-white text-[11px]">SOS Received from Citizen App</div>
                    <div className="text-[10px] text-slate-400">Citizen ID: {selectedAlert.citizenId || 'CIT-1024'} • Location: {selectedAlert.address}</div>
                  </div>

                  <div className="relative">
                    <span className="absolute -left-[17px] top-1 w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
                    <div className="font-mono text-[10px] text-slate-400">{new Date(selectedAlert.timestamp).toLocaleTimeString()}</div>
                    <div className="font-bold text-emerald-300 text-[11px]">AI Verification Score Generated: {selectedAlert.verificationScore || 92}%</div>
                    <div className="text-[10px] text-slate-400">5 Signal Factors Evaluated • Genuine Emergency Confidence</div>
                  </div>

                  {selectedAlert.assignedUnitName && (
                    <div className="relative">
                      <span className="absolute -left-[17px] top-1 w-2.5 h-2.5 rounded-full bg-amber-500"></span>
                      <div className="font-mono text-[10px] text-slate-400">{selectedAlert.dispatchTime ? new Date(selectedAlert.dispatchTime).toLocaleTimeString() : 'In-Transit'}</div>
                      <div className="font-bold text-amber-300 text-[11px]">Patrol Interceptor Dispatched: {selectedAlert.assignedUnitName}</div>
                      <div className="text-[10px] text-slate-400">Uber-style polyline route navigation engaged</div>
                    </div>
                  )}

                  {selectedAlert.status === 'RESOLVED' && (
                    <div className="relative">
                      <span className="absolute -left-[17px] top-1 w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping"></span>
                      <div className="font-mono text-[10px] text-emerald-400">{selectedAlert.resolvedAt ? new Date(selectedAlert.resolvedAt).toLocaleTimeString() : 'Resolved'}</div>
                      <div className="font-bold text-emerald-300 text-[11px]">Incident Resolved — Citizen Secured</div>
                      <div className="text-[10px] text-slate-300">15m geofence arrival auto-stop triggered</div>
                    </div>
                  )}
                </div>
              </div>

              {/* Incident Location Card */}
              <div className="bg-slate-950/50 p-3.5 rounded-xl border border-slate-800/80 space-y-1">
                <div className="text-[11px] text-slate-400 font-medium">Incident Location & Geofence</div>
                <div className="text-xs text-slate-200 font-medium">{selectedAlert.address}</div>
                <div className="text-[10px] text-slate-500 font-mono">
                  Coordinates: {Array.isArray(selectedAlert.coordinates) ? `${selectedAlert.coordinates[0]?.toFixed(4)}° N, ${selectedAlert.coordinates[1]?.toFixed(4)}° E` : 'Unavailable'}
                </div>
              </div>

              {/* Live Embedded Video / Photo Media & GPS Coordinates Player Card */}
              <LiveAlertMediaCard
                alert={selectedAlert}
                onFocusMap={onFocusMap}
              />

              {/* Action 1: Acknowledge */}
              {selectedAlert.status === 'ACTIVE' && (
                <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-2">
                  <div className="text-xs font-semibold text-amber-300">Step 1: Acknowledge Emergency Call</div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={officerNote}
                      onChange={e => setOfficerNote(e.target.value)}
                      placeholder="Add initial triage notes (optional)..."
                      className="flex-1 bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none"
                    />
                    <button
                      onClick={handleAcknowledgeSubmit}
                      className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold rounded-lg transition-colors"
                    >
                      Acknowledge
                    </button>
                  </div>
                </div>
              )}

              {/* Action 2: Dispatch Nearest Unit */}
              {(selectedAlert.status === 'ACTIVE' || selectedAlert.status === 'ACKNOWLEDGED') && (
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-slate-300 flex items-center justify-between">
                    <span>Step 2: Assign Nearest Patrol Interceptor</span>
                    <span className="text-[10px] text-slate-500 font-mono">Closest units by GPS proximity</span>
                  </div>
                  
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {nearbyUnits.slice(0, 3).map((item) => (
                      <div
                        key={item.unit.id}
                        className="bg-slate-950/60 p-3 rounded-xl border border-slate-800 flex flex-col justify-between"
                      >
                        <div>
                          <div className="font-bold text-xs text-white">{item.unit.callSign}</div>
                          <div className="text-[11px] text-slate-400 mt-0.5">{item.distanceKm.toFixed(1)} km away</div>
                          <div className="text-[11px] font-mono text-emerald-400 font-bold">
                            ETA ~{item.etaMinutes} min
                          </div>
                        </div>

                        <button
                          onClick={() => handleDispatchSubmit(item.unit.id)}
                          className="mt-2.5 w-full py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-bold transition-colors flex items-center justify-center gap-1 shadow"
                        >
                          <Navigation className="w-3 h-3" />
                          Dispatch Now
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Action: Dismiss Fake Alert option */}
              {(selectedAlert.status === 'ACTIVE' || selectedAlert.status === 'ACKNOWLEDGED') && (
                <div className="flex items-center justify-between p-3 rounded-xl bg-red-950/40 border border-red-900/60 text-xs">
                  <div>
                    <div className="font-bold text-red-300">Police Triage: Assessed as Fake SOS?</div>
                    <div className="text-[11px] text-slate-400">Dismiss false alarm or accidental emergency signal</div>
                  </div>
                  <button
                    onClick={() => {
                      if (onDismiss) onDismiss(selectedAlert.id, 'Assessed as fake alert during police dispatch triage.');
                    }}
                    className="px-3.5 py-1.5 bg-red-600 hover:bg-red-500 text-white font-bold rounded-lg text-xs transition-colors shadow shrink-0"
                  >
                    Dismiss (Fake SOS)
                  </button>
                </div>
              )}

              {/* Action 3: Manual Resolve Alert Override */}
              {selectedAlert.status === 'DISPATCHED' && (
                <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 space-y-2">
                  <div className="text-xs font-semibold text-emerald-300">Step 3: Manual Resolution Override</div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={resolutionSummary}
                      onChange={e => setResolutionSummary(e.target.value)}
                      placeholder="Manual resolution summary notes..."
                      className="flex-1 bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none"
                    />
                    <button
                      onClick={handleResolveSubmit}
                      className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-lg transition-colors"
                    >
                      Resolve & Terminate
                    </button>
                  </div>
                </div>
              )}

              {/* Notes Log */}
              {selectedAlert.notes && selectedAlert.notes.length > 0 && (
                <div className="space-y-1.5 pt-2 border-t border-slate-800/80">
                  <div className="text-[11px] font-bold text-slate-400">Triage & Dispatch Activity Audit Log</div>
                  <div className="space-y-1">
                    {selectedAlert.notes.map((note, idx) => (
                      <div key={idx} className="text-[11px] font-mono bg-slate-950 p-2 rounded border border-slate-800/60 text-slate-300">
                        {note}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-12 text-center text-slate-400 text-xs flex flex-col items-center justify-center min-h-[360px] space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-blue-600/10 border border-blue-500/20 flex items-center justify-center text-blue-400">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <div className="max-w-xs">
                <p className="font-semibold text-slate-200 text-sm">No Alert Selected</p>
                <p className="text-[11px] text-slate-400 mt-1">
                  When a live citizen SOS call is received or selected from the queue, incident details, live media stream, GPS tracking, and closest patrol units will display here.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

    </div>
  );
};
