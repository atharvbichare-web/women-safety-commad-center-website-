/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Navbar } from './components/Navbar';
import { TacticalMap } from './components/TacticalMap';
import { SosDispatchCenter } from './components/SosDispatchCenter';
import { MlRiskForecasting } from './components/MlRiskForecasting';
import { PatrolRoutePlanner } from './components/PatrolRoutePlanner';
import { CrimeAnalytics } from './components/CrimeAnalytics';
import { ArchitectureDocs } from './components/ArchitectureDocs';
import { AuthPage } from './components/AuthPage';
import { FirestoreDiagnosticsOverlay } from './components/FirestoreDiagnosticsOverlay';
import { EmergencyAlertPopup } from './components/EmergencyAlertPopup';
import { SurveillanceWidget } from './components/surveillance/SurveillanceWidget';
import { AiCctvGrid } from './components/surveillance/AiCctvGrid';
import { apiService } from './services/apiClient';
import { pusherSosService } from './services/pusherService';
import { subscribeToSosAlerts } from './services/firebase';
import {
  SosAlert,
  PatrolUnit,
  CrimeRecord,
  User,
  MLZoneRiskResult,
  RecommendedPatrolRoute,
  MLPredictionParams,
  SosEmergencyType
} from './types';
import { ShieldAlert, AlertTriangle, X, Radio, ArrowRight, CheckCircle2, Navigation } from 'lucide-react';

export default function App() {
  // Authentication State
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      try {
        return !!localStorage.getItem('session_police_user');
      } catch {
        return false;
      }
    }
    return false;
  });

  // Navigation
  const [activeTab, setActiveTab] = useState<string>('map');

  // Application State
  const [sosAlerts, setSosAlerts] = useState<SosAlert[]>(apiService.getSosAlerts());
  const [patrolUnits, setPatrolUnits] = useState<PatrolUnit[]>(apiService.getPatrolUnits());
  const [crimeRecords, setCrimeRecords] = useState<CrimeRecord[]>(apiService.getCrimeRecords());
  const [riskPredictions, setRiskPredictions] = useState<MLZoneRiskResult[]>(apiService.getRiskPredictions());
  const [recommendedRoutes, setRecommendedRoutes] = useState<RecommendedPatrolRoute[]>(apiService.getRecommendedRoutes());
  const [currentUser, setCurrentUser] = useState<User>(apiService.getCurrentUser());

  // UI state
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [activeToastAlert, setActiveToastAlert] = useState<SosAlert | null>(null);
  const [activeEmergencyPopup, setActiveEmergencyPopup] = useState<SosAlert | null>(null);
  const [focusedMapSos, setFocusedMapSos] = useState<SosAlert | null>(null);
  const [resolvedArrivalAlert, setResolvedArrivalAlert] = useState<{
    sos: SosAlert;
    unit?: PatrolUnit;
    message: string;
  } | null>(null);

  const refreshUnitsState = (units?: PatrolUnit[]) => {
    const raw = units || apiService.getPatrolUnits();
    return raw.map(u => ({
      ...u,
      currentLocation: [u.currentLocation[0], u.currentLocation[1]] as [number, number],
      activeMission: u.activeMission ? { ...u.activeMission } : undefined
    }));
  };

  // Initialize and subscribe to real-time events
  useEffect(() => {
    // 1. Direct Pusher event listener on 'sos-channel' -> 'sos-alert'
    const unsubPusher = pusherSosService.onSosAlert((newAlert: SosAlert) => {
      console.log('🚨 [Dashboard] Directly handling incoming Pusher SOS alert:', newAlert);
      setActiveEmergencyPopup(newAlert);
      setActiveToastAlert(newAlert);
      setFocusedMapSos(newAlert);
      setSosAlerts(prev => {
        const filtered = prev.filter(s => s.id !== newAlert.id);
        return [newAlert, ...filtered];
      });
      setTimeout(() => setActiveToastAlert(null), 9000);
    });

    const unsubNewSos = apiService.on('new_sos_alert', (newAlert: SosAlert) => {
      setSosAlerts([...apiService.getSosAlerts()]);
      setPatrolUnits([...apiService.getPatrolUnits()]);
      setActiveToastAlert(newAlert);
      setActiveEmergencyPopup(newAlert);
      setFocusedMapSos(newAlert);
      setTimeout(() => setActiveToastAlert(null), 9000);
    });

    const unsubStatus = apiService.on('sos_status_changed', () => {
      setSosAlerts([...apiService.getSosAlerts()]);
      setPatrolUnits(refreshUnitsState());
    });

    const unsubPatrol = apiService.on('patrol_position_update', (units: any) => {
      setPatrolUnits(refreshUnitsState(units));
    });

    const unsubDispatch = apiService.on('unit_dispatched', () => {
      setSosAlerts([...apiService.getSosAlerts()]);
      setPatrolUnits(refreshUnitsState());
    });

    const unsubArrived = apiService.on('dispatch_arrived', (data: any) => {
      setSosAlerts([...apiService.getSosAlerts()]);
      setPatrolUnits(refreshUnitsState());
      setResolvedArrivalAlert(data);
    });

    return () => {
      unsubPusher();
      unsubNewSos();
      unsubStatus();
      unsubPatrol();
      unsubDispatch();
      unsubArrived();
    };
  }, []);

  // Subscribe to the shared Citizen SOS collection only for an authenticated officer.
  useEffect(() => {
    if (!isAuthenticated) return;

    return subscribeToSosAlerts(
      (alerts, latestNewAlert, isFirstLoad) => {
        setSosAlerts(alerts);
        if (!isFirstLoad && latestNewAlert) {
          setActiveToastAlert(latestNewAlert);
          setActiveEmergencyPopup(latestNewAlert);
          setTimeout(() => setActiveToastAlert(null), 9000);
        }
      },
      (error) => {
        console.error('Firestore SOS listener error:', error);
      }
    );
  }, [isAuthenticated]);

  // Auth Handlers
  const handleLoginSuccess = (user: User) => {
    apiService.setCurrentUser(user);
    setCurrentUser(user);
    setIsAuthenticated(true);
  };

  const handleLogout = () => {
    apiService.logoutUser();
    setIsAuthenticated(false);
  };

  // Handlers
  const handleToggleSound = () => {
    const nextState = apiService.toggleSound();
    setSoundEnabled(nextState);
  };

  const handleAcknowledgeSos = (id: string, notes: string) => {
    apiService.acknowledgeSos(id, notes);
    setSosAlerts([...apiService.getSosAlerts()]);
  };

  const handleDispatchUnit = (sosId: string, unitId: string) => {
    apiService.dispatchUnitToSos(sosId, unitId);
    setSosAlerts([...apiService.getSosAlerts()]);
    setPatrolUnits(refreshUnitsState());
  };

  const handleDismissSos = (id: string, reason?: string) => {
    apiService.dismissSos(id, reason);
    setSosAlerts([...apiService.getSosAlerts()]);
    setPatrolUnits([...apiService.getPatrolUnits()]);
  };

  const handleResolveSos = (id: string, summary: string) => {
    apiService.resolveSos(id, summary);
    setSosAlerts([...apiService.getSosAlerts()]);
    setPatrolUnits([...apiService.getPatrolUnits()]);
  };

  const handleApplyMlSimulation = (params: MLPredictionParams) => {
    const newPredictions = apiService.getRiskPredictions(params);
    setRiskPredictions(newPredictions);
    const newRoutes = apiService.getRecommendedRoutes(params);
    setRecommendedRoutes(newRoutes);
  };

  const handleDeployPatrolRoute = (unitId: string, summary: string) => {
    apiService.updatePatrolUnitStatus(unitId, 'ON_PATROL');
    setPatrolUnits([...apiService.getPatrolUnits()]);
  };

  // If not authenticated, render the Police login portal
  if (!isAuthenticated) {
    return (
      <>
        <AuthPage onLoginSuccess={handleLoginSuccess} />
        <FirestoreDiagnosticsOverlay />
      </>
    );
  }

  return (
    <div
      className="min-h-screen flex flex-col antialiased select-none"
      style={{ background: 'var(--cc-void)', color: 'var(--cc-text-hi)' }}
    >
      {/* Top Tactical Navigation Bar */}
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        activeSosList={sosAlerts}
        soundEnabled={soundEnabled}
        onToggleSound={handleToggleSound}
        currentUser={currentUser}
        onLogout={handleLogout}
      />
      <SurveillanceWidget
        patrolUnits={patrolUnits}
        onOpenSurveillanceTab={() => setActiveTab('surveillance')}
      />

      {/* Main View Screen Switcher
          NOTE: tactical-grid-bg ONLY applies the CSS background-image grid lines.
          The ::before overlay that was causing the dark vignette has been removed from index.css.
          The `relative` positioning is kept for any child elements that need it.
      */}
      <main
        className="flex-1 pl-[60px] relative tactical-grid-bg"
        style={{ background: 'var(--cc-base)' }}
      >
        {activeTab === 'map' && (
          <TacticalMap
            sosAlerts={sosAlerts}
            patrolUnits={patrolUnits}
            crimeRecords={crimeRecords}
            riskPredictions={riskPredictions}
            recommendedRoutes={recommendedRoutes}
            focusedSos={focusedMapSos}
            onSelectSos={sos => {
              setActiveTab('sos');
            }}
            onDispatchUnit={handleDispatchUnit}
          />
        )}

        {activeTab === 'surveillance' && (
          <div className="p-6 max-w-7xl mx-auto space-y-6">
            <AiCctvGrid
              patrolUnits={patrolUnits}
              onSelectCameraOnMap={(cam) => {
                setActiveTab('map');
              }}
              onTriggerSosPopup={(sos) => {
                setActiveEmergencyPopup(sos);
                setActiveToastAlert(null);
              }}
            />
          </div>
        )}

        {activeTab === 'sos' && (
          <SosDispatchCenter
            sosAlerts={sosAlerts}
            patrolUnits={patrolUnits}
            onAcknowledge={handleAcknowledgeSos}
            onDispatch={handleDispatchUnit}
            onDismiss={handleDismissSos}
            onResolve={handleResolveSos}
            onFocusMap={(sos) => {
              setFocusedMapSos(sos);
              setActiveTab('map');
            }}
          />
        )}

        {activeTab === 'ml' && (
          <MlRiskForecasting
            onApplySimulation={handleApplyMlSimulation}
            onNavigateToMap={() => setActiveTab('map')}
          />
        )}

        {activeTab === 'patrols' && (
          <PatrolRoutePlanner
            routes={recommendedRoutes}
            patrolUnits={patrolUnits}
            riskPredictions={riskPredictions}
            onApplySimulation={handleApplyMlSimulation}
            onDeployRoute={handleDeployPatrolRoute}
            onViewOnMap={() => setActiveTab('map')}
            onGoToPatrolRoute={(unitId) => {
              setActiveTab('map');
            }}
          />
        )}

        {activeTab === 'analytics' && (
          <CrimeAnalytics crimeRecords={crimeRecords} />
        )}

        {activeTab === 'architecture' && (
          <ArchitectureDocs />
        )}
      </main>

      {/* ══════════════════════════════════════════════════════
          HIGH-PRIORITY INCOMING SOS TOAST
          ══════════════════════════════════════════════════════ */}
      {activeToastAlert && (
        <div
          className="fixed bottom-5 right-5 z-50 max-w-[400px] w-full animate-in slide-in-from-bottom-5 animate-fade-up"
          style={{
            background: 'var(--cc-surface)',
            border: '1px solid var(--cc-alert)',
            borderRadius: '12px',
            boxShadow: 'var(--cc-alert-glow), var(--cc-shadow-xl)',
            padding: '14px 16px',
          }}
        >
          {/* Toast header row */}
          <div className="flex items-center justify-between mb-2.5">
            <div
              className="flex items-center gap-2 text-[10px] font-mono font-bold tracking-wider"
              style={{ color: 'var(--cc-alert)' }}
            >
              <span
                className="w-2 h-2 rounded-full animate-ping"
                style={{ background: 'var(--cc-alert)' }}
              />
              INCOMING SOS — {activeToastAlert.id}
            </div>
            <button
              onClick={() => setActiveToastAlert(null)}
              className="p-1 rounded-md transition-colors hover:opacity-70"
              style={{ color: 'var(--cc-text-lo)' }}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Caller info */}
          <div className="mb-2.5">
            <div
              className="font-bold text-sm flex items-center justify-between"
              style={{ color: 'var(--cc-text-hi)' }}
            >
              <span>{activeToastAlert.userName}</span>
              <span
                className="font-mono text-[11px]"
                style={{ color: 'var(--cc-text-mid)' }}
              >
                {activeToastAlert.userPhone}
              </span>
            </div>
            <div
              className="text-xs font-semibold mt-0.5"
              style={{ color: 'var(--cc-alert)' }}
            >
              {activeToastAlert.emergencyType.replace(/_/g, ' ')}
            </div>
            <div
              className="text-[11px] truncate mt-1"
              style={{ color: 'var(--cc-text-mid)' }}
            >
              📍 {activeToastAlert.address}
            </div>
          </div>

          {/* Actions row */}
          <div
            className="flex items-center justify-between pt-2.5"
            style={{ borderTop: '1px solid var(--cc-border)' }}
          >
            <span
              className="text-[10px] font-mono"
              style={{ color: 'var(--cc-ok)' }}
            >
              {activeToastAlert.assignedUnitName
                ? `Dispatched: ${activeToastAlert.assignedUnitName}`
                : 'Auto-assigning unit…'}
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  setFocusedMapSos(activeToastAlert);
                  setActiveToastAlert(null);
                  setActiveTab('map');
                }}
                className="cc-btn cc-btn-ghost"
                style={{ padding: '5px 10px', fontSize: '11px' }}
              >
                <Navigation className="w-3 h-3" />
                Track
              </button>
              <button
                id="toast-open-popup-btn"
                onClick={() => {
                  setActiveEmergencyPopup(activeToastAlert);
                  setActiveToastAlert(null);
                }}
                className="cc-btn cc-btn-danger"
                style={{ padding: '5px 10px', fontSize: '11px' }}
              >
                Inspect
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════
          EMERGENCY RESOLVED — Unit Arrived Modal
          ══════════════════════════════════════════════════════ */}
      {resolvedArrivalAlert && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-in fade-in"
          style={{ background: 'rgba(7, 8, 16, 0.82)', backdropFilter: 'blur(12px)' }}
        >
          <div
            className="max-w-lg w-full p-6 space-y-4 animate-fade-up"
            style={{
              background: 'var(--cc-surface)',
              border: '1px solid var(--cc-signal)',
              borderRadius: '14px',
              boxShadow: 'var(--cc-signal-glow), var(--cc-shadow-xl)',
            }}
          >
            {/* Header */}
            <div
              className="flex items-center justify-between pb-3"
              style={{ borderBottom: '1px solid var(--cc-border)' }}
            >
              <div className="flex items-center gap-3">
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center"
                  style={{
                    background: 'var(--cc-ok-12)',
                    border: '1px solid rgba(34, 211, 160, 0.35)',
                    color: 'var(--cc-ok)',
                  }}
                >
                  <CheckCircle2 className="w-5 h-5 animate-bounce" />
                </div>
                <div>
                  <h3
                    className="font-bold text-sm tracking-wide"
                    style={{ color: 'var(--cc-text-hi)' }}
                  >
                    Emergency Response Resolved
                  </h3>
                  <p
                    className="text-[10px] font-mono mt-0.5"
                    style={{ color: 'var(--cc-ok)' }}
                  >
                    Dial 112 Patrol Unit Arrived at Incident Site
                  </p>
                </div>
              </div>
              <button
                onClick={() => setResolvedArrivalAlert(null)}
                className="p-1.5 rounded-lg hover:opacity-70 transition-opacity"
                style={{ color: 'var(--cc-text-lo)' }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Message box */}
            <div
              className="p-4 rounded-xl text-xs font-mono leading-relaxed space-y-2"
              style={{
                background: 'var(--cc-inset)',
                border: '1px solid var(--cc-border)',
              }}
            >
              <div
                className="font-bold flex items-center gap-1.5 text-xs"
                style={{ color: 'var(--cc-ok)' }}
              >
                🚔 Incident Secured & Resolved:
              </div>
              <p style={{ color: 'var(--cc-text-hi)' }}>
                {resolvedArrivalAlert.message ||
                  `Patrol unit arrived at the emergency scene. Citizen secured and Dial 112 response completed.`}
              </p>
              {resolvedArrivalAlert.sos && (
                <div
                  className="pt-2 space-y-1 text-[11px]"
                  style={{
                    borderTop: '1px solid var(--cc-border)',
                    color: 'var(--cc-text-lo)',
                  }}
                >
                  <div>
                    Caller:{' '}
                    <strong style={{ color: 'var(--cc-text-hi)' }}>
                      {resolvedArrivalAlert.sos.userName}
                    </strong>{' '}
                    ({resolvedArrivalAlert.sos.userPhone})
                  </div>
                  <div>
                    Location:{' '}
                    <span style={{ color: 'var(--cc-text-mid)' }}>
                      {resolvedArrivalAlert.sos.address}
                    </span>
                  </div>
                  <div>
                    Attending Unit:{' '}
                    <strong style={{ color: '#38bdf8' }}>
                      {resolvedArrivalAlert.unit?.callSign ||
                        resolvedArrivalAlert.sos.assignedUnitName ||
                        'Central PCR'}
                    </strong>
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between pt-1">
              <span
                className="text-[11px]"
                style={{ color: 'var(--cc-text-lo)' }}
              >
                Status synchronized with Citizen App
              </span>
              <button
                onClick={() => setResolvedArrivalAlert(null)}
                className="cc-btn cc-btn-primary"
                style={{ fontSize: '11px' }}
              >
                Acknowledge & Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Automatic Emergency Alert Pop-Up */}
      {activeEmergencyPopup && (
        <EmergencyAlertPopup
          alert={activeEmergencyPopup}
          patrolUnits={patrolUnits}
          onClose={() => setActiveEmergencyPopup(null)}
          onDispatch={handleDispatchUnit}
          onDismiss={handleDismissSos}
          onFocusMap={(alert) => {
            setFocusedMapSos(alert);
            setActiveEmergencyPopup(null);
            setActiveTab('map');
          }}
          onAcknowledge={(sosId) => {
            handleAcknowledgeSos(sosId, 'Acknowledged via Emergency Pop-up');
            setActiveEmergencyPopup(null);
          }}
        />
      )}

      {/* Firestore Real-Time Connection & Permission Diagnostics Overlay */}
      <FirestoreDiagnosticsOverlay />
    </div>
  );
}
