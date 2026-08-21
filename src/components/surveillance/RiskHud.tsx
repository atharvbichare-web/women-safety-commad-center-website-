import React, { useState } from 'react';
import { Eye, ShieldCheck, TriangleAlert, ShieldAlert, Navigation, Sparkles, X } from 'lucide-react';
import { SurveillanceAlert, PatrolUnit } from '../../types';
import { SurveillanceModal } from './SurveillanceModal';

interface RiskHudProps {
  alerts: SurveillanceAlert[];
  online: boolean;
  patrolUnits?: PatrolUnit[];
  onOpenSurveillanceTab?: () => void;
}

export const RiskHud: React.FC<RiskHudProps> = ({
  alerts,
  online,
  patrolUnits = [],
  onOpenSurveillanceTab
}) => {
  const [activeModalAlert, setActiveModalAlert] = useState<SurveillanceAlert | null>(null);

  const candidate = alerts.find(
    alert => alert.status === 'ESCALATION_CANDIDATE' || alert.status === 'OPERATOR_REVIEW'
  );

  const highRiskCount = alerts.filter(a => a.riskScore >= 65 && a.status !== 'DISMISSED').length;

  return (
    <>
      <section
        className="mx-4 mt-2.5 rounded-xl border px-3.5 py-2 flex flex-wrap gap-3 items-center justify-between text-xs transition-all animate-fade-in"
        style={{
          background: candidate ? 'rgba(239, 68, 68, 0.08)' : 'var(--cc-surface)',
          borderColor: candidate ? 'rgba(239, 68, 68, 0.35)' : 'var(--cc-border)',
        }}
      >
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 font-semibold text-slate-200 font-mono">
            <Eye className="w-4 h-4 text-cyan-400" />
            <span>AI CCTV SURVEILLANCE HUD</span>
            <span className="flex items-center gap-1 text-[10px] text-slate-400 font-normal">
              <i className={`w-2 h-2 rounded-full ${online ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'}`} />
              {online ? 'YOLO INFERENCE ACTIVE' : 'CONNECTING...'}
            </span>
          </div>

          <div className="h-4 w-[1px] bg-slate-800 hidden sm:block" />

          {candidate ? (
            <div className="flex items-center gap-2 text-amber-200">
              <TriangleAlert className="w-4 h-4 text-amber-400 animate-bounce" />
              <span className="font-bold text-red-400 font-mono">[{candidate.cameraId}]</span>
              <span>{candidate.locationLabel}:</span>
              <span className="text-slate-300 font-mono">
                {candidate.signals.join(' + ').replace(/_/g, ' ').toLowerCase()}
              </span>
              <span className="text-red-400 font-bold">({candidate.riskScore}/100 Risk)</span>
              <span className="text-[10px] bg-amber-500/20 text-amber-300 px-1.5 py-0.5 rounded font-mono">
                Operator Review Required
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-slate-400">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>All 6 CCTV Sectors Safe · Zero correlated threat escalation</span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          {candidate && (
            <button
              onClick={() => setActiveModalAlert(candidate)}
              className="px-2.5 py-1 rounded-lg bg-red-500 text-white hover:bg-red-600 text-[11px] font-bold transition-colors flex items-center gap-1 shadow-sm shadow-red-500/20 font-mono"
            >
              <ShieldAlert className="w-3.5 h-3.5" /> Review Alert
            </button>
          )}

          {onOpenSurveillanceTab && (
            <button
              onClick={onOpenSurveillanceTab}
              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-semibold transition-colors flex items-center gap-1"
            >
              <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
              <span>CCTV Grid</span>
            </button>
          )}
        </div>
      </section>

      {/* Review Modal */}
      {activeModalAlert && (
        <SurveillanceModal
          alert={activeModalAlert}
          patrolUnits={patrolUnits}
          onClose={() => setActiveModalAlert(null)}
          onDispatched={() => setActiveModalAlert(null)}
          onDismissed={() => setActiveModalAlert(null)}
        />
      )}
    </>
  );
};
