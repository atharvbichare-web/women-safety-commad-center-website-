import React, { useState, useEffect } from 'react';
import { 
  BrainCircuit, 
  MapPin,
  RefreshCw,
  Navigation,
  Activity,
  Layers,
  ShieldAlert,
  Clock,
  Sparkles
} from 'lucide-react';
import { MLPredictionParams, MLZoneRiskResult } from '../types';
import { NagpurRandomForestEngine } from '../services/mlRiskEngine';

interface MlRiskForecastingProps {
  onApplySimulation: (params: MLPredictionParams) => void;
  onNavigateToMap: () => void;
}

export const MlRiskForecasting: React.FC<MlRiskForecastingProps> = ({
  onApplySimulation,
  onNavigateToMap
}) => {
  const [hourOfDay, setHourOfDay] = useState<number>(new Date().getHours());
  const [dayOfWeek, setDayOfWeek] = useState<number>(new Date().getDay());
  const [month, setMonth] = useState<number>(new Date().getMonth());
  const [isFestival, setIsFestival] = useState<boolean>(false);
  const [weatherCondition, setWeatherCondition] = useState<'CLEAR' | 'RAIN' | 'HEATWAVE' | 'FOG'>('CLEAR');
  
  const [predictions, setPredictions] = useState<MLZoneRiskResult[]>([]);

  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  const runPrediction = () => {
    const params: MLPredictionParams = {
      timestamp: new Date().toISOString(),
      hourOfDay,
      dayOfWeek,
      month,
      isFestival,
      weatherCondition
    };

    const results = NagpurRandomForestEngine.predictAllZones(params);
    setPredictions(results);
    onApplySimulation(params);
  };

  useEffect(() => {
    runPrediction();
  }, [hourOfDay, dayOfWeek, month, isFestival, weatherCondition]);

  const setPresetScenario = (scenario: 'FRIDAY_NIGHT' | 'FESTIVAL_RUSH' | 'WEEKDAY_AFTERNOON' | 'MONSOON_EVENING') => {
    switch (scenario) {
      case 'FRIDAY_NIGHT':
        setHourOfDay(23);
        setDayOfWeek(5);
        setIsFestival(false);
        setWeatherCondition('CLEAR');
        break;
      case 'FESTIVAL_RUSH':
        setHourOfDay(20);
        setDayOfWeek(6);
        setIsFestival(true);
        setWeatherCondition('CLEAR');
        break;
      case 'WEEKDAY_AFTERNOON':
        setHourOfDay(14);
        setDayOfWeek(2);
        setIsFestival(false);
        setWeatherCondition('CLEAR');
        break;
      case 'MONSOON_EVENING':
        setHourOfDay(19);
        setDayOfWeek(4);
        setIsFestival(false);
        setWeatherCondition('RAIN');
        break;
    }
  };

  return (
    <div className="p-4 sm:p-6 min-h-[calc(100vh-56px)] space-y-5 max-w-7xl mx-auto" style={{ background: 'var(--cc-base)', color: 'var(--cc-text-hi)' }}>
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4" style={{ borderBottom: '1px solid var(--cc-border-lo)' }}>
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="text-base font-bold text-white tracking-wide">
              Crime Risk Prediction Model & Spatial Area Calculator
            </h2>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 flex items-center gap-1.5 font-semibold">
              <Sparkles className="w-3.5 h-3.5 text-emerald-400" /> Random Forest v3.2
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Real-time geospatial polygon area calculation, diurnal temporal risk curves, and dynamic coverage circle radii
          </p>
        </div>

        <button
          onClick={onNavigateToMap}
          className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all flex items-center gap-1.5 shadow-lg shadow-emerald-950/60 border border-emerald-500/40 cursor-pointer"
        >
          <Navigation className="w-3.5 h-3.5" />
          View Live Prediction Circles on Map
        </button>
      </div>

      {/* Control Simulation Strip */}
      <div className="tactical-card p-5 space-y-4">
        {/* Preset Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-slate-300 font-semibold mr-1">Quick Scenarios:</span>
          <button
            onClick={() => setPresetScenario('FRIDAY_NIGHT')}
            className="px-3 py-1.5 bg-slate-800/80 hover:bg-slate-700/80 text-xs rounded-xl border border-slate-700 text-slate-200 transition-all cursor-pointer"
          >
            Friday Late Night (23:00)
          </button>
          <button
            onClick={() => setPresetScenario('FESTIVAL_RUSH')}
            className="px-3 py-1.5 bg-slate-800/80 hover:bg-slate-700/80 text-xs rounded-xl border border-slate-700 text-slate-200 transition-all cursor-pointer"
          >
            Festival Evening (20:00)
          </button>
          <button
            onClick={() => setPresetScenario('WEEKDAY_AFTERNOON')}
            className="px-3 py-1.5 bg-slate-800/80 hover:bg-slate-700/80 text-xs rounded-xl border border-slate-700 text-slate-200 transition-all cursor-pointer"
          >
            Weekday Afternoon (14:00)
          </button>
          <button
            onClick={() => setPresetScenario('MONSOON_EVENING')}
            className="px-3 py-1.5 bg-slate-800/80 hover:bg-slate-700/80 text-xs rounded-xl border border-slate-700 text-slate-200 transition-all cursor-pointer"
          >
            Monsoon Rain (19:00)
          </button>
        </div>

        {/* Parameters Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2 border-t border-slate-800/80">
          <div>
            <label className="text-xs text-slate-400 block mb-1">Hour of Day: <span className="text-white font-mono">{hourOfDay}:00 hrs</span></label>
            <input
              type="range"
              min="0"
              max="23"
              value={hourOfDay}
              onChange={e => setHourOfDay(parseInt(e.target.value))}
              className="w-full accent-blue-500"
            />
          </div>

          <div>
            <label className="text-xs text-slate-400 block mb-1">Day: <span className="text-white">{days[dayOfWeek]}</span></label>
            <select
              value={dayOfWeek}
              onChange={e => setDayOfWeek(parseInt(e.target.value))}
              className="w-full bg-slate-950 border border-slate-800 rounded px-2 py-1 text-xs text-white"
            >
              {days.map((d, i) => (
                <option key={d} value={i}>{d}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-xs text-slate-400 block mb-1">Weather</label>
            <select
              value={weatherCondition}
              onChange={e => setWeatherCondition(e.target.value as any)}
              className="w-full bg-slate-950 border border-slate-800 rounded px-2 py-1 text-xs text-white"
            >
              <option value="CLEAR">Clear Weather</option>
              <option value="RAIN">Rain / Monsoon</option>
              <option value="HEATWAVE">Summer Heatwave</option>
              <option value="FOG">Dense Winter Fog</option>
            </select>
          </div>

          <div>
            <label className="text-xs text-slate-400 block mb-1">Festival / Public Gathering</label>
            <button
              onClick={() => setIsFestival(!isFestival)}
              className={`w-full py-1 text-xs rounded border transition-colors ${
                isFestival 
                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/40 font-medium' 
                  : 'bg-slate-950 text-slate-400 border-slate-800'
              }`}
            >
              {isFestival ? 'Event Active (High Crowd)' : 'Normal Baseline'}
            </button>
          </div>
        </div>
      </div>

      {/* Prediction Results Table with Calculated Spatial Metrics */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-sm">
        <div className="px-4 py-3 border-b border-slate-800 text-xs font-semibold text-slate-300 flex items-center justify-between">
          <span>Spatial ML Risk & Area Metric Predictions ({predictions.length} Sectors)</span>
          <span className="text-[10px] font-mono text-cyan-400">Time-Shift Model Active</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-950/60 text-slate-400 font-mono border-b border-slate-800">
              <tr>
                <th className="px-4 py-2.5">Sector</th>
                <th className="px-4 py-2.5">Calculated Area</th>
                <th className="px-4 py-2.5">Dynamic Radius</th>
                <th className="px-4 py-2.5">Threat Density</th>
                <th className="px-4 py-2.5">ML Risk</th>
                <th className="px-4 py-2.5">Priority</th>
                <th className="px-4 py-2.5">Patrol Recommendation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-slate-200">
              {predictions.map(pred => {
                const isCritical = pred.riskLevel === 'CRITICAL';
                const isHigh = pred.riskLevel === 'HIGH';
                const isMedium = pred.riskLevel === 'MEDIUM';

                return (
                  <tr key={pred.zoneId} className="hover:bg-slate-800/40 transition-colors">
                    <td className="px-4 py-2.5">
                      <div className="font-medium text-white">{pred.zoneName}</div>
                      <div className="text-[10px] text-slate-400">{pred.policeStation}</div>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-cyan-400">
                      {pred.areaSqKm || 3.8} km²
                    </td>
                    <td className="px-4 py-2.5 font-mono text-slate-300">
                      {pred.coverageRadiusMeters || 1200} m
                    </td>
                    <td className="px-4 py-2.5 font-mono text-orange-400">
                      {pred.threatDensity || (pred.riskScore * 14).toFixed(1)}/km²
                    </td>
                    <td className="px-4 py-2.5 font-mono font-bold">
                      {(pred.riskScore * 100).toFixed(0)}%
                    </td>
                    <td className="px-4 py-2.5">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                        isCritical 
                          ? 'bg-red-500/20 text-red-400 border border-red-500/30' 
                          : isHigh 
                          ? 'bg-orange-500/20 text-orange-400 border border-orange-500/30'
                          : isMedium
                          ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                          : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                      }`}>
                        {pred.riskLevel}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-slate-300 text-[11px]">
                      {pred.suggestedPatrolFrequency}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
