import React, { useState, useEffect } from 'react';
import { 
  RecommendedPatrolRoute, 
  PatrolUnit,
  MLPredictionParams,
  MLZoneRiskResult,
  WeatherType
} from '../types';
import { apiService } from '../services/apiClient';
import { 
  Route, 
  Car, 
  MapPin, 
  Clock, 
  Navigation,
  Check,
  CheckCircle2,
  Play,
  RotateCcw,
  Gauge,
  Compass,
  ArrowRight,
  Shield,
  Sparkles,
  Zap,
  Activity,
  ChevronRight,
  AlertTriangle,
  Sun,
  Moon,
  CloudRain,
  Flame,
  CloudFog,
  Sliders,
  RefreshCw,
  TrendingUp
} from 'lucide-react';

interface PatrolRoutePlannerProps {
  routes: RecommendedPatrolRoute[];
  patrolUnits: PatrolUnit[];
  riskPredictions?: MLZoneRiskResult[];
  onApplySimulation?: (params: MLPredictionParams) => void;
  onDeployRoute: (unitId: string, summary: string) => void;
  onViewOnMap: () => void;
  onGoToPatrolRoute?: (unitId: string) => void;
}

export const PatrolRoutePlanner: React.FC<PatrolRoutePlannerProps> = ({
  routes,
  patrolUnits,
  riskPredictions,
  onApplySimulation,
  onDeployRoute,
  onViewOnMap,
  onGoToPatrolRoute
}) => {
  const [selectedRouteIdx, setSelectedRouteIdx] = useState<number>(0);

  // Dynamic ML Simulation Parameters
  const [hourOfDay, setHourOfDay] = useState<number>(20); // Default to 20:00 Evening Peak
  const [dayOfWeek, setDayOfWeek] = useState<number>(6); // Default to Saturday
  const [weatherCondition, setWeatherCondition] = useState<WeatherType>('CLEAR');
  const [isFestival, setIsFestival] = useState<boolean>(false);
  const [lastShiftNotice, setLastShiftNotice] = useState<string | null>(
    'ML Engine dynamically computed patrol routes for 20:00 Evening Bazaar Peak.'
  );

  const currentRoute = routes[selectedRouteIdx] || routes[0];
  const assignedUnit = currentRoute ? patrolUnits.find(u => u.id === currentRoute.unitId) : null;

  // Trigger ML Recalculation whenever parameters change
  const handleUpdateParam = (newParams: Partial<MLPredictionParams>, notice?: string) => {
    const updated: MLPredictionParams = {
      hourOfDay: newParams.hourOfDay ?? hourOfDay,
      dayOfWeek: newParams.dayOfWeek ?? dayOfWeek,
      month: newParams.month ?? 8,
      weatherCondition: newParams.weatherCondition ?? weatherCondition,
      isFestival: newParams.isFestival ?? isFestival
    };

    if (newParams.hourOfDay !== undefined) setHourOfDay(newParams.hourOfDay);
    if (newParams.dayOfWeek !== undefined) setDayOfWeek(newParams.dayOfWeek);
    if (newParams.weatherCondition !== undefined) setWeatherCondition(newParams.weatherCondition);
    if (newParams.isFestival !== undefined) setIsFestival(newParams.isFestival);

    if (notice) {
      setLastShiftNotice(notice);
    } else {
      const timeStr = `${String(updated.hourOfDay).padStart(2, '0')}:00`;
      setLastShiftNotice(`ML Model recalculated: dynamically reassigned high-risk sectors for ${timeStr} IST (${updated.weatherCondition}).`);
    }

    if (onApplySimulation) {
      onApplySimulation(updated);
    } else {
      apiService.getRecommendedRoutes(updated);
    }
  };

  // Quick Scenario Presets
  const applyPreset = (presetName: string) => {
    switch (presetName) {
      case 'MIDNIGHT':
        handleUpdateParam(
          { hourOfDay: 2, dayOfWeek: 6, weatherCondition: 'CLEAR', isFestival: false },
          '🌙 02:00 Midnight Patrols: ML shifted focus to Commercial Burglaries & Highway transit (Kalamna, Sadar, Pardi).'
        );
        break;
      case 'EVENING':
        handleUpdateParam(
          { hourOfDay: 20, dayOfWeek: 5, weatherCondition: 'CLEAR', isFestival: false },
          '🌆 20:00 Evening Rush: ML prioritized high-density Bazaars & Women Safety corridors (Sitabuldi, Gandhibagh, Dharampeth).'
        );
        break;
      case 'RAIN':
        handleUpdateParam(
          { hourOfDay: 18, dayOfWeek: 3, weatherCondition: 'RAIN', isFestival: false },
          '🌧️ Heavy Monsoon Downpour: ML routed units toward low-lying flood intersections & waterlogging nodes (Ambazari, Ganeshpeth).'
        );
        break;
      case 'FESTIVAL':
        handleUpdateParam(
          { hourOfDay: 19, dayOfWeek: 6, weatherCondition: 'CLEAR', isFestival: true },
          '🎪 Festival & Procession High Alert: ML deployed high-priority perimeter circuits around Mahal & Sitabuldi temples/markets.'
        );
        break;
      case 'AFTERNOON':
        handleUpdateParam(
          { hourOfDay: 14, dayOfWeek: 2, weatherCondition: 'CLEAR', isFestival: false },
          '☀️ 14:00 Daylight Baseline: Standard balanced urban coverage across central residential sectors.'
        );
        break;
      default:
        break;
    }
  };

  // Find next pending team to patrol
  const nextPendingRoute = routes.find(r => {
    const unit = patrolUnits.find(u => u.id === r.unitId);
    const isCompleted = r.status === 'COMPLETED' || unit?.activeMission?.isCompleted;
    const isRunning = r.status === 'IN_PROGRESS' || (unit?.activeMission && !unit.activeMission.isCompleted);
    return !isCompleted && !isRunning;
  });

  const handleStartPatrol = (unitId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    void apiService.startPatrolRoute(unitId, 1.0);
    if (onGoToPatrolRoute) {
      onGoToPatrolRoute(unitId);
    } else {
      onViewOnMap();
    }
  };

  const handleStartNextTeam = () => {
    if (nextPendingRoute) {
      handleStartPatrol(nextPendingRoute.unitId);
    }
  };

  const getTimeLabel = (hr: number) => {
    if (hr >= 22 || hr < 4) return { text: 'Midnight High Risk', icon: Moon, color: 'text-indigo-400' };
    if (hr >= 4 && hr < 8) return { text: 'Early Morning Transit', icon: Sun, color: 'text-amber-300' };
    if (hr >= 8 && hr < 17) return { text: 'Daytime Routine Patrol', icon: Sun, color: 'text-yellow-400' };
    return { text: 'Evening Peak Density', icon: Moon, color: 'text-orange-400' };
  };

  const timeInfo = getTimeLabel(hourOfDay);
  const TimeIcon = timeInfo.icon;

  return (
    <div className="p-4 sm:p-6 bg-slate-950 min-h-[calc(100vh-105px)] text-white space-y-5 max-w-7xl mx-auto select-none">
      {/* Top Header & Fast Queue Launcher */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-800/80">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="text-base font-bold text-white tracking-wide">
              AI Dynamic Patrol Planner & Fleet Mission Dispatch
            </h2>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 flex items-center gap-1.5 font-semibold">
              <Sparkles className="w-3.5 h-3.5 text-emerald-400" /> ML Live Risk Routing
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Routes adapt dynamically as area risks fluctuate based on diurnal time curves, weather disruptions, and festive crowds.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {nextPendingRoute && (
            <button
              onClick={handleStartNextTeam}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-bold transition-all shadow-lg shadow-emerald-950/60 flex items-center gap-1.5 cursor-pointer animate-pulse border border-emerald-500/40"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Start Next Team: {nextPendingRoute.unitCallSign.split(' ')[0]}</span>
            </button>
          )}

          <button
            onClick={onViewOnMap}
            className="px-4 py-2 rounded-xl bg-zinc-900/80 hover:bg-zinc-800/80 text-slate-200 text-xs font-semibold border border-zinc-700 transition-all flex items-center gap-1.5 shadow cursor-pointer"
          >
            <Navigation className="w-3.5 h-3.5 text-emerald-400" />
            Tactical Map
          </button>
        </div>
      </div>

      {/* Dynamic ML Risk Simulation Bar (Area Risk Changer) */}
      <div className="tactical-card p-5 shadow-xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-cyan-500/20 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
              <Sliders className="w-4 h-4" />
            </div>
            <div>
              <div className="font-bold text-xs text-white flex items-center gap-2">
                <span>ML Spatio-Temporal Risk Simulator</span>
                <span className="text-[10px] px-2 py-0.5 rounded bg-blue-500/20 text-cyan-300 font-mono">
                  Random Forest Ensemble
                </span>
              </div>
              <div className="text-[11px] text-slate-400">
                Adjust time, day, or weather to watch ML re-evaluate 10 Nagpur sectors and re-assign patrol circuits dynamically.
              </div>
            </div>
          </div>

          {/* Quick Scenario Preset Chips */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-slate-400 font-medium mr-1">Risk Presets:</span>
            <button
              onClick={() => applyPreset('MIDNIGHT')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all flex items-center gap-1 border ${
                hourOfDay === 2
                  ? 'bg-indigo-600 text-white border-indigo-400 shadow'
                  : 'bg-slate-800/80 hover:bg-slate-800 text-indigo-300 border-slate-700'
              }`}
            >
              <Moon className="w-3 h-3" />
              <span>02:00 Midnight</span>
            </button>
            <button
              onClick={() => applyPreset('EVENING')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all flex items-center gap-1 border ${
                hourOfDay === 20 && !isFestival
                  ? 'bg-orange-600 text-white border-orange-400 shadow'
                  : 'bg-slate-800/80 hover:bg-slate-800 text-orange-300 border-slate-700'
              }`}
            >
              <Moon className="w-3 h-3" />
              <span>20:00 Evening Peak</span>
            </button>
            <button
              onClick={() => applyPreset('FESTIVAL')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all flex items-center gap-1 border ${
                isFestival
                  ? 'bg-purple-600 text-white border-purple-400 shadow'
                  : 'bg-slate-800/80 hover:bg-slate-800 text-purple-300 border-slate-700'
              }`}
            >
              <Sparkles className="w-3 h-3" />
              <span>Festival Surge</span>
            </button>
            <button
              onClick={() => applyPreset('RAIN')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all flex items-center gap-1 border ${
                weatherCondition === 'RAIN'
                  ? 'bg-blue-600 text-white border-blue-400 shadow'
                  : 'bg-slate-800/80 hover:bg-slate-800 text-blue-300 border-slate-700'
              }`}
            >
              <CloudRain className="w-3 h-3" />
              <span>Monsoon Rain</span>
            </button>
            <button
              onClick={() => applyPreset('AFTERNOON')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all flex items-center gap-1 border ${
                hourOfDay === 14 && weatherCondition === 'CLEAR'
                  ? 'bg-amber-600 text-white border-amber-400 shadow'
                  : 'bg-slate-800/80 hover:bg-slate-800 text-amber-300 border-slate-700'
              }`}
            >
              <Sun className="w-3 h-3" />
              <span>14:00 Daylight</span>
            </button>
          </div>
        </div>

        {/* Time Slider & Environmental Controls */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 pt-2 border-t border-slate-800">
          {/* Time Scrubber (Hour 00:00 - 23:00) */}
          <div className="md:col-span-6 bg-slate-950/60 p-3 rounded-xl border border-slate-800 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400 flex items-center gap-1.5 font-medium">
                <Clock className="w-3.5 h-3.5 text-blue-400" />
                Simulated Time of Day:
              </span>
              <span className="font-mono font-bold text-cyan-300 flex items-center gap-1 text-xs">
                <TimeIcon className={`w-3.5 h-3.5 ${timeInfo.color}`} />
                {String(hourOfDay).padStart(2, '0')}:00 IST ({timeInfo.text})
              </span>
            </div>

            <input
              type="range"
              min="0"
              max="23"
              step="1"
              value={hourOfDay}
              onChange={e => handleUpdateParam({ hourOfDay: parseInt(e.target.value, 10) })}
              className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-blue-500"
            />

            <div className="flex justify-between text-[9px] text-slate-500 font-mono px-0.5">
              <span>00:00 (Night)</span>
              <span>06:00 (Dawn)</span>
              <span>12:00 (Noon)</span>
              <span>18:00 (Rush)</span>
              <span>23:00 (Late)</span>
            </div>
          </div>

          {/* Weather & Day Environmental Selectors */}
          <div className="md:col-span-6 grid grid-cols-3 gap-2">
            {/* Day of Week */}
            <div className="bg-slate-950/60 p-2.5 rounded-xl border border-slate-800 flex flex-col justify-between">
              <label className="text-[10px] text-slate-400 font-medium">Day of Week</label>
              <select
                value={dayOfWeek}
                onChange={e => handleUpdateParam({ dayOfWeek: parseInt(e.target.value, 10) })}
                className="bg-slate-900 border border-slate-700 text-slate-200 text-xs rounded-lg p-1.5 focus:outline-none focus:border-blue-500 font-medium mt-1"
              >
                <option value={0}>Sunday (Weekend)</option>
                <option value={1}>Monday (Transit)</option>
                <option value={2}>Tuesday (Routine)</option>
                <option value={3}>Wednesday (Routine)</option>
                <option value={4}>Thursday (Routine)</option>
                <option value={5}>Friday (Evening +25%)</option>
                <option value={6}>Saturday (Night +30%)</option>
              </select>
            </div>

            {/* Weather Condition */}
            <div className="bg-slate-950/60 p-2.5 rounded-xl border border-slate-800 flex flex-col justify-between">
              <label className="text-[10px] text-slate-400 font-medium">Weather Factor</label>
              <select
                value={weatherCondition}
                onChange={e => handleUpdateParam({ weatherCondition: e.target.value as WeatherType })}
                className="bg-slate-900 border border-slate-700 text-slate-200 text-xs rounded-lg p-1.5 focus:outline-none focus:border-blue-500 font-medium mt-1"
              >
                <option value="CLEAR">☀️ Clear Skies</option>
                <option value="RAIN">🌧️ Monsoon Rain (+10%)</option>
                <option value="FOG">🌫️ Dense Fog (+18%)</option>
                <option value="HEATWAVE">🌡️ Summer Heatwave</option>
              </select>
            </div>

            {/* Festival / Event High Alert */}
            <div className="bg-slate-950/60 p-2.5 rounded-xl border border-slate-800 flex flex-col justify-between">
              <label className="text-[10px] text-slate-400 font-medium">Procession / Event</label>
              <button
                onClick={() => handleUpdateParam({ isFestival: !isFestival })}
                className={`w-full py-1.5 px-2 rounded-lg text-xs font-bold transition-all mt-1 flex items-center justify-center gap-1 border ${
                  isFestival
                    ? 'bg-purple-600 text-white border-purple-400 shadow'
                    : 'bg-slate-900 text-slate-400 border-slate-700 hover:text-slate-200'
                }`}
              >
                <Sparkles className="w-3 h-3" />
                <span>{isFestival ? 'Active (+45%)' : 'Standard'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Dynamic Shift Notification Toastlet */}
        {lastShiftNotice && (
          <div className="p-2.5 rounded-xl bg-blue-950/60 border border-blue-500/40 text-xs text-cyan-200 flex items-center justify-between gap-2 animate-in fade-in-50">
            <div className="flex items-center gap-2 font-medium text-[11px]">
              <TrendingUp className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              <span>{lastShiftNotice}</span>
            </div>
            <span className="text-[10px] font-mono text-cyan-400/80 bg-blue-900/60 px-2 py-0.5 rounded shrink-0">
              Live Optimized
            </span>
          </div>
        )}
      </div>

      {/* Main Grid: Teams & Suggested Areas List */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Column: Teams & Suggested Areas List */}
        <div className="lg:col-span-5 space-y-2.5">
          <div className="text-xs font-mono text-slate-400 px-1 flex items-center justify-between">
            <span>Patrol Fleet & ML Suggested Areas ({routes.length})</span>
            <span className="text-cyan-400 text-[11px]">Click team to inspect route</span>
          </div>

          <div className="space-y-2.5 max-h-[calc(100vh-270px)] overflow-y-auto pr-1">
            {routes.length === 0 ? (
              <div className="bg-slate-900/40 border border-slate-800 p-8 rounded-xl text-center text-slate-400 text-xs">
                No active patrol routes generated.
              </div>
            ) : (
              routes.map((route, idx) => {
                const unit = patrolUnits.find(u => u.id === route.unitId);
                const isSelected = selectedRouteIdx === idx;
                const areaName = route.suggestedAreaName || route.waypoints?.[0]?.name?.split(' (')[0] || 'Target Area';
                const isCompleted = route.status === 'COMPLETED' || (unit?.activeMission?.isCompleted && unit.activeMission.type === 'PATROL_ROUTE');
                const isInProgress = route.status === 'IN_PROGRESS' || (unit?.activeMission && unit.activeMission.type === 'PATROL_ROUTE' && !unit.activeMission.isCompleted);
                const progress = unit?.activeMission?.progressPercent ?? route.progressPercent ?? 0;
                const riskPercent = Math.round(route.priorityScore * 100);

                return (
                  <div
                    key={route.unitId}
                    onClick={() => setSelectedRouteIdx(idx)}
                    className={`p-3.5 rounded-xl border transition-all cursor-pointer relative overflow-hidden ${
                      isSelected
                        ? 'bg-slate-900 border-blue-500/90 shadow-lg'
                        : 'bg-slate-900/50 hover:bg-slate-900/90 border-slate-800/80'
                    }`}
                  >
                    {/* Status Top Line */}
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className={`p-1.5 rounded-lg ${isCompleted ? 'bg-emerald-500/20 text-emerald-400' : isInProgress ? 'bg-blue-500/20 text-cyan-400' : 'bg-slate-800 text-slate-300'}`}>
                          <Car className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="font-bold text-xs text-white">{route.unitCallSign}</div>
                          <div className="text-[10px] text-slate-400">{unit?.vehicleNumber} • {unit?.station}</div>
                        </div>
                      </div>

                      {/* State Badge */}
                      <div>
                        {isCompleted ? (
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-mono bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center gap-1 font-bold">
                            <CheckCircle2 className="w-3 h-3 text-emerald-400" /> Done
                          </span>
                        ) : isInProgress ? (
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-mono bg-blue-500/20 text-cyan-300 border border-blue-500/40 flex items-center gap-1 font-bold animate-pulse">
                            <Navigation className="w-3 h-3 text-cyan-400" /> {progress}%
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-mono bg-slate-800 text-slate-400 border border-slate-700">
                            Ready
                          </span>
                        )}
                      </div>
                    </div>

                    {/* ML Suggested Area Details */}
                    <div className="mt-2.5 bg-slate-950/60 p-2.5 rounded-lg border border-slate-800/70 space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-400 text-[11px]">ML Assigned Hotspot:</span>
                        <span className="font-bold text-cyan-300 truncate max-w-[200px]">{areaName}</span>
                      </div>
                      <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono">
                        <span>Risk Priority: <b className={riskPercent >= 80 ? 'text-red-400 font-bold' : riskPercent >= 60 ? 'text-orange-400' : 'text-yellow-400'}>{riskPercent}%</b></span>
                        <span>Est: <b>~{route.estimatedCoverageMinutes} mins</b></span>
                        <span>Circuit: <b>{route.totalDistanceKm.toFixed(1)} km</b></span>
                      </div>
                    </div>

                    {/* Progress Bar for Active or Completed Patrol */}
                    {(isInProgress || isCompleted) && (
                      <div className="mt-2 w-full bg-slate-950 rounded-full h-1.5 overflow-hidden border border-slate-800">
                        <div
                          className={`h-full transition-all duration-300 ${isCompleted ? 'bg-emerald-400' : 'bg-gradient-to-r from-blue-500 to-cyan-400'}`}
                          style={{ width: `${isCompleted ? 100 : progress}%` }}
                        />
                      </div>
                    )}

                    {/* Card Action Button */}
                    <div className="mt-2.5 flex items-center justify-between pt-1">
                      <span className="text-[10px] text-slate-500 font-mono">
                        {route.waypoints.length} Dynamic Checkpoints
                      </span>

                      {!isCompleted && (
                        <button
                          onClick={(e) => handleStartPatrol(route.unitId, e)}
                          className={`px-3 py-1 rounded-lg text-xs font-bold flex items-center gap-1 transition-all shadow ${
                            isInProgress
                              ? 'bg-cyan-600 hover:bg-cyan-500 text-white'
                              : 'bg-blue-600 hover:bg-blue-500 text-white'
                          }`}
                        >
                          <Play className="w-3 h-3 fill-current" />
                          <span>{isInProgress ? 'Track Live' : 'Start Patrol'}</span>
                        </button>
                      )}

                      {isCompleted && (
                        <span className="text-[11px] text-emerald-400 font-medium flex items-center gap-1">
                          <Check className="w-3.5 h-3.5" /> Sector Secured
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Column: Active Route Inspector & Live Mission Launcher */}
        <div className="lg:col-span-7">
          {currentRoute ? (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-sm space-y-4">
              {/* Directive Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-base text-white">{currentRoute.unitCallSign}</h3>
                    {currentRoute.status === 'COMPLETED' ? (
                      <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 rounded text-[10px] font-mono font-bold flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" /> PATROL DONE
                      </span>
                    ) : currentRoute.status === 'IN_PROGRESS' ? (
                      <span className="px-2 py-0.5 bg-blue-500/20 text-cyan-300 border border-blue-500/40 rounded text-[10px] font-mono font-bold flex items-center gap-1 animate-pulse">
                        <Navigation className="w-3 h-3" /> PATROLLING
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 bg-slate-800 text-slate-300 border border-slate-700 rounded text-[10px] font-mono">
                        DYNAMIC ASSIGNMENT
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-cyan-300 mt-1 font-medium">
                    📍 Target Sector: <b>{currentRoute.suggestedAreaName || 'Nagpur High Risk Zone'}</b>
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">{currentRoute.summary}</p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleStartPatrol(currentRoute.unitId)}
                    className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 shadow-lg ${
                      assignedUnit?.activeMission
                        ? 'bg-cyan-600 hover:bg-cyan-500 text-white'
                        : 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white'
                    }`}
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>{assignedUnit?.activeMission ? 'Track Live on Map' : 'Start Patrol & Follow Car'}</span>
                  </button>
                </div>
              </div>

              {/* Live Mission Status Card (if currently moving) */}
              {assignedUnit?.activeMission && (
                <div className="p-4 rounded-xl bg-blue-950/50 border border-cyan-500/50 text-xs space-y-2.5 animate-in slide-in-from-top-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-cyan-300 flex items-center gap-2 text-xs">
                      <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 animate-ping"></span>
                      Real-Time GPS Car Patrolling In Progress
                    </span>
                    <span className="font-mono text-cyan-400 font-bold text-sm">{assignedUnit.activeMission.progressPercent}%</span>
                  </div>

                  <div className="w-full bg-slate-950 rounded-full h-2.5 overflow-hidden border border-slate-800">
                    <div 
                      className="bg-gradient-to-r from-blue-500 to-cyan-400 h-full transition-all duration-300" 
                      style={{ width: `${assignedUnit.activeMission.progressPercent}%` }} 
                    />
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-slate-300">
                    <span>Remaining: <b>{assignedUnit.activeMission.remainingDistanceKm} km</b></span>
                    <span>Live Speed: <b>{assignedUnit.speedKmph} km/h</b></span>
                    <span>ETA: <b>~{Math.round(assignedUnit.activeMission.remainingSeconds / 60)} mins</b></span>
                  </div>

                  <div className="text-[11px] text-cyan-200/90 bg-cyan-950/40 p-2 rounded-lg border border-cyan-800/40 flex items-center gap-1.5">
                    <Zap className="w-3.5 h-3.5 text-yellow-400 shrink-0" />
                    <span><b>Auto-Completion:</b> Once {currentRoute.unitCallSign} reaches the last checkpoint, this patrol will automatically mark as <b>Done</b> and queue the next team.</span>
                  </div>
                </div>
              )}

              {/* Completed Status Notice */}
              {currentRoute.status === 'COMPLETED' && (
                <div className="p-4 rounded-xl bg-emerald-950/50 border border-emerald-500/50 text-xs space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-emerald-300 font-bold">
                      <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                      <span>Patrol Completed & Area Secured</span>
                    </div>
                    {nextPendingRoute && (
                      <button
                        onClick={handleStartNextTeam}
                        className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>Start Next Team ({nextPendingRoute.unitCallSign.split(' ')[0]})</span>
                      </button>
                    )}
                  </div>
                  <p className="text-slate-300 text-[11px]">
                    All checkpoints in {currentRoute.suggestedAreaName} were inspected. Surveillance logs updated.
                  </p>
                </div>
              )}

              {/* Metrics Grid */}
              <div className="grid grid-cols-3 gap-3">
                <div className="bg-slate-950/60 p-3 rounded-xl border border-slate-800">
                  <div className="text-[11px] text-slate-400">Total Circuit Distance</div>
                  <div className="text-sm font-bold text-white mt-0.5 font-mono">{currentRoute.totalDistanceKm.toFixed(1)} km</div>
                </div>
                <div className="bg-slate-950/60 p-3 rounded-xl border border-slate-800">
                  <div className="text-[11px] text-slate-400">Estimated Duration</div>
                  <div className="text-sm font-bold text-white mt-0.5 font-mono">~{currentRoute.estimatedCoverageMinutes} min</div>
                </div>
                <div className="bg-slate-950/60 p-3 rounded-xl border border-slate-800">
                  <div className="text-[11px] text-slate-400">ML Priority Score</div>
                  <div className="text-sm font-bold text-orange-400 mt-0.5 font-mono">{Math.round(currentRoute.priorityScore * 100)}%</div>
                </div>
              </div>

              {/* Waypoints Sequence Table */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-300 flex items-center justify-between">
                  <span>Dynamic Checkpoint Trajectory</span>
                  <span className="text-[10px] text-slate-500 font-mono">ML Targeted Nodes</span>
                </div>
                <div className="space-y-1.5 bg-slate-950/50 p-3 rounded-xl border border-slate-800/80 max-h-56 overflow-y-auto">
                  {currentRoute.waypoints.map((pt, idx) => (
                    <div key={idx} className="flex items-center justify-between text-xs py-1.5 border-b border-slate-800/50 last:border-0 text-slate-300">
                      <div className="flex items-center gap-2.5">
                        <span className="w-5 h-5 rounded-full bg-slate-800 text-cyan-300 text-[10px] font-mono font-bold flex items-center justify-center border border-slate-700 shrink-0">
                          {idx + 1}
                        </span>
                        <div>
                          <div className="font-semibold text-white">{pt.name}</div>
                          <div className="text-[10px] text-slate-400">{pt.riskReason}</div>
                        </div>
                      </div>
                      <span className="font-mono text-slate-400 text-[11px] shrink-0">
                        {Array.isArray(pt.coordinates) ? `${pt.coordinates[0].toFixed(4)}° N, ${pt.coordinates[1].toFixed(4)}° E` : ''}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Assigned Vehicle Details */}
              {assignedUnit && (
                <div className="bg-slate-950/40 p-3.5 rounded-xl border border-slate-800 text-xs text-slate-400 flex flex-wrap items-center justify-between gap-2">
                  <span>Vehicle: <strong className="text-white">{assignedUnit.vehicleNumber}</strong> ({assignedUnit.vehicleType})</span>
                  <span>Officer: <strong className="text-white">{assignedUnit.officerInCharge}</strong></span>
                  <span>Status: <strong className={assignedUnit.status === 'DISPATCHED' ? 'text-red-400 font-bold' : assignedUnit.status === 'ON_PATROL' ? 'text-cyan-400 font-bold' : 'text-emerald-400 font-bold'}>{assignedUnit.status}</strong></span>
                </div>
              )}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};
