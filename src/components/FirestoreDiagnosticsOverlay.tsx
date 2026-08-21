import React, { useState, useEffect } from 'react';
import { 
  Database, 
  Activity, 
  RefreshCw, 
  CheckCircle2, 
  AlertTriangle, 
  ShieldAlert, 
  ShieldCheck, 
  X, 
  ChevronDown, 
  ChevronUp, 
  Terminal, 
  Layers, 
  ExternalLink,
  Copy,
  Check
} from 'lucide-react';
import { 
  testFirestoreConnection, 
  subscribeToConnectionState, 
  getFirestoreConnectionState, 
  FirestoreConnectionState,
  PRIMARY_DB_ID,
  DEFAULT_DB_ID
} from '../services/firebase';

interface FirestoreDiagnosticsOverlayProps {
  initialExpanded?: boolean;
  className?: string;
}

export const FirestoreDiagnosticsOverlay: React.FC<FirestoreDiagnosticsOverlayProps> = ({
  initialExpanded = false,
  className = ''
}) => {
  const [state, setState] = useState<FirestoreConnectionState>(getFirestoreConnectionState());
  const [isExpanded, setIsExpanded] = useState<boolean>(initialExpanded);
  const [isProbing, setIsProbing] = useState<boolean>(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [showRuleSnippet, setShowRuleSnippet] = useState<boolean>(false);

  // 1. Invoke testFirestoreConnection upon application mount
  useEffect(() => {
    let mounted = true;
    
    // Subscribe to real-time state changes
    const unsubscribe = subscribeToConnectionState((nextState) => {
      if (mounted) {
        setState(nextState);
      }
    });

    // Run connection diagnostic test on mount
    const runMountDiagnostic = async () => {
      setIsProbing(true);
      try {
        await testFirestoreConnection();
      } catch (err) {
        console.error('[FirestoreDiagnosticsOverlay] Mount probe error:', err);
      } finally {
        if (mounted) {
          setIsProbing(false);
        }
      }
    };

    runMountDiagnostic();

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, []);

  const handleManualProbe = async (dbId?: string) => {
    setIsProbing(true);
    try {
      await testFirestoreConnection(dbId || state.databaseId);
    } finally {
      setIsProbing(false);
    }
  };

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  // Determine status display styles
  const isOnline = state.status === 'READY';
  const isError = state.status === 'ERROR';
  const isProbingState = state.status === 'PROBING' || isProbing;
  const isPermissionIssue = state.isPermissionError || state.errorCode === 'permission-denied';

  const getLatencyBadgeColor = (latency: number | null) => {
    if (latency === null) return 'text-slate-400 bg-slate-800';
    if (latency < 120) return 'text-emerald-400 bg-emerald-950/80 border-emerald-500/30';
    if (latency < 350) return 'text-amber-400 bg-amber-950/80 border-amber-500/30';
    return 'text-red-400 bg-red-950/80 border-red-500/30';
  };

  return (
    <aside
      id="firestore-diagnostics-overlay"
      aria-label="Firestore Connection Diagnostics"
      className={`fixed bottom-4 left-4 z-40 max-w-md w-full transition-all duration-300 select-none ${className}`}
    >
      {/* Collapsed Pill / Mini Header */}
      {!isExpanded ? (
        <button
          onClick={() => setIsExpanded(true)}
          className={`flex items-center gap-2.5 px-3.5 py-2 rounded-xl backdrop-blur-md shadow-2xl border transition-all hover:scale-[1.02] active:scale-[0.98] ${
            isPermissionIssue
              ? 'bg-red-950/90 border-red-500/70 text-red-200 shadow-red-900/30 animate-pulse'
              : isError
              ? 'bg-red-950/80 border-red-500/50 text-red-200 shadow-red-950/50'
              : isProbingState
              ? 'bg-blue-950/80 border-blue-500/50 text-blue-200 shadow-blue-950/50'
              : 'bg-slate-900/90 border-slate-700/80 text-slate-200 hover:border-slate-600 shadow-slate-950/80'
          }`}
          title="Click to expand Firestore connection diagnostics"
        >
          <div className="relative flex items-center justify-center">
            <Database className={`w-4 h-4 ${
              isPermissionIssue || isError ? 'text-red-400' : isProbingState ? 'text-blue-400' : 'text-amber-400'
            }`} />
            <span className={`absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full ${
              isPermissionIssue || isError 
                ? 'bg-red-500 ring-2 ring-red-900 animate-ping' 
                : isProbingState 
                ? 'bg-blue-400 animate-pulse' 
                : 'bg-emerald-400'
            }`} />
          </div>

          <div className="flex items-center gap-2 text-xs font-mono">
            <span className="font-semibold text-white">
              Firestore:
            </span>
            <span className={
              isPermissionIssue || isError ? 'text-red-400 font-bold' : isProbingState ? 'text-blue-300' : 'text-emerald-400'
            }>
              {isPermissionIssue ? 'PERMISSION ERROR' : isError ? 'OFFLINE' : isProbingState ? 'PROBING...' : 'ONLINE'}
            </span>

            {state.latencyMs !== null && !isError && (
              <span className={`text-[11px] px-1.5 py-0.2 rounded border ${getLatencyBadgeColor(state.latencyMs)}`}>
                {state.latencyMs}ms
              </span>
            )}
          </div>

          <ChevronUp className="w-3.5 h-3.5 text-slate-400 ml-1" />
        </button>
      ) : (
        /* Expanded Full Diagnostics UI Card */
        <div className="bg-slate-900/95 backdrop-blur-xl border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh] text-slate-100 animate-in slide-in-from-bottom-3 duration-200">
          
          {/* Header */}
          <div className="px-4 py-3 bg-slate-950/70 border-b border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-amber-500/10 border border-amber-500/30 flex items-center justify-center">
                <Database className="w-4 h-4 text-amber-400" />
              </div>
              <div>
                <h3 className="text-xs font-bold text-white flex items-center gap-1.5">
                  Firestore Diagnostics Utility
                  <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded border ${
                    isPermissionIssue
                      ? 'bg-red-950 text-red-300 border-red-500/40'
                      : isError
                      ? 'bg-red-950 text-red-300 border-red-500/40'
                      : isProbingState
                      ? 'bg-blue-950 text-blue-300 border-blue-500/40 animate-pulse'
                      : 'bg-emerald-950 text-emerald-300 border-emerald-500/40'
                  }`}>
                    {isPermissionIssue ? 'PERMISSION DENIED' : isError ? 'ERROR' : isProbingState ? 'PROBING' : 'READY'}
                  </span>
                </h3>
                <p className="text-[10px] text-slate-400">
                  Real-time database connection & permissions verification
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                onClick={() => handleManualProbe()}
                disabled={isProbing}
                title="Re-run connection probe test"
                className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isProbing ? 'animate-spin text-cyan-400' : ''}`} />
              </button>
              <button
                onClick={() => setIsExpanded(false)}
                title="Minimize overlay"
                className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
              >
                <ChevronDown className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Body */}
          <div className="p-4 space-y-3.5 overflow-y-auto text-xs">
            
            {/* Primary Metrics Strip */}
            <div className="grid grid-cols-3 gap-2 text-center">
              {/* Status */}
              <div className="p-2 rounded-xl bg-slate-950/60 border border-slate-800 flex flex-col items-center justify-center">
                <span className="text-[10px] text-slate-500 font-medium">Status</span>
                <span className={`font-mono font-bold text-xs mt-0.5 ${
                  isPermissionIssue ? 'text-red-400' : isError ? 'text-red-400' : isProbingState ? 'text-blue-300' : 'text-emerald-400'
                }`}>
                  {isPermissionIssue ? 'PERM DENIED' : state.status}
                </span>
              </div>

              {/* Latency */}
              <div className="p-2 rounded-xl bg-slate-950/60 border border-slate-800 flex flex-col items-center justify-center">
                <span className="text-[10px] text-slate-500 font-medium">Latency</span>
                <span className={`font-mono font-bold text-xs mt-0.5 ${
                  state.latencyMs !== null ? 'text-cyan-300' : 'text-slate-400'
                }`}>
                  {state.latencyMs !== null ? `${state.latencyMs} ms` : 'N/A'}
                </span>
              </div>

              {/* Sample Size */}
              <div className="p-2 rounded-xl bg-slate-950/60 border border-slate-800 flex flex-col items-center justify-center">
                <span className="text-[10px] text-slate-500 font-medium">Doc Probe</span>
                <span className="font-mono font-bold text-xs mt-0.5 text-amber-300">
                  {state.sampleCount} docs
                </span>
              </div>
            </div>

            {/* Permission Error / Warning Banner */}
            {isPermissionIssue && (
              <div className="p-3 rounded-xl bg-red-950/60 border border-red-500/50 space-y-2 text-red-200 animate-in fade-in">
                <div className="flex items-start gap-2">
                  <ShieldAlert className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                  <div>
                    <strong className="font-bold text-red-300 block text-xs">
                      Permission Denied (firestore.rules)
                    </strong>
                    <p className="text-[11px] text-red-200/90 leading-tight mt-0.5">
                      {state.errorMessage || 'Firestore security rules are rejecting read or write requests to this collection.'}
                    </p>
                  </div>
                </div>

                <div className="pt-1.5 border-t border-red-900/60 flex items-center justify-between text-[11px]">
                  <span className="text-red-300 font-mono text-[10px]">
                    Code: {state.errorCode || 'permission-denied'}
                  </span>
                  <button
                    onClick={() => setShowRuleSnippet(!showRuleSnippet)}
                    className="text-amber-300 hover:text-amber-200 font-semibold underline underline-offset-2"
                  >
                    {showRuleSnippet ? 'Hide Security Rules Hint' : 'View Security Rules Hint'}
                  </button>
                </div>

                {showRuleSnippet && (
                  <div className="p-2 bg-slate-950 rounded-lg border border-red-900 font-mono text-[10px] text-slate-300 space-y-1">
                    <div className="text-emerald-400">// Recommended firestore.rules:</div>
                    <pre className="text-slate-300 leading-tight overflow-x-auto">
{`rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /sos_alerts/{alertId} {
      allow read, write: if true;
    }
  }
}`}
                    </pre>
                  </div>
                )}
              </div>
            )}

            {/* General Non-Permission Error Banner */}
            {!isPermissionIssue && isError && (
              <div className="p-3 rounded-xl bg-red-950/60 border border-red-500/50 space-y-1 text-red-200">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
                  <strong className="font-bold text-red-300 text-xs">
                    Connection Error [{state.errorCode || 'ERROR'}]
                  </strong>
                </div>
                <p className="text-[11px] text-red-200/90 font-mono">
                  {state.errorMessage}
                </p>
                {state.errorHint && (
                  <p className="text-[10px] text-amber-300/90 pt-1 border-t border-red-900/50">
                    💡 Hint: {state.errorHint}
                  </p>
                )}
              </div>
            )}

            {/* Target Database Info */}
            <div className="space-y-1.5 p-2.5 rounded-xl bg-slate-950/40 border border-slate-800 font-mono text-[11px]">
              <div className="flex items-center justify-between text-slate-400">
                <span>Active Database:</span>
                <button
                  onClick={() => handleCopy(state.databaseId, 'dbId')}
                  className="flex items-center gap-1 text-[10px] text-cyan-400 hover:text-cyan-300"
                >
                  {copiedKey === 'dbId' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  Copy
                </button>
              </div>
              <p className="text-slate-200 text-[10px] truncate bg-slate-900 p-1.5 rounded border border-slate-800" title={state.databaseId}>
                {state.databaseId}
              </p>
              <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1">
                <span>Collection: <code className="text-amber-300">sos_alerts</code></span>
                <span>Last Probe: <span className="text-slate-300">{state.lastChecked ? new Date(state.lastChecked).toLocaleTimeString() : 'Pending'}</span></span>
              </div>
            </div>

            {/* Target DB Switcher Buttons */}
            <div className="space-y-1">
              <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
                Switch & Probe Target Database:
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  onClick={() => handleManualProbe(PRIMARY_DB_ID)}
                  disabled={isProbing}
                  className={`p-1.5 rounded-lg border text-[10px] font-mono text-left truncate transition-colors ${
                    state.databaseId === PRIMARY_DB_ID
                      ? 'bg-amber-950/40 border-amber-500/50 text-amber-200'
                      : 'bg-slate-950/50 border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  <span className="font-semibold block truncate">Nagpur Command</span>
                  <span className="text-[9px] text-slate-500 truncate block">Default Database</span>
                </button>

                <button
                  onClick={() => handleManualProbe(DEFAULT_DB_ID)}
                  disabled={isProbing}
                  className={`p-1.5 rounded-lg border text-[10px] font-mono text-left truncate transition-colors ${
                    state.databaseId === DEFAULT_DB_ID
                      ? 'bg-cyan-950/40 border-cyan-500/50 text-cyan-200'
                      : 'bg-slate-950/50 border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  <span className="font-semibold block truncate">Standard Firestore</span>
                  <span className="text-[9px] text-slate-500 truncate block">(default)</span>
                </button>
              </div>
            </div>

            {/* Diagnostic Probe Action */}
            <div className="pt-2 border-t border-slate-800 flex items-center justify-between gap-2">
              <span className="text-[10px] text-slate-400 font-mono flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                Listening for Citizen App
              </span>

              <button
                onClick={() => handleManualProbe()}
                disabled={isProbing}
                className="py-1.5 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-white font-medium text-xs flex items-center justify-center gap-1 transition-colors border border-slate-700"
              >
                <RefreshCw className={`w-3 h-3 ${isProbing ? 'animate-spin' : ''}`} />
                Re-Probe Connection
              </button>
            </div>

            {/* Live Logs Mini Feed */}
            {state.logs.length > 0 && (
              <div className="space-y-1 pt-1">
                <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1">
                  <Terminal className="w-3 h-3" />
                  Recent Diagnostic Logs
                </span>
                <div className="bg-slate-950 p-2 rounded-lg border border-slate-800 max-h-24 overflow-y-auto font-mono text-[10px] text-slate-400 space-y-1">
                  {state.logs.slice(0, 4).map((l) => (
                    <div key={l.id} className="truncate">
                      <span className="text-slate-600">[{new Date(l.timestamp).toLocaleTimeString()}]</span>{' '}
                      <span className={
                        l.type === 'ALERT_RECEIVED' ? 'text-amber-300 font-semibold' :
                        l.type === 'SUCCESS' ? 'text-emerald-400' :
                        l.type === 'ERROR' ? 'text-red-400' : 'text-slate-300'
                      }>
                        {l.message}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="px-4 py-2 bg-slate-950/60 border-t border-slate-800/80 flex items-center justify-between text-[10px] text-slate-400">
            <span className="flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              Listener: Multi-DB Stream
            </span>
            <button
              onClick={() => setIsExpanded(false)}
              className="text-slate-400 hover:text-white"
            >
              Minimize
            </button>
          </div>
        </div>
      )}
    </aside>
  );
};
