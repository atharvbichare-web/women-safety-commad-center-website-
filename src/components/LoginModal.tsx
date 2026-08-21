import React, { useState } from 'react';
import { User, Role } from '../types';
import { INITIAL_USERS } from '../data/nagpurData';
import { ShieldCheck, Lock, UserCheck, KeyRound, X, AlertCircle } from 'lucide-react';

interface LoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLogin: (user: User) => void;
  currentUser: User;
}

export const LoginModal: React.FC<LoginModalProps> = ({
  isOpen,
  onClose,
  onLogin,
  currentUser
}) => {
  const [badgeNumber, setBadgeNumber] = useState<string>(currentUser.badgeNumber);
  const [pin, setPin] = useState<string>('••••••');
  const [selectedRole, setSelectedRole] = useState<Role>(currentUser.role);
  const [error, setError] = useState<string>('');

  if (!isOpen) return null;

  const handlePresetSelect = (user: User) => {
    setBadgeNumber(user.badgeNumber);
    setSelectedRole(user.role);
    onLogin(user);
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!badgeNumber.trim()) {
      setError('Please provide a valid Nagpur Police Badge Number.');
      return;
    }

    const matched = INITIAL_USERS.find(
      u => u.badgeNumber.toLowerCase() === badgeNumber.toLowerCase()
    ) || {
      id: `usr-${Date.now()}`,
      name: `Officer (${badgeNumber.toUpperCase()})`,
      badgeNumber: badgeNumber.toUpperCase(),
      rank: selectedRole === 'SUPER_ADMIN' ? 'Deputy Commissioner (DCP)' : 'Police Inspector',
      role: selectedRole,
      station: 'Nagpur Police Command Center',
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80'
    };

    onLogin(matched);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4 animate-in fade-in">
      <div className="tactical-card max-w-md w-full p-6 shadow-2xl space-y-4 animate-in zoom-in-95">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-indigo-500/10 border border-indigo-500/30 text-indigo-400">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-white tracking-wide">POLICE OFFICER AUTHENTICATION</h3>
              <p className="text-[11px] text-slate-400">Maharashtra Police CAD Terminal Access</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Preset Roster */}
        <div className="space-y-2">
          <div className="text-[11px] font-semibold text-slate-300">
            Select Active Duty Profile:
          </div>
          <div className="grid grid-cols-1 gap-2">
            {INITIAL_USERS.map(user => {
              const isSelected = currentUser.id === user.id;
              return (
                <button
                  key={user.id}
                  onClick={() => handlePresetSelect(user)}
                  className={`p-3 rounded-xl border text-left flex items-center gap-3 transition-all ${
                    isSelected
                      ? 'bg-indigo-600/20 border-indigo-500 text-white shadow-md'
                      : 'bg-slate-950/60 hover:bg-slate-800/60 border-slate-800 text-slate-300'
                  }`}
                >
                  <img
                    src={user.avatar}
                    alt={user.name}
                    className="w-9 h-9 rounded-full object-cover border border-slate-700 shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="font-bold text-xs text-white truncate flex items-center justify-between">
                      <span>{user.name}</span>
                      <span className="text-[10px] font-mono text-indigo-300 font-semibold">{user.badgeNumber}</span>
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {user.rank} • <span className="text-slate-300">{user.role.replace('_', ' ')}</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Custom Login Form */}
        <form onSubmit={handleSubmit} className="space-y-3 pt-3 border-t border-slate-800">
          <div>
            <label className="text-[11px] font-medium text-slate-300 block mb-1">
              Badge Registration ID
            </label>
            <div className="relative">
              <KeyRound className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3" />
              <input
                type="text"
                value={badgeNumber}
                onChange={e => setBadgeNumber(e.target.value)}
                placeholder="e.g. MH-NGP-1142"
                className="w-full bg-slate-950/80 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white font-mono uppercase focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all"
              />
            </div>
          </div>

          <div>
            <label className="text-[11px] font-medium text-slate-300 block mb-1">
              Authorization Role
            </label>
            <select
              value={selectedRole}
              onChange={e => setSelectedRole(e.target.value as Role)}
              className="w-full bg-slate-950/80 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all"
            >
              <option value="SUPER_ADMIN">Super Admin (Commissioner / DCP)</option>
              <option value="DISPATCHER">Command Dispatcher (Dial 112 In-Charge)</option>
              <option value="PATROL_COMMANDER">Patrol Tactical Commander</option>
              <option value="FIELD_OFFICER">Field Officer (PCR Unit)</option>
            </select>
          </div>

          {error && (
            <div className="text-rose-400 text-xs flex items-center gap-1.5 p-2 rounded-lg bg-rose-500/10 border border-rose-500/20">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              {error}
            </div>
          )}

          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs transition-all shadow-lg shadow-emerald-950/60 border border-emerald-500/40 cursor-pointer"
          >
            Authenticate & Open Terminal
          </button>
        </form>
      </div>
    </div>
  );
};
