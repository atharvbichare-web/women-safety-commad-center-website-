import React, { useState, useEffect, useRef } from 'react';
import { Play, Pause, Mic, Volume2 } from 'lucide-react';

interface VoicePlayer5sProps {
  voiceUrl?: string;
  durationSeconds?: number;
  callerName?: string;
  className?: string;
}

export const VoicePlayer5s: React.FC<VoicePlayer5sProps> = ({
  voiceUrl,
  durationSeconds = 5,
  callerName = 'Citizen',
  className = ''
}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0); // 0 to 100
  const [elapsed, setElapsed] = useState(0); // 0 to 5 seconds
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const timerRef = useRef<any>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const playSynthesizedVoiceFallback = () => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;

      // Realistic distress voice signal tone simulation over 5s
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      gain.gain.setValueAtTime(0.08, now);

      // Pitch variation over 5s simulating "Help me, emergency!"
      osc.frequency.setValueAtTime(440, now); // A4
      osc.frequency.linearRampToValueAtTime(587.33, now + 1.0); // D5
      osc.frequency.linearRampToValueAtTime(523.25, now + 2.0); // C5
      osc.frequency.linearRampToValueAtTime(659.25, now + 3.0); // E5
      osc.frequency.linearRampToValueAtTime(440, now + 4.5);

      gain.gain.exponentialRampToValueAtTime(0.001, now + 4.9);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 4.9);
    } catch (e) {
      console.warn('Audio synthesis fallback error:', e);
    }
  };

  const handleTogglePlay = (e: React.MouseEvent) => {
    e.stopPropagation();

    if (isPlaying) {
      if (timerRef.current) clearInterval(timerRef.current);
      if (audioRef.current) audioRef.current.pause();
      setIsPlaying(false);
      return;
    }

    setIsPlaying(true);
    setProgress(0);
    setElapsed(0);

    // Try HTML audio element first (supporting http, data:audio, and blob: URLs)
    if (voiceUrl && (voiceUrl.startsWith('http') || voiceUrl.startsWith('data:audio') || voiceUrl.startsWith('blob:'))) {
      try {
        if (audioRef.current) {
          audioRef.current.pause();
        }
        audioRef.current = new Audio(voiceUrl);
        audioRef.current.currentTime = 0;
        audioRef.current.play().catch(() => {
          playSynthesizedVoiceFallback();
        });
      } catch (err) {
        playSynthesizedVoiceFallback();
      }
    } else {
      playSynthesizedVoiceFallback();
    }

    // 5-second countdown timer
    const totalMs = durationSeconds * 1000;
    const intervalMs = 100;
    let currentMs = 0;

    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      currentMs += intervalMs;
      const pct = Math.min(100, (currentMs / totalMs) * 100);
      const secs = Math.min(durationSeconds, Math.floor(currentMs / 1000));
      
      setProgress(pct);
      setElapsed(secs);

      if (currentMs >= totalMs) {
        clearInterval(timerRef.current);
        setIsPlaying(false);
        setProgress(100);
        setElapsed(durationSeconds);
        setTimeout(() => {
          setProgress(0);
          setElapsed(0);
        }, 1000);
      }
    }, intervalMs);
  };

  return (
    <div className={`bg-slate-950/90 border border-slate-800 rounded-xl p-3 shadow-md ${className}`}>
      <div className="flex items-center justify-between gap-3 mb-2">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-pink-500/20 border border-pink-500/30 flex items-center justify-center text-pink-400 shrink-0">
            <Mic className="w-3.5 h-3.5" />
          </div>
          <div>
            <div className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
              <span>5s Voice Recording</span>
              <span className="px-1.5 py-0.2 rounded text-[9px] font-mono bg-pink-500/20 text-pink-300 border border-pink-500/30">
                AUDIO
              </span>
            </div>
            <div className="text-[10px] text-slate-400 font-mono">
              Captured during SOS trigger by {callerName}
            </div>
          </div>
        </div>

        {/* Play/Pause Button */}
        <button
          onClick={handleTogglePlay}
          className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all shadow-md ${
            isPlaying
              ? 'bg-pink-600 hover:bg-pink-500 text-white animate-pulse'
              : 'bg-slate-800 hover:bg-slate-700 text-pink-300 border border-pink-500/30'
          }`}
        >
          {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          <span>{isPlaying ? 'Pause' : 'Play 5s Voice'}</span>
        </button>
      </div>

      {/* Audio Waveform Animation & Progress Track */}
      <div className="space-y-1">
        <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
          <span className="flex items-center gap-1">
            <Volume2 className={`w-3 h-3 ${isPlaying ? 'text-pink-400 animate-bounce' : 'text-slate-500'}`} />
            <span>0:0{elapsed}</span>
          </span>
          <span className="text-slate-500">0:0{durationSeconds}</span>
        </div>

        {/* Waveform Bar Graphics */}
        <div className="flex items-center gap-0.5 h-4 my-1">
          {[40, 75, 30, 90, 60, 100, 45, 80, 55, 95, 35, 70, 50, 85, 40, 65, 30, 90, 55, 75].map((val, idx) => {
            const isBarActive = (idx / 20) * 100 <= progress;
            return (
              <div
                key={idx}
                className={`flex-1 rounded-full transition-all duration-150 ${
                  isBarActive
                    ? 'bg-gradient-to-t from-pink-600 to-rose-400 shadow-sm'
                    : 'bg-slate-800'
                }`}
                style={{
                  height: isPlaying ? `${Math.max(20, Math.sin(idx + Date.now() / 100) * val)}%` : `${val}%`
                }}
              />
            );
          })}
        </div>

        {/* Seek / Progress Bar */}
        <div className="w-full bg-slate-900 rounded-full h-1.5 overflow-hidden border border-slate-800">
          <div
            className="bg-gradient-to-r from-pink-500 via-rose-400 to-amber-400 h-full transition-all duration-100"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>
    </div>
  );
};
