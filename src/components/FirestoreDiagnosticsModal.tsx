import React, { useState, useEffect } from 'react';
import { 
  X, 
  Database, 
  RefreshCw, 
  CheckCircle2, 
  AlertTriangle, 
  Activity, 
  Copy, 
  Check, 
  Radio, 
  Terminal, 
  Server, 
  Layers
} from 'lucide-react';
import { 
  getFirestoreConnectionState, 
  subscribeToConnectionState, 
  testFirestoreConnection, 
  FirestoreConnectionState,
  PRIMARY_DB_ID,
  DEFAULT_DB_ID
} from '../services/firebase';

interface FirestoreDiagnosticsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const FirestoreDiagnosticsModal: React.FC<FirestoreDiagnosticsModalProps> = ({
  isOpen,
  onClose
}) => {
  const [dbState, setDbState] = useState<FirestoreConnectionState>(getFirestoreConnectionState());
  const [isProbing, setIsProbing] = useState<boolean>(false);
  const [customDbInput, setCustomDbInput] = useState<string>('');
  const [selectedTargetDb, setSelectedTargetDb] = useState<string>(PRIMARY_DB_ID);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    const unsub = subscribeToConnectionState(setDbState);
    return unsub;
  }, []);

  if (!isOpen) return null;

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleProbe = async (dbId?: string) => {
    setIsProbing(true);
    await testFirestoreConnection(dbId || selectedTargetDb);
    setIsProbing(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in select-none">
      <div className="bg-slate-900 border border-slate-700/80 rounded-2xl max-w-3xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden text-slate-100">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center">
              <Database className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white flex items-center gap-2">
                Firestore Database & SOS Stream Diagnostics
                <span className={`text-[11px] px-2 py-0.5 rounded-full border font-mono ${
                  dbState.status === 'READY' 
                    ? 'bg-emerald-950/60 text-emerald-300 border-emerald-500/30'
                    : dbState.status === 'PROBING'
                    ? 'bg-blue-950/60 text-blue-300 border-blue-500/30 animate-pulse'
                    : 'bg-red-950/60 text-red-300 border-red-500/30'
                }`}>
                  {dbState.status === 'READY' ? `ONLINE (${dbState.latencyMs}ms)` : dbState.status}
                </span>
              </h2>
              <p className="text-xs text-slate-400">
                Multi-database real-time listener active across Nagpur Police and Citizen Safety databases.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Active Target Databases Section */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-amber-400" />
                Active Database Subscriptions
              </span>
              <button
                onClick={() => handleProbe()}
                disabled={isProbing}
                className="flex items-center gap-1.5 text-xs text-cyan-400 hover:text-cyan-300 font-mono"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isProbing ? 'animate-spin' : ''}`} />
                Re-Probe All
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {/* Primary Nagpur DB Card */}
              <div 
                onClick={() => setSelectedTargetDb(PRIMARY_DB_ID)}
                className={`p-3.5 rounded-xl border cursor-pointer transition-all ${
                  selectedTargetDb === PRIMARY_DB_ID 
                    ? 'bg-amber-950/20 border-amber-500/50 shadow-lg shadow-amber-500/5' 
                    : 'bg-slate-950/40 border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-semibold text-white flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                    Nagpur Command DB (Primary)
                  </span>
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-emerald-400 border border-emerald-500/20">
                    Listening
                  </span>
                </div>
                <p className="font-mono text-[11px] text-slate-400 truncate mb-2" title={PRIMARY_DB_ID}>
                  {PRIMARY_DB_ID}
                </p>
                <div className="flex items-center justify-between text-[11px] text-slate-400 pt-2 border-t border-slate-800/80">
                  <span>Collection: <code className="text-amber-300">sos_alerts</code></span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleCopy(PRIMARY_DB_ID, 'primary');
                    }}
                    className="flex items-center gap-1 hover:text-white"
                  >
                    {copiedKey === 'primary' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    Copy ID
                  </button>
                </div>
              </div>

              {/* Standard Default DB Card */}
              <div 
                onClick={() => setSelectedTargetDb(DEFAULT_DB_ID)}
                className={`p-3.5 rounded-xl border cursor-pointer transition-all ${
                  selectedTargetDb === DEFAULT_DB_ID 
                    ? 'bg-amber-950/20 border-amber-500/50 shadow-lg shadow-amber-500/5' 
                    : 'bg-slate-950/40 border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-semibold text-white flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-cyan-400" />
                    Standard Firestore (default)
                  </span>
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-cyan-400 border border-cyan-500/20">
                    Listening
                  </span>
                </div>
                <p className="font-mono text-[11px] text-slate-400 truncate mb-2" title={DEFAULT_DB_ID}>
                  {DEFAULT_DB_ID}
                </p>
                <div className="flex items-center justify-between text-[11px] text-slate-400 pt-2 border-t border-slate-800/80">
                  <span>Collection: <code className="text-amber-300">sos_alerts</code></span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleCopy(DEFAULT_DB_ID, 'default');
                    }}
                    className="flex items-center gap-1 hover:text-white"
                  >
                    {copiedKey === 'default' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    Copy ID
                  </button>
                </div>
              </div>
            </div>

            {/* Custom Database ID Input */}
            <div className="flex items-center gap-2 pt-1">
              <input
                type="text"
                value={customDbInput}
                onChange={(e) => setCustomDbInput(e.target.value)}
                placeholder="Connect to custom Firestore Database ID..."
                className="flex-1 px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs font-mono text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-500"
              />
              <button
                onClick={() => {
                  if (customDbInput.trim()) {
                    setSelectedTargetDb(customDbInput.trim());
                    handleProbe(customDbInput.trim());
                  }
                }}
                disabled={!customDbInput.trim() || isProbing}
                className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-white rounded-lg text-xs font-medium transition-colors"
              >
                Probe & Switch
              </button>
            </div>
          </div>

          {/* Live Mobile App Integration Info */}
          <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-white flex items-center gap-1.5">
                <Radio className="w-3.5 h-3.5 text-emerald-400 animate-pulse" />
                Live Citizen Mobile App Integration
              </h3>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-950/80 text-emerald-400 border border-emerald-500/30">
                Listening onSnapshot
              </span>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              When a citizen presses SOS in the mobile app, it writes directly to the Firestore collection <code className="text-amber-300 font-mono">sos_alerts</code> or posts to <code className="text-cyan-300 font-mono">/api/v1/sos</code>. This command console immediately sounds sirens and populates the tactical CAD dispatch queue.
            </p>
          </div>

          {/* Live Ingestion Log Stream */}
          <div className="space-y-2">
            <span className="text-xs font-semibold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
              <Terminal className="w-3.5 h-3.5 text-cyan-400" />
              Live Ingestion & Telemetry Logs
            </span>
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 max-h-48 overflow-y-auto font-mono text-[11px] space-y-1.5">
              {dbState.logs.length === 0 ? (
                <div className="text-slate-500 py-4 text-center">
                  Awaiting real-time snapshot events from Firestore...
                </div>
              ) : (
                dbState.logs.map((log) => (
                  <div key={log.id} className="flex items-start gap-2 leading-relaxed">
                    <span className="text-slate-500 text-[10px] shrink-0">
                      {new Date(log.timestamp).toLocaleTimeString()}
                    </span>
                    <span className={`text-[10px] px-1 rounded uppercase font-semibold shrink-0 ${
                      log.type === 'ALERT_RECEIVED'
                        ? 'bg-red-950 text-red-400 border border-red-500/30'
                        : log.type === 'SUCCESS'
                        ? 'bg-emerald-950 text-emerald-400'
                        : log.type === 'WARN'
                        ? 'bg-amber-950 text-amber-400'
                        : log.type === 'ERROR'
                        ? 'bg-red-950 text-red-400'
                        : 'bg-slate-800 text-slate-400'
                    }`}>
                      {log.type}
                    </span>
                    <span className={`flex-1 break-all ${
                      log.type === 'ALERT_RECEIVED' ? 'text-amber-200 font-semibold' : 'text-slate-300'
                    }`}>
                      {log.message}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-slate-800 bg-slate-950/40 flex items-center justify-between text-xs text-slate-400">
          <span className="flex items-center gap-1.5">
            <Radio className="w-3.5 h-3.5 text-emerald-400 animate-pulse" />
            Active on collection: <code className="text-slate-200">sos_alerts</code>
          </span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-medium transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
