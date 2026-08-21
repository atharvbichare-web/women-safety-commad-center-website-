import React, { useState } from 'react';
import { 
  ShieldAlert, 
  Building2, 
  BadgeCheck, 
  Lock, 
  Eye, 
  EyeOff, 
  Radio, 
  ChevronRight, 
  AlertCircle,
  KeyRound,
  CheckCircle2
} from 'lucide-react';
import { NAGPUR_POLICE_STATIONS, INITIAL_USERS } from '../data/nagpurData';
import { User } from '../types';

interface AuthPageProps {
  onLoginSuccess: (user: User) => void;
}

export const AuthPage: React.FC<AuthPageProps> = ({ onLoginSuccess }) => {
  const [stationName, setStationName] = useState<string>('Dial 112 Central Command Cell');
  const [officerId, setOfficerId] = useState<string>('MH-NGP-1142');
  const [password, setPassword] = useState<string>('password123');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [rememberTerminal, setRememberTerminal] = useState<boolean>(true);
  
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessNotice(null);

    if (!stationName.trim()) {
      setErrorMessage('Please select or enter the Police Station Name.');
      return;
    }
    if (!officerId.trim()) {
      setErrorMessage('Please enter the Officer Badge / Station ID.');
      return;
    }
    if (!password || password.trim().length < 4) {
      setErrorMessage('Please enter a valid Password (minimum 4 characters).');
      return;
    }

    setIsLoading(true);

    // Simulate cryptographic authorization & CAD dispatch clearance
    setTimeout(() => {
      setIsLoading(false);

      // Check if matches known user or construct dynamic officer station profile
      const existingUser = INITIAL_USERS.find(u => 
        u.badgeNumber.toLowerCase() === officerId.trim().toLowerCase()
      );

      const authenticatedUser: User = {
        id: existingUser?.id || `ps-usr-${Date.now().toString().slice(-4)}`,
        name: existingUser?.name || `Duty Officer (${officerId.trim().toUpperCase()})`,
        badgeNumber: officerId.trim().toUpperCase(),
        rank: existingUser?.rank || (officerId.includes('001') ? 'Commissioner of Police' : 'Station Duty Inspector'),
        role: existingUser?.role || (stationName.includes('Command') || stationName.includes('112') ? 'DISPATCHER' : 'PATROL_COMMANDER'),
        station: stationName.trim(),
        avatar: existingUser?.avatar || 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80',
        token: `TKN-MH-NGP-${Date.now()}`
      };

      setSuccessNotice(`Authentication Verified! Access Granted to ${stationName}.`);

      if (rememberTerminal) {
        try {
          localStorage.setItem('session_police_user', JSON.stringify(authenticatedUser));
        } catch {}
      }

      setTimeout(() => {
        onLoginSuccess(authenticatedUser);
      }, 400);
    }, 600);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-center items-center p-4 relative overflow-hidden selection:bg-indigo-600 selection:text-white">
      {/* Background Ambient Grid & Radial Glows */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_20%,rgba(99,102,241,0.15),transparent_70%)] pointer-events-none" />
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#1e293b15_1px,transparent_1px),linear-gradient(to_bottom,#1e293b15_1px,transparent_1px)] bg-[size:4rem_4rem] pointer-events-none" />

      {/* Main Authentication Container */}
      <div className="w-full max-w-md z-10 my-6">
        {/* Top Header & Insignia */}
        <div className="text-center mb-6 space-y-2">
          <div className="inline-flex items-center justify-center p-3.5 rounded-2xl bg-gradient-to-b from-indigo-600/30 to-slate-900 border border-indigo-500/40 shadow-2xl shadow-indigo-950/60 mb-2">
            <ShieldAlert className="w-10 h-10 text-indigo-400 animate-pulse" />
          </div>
          
          <div className="flex items-center justify-center gap-2">
            <span className="px-3 py-1 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider bg-indigo-500/10 text-indigo-300 border border-indigo-500/30 shadow-sm">
              Secure Terminal Access
            </span>
            <span className="flex items-center gap-1.5 text-[10px] font-mono text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-2.5 py-1 rounded-full">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
              CAD Network Live
            </span>
          </div>

          <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            Nagpur Police Command Center
          </h1>
          <p className="text-xs text-slate-400 max-w-sm mx-auto">
            Sign in with Police Station Name, Station / Officer ID, and Password.
          </p>
        </div>

        {/* Auth Card */}
        <div className="tactical-card p-6 sm:p-8 space-y-5">
          {/* Status Message Alerts */}
          {errorMessage && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs flex items-start gap-2.5 animate-in fade-in">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
              <div>
                <p className="font-semibold">Authentication Failed</p>
                <p className="text-red-300/90 text-[11px]">{errorMessage}</p>
              </div>
            </div>
          )}

          {successNotice && (
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2.5 animate-in fade-in">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
              <p className="font-semibold">{successNotice}</p>
            </div>
          )}

          <form onSubmit={handleLoginSubmit} className="space-y-4">
            {/* 1. Police Station Name */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300 flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-blue-400" />
                  Police Station Name
                </span>
                <span className="text-[10px] text-slate-400 font-normal">Select Station</span>
              </label>

              <div className="relative">
                <select
                  id="select-police-station"
                  value={stationName}
                  onChange={(e) => setStationName(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-950/80 border border-slate-700 rounded-xl text-white text-xs focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors appearance-none cursor-pointer"
                >
                  <optgroup label="Command & Apex Headquarters">
                    <option value="Dial 112 Central Command Cell">Dial 112 Central Command Cell</option>
                    <option value="CP Headquarters, Civil Lines">CP Headquarters, Civil Lines</option>
                  </optgroup>
                  <optgroup label="Nagpur Police Stations">
                    {NAGPUR_POLICE_STATIONS.map(ps => (
                      <option key={ps.name} value={ps.name}>
                        {ps.name} (Dial: {ps.phone})
                      </option>
                    ))}
                  </optgroup>
                </select>
              </div>
            </div>

            {/* 2. Station / Officer ID */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                <BadgeCheck className="w-3.5 h-3.5 text-blue-400" />
                Station / Officer ID
              </label>
              <div className="relative">
                <input
                  id="input-officer-id"
                  type="text"
                  required
                  placeholder="e.g. MH-NGP-1142 or PS-SITABULDI-01"
                  value={officerId}
                  onChange={(e) => setOfficerId(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-950/80 border border-slate-700 rounded-xl text-white font-mono text-xs focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors uppercase placeholder:text-slate-600"
                />
              </div>
            </div>

            {/* 3. Password */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-blue-400" />
                  Password
                </label>
              </div>
              <div className="relative">
                <input
                  id="input-officer-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  placeholder="Enter station password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-3.5 pr-10 py-2.5 bg-slate-950/80 border border-slate-700 rounded-xl text-white text-xs focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors placeholder:text-slate-600"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 transition-colors p-1"
                >
                  {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            {/* Remember Terminal Checkbox */}
            <div className="flex items-center justify-between text-xs pt-1">
              <label className="flex items-center gap-2 text-slate-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberTerminal}
                  onChange={(e) => setRememberTerminal(e.target.checked)}
                  className="w-3.5 h-3.5 rounded border-slate-700 bg-slate-950 text-blue-600 focus:ring-blue-500 focus:ring-offset-slate-900"
                />
                <span>Remember on this terminal</span>
              </label>

              <span className="text-[11px] text-blue-400/80 flex items-center gap-1">
                <KeyRound className="w-3 h-3" />
                256-Bit SSL
              </span>
            </div>

            {/* Login Submit Button */}
            <button
              id="btn-login-submit"
              type="submit"
              disabled={isLoading}
              className="w-full py-3 px-4 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 shadow-lg shadow-emerald-950/60 transition-all active:scale-[0.99] disabled:opacity-60 cursor-pointer mt-2 border border-emerald-500/40"
            >
              {isLoading ? (
                <>
                  <Radio className="w-4 h-4 animate-spin text-blue-200" />
                  <span>Verifying Credentials...</span>
                </>
              ) : (
                <>
                  <span>Authenticate & Open Command Center</span>
                  <ChevronRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        </div>

        {/* Footer Security Notice */}
        <div className="text-center mt-4 space-y-1 text-[11px] text-slate-400">
          <p>
            Maharashtra Police Department • Nagpur City Police CAD Network
          </p>
          <p className="text-[10px] text-slate-400">
            Official police terminal access only.
          </p>
        </div>
      </div>
    </div>
  );
};
