import React, { useState, useEffect } from 'react';
import {
  ShieldAlert,
  Map,
  BrainCircuit,
  Route,
  BarChart3,
  Volume2,
  VolumeX,
  Bell,
  LogOut,
  Building2,
  BadgeCheck,
  Database,
  RefreshCw,
  BookOpen,
  Radio,
  Eye,
} from 'lucide-react';
import { SosAlert, User } from '../types';
import {
  getFirestoreConnectionState,
  subscribeToConnectionState,
  FirestoreConnectionState
} from '../services/firebase';
import { pusherSosService, PusherConnectionState } from '../services/pusherService';
import { FirestoreDiagnosticsModal } from './FirestoreDiagnosticsModal';

interface NavbarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  activeSosList: SosAlert[];
  soundEnabled: boolean;
  onToggleSound: () => void;
  currentUser?: User;
  onLogout?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  setActiveTab,
  activeSosList,
  soundEnabled,
  onToggleSound,
  currentUser,
  onLogout
}) => {
  const [currentTime, setCurrentTime] = useState<string>('');
  const [dbState, setDbState] = useState<FirestoreConnectionState>(getFirestoreConnectionState());
  const [isProbing] = useState<boolean>(false);
  const [isDiagnosticsOpen, setIsDiagnosticsOpen] = useState<boolean>(false);
  const [pusherState, setPusherState] = useState<PusherConnectionState>(pusherSosService.getConnectionState());
  const [isRailExpanded, setIsRailExpanded] = useState<boolean>(false);

  const activeCount = activeSosList.filter(
    s => s.status === 'ACTIVE' || s.status === 'DISPATCHED'
  ).length;

  useEffect(() => {
    const unsub = subscribeToConnectionState(setDbState);
    const unsubPusher = pusherSosService.onStateChange(setPusherState);
    return () => { unsub(); unsubPusher(); };
  }, []);

  useEffect(() => {
    const update = () => {
      const now = new Date();
      setCurrentTime(
        now.toLocaleTimeString('en-IN', {
          timeZone: 'Asia/Kolkata',
          hour12: false,
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit'
        }) + ' IST'
      );
    };
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, []);

  const navItems = [
    { id: 'map',          label: 'Tactical GIS Map',    icon: Map,          count: null },
    { id: 'sos',          label: 'SOS Dispatch',         icon: Bell,         count: activeCount > 0 ? activeCount : null },
    { id: 'surveillance', label: 'AI CCTV Feeds',       icon: Eye,          count: null },
    { id: 'ml',           label: 'AI Risk Engine',       icon: BrainCircuit, count: null },
    { id: 'patrols',      label: 'Patrol Planner',       icon: Route,        count: null },
    { id: 'analytics',    label: 'Crime Analytics',      icon: BarChart3,    count: null },
    { id: 'architecture', label: 'Architecture Docs',    icon: BookOpen,     count: null },
  ];

  const getPageTitle = (tab: string) => {
    switch (tab) {
      case 'map':           return 'Live Tactical GIS Map & Fleet Telemetry';
      case 'sos':           return 'Emergency SOS Incident Dispatch Center';
      case 'surveillance':  return 'AI CCTV Multi-Object Tracking & Threat Radar';
      case 'ml':            return 'AI Crime Risk Prediction & Spatial Calculator';
      case 'patrols':       return 'Dynamic Patrol Route & Fleet Mission Planner';
      case 'analytics':     return 'Executive Crime Trends & Incident Analytics';
      case 'architecture':  return 'System Architecture & Integration Reference';
      default:              return 'Command Center Operational Workspace';
    }
  };

  /* ── Firestore chip ───────────────────────────────── */
  const fsChipExtra =
    dbState.status === 'ERROR' ? 'cc-chip-alert cursor-pointer' :
    dbState.status === 'PROBING' ? 'cursor-pointer' :
    'cc-chip-ok cursor-pointer';

  const fsLabel =
    dbState.status === 'READY'   ? `FS ${dbState.latencyMs != null ? `${dbState.latencyMs}ms` : 'OK'}` :
    dbState.status === 'PROBING' ? 'Probing…' :
    dbState.status === 'ERROR'   ? 'DB OFFLINE' :
    'Firestore';

  /* ── Pusher chip ────────────────────────────────────── */
  const pusherConnected = pusherState.status === 'connected';

  return (
    <>
      {/* ══════════════════════════════════════════════════════
          LEFT NAV RAIL
          ══════════════════════════════════════════════════════ */}
      <aside
        onMouseEnter={() => setIsRailExpanded(true)}
        onMouseLeave={() => setIsRailExpanded(false)}
        className={`fixed left-0 top-0 bottom-0 z-50 flex flex-col justify-between
          transition-all duration-300 select-none no-scrollbar
          ${isRailExpanded ? 'w-56' : 'w-[60px]'}`}
        style={{
          background: 'var(--cc-void)',
          borderRight: '1px solid var(--cc-border-lo)',
          boxShadow: '2px 0 20px rgba(0,0,0,0.60)',
        }}
      >
        {/* Brand — logo + name */}
        <div>
          <div
            className="px-3.5 py-3 flex items-center gap-3 overflow-hidden"
            style={{ borderBottom: '1px solid var(--cc-border-lo)' }}
          >
            <div
              className="w-[34px] h-[34px] rounded-lg flex items-center justify-center shrink-0 animate-logo-ring"
              style={{
                background: 'var(--cc-signal-06)',
                border: '1px solid rgba(0,229,196,0.32)',
                color: 'var(--cc-signal)',
              }}
            >
              <ShieldAlert className="w-[18px] h-[18px]" />
            </div>
            <div
              className={`overflow-hidden whitespace-nowrap transition-all duration-250
                ${isRailExpanded ? 'max-w-[160px] opacity-100' : 'max-w-0 opacity-0 pointer-events-none'}`}
            >
              <div
                className="text-[11px] font-bold tracking-tight leading-tight"
                style={{ color: 'var(--cc-text-hi)' }}
              >
                Nagpur Police CAD
              </div>
              <div
                className="flex items-center gap-1 mt-0.5"
                style={{ color: 'var(--cc-signal)', fontSize: '9px', fontFamily: 'var(--cc-font-mono)', letterSpacing: '0.08em' }}
              >
                <span
                  className="w-[5px] h-[5px] rounded-full animate-scan-dot shrink-0"
                  style={{ background: 'var(--cc-signal)' }}
                />
                DIAL 112 COMMAND
              </div>
            </div>
          </div>

          {/* Nav Items */}
          <nav className="py-3 px-2 space-y-0.5">
            {navItems.map(item => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  id={`nav-tab-${item.id}`}
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  title={item.label}
                  className={`w-full h-10 px-2.5 rounded-lg text-[11px] font-semibold
                    flex items-center gap-3 transition-all whitespace-nowrap cursor-pointer relative
                    ${isActive ? 'nav-item-active' : 'nav-item-inactive'}`}
                >
                  <Icon className="w-[17px] h-[17px] shrink-0" />
                  <span
                    className={`transition-all duration-250 overflow-hidden whitespace-nowrap
                      ${isRailExpanded ? 'max-w-[140px] opacity-100' : 'max-w-0 opacity-0 pointer-events-none'}`}
                  >
                    {item.label}
                  </span>

                  {/* SOS count badge */}
                  {item.count !== null && (
                    <span
                      className={`absolute text-[9px] px-1.5 py-0.5 rounded font-mono font-bold
                        ${isRailExpanded ? 'right-3' : 'right-0.5 top-0.5'}`}
                      style={{
                        background: 'var(--cc-alert)',
                        color: '#fff',
                        minWidth: '18px',
                        textAlign: 'center',
                        lineHeight: '1',
                      }}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom controls */}
        <div className="px-2 pb-3 space-y-0.5" style={{ borderTop: '1px solid var(--cc-border-lo)', paddingTop: '8px' }}>
          <button
            id="btn-sound-toggle"
            onClick={onToggleSound}
            title={soundEnabled ? 'Mute Alert Siren' : 'Enable Alert Siren'}
            className="nav-item-inactive w-full h-10 px-2.5 rounded-lg text-[11px]
              flex items-center gap-3 transition-all whitespace-nowrap"
          >
            {soundEnabled
              ? <Volume2 className="w-[17px] h-[17px] shrink-0" style={{ color: 'var(--cc-warn)' }} />
              : <VolumeX className="w-[17px] h-[17px] shrink-0" />
            }
            <span
              className={`transition-all duration-250 overflow-hidden whitespace-nowrap
                ${isRailExpanded ? 'max-w-[140px] opacity-100' : 'max-w-0 opacity-0 pointer-events-none'}`}
            >
              {soundEnabled ? 'Siren Active' : 'Siren Muted'}
            </span>
          </button>

          {onLogout && (
            <button
              id="btn-navbar-logout"
              onClick={onLogout}
              title="Switch Police Station"
              className="nav-item-inactive w-full h-10 px-2.5 rounded-lg text-[11px]
                flex items-center gap-3 transition-all whitespace-nowrap hover:text-red-400"
            >
              <LogOut className="w-[17px] h-[17px] shrink-0" />
              <span
                className={`transition-all duration-250 overflow-hidden whitespace-nowrap
                  ${isRailExpanded ? 'max-w-[140px] opacity-100' : 'max-w-0 opacity-0 pointer-events-none'}`}
              >
                Switch Station
              </span>
            </button>
          )}
        </div>
      </aside>

      {/* ══════════════════════════════════════════════════════
          TOP COMMAND BAR
          ══════════════════════════════════════════════════════ */}
      <header
        className="pl-[60px] h-14 sticky top-0 z-40 select-none flex items-center justify-between px-5"
        style={{
          background: 'rgba(7, 8, 16, 0.97)',
          backdropFilter: 'blur(24px) saturate(160%)',
          WebkitBackdropFilter: 'blur(24px) saturate(160%)',
          borderBottom: '1px solid var(--cc-border)',
          boxShadow: '0 1px 0 rgba(0,229,196,0.05), 0 4px 20px rgba(0,0,0,0.50)',
        }}
      >
        {/* Left — title + SOS escalation pill */}
        <div className="flex items-center gap-3 min-w-0 overflow-hidden">
          {/* Live dot */}
          <span
            className="w-[7px] h-[7px] rounded-full shrink-0 animate-signal-breathe"
            style={{
              background: 'var(--cc-signal)',
              boxShadow: 'var(--cc-signal-glow-sm)',
            }}
          />

          <h2
            className="text-[11px] font-bold uppercase font-mono truncate"
            style={{
              color: 'var(--cc-text-hi)',
              letterSpacing: '0.09em',
            }}
          >
            {getPageTitle(activeTab)}
          </h2>

          {/* SOS Escalation pill — only when active */}
          {activeCount > 0 && (
            <div
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[10px] font-mono font-bold shrink-0 emergency-beacon"
              style={{
                background: 'var(--cc-alert-12)',
                border: '1px solid var(--cc-alert)',
                color: 'var(--cc-alert)',
                letterSpacing: '0.05em',
              }}
            >
              <span
                className="w-[5px] h-[5px] rounded-full shrink-0"
                style={{ background: 'var(--cc-alert)', boxShadow: '0 0 5px var(--cc-alert)' }}
              />
              SOS · {activeCount} ACTIVE
            </div>
          )}
        </div>

        {/* Right — status chips */}
        <div className="flex items-center gap-2 shrink-0">

          {/* Officer / Station badge */}
          {currentUser && (
            <div
              className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg text-[11px]"
              style={{
                background: 'var(--cc-inset)',
                border: '1px solid var(--cc-border)',
              }}
            >
              <Building2
                className="w-3.5 h-3.5 shrink-0"
                style={{ color: 'var(--cc-text-mid)' }}
              />
              <span
                className="max-w-[110px] truncate"
                style={{ color: 'var(--cc-text-mid)' }}
                title={currentUser.station}
              >
                {currentUser.station}
              </span>
              <span style={{ color: 'var(--cc-border-hi)' }}>│</span>
              <BadgeCheck className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--cc-warn)' }} />
              <span
                className="font-mono font-semibold"
                style={{ color: 'var(--cc-warn)' }}
              >
                {currentUser.badgeNumber}
              </span>
            </div>
          )}

          {/* Pusher — quiet when connected */}
          <div
            id="pusher-live-badge"
            title={`Pusher | Channel: ${pusherState.channelName} | Status: ${pusherState.status}`}
            className={`hidden md:flex cc-chip ${pusherConnected ? 'cc-chip-signal' : 'cc-chip-warn'}`}
          >
            <Radio className="w-3 h-3 shrink-0" />
            {pusherState.channelName}
          </div>

          {/* Firestore — READY = quiet, ERROR = alert */}
          <button
            id="btn-firestore-status"
            onClick={() => setIsDiagnosticsOpen(true)}
            disabled={isProbing}
            title={`Firestore ${dbState.databaseId} — ${dbState.latencyMs != null ? dbState.latencyMs + 'ms' : 'status unknown'} — Click for diagnostics`}
            className={`hidden md:flex cc-chip ${fsChipExtra}`}
          >
            <Database className="w-3 h-3 shrink-0" />
            {fsLabel}
            <RefreshCw className={`w-2.5 h-2.5 ${isProbing ? 'animate-spin' : ''}`} />
          </button>

          {/* Clock — quietest element */}
          <div
            className="hidden lg:block cc-chip"
            style={{ letterSpacing: '0.05em', fontVariantNumeric: 'tabular-nums' }}
          >
            {currentTime || '00:00:00 IST'}
          </div>
        </div>
      </header>

      <FirestoreDiagnosticsModal
        isOpen={isDiagnosticsOpen}
        onClose={() => setIsDiagnosticsOpen(false)}
      />
    </>
  );
};
