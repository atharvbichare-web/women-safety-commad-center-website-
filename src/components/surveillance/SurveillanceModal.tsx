import React, { useState } from 'react';
import {
  ShieldAlert,
  AlertTriangle,
  X,
  Radio,
  CheckCircle2,
  Send,
  Navigation,
  Eye,
  Camera,
  Layers,
  Sparkles,
  UserCheck,
  ShieldOff,
  Clock,
  MapPin,
  Flame,
  Info
} from 'lucide-react';
import { SurveillanceAlert, PatrolUnit } from '../../types';
import { surveillanceApi } from '../../services/surveillanceApi';

interface SurveillanceModalProps {
  alert: SurveillanceAlert | null;
  patrolUnits: PatrolUnit[];
  onClose: () => void;
  onDispatched?: (alert: SurveillanceAlert, unitId: string) => void;
  onDismissed?: (alert: SurveillanceAlert) => void;
  onAcknowledge?: (alert: SurveillanceAlert) => void;
}

export const SurveillanceModal: React.FC<SurveillanceModalProps> = ({
  alert,
  patrolUnits,
  onClose,
  onDispatched,
  onDismissed,
  onAcknowledge
}) => {
  const [selectedUnitId, setSelectedUnitId] = useState<string>('');
  const [dispatchNotes, setDispatchNotes] = useState<string>('Intercept and verify female pedestrian safety.');
  const [dismissReason, setDismissReason] = useState<string>('Normal conversation / side-by-side walk verified.');
  const [isDispatching, setIsDispatching] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'evidence' | 'timeline' | 'units'>('evidence');

  if (!alert) return null;

  const riskColor = alert.riskScore >= 80 ? 'text-red-400 bg-red-500/10 border-red-500/30' :
    alert.riskScore >= 65 ? 'text-amber-400 bg-amber-500/10 border-amber-500/30' :
    alert.riskScore >= 35 ? 'text-yellow-400 bg-yellow-500/10 border-yellow-500/30' :
    'text-emerald-400 bg-emerald-500/10 border-emerald-500/30';

  const handleAcknowledge = async () => {
    try {
      await surveillanceApi.acknowledgeAlert(alert.id);
      if (onAcknowledge) onAcknowledge(alert);
      onClose();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDispatch = async () => {
    setIsDispatching(true);
    try {
      const chosenUnit = selectedUnitId || patrolUnits.find(u => u.status === 'ON_PATROL' || u.status === 'IDLE')?.id || 'CHETAK-01';
      await surveillanceApi.dispatchPatrolToAlert(alert.id, chosenUnit, dispatchNotes);
      if (onDispatched) onDispatched(alert, chosenUnit);
      onClose();
    } catch (err) {
      console.error(err);
    } finally {
      setIsDispatching(false);
    }
  };

  const handleDismiss = async () => {
    try {
      await surveillanceApi.dismissAlert(alert.id, dismissReason);
      if (onDismissed) onDismissed(alert);
      onClose();
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in">
      <div
        className="w-full max-w-3xl rounded-2xl border flex flex-col max-h-[90vh] shadow-2xl overflow-hidden animate-scale-up"
        style={{
          background: 'var(--cc-surface)',
          borderColor: alert.riskScore >= 80 ? 'rgba(239, 68, 68, 0.4)' : 'rgba(245, 158, 11, 0.4)',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.7)'
        }}
      >
        {/* Header Bar */}
        <div className="px-6 py-4 border-b flex items-center justify-between" style={{ borderColor: 'var(--cc-border)' }}>
          <div className="flex items-center gap-3">
            <div className={`p-2.5 rounded-xl border flex items-center justify-center ${riskColor}`}>
              <ShieldAlert className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-base text-slate-100 font-mono">
                  {alert.alert_id || alert.id} · AI SURVEILLANCE REVIEW
                </h3>
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border ${riskColor}`}>
                  {alert.riskLevel || (alert.riskScore >= 80 ? 'RED' : 'ORANGE')} · {alert.riskScore}/100 RISK
                </span>
              </div>
              <p className="text-xs text-slate-400 flex items-center gap-1.5 mt-0.5">
                <MapPin className="w-3.5 h-3.5 text-cyan-400" />
                <span>{alert.locationLabel}</span>
                <span className="text-slate-600">·</span>
                <Camera className="w-3.5 h-3.5 text-slate-400" />
                <span className="font-mono">{alert.cameraId}</span>
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-200 hover:bg-slate-800 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Sub-Tabs */}
        <div className="px-6 border-b flex gap-4 text-xs font-semibold" style={{ borderColor: 'var(--cc-border)' }}>
          <button
            onClick={() => setActiveTab('evidence')}
            className={`py-3 border-b-2 transition-colors flex items-center gap-1.5 ${activeTab === 'evidence' ? 'border-cyan-400 text-cyan-300' : 'border-transparent text-slate-400 hover:text-slate-200'}`}
          >
            <Layers className="w-4 h-4" /> AI Telemetry & Video Evidence
          </button>
          <button
            onClick={() => setActiveTab('timeline')}
            className={`py-3 border-b-2 transition-colors flex items-center gap-1.5 ${activeTab === 'timeline' ? 'border-cyan-400 text-cyan-300' : 'border-transparent text-slate-400 hover:text-slate-200'}`}
          >
            <Clock className="w-4 h-4" /> Threat Breakdown ({alert.reasons?.length || 0})
          </button>
          <button
            onClick={() => setActiveTab('units')}
            className={`py-3 border-b-2 transition-colors flex items-center gap-1.5 ${activeTab === 'units' ? 'border-cyan-400 text-cyan-300' : 'border-transparent text-slate-400 hover:text-slate-200'}`}
          >
            <Navigation className="w-4 h-4" /> Nearest Patrol Units ({patrolUnits.length})
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto space-y-4 flex-1">
          {activeTab === 'evidence' && (
            <div className="space-y-4">
              {/* Simulated CCTV Frame with YOLO Overlay HUD */}
              <div className="relative rounded-xl border border-slate-700 bg-slate-950 overflow-hidden aspect-video flex items-center justify-center shadow-inner">
                {/* Visual Camera Backdrop */}
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-900/60 to-slate-950/80 pointer-events-none" />
                
                {/* Synthetic Track Overlays */}
                <div className="absolute inset-0 p-4 pointer-events-none">
                  {/* Target Pedestrian Bounding Box */}
                  <div
                    className="absolute border-2 border-emerald-400 rounded bg-emerald-500/10 p-1 flex flex-col justify-between"
                    style={{ left: '42%', top: '35%', width: '14%', height: '38%' }}
                  >
                    <span className="bg-emerald-500 text-black text-[9px] font-bold px-1 rounded-sm w-max font-mono">
                      #101 Person · 1.2m/s
                    </span>
                    <span className="text-[8px] text-emerald-300 font-mono bg-black/60 px-1 rounded">
                      Isolated (8.4m)
                    </span>
                  </div>

                  {/* Stalker / Following Subject Bounding Box */}
                  <div
                    className="absolute border-2 border-red-500 rounded bg-red-500/15 p-1 flex flex-col justify-between animate-pulse"
                    style={{ left: '33%', top: '36%', width: '13%', height: '37%' }}
                  >
                    <span className="bg-red-500 text-white text-[9px] font-bold px-1 rounded-sm w-max font-mono flex items-center gap-1">
                      <Flame className="w-2.5 h-2.5" /> #104 Trajectory Follow
                    </span>
                    <div className="text-[8px] text-red-200 font-mono bg-black/80 p-0.5 rounded leading-tight">
                      Dist: 1.4m · Cos: 0.94
                    </div>
                  </div>

                  {/* Vector connecting subjects */}
                  <svg className="absolute inset-0 w-full h-full pointer-events-none">
                    <line x1="40%" y1="52%" x2="44%" y2="52%" stroke="#ef4444" strokeWidth="2" strokeDasharray="3,3" />
                  </svg>
                </div>

                {/* Stream HUD Header */}
                <div className="absolute top-3 left-3 right-3 flex items-center justify-between text-[11px] font-mono text-slate-300 bg-black/60 backdrop-blur px-3 py-1.5 rounded-lg border border-slate-800">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-red-500 animate-ping" />
                    <span className="font-bold text-red-400">REC · LIVE INFERENCE</span>
                    <span>15.0 FPS</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span>Homography: Ground Metric 2D</span>
                    <span className="text-cyan-400">Night Mode Active</span>
                  </div>
                </div>

                {/* Stream HUD Footer */}
                <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-[10px] font-mono text-slate-400 bg-black/60 backdrop-blur px-3 py-1.5 rounded-lg border border-slate-800">
                  <span>Camera: {alert.cameraId}</span>
                  <span className="text-amber-300">Confidence: {(alert.confidence * 100).toFixed(0)}%</span>
                  <span>Observed: {alert.durationSeconds || 32}s duration</span>
                </div>
              </div>

              {/* Explainable Reasons Panel */}
              <div className="p-4 rounded-xl border border-slate-800 bg-slate-900/60 space-y-2">
                <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider flex items-center gap-1.5 font-mono">
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" /> Correlated Multi-Factor AI Risk Triggers
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {alert.reasons?.map((reason, idx) => (
                    <div key={idx} className="flex items-start gap-2 p-2 rounded-lg bg-slate-950/60 border border-slate-800 text-xs text-slate-300">
                      <span className="text-amber-400 mt-0.5">●</span>
                      <span>{reason}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'timeline' && (
            <div className="space-y-3">
              <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 text-xs space-y-2">
                <div className="font-bold text-slate-200">Temporal Signal Correlation Buffer (10m Window)</div>
                <div className="space-y-2 text-slate-400">
                  <div className="flex justify-between py-1 border-b border-slate-800">
                    <span>First Detected At:</span>
                    <span className="font-mono text-slate-200">{alert.firstObservedAt ? new Date(alert.firstObservedAt).toLocaleTimeString('en-IN') : 'N/A'}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-800">
                    <span>Last Telemetry Update:</span>
                    <span className="font-mono text-slate-200">{alert.lastObservedAt ? new Date(alert.lastObservedAt).toLocaleTimeString('en-IN') : 'N/A'}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-800">
                    <span>Continuous Tracking Duration:</span>
                    <span className="font-mono text-slate-200">{alert.durationSeconds || 35} seconds</span>
                  </div>
                  <div className="flex justify-between py-1">
                    <span>Active Behavioral Signals:</span>
                    <span className="font-mono text-cyan-300">{alert.signals?.join(', ') || 'STALKING_TRAJECTORY'}</span>
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-xl border border-slate-800 bg-slate-950 text-xs space-y-2">
                <div className="font-bold text-slate-200 flex items-center gap-2">
                  <Info className="w-4 h-4 text-cyan-400" /> Normal Interaction Protection Guarantee
                </div>
                <p className="text-slate-400 leading-relaxed text-[11px]">
                  Under Nagpur Police Protocol, this alert was synthesized purely from temporal trajectory velocity vectors and geometric encirclement angles. Demographic metadata is never evaluated alone. Human dispatcher verification is strictly required before issuing formal dispatch.
                </p>
              </div>
            </div>
          )}

          {activeTab === 'units' && (
            <div className="space-y-3">
              <div className="text-xs text-slate-400">Select Patrol Unit for Immediate Tactical Intercept:</div>
              <div className="space-y-2 max-h-56 overflow-y-auto">
                {patrolUnits.map(unit => (
                  <label
                    key={unit.id}
                    className={`flex items-center justify-between p-3 rounded-xl border cursor-pointer transition-all ${
                      selectedUnitId === unit.id ? 'border-cyan-500 bg-cyan-950/20' : 'border-slate-800 bg-slate-900/40 hover:bg-slate-900'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <input
                        type="radio"
                        name="patrolUnit"
                        value={unit.id}
                        checked={selectedUnitId === unit.id}
                        onChange={() => setSelectedUnitId(unit.id)}
                        className="text-cyan-500 focus:ring-0"
                      />
                      <div>
                        <div className="font-bold text-xs text-slate-200">{unit.callSign} · {unit.vehicleNumber}</div>
                        <div className="text-[10px] text-slate-400">{unit.station} · Officer: {unit.officerInCharge}</div>
                      </div>
                    </div>
                    <div className="text-right text-[11px] font-mono">
                      <span className={unit.status === 'ON_PATROL' ? 'text-emerald-400' : 'text-slate-400'}>
                        {unit.status}
                      </span>
                      <div className="text-slate-500 text-[10px]">{unit.speedKmph} km/h</div>
                    </div>
                  </label>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-4 border-t flex flex-wrap items-center justify-between gap-3 bg-slate-950/80" style={{ borderColor: 'var(--cc-border)' }}>
          <div className="flex items-center gap-2">
            <button
              onClick={handleDismiss}
              className="px-3 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors flex items-center gap-1.5"
            >
              <ShieldOff className="w-4 h-4 text-slate-500" /> Dismiss / Benign Flow
            </button>
            <button
              onClick={handleAcknowledge}
              className="px-3 py-2 rounded-xl text-xs font-semibold text-amber-300 bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 transition-colors flex items-center gap-1.5"
            >
              <UserCheck className="w-4 h-4" /> Acknowledge Triage
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleDispatch}
              disabled={isDispatching}
              className="px-4 py-2 rounded-xl text-xs font-bold text-slate-950 bg-cyan-400 hover:bg-cyan-300 transition-colors flex items-center gap-2 shadow-lg shadow-cyan-500/20"
            >
              <Navigation className="w-4 h-4" />
              {isDispatching ? 'Dispatching...' : 'Dispatch Patrol Interceptor'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
