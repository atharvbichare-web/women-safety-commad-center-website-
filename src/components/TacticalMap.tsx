import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { 
  SosAlert, 
  PatrolUnit, 
  CrimeRecord, 
  MLZoneRiskResult, 
  RecommendedPatrolRoute,
  MLPredictionParams
} from '../types';
import { NAGPUR_CENTER, NAGPUR_GEO_ZONES, NAGPUR_POLICE_STATIONS } from '../data/nagpurData';
import { NagpurRandomForestEngine } from '../services/mlRiskEngine';
import { apiService } from '../services/apiClient';
import { normalizeVehicleLocation, autoFitFleetBounds } from '../utils/vehicleLocation';
import { LiveAlertMediaCard } from './LiveAlertMediaCard';
import { 
  Layers, 
  Search, 
  Crosshair, 
  ShieldAlert,
  Car,
  X,
  MapPin,
  Send,
  Play,
  Pause,
  Clock,
  Navigation,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  Zap,
  Radio,
  Eye,
  Activity,
  Compass,
  Building2,
  FastForward
} from 'lucide-react';

interface TacticalMapProps {
  sosAlerts: SosAlert[];
  patrolUnits: PatrolUnit[];
  crimeRecords: CrimeRecord[];
  riskPredictions: MLZoneRiskResult[];
  recommendedRoutes: RecommendedPatrolRoute[];
  focusedSos?: SosAlert | null;
  onSelectSos: (sos: SosAlert) => void;
  onDispatchUnit: (sosId: string, unitId: string) => void;
}

type MapStyle = 'google-roadmap' | 'google-hybrid' | 'google-terrain' | 'google-light' | 'tactical-dark';

export const TacticalMap: React.FC<TacticalMapProps> = ({
  sosAlerts,
  patrolUnits,
  crimeRecords,
  riskPredictions,
  recommendedRoutes,
  focusedSos,
  onSelectSos,
  onDispatchUnit
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);

  // Layer groups refs
  const circlesLayerRef = useRef<L.LayerGroup | null>(null);
  const polygonsLayerRef = useRef<L.LayerGroup | null>(null);
  const sosLayerRef = useRef<L.LayerGroup | null>(null);
  const patrolLayerRef = useRef<L.LayerGroup | null>(null);
  const stationsLayerRef = useRef<L.LayerGroup | null>(null);
  const cctvLayerRef = useRef<L.LayerGroup | null>(null);
  const liveMissionRouteLayerRef = useRef<L.LayerGroup | null>(null);
  const markersRef = useRef<Record<string, L.Marker>>({});

  // Map Appearance & Layer Controls
  const [mapStyle, setMapStyle] = useState<MapStyle>('google-roadmap');
  const [showCircles, setShowCircles] = useState(true);
  const [showPolygons, setShowPolygons] = useState(false);
  const [showSos, setShowSos] = useState(true);
  const [showPatrols, setShowPatrols] = useState(true);
  const [showStations, setShowStations] = useState(true);
  const [showCctv, setShowCctv] = useState(true);
  const [cctvCamerasList, setCctvCamerasList] = useState<any[]>([]);
  const [showLayerMenu, setShowLayerMenu] = useState(false);
  const [showStyleMenu, setShowStyleMenu] = useState(false);
  const [fleetFilter, setFleetFilter] = useState<'ALL' | 'ON_PATROL' | 'DISPATCHED' | 'IDLE'>('ALL');

  // Selection & Search
  const [selectedZone, setSelectedZone] = useState<any | null>(null);
  const [selectedSos, setSelectedSos] = useState<SosAlert | null>(null);
  const [selectedUnit, setSelectedUnit] = useState<PatrolUnit | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [followingUnitId, setFollowingUnitId] = useState<string | null>(null);

  // Time & ML Simulation State
  const [simulatedHour, setSimulatedHour] = useState<number>(new Date().getHours());
  const [isPlayingSimulation, setIsPlayingSimulation] = useState<boolean>(false);
  const [simSpeed, setSimSpeed] = useState<number>(1);
  const [activePredictions, setActivePredictions] = useState<MLZoneRiskResult[]>(riskPredictions);

  // Live Mission Notifications on Map
  const [arrivalBanner, setArrivalBanner] = useState<{
    id: string;
    type: 'SOS_ARRIVED' | 'PATROL_DONE';
    title: string;
    description: string;
    unitCallSign: string;
  } | null>(null);

  // --- Tile Layer URLs (Google Maps & Styled Alternatives) ---
  const getTileUrl = (style: MapStyle) => {
    switch (style) {
      case 'google-roadmap':
        // Google Maps Standard Roadmap style
        return 'https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}';
      case 'google-hybrid':
        // Google Maps Satellite Imagery with Road & City Labels
        return 'https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}';
      case 'google-terrain':
        // Google Maps Topographical Terrain
        return 'https://mt1.google.com/vt/lyrs=p&x={x}&y={y}&z={z}';
      case 'google-light':
        // Clean Positron / OSM Light styling
        return 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png';
      case 'tactical-dark':
      default:
        // Carto Dark Tactical
        return 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png';
    }
  };

  // 1. Initialize Leaflet Map
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: NAGPUR_CENTER,
      zoom: 13,
      zoomControl: false,
      attributionControl: false
    });

    const tileLayer = L.tileLayer(getTileUrl(mapStyle), {
      maxZoom: 20,
      subdomains: ['mt0', 'mt1', 'mt2', 'mt3']
    }).addTo(map);

    tileLayerRef.current = tileLayer;

    // Zoom control at bottom right
    L.control.zoom({ position: 'bottomright' }).addTo(map);

    // Initialize Layer Groups in proper z-index order
    polygonsLayerRef.current = L.layerGroup().addTo(map);
    circlesLayerRef.current = L.layerGroup().addTo(map);
    cctvLayerRef.current = L.layerGroup().addTo(map);
    liveMissionRouteLayerRef.current = L.layerGroup().addTo(map);
    stationsLayerRef.current = L.layerGroup().addTo(map);
    patrolLayerRef.current = L.layerGroup().addTo(map);
    sosLayerRef.current = L.layerGroup().addTo(map);

    mapInstanceRef.current = map;

    // Trigger map layout container recalculation
    setTimeout(() => {
      map.invalidateSize();
    }, 150);

    return () => {
      map.remove();
      mapInstanceRef.current = null;
    };
  }, []);

  // Switch Tile Style dynamically
  useEffect(() => {
    if (!mapInstanceRef.current || !tileLayerRef.current) return;
    tileLayerRef.current.setUrl(getTileUrl(mapStyle));
  }, [mapStyle]);

  // Listen to Global Arrival & Completion Events
  useEffect(() => {
    const unsubArrival = apiService.on('dispatch_arrived', (data: any) => {
      setArrivalBanner({
        id: `arr-${Date.now()}`,
        type: 'SOS_ARRIVED',
        title: 'Emergency Dial 112 Secured',
        description: `Patrol unit ${data.unit?.callSign || 'Interceptor'} reached the scene. Emergency process terminated.`,
        unitCallSign: data.unit?.callSign || 'PATROL'
      });
      setTimeout(() => setArrivalBanner(null), 9000);
    });

    const unsubPatrolDone = apiService.on('patrol_completed', (data: any) => {
      setArrivalBanner({
        id: `done-${Date.now()}`,
        type: 'PATROL_DONE',
        title: 'Patrol Circuit Completed',
        description: `Sector patrol completed for ${data.unit?.callSign || 'Patrol Unit'}. All priority waypoints covered.`,
        unitCallSign: data.unit?.callSign || 'PATROL'
      });
      setTimeout(() => setArrivalBanner(null), 8000);
    });

    return () => {
      unsubArrival();
      unsubPatrolDone();
    };
  }, []);

  // Popup Action Button Event Handlers (Track Vehicle & Contact Driver)
  useEffect(() => {
    const handleTrackVehicle = (e: Event) => {
      const customEvt = e as CustomEvent<string>;
      const unitId = customEvt.detail;
      const targetUnit = patrolUnits.find(u => u.id === unitId);
      if (targetUnit && mapInstanceRef.current) {
        const { lat, lng, isValid } = normalizeVehicleLocation(targetUnit);
        if (isValid) {
          // Lock camera follow AND jump to unit
          setFollowingUnitId(unitId);
          mapInstanceRef.current.setView([lat, lng], 17, { animate: true });
          setSelectedUnit(targetUnit);
        }
      }
    };

    const handleContactDriver = (e: Event) => {
      const customEvt = e as CustomEvent<string>;
      const contact = customEvt.detail;
      alert(`📞 Dialing Officer Contact: ${contact}\nConnecting to Police Command Center VoIP Intercom...`);
    };

    window.addEventListener('track_vehicle', handleTrackVehicle);
    window.addEventListener('contact_driver', handleContactDriver);

    return () => {
      window.removeEventListener('track_vehicle', handleTrackVehicle);
      window.removeEventListener('contact_driver', handleContactDriver);
    };
  }, [patrolUnits]);

  // 2. ML Prediction Recalculation on Time Scrubber Change
  useEffect(() => {
    const predictions = NagpurRandomForestEngine.predictAllZones({
      hourOfDay: simulatedHour,
      dayOfWeek: new Date().getDay()
    });
    setActivePredictions(predictions);
  }, [simulatedHour]);

  // 24-Hour Time Simulation Timer
  useEffect(() => {
    if (!isPlayingSimulation) return;

    const interval = setInterval(() => {
      setSimulatedHour(prev => (prev + 1) % 24);
    }, 2200 / simSpeed);

    return () => clearInterval(interval);
  }, [isPlayingSimulation, simSpeed]);

  // 3. Camera Follow Mode — setView (instant) avoids pan-animation fighting the 300ms update tick
  useEffect(() => {
    if (!followingUnitId || !mapInstanceRef.current) return;
    const unit = patrolUnits.find(u => u.id === followingUnitId);
    if (unit) {
      const { lat, lng, isValid } = normalizeVehicleLocation(unit);
      if (isValid) {
        mapInstanceRef.current.setView([lat, lng], mapInstanceRef.current.getZoom(), { animate: false });
      }
    }
  }, [patrolUnits, followingUnitId]);

  // 3b. Fly to and focus on targeted SOS Alert
  useEffect(() => {
    if (!focusedSos || !mapInstanceRef.current) return;
    setSelectedSos(focusedSos);
    mapInstanceRef.current.flyTo(focusedSos.coordinates, 16, { animate: true, duration: 1.0 });
  }, [focusedSos]);

  // 4. Render Circles (Area Coverage & Dynamic ML Risk Radii)
  useEffect(() => {
    if (!mapInstanceRef.current || !circlesLayerRef.current) return;
    circlesLayerRef.current.clearLayers();

    if (!showCircles) return;

    NAGPUR_GEO_ZONES.forEach(zone => {
      const prediction = activePredictions.find(p => p.zoneId === zone.id);
      const riskLevel = prediction?.riskLevel || zone.currentRiskLevel;
      const riskScore = prediction?.riskScore ?? zone.currentRiskScore;
      const radiusMeters = prediction?.coverageRadiusMeters || 1200;
      const areaSqKm = prediction?.areaSqKm || zone.areaSqKm || 3.8;
      const threatDensity = prediction?.threatDensity || (riskScore * zone.crimeDensityPerSqKm).toFixed(1);
      const colors = NagpurRandomForestEngine.getRiskColor(riskLevel);

      // Render Area Circle
      const circle = L.circle(zone.center, {
        radius: radiusMeters,
        color: colors.strokeColor,
        weight: riskLevel === 'CRITICAL' ? 2.5 : 1.8,
        opacity: 0.85,
        fillColor: colors.fillColor,
        fillOpacity: riskLevel === 'CRITICAL' ? 0.28 : riskLevel === 'HIGH' ? 0.22 : 0.16,
        dashArray: riskLevel === 'CRITICAL' ? '4, 4' : undefined
      });

      // Area Center Marker Badge with Risk Score
      const centerBadgeHtml = `
        <div class="flex items-center justify-center transform -translate-x-1/2 -translate-y-1/2 cursor-pointer">
          <div class="px-2 py-0.5 rounded-full text-[10px] font-bold font-mono text-white shadow-md flex items-center gap-1 border border-white/60" style="background-color: ${colors.fillColor};">
            <span>${zone.name.split(' ')[0]}</span>
            <span class="bg-black/40 px-1 rounded text-[9px]">${Math.round(riskScore * 100)}%</span>
          </div>
        </div>
      `;

      const badgeIcon = L.divIcon({
        className: 'zone-center-badge',
        html: centerBadgeHtml,
        iconSize: [0, 0]
      });

      const centerMarker = L.marker(zone.center, { icon: badgeIcon });

      const handleClick = () => {
        setSelectedZone({
          ...zone,
          prediction,
          colors,
          calculatedRadius: radiusMeters,
          calculatedArea: areaSqKm,
          threatDensity
        });
      };

      circle.on('click', handleClick);
      centerMarker.on('click', handleClick);

      circle.bindTooltip(`
        <div class="text-xs p-1 font-sans">
          <div class="font-bold text-slate-900">${zone.name} (${zone.code})</div>
          <div class="text-[11px] text-slate-600 mt-0.5">
            <b>Area:</b> ${areaSqKm} km² &nbsp;•&nbsp; <b>Radius:</b> ${radiusMeters}m
          </div>
          <div class="text-[11px] text-slate-700">
            <b>ML Risk:</b> <span class="font-semibold" style="color: ${colors.strokeColor}">${riskLevel} (${(riskScore * 100).toFixed(0)}%)</span>
          </div>
          <div class="text-[10px] text-slate-500 mt-1">Threat Density: ${threatDensity}/km² • ${zone.activePatrols} Patrols Active</div>
        </div>
      `, {
        sticky: true,
        className: 'google-style-tooltip'
      });

      circlesLayerRef.current?.addLayer(circle);
      circlesLayerRef.current?.addLayer(centerMarker);
    });
  }, [showCircles, activePredictions]);

  // 5. Render Polygons (Administrative Boundaries)
  useEffect(() => {
    if (!mapInstanceRef.current || !polygonsLayerRef.current) return;
    polygonsLayerRef.current.clearLayers();

    if (!showPolygons) return;

    NAGPUR_GEO_ZONES.forEach(zone => {
      const prediction = activePredictions.find(p => p.zoneId === zone.id);
      const riskLevel = prediction?.riskLevel || zone.currentRiskLevel;
      const colors = NagpurRandomForestEngine.getRiskColor(riskLevel);

      const polygon = L.polygon(zone.polygon, {
        color: colors.strokeColor,
        weight: 1.5,
        opacity: 0.6,
        fillColor: colors.fillColor,
        fillOpacity: 0.12,
        dashArray: '3, 4'
      });

      polygon.on('click', () => {
        setSelectedZone({
          ...zone,
          prediction,
          colors
        });
      });

      polygonsLayerRef.current?.addLayer(polygon);
    });
  }, [showPolygons, activePredictions]);

  // 6. Render Google-Style Location Markers for SOS Alerts
  useEffect(() => {
    if (!mapInstanceRef.current || !sosLayerRef.current) return;
    sosLayerRef.current.clearLayers();

    if (!showSos) return;

    sosAlerts.forEach(sos => {
      if (sos.status === 'RESOLVED' || sos.status === 'DISMISSED') return;

      const rawLat = sos.coordinates?.[0] ?? (sos as any).latitude;
      const rawLng = sos.coordinates?.[1] ?? (sos as any).longitude;

      // DO NOT render fallback center SOS marker - only render real live location coordinates
      if (rawLat === undefined || rawLng === undefined || rawLat === null || rawLng === null) return;
      const lat = Number(rawLat);
      const lng = Number(rawLng);

      if (isNaN(lat) || isNaN(lng) || (lat === 0 && lng === 0)) return;
      // Skip dummy default city center coordinates if not explicitly user-provided
      if (Math.abs(lat - 21.1458) < 0.0001 && Math.abs(lng - 79.0882) < 0.0001 && !sos.address?.includes('Zero Mile')) return;

      const coords: [number, number] = [lat, lng];

      const isDispatched = sos.status === 'DISPATCHED';
      const isEmergency = sos.status === 'ACTIVE';

      // High-Contrast Red SOS Teardrop Pin with Radar Pulse
      const pinColor = isEmergency ? '#ef4444' : '#f59e0b';
      const sosHtml = `
        <div class="relative flex flex-col items-center justify-center cursor-pointer group">
          <!-- Animated Radar Pulse Rings -->
          <div class="absolute -inset-4 rounded-full ${isEmergency ? 'bg-red-500/40 animate-ping' : 'bg-amber-500/30'}"></div>
          <div class="absolute -inset-2 rounded-full ${isEmergency ? 'bg-red-600/60 animate-pulse' : 'bg-amber-500/40'}"></div>
          
          <!-- Google-Style Teardrop Pin -->
          <div class="relative w-10 h-12 flex items-center justify-center drop-shadow-[0_4px_12px_rgba(239,68,68,0.8)] transition-transform duration-300 group-hover:scale-125">
            <svg viewBox="0 0 24 32" class="w-10 h-12 fill-current" style="color: ${pinColor}">
              <path d="M12 0C5.373 0 0 5.373 0 12c0 9 12 20 12 20s12-11 12-20c0-6.627-5.373-12-12-12zm0 17c-2.761 0-5-2.239-5-5s2.239-5 5-5 5 2.239 5 5-2.239 5-5 5z"/>
            </svg>
            <span class="absolute top-2.5 text-[10px] font-black text-white tracking-widest font-mono">SOS</span>
          </div>

          <!-- Citizen Name & Status Chip Tag -->
          <div class="mt-1 px-2.5 py-1 rounded-lg bg-slate-950/95 border-2 ${isEmergency ? 'border-red-500' : 'border-amber-500'} shadow-2xl text-[10px] font-mono font-bold text-white flex items-center gap-1.5 whitespace-nowrap">
            <span class="w-2 h-2 rounded-full ${isEmergency ? 'bg-red-500 animate-ping' : 'bg-amber-400'}"></span>
            <span class="text-amber-300 font-bold">${sos.userName || 'Citizen'}</span>
            <span class="text-slate-300">(${isDispatched ? `EN ROUTE: ${sos.assignedUnitName?.split(' ')[0]}` : sos.emergencyType.replace(/_/g, ' ')})</span>
          </div>
        </div>
      `;

      const customIcon = L.divIcon({
        className: 'google-sos-marker',
        html: sosHtml,
        iconSize: [40, 56],
        iconAnchor: [20, 46]
      });

      const marker = L.marker(coords, { icon: customIcon });

      marker.on('click', () => {
        setSelectedSos(sos);
        onSelectSos(sos);
      });

      marker.bindTooltip(`
        <div class="text-xs p-1 font-sans">
          <div class="font-bold text-red-600 flex items-center gap-1">
            🚨 ${sos.emergencyType.replace(/_/g, ' ')}
          </div>
          <div class="text-slate-800 mt-0.5 font-medium">${sos.userName} (${sos.userPhone})</div>
          <div class="text-slate-500 text-[11px]">${sos.address}</div>
          <div class="text-slate-700 font-mono text-[10px] mt-1 font-semibold">
            Status: ${sos.status} • ETA: ~${sos.etaMinutes || 3} mins
          </div>
        </div>
      `, {
        direction: 'top',
        offset: [0, -36],
        className: 'google-style-tooltip'
      });

      sosLayerRef.current?.addLayer(marker);
    });
  }, [showSos, sosAlerts, onSelectSos]);

  // 7. Render Police Stations Location Markers
  useEffect(() => {
    if (!mapInstanceRef.current || !stationsLayerRef.current) return;
    stationsLayerRef.current.clearLayers();

    if (!showStations) return;

    NAGPUR_POLICE_STATIONS.forEach(station => {
      const stationHtml = `
        <div class="flex items-center justify-center cursor-pointer group">
          <div class="w-6 h-6 rounded-md bg-blue-600 border border-white shadow-md flex items-center justify-center text-white hover:scale-110 transition-transform">
            <svg class="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
              <path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4zm0 10.99h7c-.53 4.12-3.28 7.79-7 8.94V12H5V6.3l7-3.11v8.8z"/>
            </svg>
          </div>
        </div>
      `;

      const customIcon = L.divIcon({
        className: 'police-station-marker',
        html: stationHtml,
        iconSize: [24, 24],
        iconAnchor: [12, 12]
      });

      const marker = L.marker(station.coords as [number, number], { icon: customIcon });

      marker.bindTooltip(`
        <div class="text-xs p-1">
          <div class="font-bold text-blue-700">👮 ${station.name}</div>
          <div class="text-slate-600 text-[11px]">Nagpur City Police Jurisdiction</div>
          <div class="text-slate-500 text-[10px] mt-0.5">Control: ${station.phone}</div>
        </div>
      `, { direction: 'top', offset: [0, -10], className: 'google-style-tooltip' });

      stationsLayerRef.current?.addLayer(marker);
    });
  }, [showStations]);

  // 7b. Fetch & Render AI CCTV Surveillance Camera Pins
  useEffect(() => {
    let active = true;
    fetch('/api/cameras')
      .then(res => res.json())
      .then(data => {
        if (active && Array.isArray(data)) {
          setCctvCamerasList(data);
        }
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!mapInstanceRef.current || !cctvLayerRef.current) return;
    cctvLayerRef.current.clearLayers();

    if (!showCctv || !cctvCamerasList.length) return;

    cctvCamerasList.forEach(cam => {
      const isHighRisk = cam.currentRiskLevel === 'RED' || cam.currentRiskLevel === 'ORANGE';
      const riskScore = cam.currentRiskScore || 12;

      const cctvHtml = `
        <div class="flex items-center justify-center cursor-pointer group">
          <div class="relative flex items-center justify-center">
            ${isHighRisk ? '<span class="absolute w-8 h-8 rounded-full bg-red-500/40 animate-ping"></span>' : ''}
            <div class="w-6 h-6 rounded-lg ${isHighRisk ? 'bg-red-600 border-red-300' : 'bg-slate-900 border-cyan-400'} border-2 shadow-lg flex items-center justify-center text-white transition-transform hover:scale-125">
              <svg class="w-3 h-3 ${isHighRisk ? 'text-white' : 'text-cyan-300'}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/>
                <circle cx="12" cy="13" r="3"/>
              </svg>
            </div>
          </div>
        </div>
      `;

      const customIcon = L.divIcon({
        className: 'cctv-camera-marker',
        html: cctvHtml,
        iconSize: [24, 24],
        iconAnchor: [12, 12]
      });

      const marker = L.marker([cam.latitude, cam.longitude], { icon: customIcon });

      marker.bindTooltip(`
        <div class="text-xs p-1 font-sans">
          <div class="font-bold ${isHighRisk ? 'text-red-500' : 'text-cyan-400'} flex items-center gap-1">
            📹 ${cam.label} (${cam.id})
          </div>
          <div class="text-slate-300 text-[11px] font-mono mt-0.5">
            Zone: ${cam.zoneId} · FPS: ${cam.fps || 15}
          </div>
          <div class="text-slate-400 text-[10px] mt-0.5">
            Risk: <b class="${isHighRisk ? 'text-red-400' : 'text-emerald-400'}">${riskScore}/100</b> (${cam.currentRiskLevel || 'GREEN'})
          </div>
        </div>
      `, { direction: 'top', offset: [0, -12], className: 'google-style-tooltip' });

      cctvLayerRef.current?.addLayer(marker);
    });
  }, [showCctv, cctvCamerasList]);

  // 8. Render Patrol Fleet & Live Vehicle Navigation
  useEffect(() => {
    if (!mapInstanceRef.current || !patrolLayerRef.current || !liveMissionRouteLayerRef.current) return;
    // ⚠️ DO NOT clearLayers on patrolLayerRef — that removes all markers from the DOM
    // and leaves markersRef holding stale detached references. Only clear the route polylines.
    liveMissionRouteLayerRef.current.clearLayers();

    const validVehicleCount = patrolUnits.filter(u => normalizeVehicleLocation(u).isValid).length;
    console.log("VEHICLE DATA:", patrolUnits);
    console.log(`🚗 [FleetMap] Vehicle count: ${patrolUnits.length} | Locations available: ${validVehicleCount}`);

    patrolUnits.forEach(vehicle => {
      const loc = normalizeVehicleLocation(vehicle);
      console.log("Vehicle:", {
        id: vehicle.id,
        latitude: loc.lat,
        longitude: loc.lng,
        location: vehicle.currentLocation || vehicle.location
      });
    });

    const activeUnitIds = new Set<string>();

    const filteredUnits = patrolUnits.filter(unit => {
      if (fleetFilter === 'ALL') return true;
      if (fleetFilter === 'ON_PATROL') return unit.status === 'ON_PATROL';
      if (fleetFilter === 'DISPATCHED') return unit.status === 'DISPATCHED';
      if (fleetFilter === 'IDLE') return unit.status === 'IDLE';
      return true;
    });

    filteredUnits.forEach(unit => {
      // 1. Normalize and validate vehicle coordinates from any source schema
      const { lat, lng, isValid } = normalizeVehicleLocation(unit);
      if (!isValid) return;

      activeUnitIds.add(unit.id);
      const coords: [number, number] = [lat, lng];

      const isDispatched = unit.status === 'DISPATCHED';
      const isPatrolling = unit.status === 'ON_PATROL';
      const isFollowed = followingUnitId === unit.id;
      const heading = unit.heading || 0;

      // ── Google Maps–style Route Line + Origin/Destination Markers ──────────
      if (unit.activeMission && unit.activeMission.pathPoints.length > 0) {
        const mission = unit.activeMission;
        const allPoints = mission.pathPoints;
        const currentIdx = mission.currentWaypointIndex;
        const remainingPath = allPoints.slice(currentIdx);
        const destination = allPoints[allPoints.length - 1];

        if (remainingPath.length > 1) {
          // Layer 1 — white border/outline (gives the Google Maps raised-road look)
          liveMissionRouteLayerRef.current?.addLayer(L.polyline(remainingPath, {
            color: '#ffffff',
            weight: 13,
            opacity: 0.95,
            lineCap: 'round',
            lineJoin: 'round'
          }));
          // Layer 2 — vivid Google Maps blue fill
          liveMissionRouteLayerRef.current?.addLayer(L.polyline(remainingPath, {
            color: isDispatched ? '#1a73e8' : '#4285F4',
            weight: 9,
            opacity: 1.0,
            lineCap: 'round',
            lineJoin: 'round'
          }));
        }

        // ── Origin dot (blue circle, white ring — Google Maps style) ──
        const originDot = L.circleMarker(allPoints[currentIdx] || allPoints[0], {
          radius: 9,
          fillColor: '#4285F4',
          color: '#ffffff',
          weight: 3,
          fillOpacity: 1,
          interactive: false
        });
        liveMissionRouteLayerRef.current?.addLayer(originDot);

        // ── Destination — red Google Maps teardrop pin + ETA info card ──
        if (destination) {
          const etaMins = Math.max(0, Math.round((mission.remainingSeconds ?? 0) / 60));
          const distKm = (mission.remainingDistanceKm ?? 0).toFixed(1);

          const destIcon = L.divIcon({
            className: '',
            iconSize: [200, 90],
            iconAnchor: [22, 80],
            html: `
              <div style="position:relative; display:flex; flex-direction:column; align-items:flex-start; pointer-events:none;">
                <!-- ETA info card (top-left, like Google Maps) -->
                <div style="
                  background:#fff;
                  border-radius:8px;
                  box-shadow:0 2px 12px rgba(0,0,0,0.28);
                  padding:7px 11px;
                  margin-bottom:6px;
                  min-width:130px;
                  font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;
                  border:1px solid rgba(0,0,0,0.1);
                  position:relative;
                ">
                  <div style="font-size:15px;font-weight:700;color:#202124;line-height:1.2;">🚔 ${etaMins} min</div>
                  <div style="font-size:11px;color:#5f6368;margin-top:1px;">${distKm} km · ${unit.callSign.split(' ')[0]}</div>
                  <!-- Speech bubble arrow -->
                  <div style="position:absolute;bottom:-7px;left:16px;width:0;height:0;border-left:7px solid transparent;border-right:7px solid transparent;border-top:7px solid #fff;filter:drop-shadow(0 1px 1px rgba(0,0,0,0.15));"></div>
                </div>
                <!-- Red Google Maps teardrop pin -->
                <svg width="44" height="56" viewBox="0 0 44 56" fill="none" xmlns="http://www.w3.org/2000/svg" style="margin-left:0px;">
                  <path d="M22 2C12.06 2 4 10.06 4 20C4 32 22 54 22 54C22 54 40 32 40 20C40 10.06 31.94 2 22 2Z"
                    fill="#EA4335" stroke="#C5221F" stroke-width="1.5"/>
                  <circle cx="22" cy="20" r="8" fill="white"/>
                </svg>
              </div>
            `
          });
          const destMarker = L.marker(destination, { icon: destIcon, interactive: false, zIndexOffset: 500 });
          liveMissionRouteLayerRef.current?.addLayer(destMarker);
        }
      }


      // 2. Exact Animated 2D Top-Down Car Silhouette (matching user reference image)
      let carBodyColor = '#ef4444'; // Red sedan body as seen in reference image
      let carRoofColor = '#991b1b';

      if (unit.callSign.includes('DAMINI')) {
        carBodyColor = '#ffffff'; // White Women Safety Interceptor
        carRoofColor = '#9f1239';
      } else if (unit.callSign.includes('GARUDA')) {
        carBodyColor = '#facc15'; // Yellow PCR Taxi/Sedan
        carRoofColor = '#0f172a';
      } else if (unit.callSign.includes('VAJRA')) {
        carBodyColor = '#1e293b'; // Stealth Matte Black
        carRoofColor = '#020617';
      } else if (unit.callSign.includes('INTERCEPTOR')) {
        carBodyColor = '#0284c7'; // Police Blue Interceptor
        carRoofColor = '#0369a1';
      } else if (isDispatched) {
        carBodyColor = '#dc2626'; // Dispatched Red Interceptor
        carRoofColor = '#7f1d1d';
      }

      const vehicleHtml = `
        <div class="relative flex flex-col items-center justify-center cursor-pointer group select-none">
          ${isFollowed ? '<div class="absolute -inset-4 rounded-full border-2 border-cyan-400 animate-spin"></div>' : ''}
          ${isDispatched ? '<div class="absolute -inset-5 rounded-full bg-red-600/30 animate-ping"></div>' : ''}

          <!-- Animated Top-Down Police Sedan / Interceptor Body -->
          <div class="relative transition-transform duration-500 ease-out animate-car-shadow" style="transform: rotate(${heading}deg);">

            <!-- Headlight Beam Cones (small, glowing forward) -->
            <div class="absolute -top-4 left-1/2 -translate-x-1/2 w-7 h-4 opacity-80 pointer-events-none animate-headlight-beam">
              <svg width="28" height="16" viewBox="0 0 28 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                <polygon points="9,16 0,0 12,0" fill="url(#leftHLG)" opacity="0.75"/>
                <polygon points="19,16 16,0 28,0" fill="url(#rightHLG)" opacity="0.75"/>
                <defs>
                  <linearGradient id="leftHLG" x1="9" y1="16" x2="6" y2="0" gradientUnits="userSpaceOnUse">
                    <stop stop-color="#fef08a" stop-opacity="0.9"/>
                    <stop offset="1" stop-color="#fef08a" stop-opacity="0"/>
                  </linearGradient>
                  <linearGradient id="rightHLG" x1="19" y1="16" x2="22" y2="0" gradientUnits="userSpaceOnUse">
                    <stop stop-color="#fef08a" stop-opacity="0.9"/>
                    <stop offset="1" stop-color="#fef08a" stop-opacity="0"/>
                  </linearGradient>
                </defs>
              </svg>
            </div>

            <!-- 2D Top-Down Car SVG Body (compact) -->
            <div class="relative drop-shadow-[0_3px_6px_rgba(0,0,0,0.8)]">
              <svg width="18" height="34" viewBox="0 0 32 60" fill="none" xmlns="http://www.w3.org/2000/svg">
                <!-- Tire Treads -->
                <rect x="1.5" y="10" width="3" height="10" rx="1.5" fill="#090d16"/>
                <rect x="27.5" y="10" width="3" height="10" rx="1.5" fill="#090d16"/>
                <rect x="1.5" y="40" width="3" height="10" rx="1.5" fill="#090d16"/>
                <rect x="27.5" y="40" width="3" height="10" rx="1.5" fill="#090d16"/>

                <!-- Side Mirrors -->
                <path d="M1 18C1 16 3 16 4 17V21C3 22 1 22 1 20V18Z" fill="#1e293b"/>
                <path d="M31 18C31 16 29 16 28 17V21C29 22 31 22 31 20V18Z" fill="#1e293b"/>

                <!-- Car Body Shell -->
                <path d="M5 16C5 9 10 3 16 3C22 3 27 9 27 16V46C27 52 22 57 16 57C10 57 5 52 5 46V16Z" fill="${carBodyColor}" stroke="#0f172a" stroke-width="2"/>

                <!-- Hood Crease -->
                <path d="M9 10C12 7 20 7 23 10" stroke="#000000" stroke-opacity="0.2" stroke-width="1.5" fill="none"/>
                <path d="M10 49C13 52 19 52 22 49" stroke="#000000" stroke-opacity="0.25" stroke-width="1.5" fill="none"/>

                <!-- Front Windshield -->
                <path d="M8 18C8 14 11 12 16 12C21 12 24 14 24 18V22H8V18Z" fill="#090d16" stroke="#1e293b" stroke-width="1"/>
                <path d="M10 15C13 14 19 14 22 15" stroke="#38bdf8" stroke-opacity="0.6" stroke-width="1.2" fill="none"/>

                <!-- Rear Windshield -->
                <path d="M9 42C9 39 12 37 16 37C20 37 23 39 23 42V45H9V42Z" fill="#090d16" stroke="#1e293b" stroke-width="1"/>

                <!-- Roof Panel -->
                <rect x="9.5" y="23" width="13" height="13" rx="2.5" fill="${carRoofColor}" stroke="#020617" stroke-width="1.2"/>

                <!-- Front Headlights -->
                <rect x="5.5" y="4" width="4.5" height="2.5" rx="1" fill="#fef08a" stroke="#ca8a04" stroke-width="0.5"/>
                <rect x="22" y="4" width="4.5" height="2.5" rx="1" fill="#fef08a" stroke="#ca8a04" stroke-width="0.5"/>

                <!-- Tail Lights -->
                <rect x="5.5" y="54" width="4.5" height="2.5" rx="1" fill="#ef4444" stroke="#991b1b" stroke-width="0.5"/>
                <rect x="22" y="54" width="4.5" height="2.5" rx="1" fill="#ef4444" stroke="#991b1b" stroke-width="0.5"/>

                <!-- Police Siren Strobe Bar -->
                <g transform="translate(10, 27)">
                  <rect x="0" y="0" width="5.5" height="3" rx="1" class="animate-siren-red" fill="#ef4444"/>
                  <rect x="6.5" y="0" width="5.5" height="3" rx="1" class="animate-siren-blue" fill="#38bdf8"/>
                </g>
              </svg>
            </div>
          </div>

          <!-- Callsign Badge (always upright — no rotation) -->
          <div style="transform: none; margin-top: 2px; padding: 1px 5px; border-radius: 5px; background: rgba(2,6,23,0.92); border: 1px solid rgba(100,116,139,0.6); font-size: 8px; font-family: monospace; font-weight: 700; color: #fff; white-space: nowrap; display: flex; align-items: center; gap: 3px; box-shadow: 0 2px 8px rgba(0,0,0,0.7);">
            <span style="width: 5px; height: 5px; border-radius: 50%; background: ${isDispatched ? '#ef4444' : '#34d399'}; display: inline-block;"></span>
            <span style="color: #67e8f9;">${unit.callSign.split(' ')[0]}</span>
            <span style="color: #94a3b8;">${unit.speedKmph}km/h</span>
          </div>
        </div>
      `;

      const customIcon = L.divIcon({
        className: 'google-vehicle-marker animated-car-marker',
        html: vehicleHtml,
        iconSize: [28, 48],
        iconAnchor: [14, 24]
      });

      // 3. Rich Vehicle Info Window Popup HTML
      const statusBadge = isDispatched 
        ? '<span style="background:#fee2e2; color:#dc2626; padding:2px 6px; border-radius:4px; font-size:10px; font-weight:bold;">🔴 DISPATCHED</span>' 
        : isPatrolling 
        ? '<span style="background:#e0f2fe; color:#0284c7; padding:2px 6px; border-radius:4px; font-size:10px; font-weight:bold;">🟢 ON PATROL</span>' 
        : '<span style="background:#ecfdf5; color:#059669; padding:2px 6px; border-radius:4px; font-size:10px; font-weight:bold;">🟡 AVAILABLE</span>';

      const popupHtml = `
        <div style="font-family: system-ui, -apple-system, sans-serif; padding: 4px; width: 230px; color: #0f172a;">
          <div style="font-size: 13px; font-weight: 800; color: #0f172a; display: flex; align-items: center; justify-content: space-between; margin-bottom: 2px;">
            <span>🚔 ${unit.vehicleNumber || 'MH-31-EA-1101'}</span>
            ${statusBadge}
          </div>
          <div style="font-size: 11px; font-weight: 700; color: #0284c7; font-family: monospace;">
            ID: ${unit.id} • ${unit.callSign.split(' ')[0]}
          </div>
          <hr style="margin: 6px 0; border: 0; border-top: 1px solid #cbd5e1;" />
          <div style="font-size: 11px; color: #334155; line-height: 1.5;">
            <div><b>Type:</b> ${unit.vehicleType || 'Police Patrol'}</div>
            <div><b>Officer In-Charge:</b> ${unit.officerInCharge || 'Police Sub-Inspector'}</div>
            <div><b>Station:</b> ${unit.station || 'Sitabuldi Police Station'}</div>
            <div><b>Speed:</b> ${unit.speedKmph || 0} km/h • <b>Fuel:</b> ${unit.currentFuelPercent || 85}%</div>
            <div><b>Last Updated:</b> ${new Date(unit.lastUpdated || Date.now()).toLocaleTimeString()}</div>
          </div>
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 4px; margin-top: 8px;">
            <button onclick="window.dispatchEvent(new CustomEvent('track_vehicle', { detail: '${unit.id}' }))" style="background:#0284c7; color:white; border:none; padding:5px; border-radius:6px; font-size:10px; font-weight:bold; cursor:pointer;">
              📍 Track Vehicle
            </button>
            <button onclick="window.dispatchEvent(new CustomEvent('contact_driver', { detail: '${unit.officerContact || '+919823044101'}' }))" style="background:#0f172a; color:white; border:none; padding:5px; border-radius:6px; font-size:10px; font-weight:bold; cursor:pointer;">
              📞 Contact Driver
            </button>
          </div>
        </div>
      `;

      // 4. Synchronize Marker Collection — update in place OR create & add to map
      if (markersRef.current[unit.id]) {
        // Marker already exists on the map — just move and restyle it (no DOM thrashing)
        const existingMarker = markersRef.current[unit.id];
        existingMarker.setLatLng(coords);
        existingMarker.setIcon(customIcon);
        existingMarker.setPopupContent(popupHtml);
        // Ensure the marker is still on the layer (defensive guard)
        if (!patrolLayerRef.current?.hasLayer(existingMarker)) {
          patrolLayerRef.current?.addLayer(existingMarker);
        }
      } else {
        // Brand-new marker — create, attach click + popup, and add to map
        const marker = L.marker(coords, { icon: customIcon });
        marker.on('click', () => {
          setSelectedUnit(unit);
        });
        marker.bindPopup(popupHtml, { maxWidth: 260 });
        patrolLayerRef.current?.addLayer(marker);
        markersRef.current[unit.id] = marker;
      }
    });

    // Remove obsolete markers for vehicles no longer present or filtered out
    Object.keys(markersRef.current).forEach(id => {
      if (!activeUnitIds.has(id)) {
        patrolLayerRef.current?.removeLayer(markersRef.current[id]);
        delete markersRef.current[id];
      }
    });

    // Auto camera follow — use setView (instant) to avoid 300ms animation conflicts with panTo
    if (followingUnitId) {
      const followedUnit = patrolUnits.find(u => u.id === followingUnitId);
      if (followedUnit && mapInstanceRef.current) {
        const { lat, lng, isValid } = normalizeVehicleLocation(followedUnit);
        if (isValid) {
          // setView is immediate — avoids stuttering when called every 300ms
          mapInstanceRef.current.setView([lat, lng], mapInstanceRef.current.getZoom(), { animate: false });
        }
      }
    } else {
      // Auto-follow any active mission unit if no unit explicitly selected
      const autoUnit = patrolUnits.find(u =>
        (u.status === 'DISPATCHED' || u.status === 'ON_PATROL') && u.activeMission && !u.activeMission.isCompleted
      );
      if (autoUnit && mapInstanceRef.current) {
        const { lat, lng, isValid } = normalizeVehicleLocation(autoUnit);
        if (isValid) {
          mapInstanceRef.current.setView([lat, lng], mapInstanceRef.current.getZoom(), { animate: false });
        }
      }
    }
  }, [showPatrols, patrolUnits, followingUnitId, fleetFilter]);

  // Search & Camera Jump
  const handleSearchJump = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim() || !mapInstanceRef.current) return;

    const lower = searchQuery.toLowerCase();
    const matchedZone = NAGPUR_GEO_ZONES.find(
      z => z.name.toLowerCase().includes(lower) || z.keyLandmarks.some(l => l.toLowerCase().includes(lower))
    );

    if (matchedZone) {
      mapInstanceRef.current.flyTo(matchedZone.center, 15, { duration: 1.0 });
      const prediction = activePredictions.find(p => p.zoneId === matchedZone.id);
      setSelectedZone({
        ...matchedZone,
        prediction,
        colors: NagpurRandomForestEngine.getRiskColor(prediction?.riskLevel || matchedZone.currentRiskLevel)
      });
      return;
    }

    const matchedStation = NAGPUR_POLICE_STATIONS.find(s => s.name.toLowerCase().includes(lower));
    if (matchedStation) {
      mapInstanceRef.current.flyTo(matchedStation.coords as [number, number], 15, { duration: 1.0 });
      return;
    }

    const matchedUnit = patrolUnits.find(u => u.callSign.toLowerCase().includes(lower) || u.vehicleNumber.toLowerCase().includes(lower));
    if (matchedUnit) {
      mapInstanceRef.current.flyTo(matchedUnit.currentLocation, 16, { duration: 1.0 });
      setSelectedUnit(matchedUnit);
    }
  };

  const centerOnNagpur = () => {
    setFollowingUnitId(null);
    if (mapInstanceRef.current) {
      mapInstanceRef.current.flyTo(NAGPUR_CENTER, 13, { duration: 0.8 });
    }
  };

  const startTrackingUnit = (unitId: string) => {
    setFollowingUnitId(unitId);
    const unit = patrolUnits.find(u => u.id === unitId);
    if (unit && mapInstanceRef.current) {
      mapInstanceRef.current.flyTo(unit.currentLocation, 16, { duration: 0.8 });
    }
  };

  const handleStartPatrolMission = (unitId: string) => {
    void apiService.startPatrolRoute(unitId, 1.0);
    startTrackingUnit(unitId);
  };

  return (
    <div className="relative w-full h-[calc(100vh-105px)] bg-slate-950 overflow-hidden flex flex-col">
      {/* Map Canvas */}
      <div id="tactical-leaflet-map" ref={mapContainerRef} className="w-full flex-1 z-0" />

      {/* Top Left: Search & Quick Jump */}
      <div className="absolute top-4 left-4 z-10 max-w-sm w-full space-y-2">
        <form onSubmit={handleSearchJump} className="relative flex items-center bg-slate-900/95 backdrop-blur-md border border-slate-700/80 rounded-xl shadow-2xl">
          <Search className="w-4 h-4 text-slate-400 ml-3.5 shrink-0" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search Nagpur sector, landmark, unit, station..."
            className="w-full bg-transparent px-3 py-2.5 text-xs text-white placeholder-slate-400 focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="mr-3 text-slate-400 hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </form>

        {/* Live Active Mission HUD Pill (if any unit is dispatched or patrolling) */}
        {patrolUnits.some(u => u.activeMission && !u.activeMission.isCompleted) ? (
          <div className="bg-slate-900/98 backdrop-blur-md border border-cyan-500/60 rounded-xl p-3 shadow-2xl text-xs flex flex-col gap-2 animate-in slide-in-from-top-2">
            {(() => {
              const active = patrolUnits.find(u => u.activeMission && !u.activeMission.isCompleted)!;
              const isSos = active.activeMission?.type === 'SOS_DISPATCH';
              const mission = active.activeMission!;
              return (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className={`w-3 h-3 rounded-full ${isSos ? 'bg-red-500 animate-ping' : 'bg-cyan-400 animate-pulse'}`}></span>
                      <div>
                        <div className="font-bold text-white flex items-center gap-1.5 text-xs">
                          <span>{active.callSign}</span>
                          <span className={`text-[10px] px-1.5 py-0.5 rounded font-mono font-bold ${isSos ? 'bg-red-500/20 text-red-400 border border-red-500/40' : 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'}`}>
                            {isSos ? '🚨 SOS EMERGENCY' : '🚔 LIVE PATROL'}
                          </span>
                        </div>
                        <div className="text-[11px] text-cyan-200 truncate max-w-[260px] font-medium">
                          {mission.targetName}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <div className="text-right">
                        <div className="font-mono text-cyan-300 font-bold text-sm">{mission.progressPercent}%</div>
                        <div className="text-[10px] text-slate-400 font-mono">{mission.remainingDistanceKm} km rem</div>
                      </div>
                      <button
                        onClick={() => startTrackingUnit(active.id)}
                        className={`px-2.5 py-1.5 rounded-lg text-[10px] font-bold flex items-center gap-1 shadow transition-all ${
                          followingUnitId === active.id 
                            ? 'bg-emerald-600 text-white' 
                            : 'bg-cyan-600 hover:bg-cyan-500 text-white'
                        }`}
                        title="Follow vehicle camera"
                      >
                        <Navigation className="w-3 h-3" />
                        {followingUnitId === active.id ? 'Following' : 'Center Car'}
                      </button>
                    </div>
                  </div>

                  {/* Progress Bar & Speed Switcher */}
                  <div className="space-y-1 pt-1 border-t border-slate-800">
                    <div className="w-full bg-slate-950 rounded-full h-2 overflow-hidden border border-slate-800">
                      <div 
                        className="bg-gradient-to-r from-blue-500 to-cyan-400 h-full transition-all duration-300"
                        style={{ width: `${mission.progressPercent}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-slate-400">
                      <span>Speed: <strong className="text-slate-200">{active.speedKmph} km/h</strong></span>
                      <div className="flex items-center gap-1">
                        <span className="text-slate-500">Speed:</span>
                        {[1, 2, 4].map(spd => (
                          <button
                            key={spd}
                            onClick={() => apiService.setMissionSpeed(active.id, spd)}
                            className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold ${
                              (mission.speedMultiplier || 1) === spd ? 'bg-cyan-500 text-slate-950' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                            }`}
                          >
                            {spd}x
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        ) : (
          /* Ready to Deploy Next Patrol Team Launcher */
          <div className="bg-slate-900/90 backdrop-blur-md border border-slate-800 rounded-xl p-2.5 shadow-xl text-xs flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Car className="w-4 h-4 text-blue-400" />
              <div>
                <div className="text-white font-semibold text-xs">Patrol Route Fleet Ready</div>
                <div className="text-slate-400 text-[10px]">
                  {recommendedRoutes.find(r => r.status !== 'COMPLETED')
                    ? `Next: ${recommendedRoutes.find(r => r.status !== 'COMPLETED')?.unitCallSign.split(' ')[0]} in ${recommendedRoutes.find(r => r.status !== 'COMPLETED')?.suggestedAreaName?.split(' ')[0] || 'Sector'}`
                    : 'All assigned sector circuits completed'}
                </div>
              </div>
            </div>

            {(() => {
              const nextRoute = recommendedRoutes.find(r => {
                const unit = patrolUnits.find(u => u.id === r.unitId);
                const isCompleted = r.status === 'COMPLETED' || unit?.activeMission?.isCompleted;
                const isInProgress = r.status === 'IN_PROGRESS' || (unit?.activeMission && !unit.activeMission.isCompleted);
                return !isCompleted && !isInProgress;
              });

              if (!nextRoute) return null;

              return (
                <button
                  onClick={() => {
                    void apiService.startPatrolRoute(nextRoute.unitId, 1.0);
                    startTrackingUnit(nextRoute.unitId);
                  }}
                  className="px-3 py-1.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-lg font-bold text-xs flex items-center gap-1.5 shadow"
                >
                  <Play className="w-3 h-3 fill-current" />
                  <span>Start Patrol ({nextRoute.unitCallSign.split(' ')[0]})</span>
                </button>
              );
            })()}
          </div>
        )}
      </div>

      {/* Top Right: Google Map Style Selector, Fleet Filter & Tactical Layer Controls */}
      <div className="absolute top-4 right-4 z-10 flex items-center space-x-2">
        {/* Fleet Vehicle Status Filter Controls */}
        <div className="flex items-center gap-1 bg-slate-900/95 border border-slate-700/80 rounded-xl p-1 shadow-2xl backdrop-blur-md">
          <button
            onClick={() => setFleetFilter('ALL')}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${fleetFilter === 'ALL' ? 'bg-blue-600 text-white' : 'text-slate-300 hover:bg-slate-800'}`}
          >
            All Vehicles ({patrolUnits.length})
          </button>
          <button
            onClick={() => setFleetFilter('ON_PATROL')}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${fleetFilter === 'ON_PATROL' ? 'bg-blue-600 text-white' : 'text-slate-300 hover:bg-slate-800'}`}
          >
            🟢 Patrol
          </button>
          <button
            onClick={() => setFleetFilter('DISPATCHED')}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${fleetFilter === 'DISPATCHED' ? 'bg-red-600 text-white' : 'text-slate-300 hover:bg-slate-800'}`}
          >
            🔴 Dispatched
          </button>
          <button
            onClick={() => setFleetFilter('IDLE')}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${fleetFilter === 'IDLE' ? 'bg-slate-700 text-white' : 'text-slate-300 hover:bg-slate-800'}`}
          >
            🟡 Idle
          </button>

          <div className="h-4 w-px bg-slate-700 mx-0.5"></div>

          <button
            onClick={() => {
              if (mapInstanceRef.current) {
                const fitted = autoFitFleetBounds(mapInstanceRef.current, patrolUnits);
                if (!fitted) alert('No valid vehicle coordinates available to fit map bounds.');
              }
            }}
            title="Auto-Fit Map to All Fleet Vehicle Coordinates"
            className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-cyan-950/80 text-cyan-300 border border-cyan-700/60 hover:bg-cyan-900/90 transition-colors flex items-center gap-1"
          >
            <Navigation className="w-3 h-3" />
            Fit Fleet
          </button>
        </div>
        {/* Map Base Layer Switcher (Google Style) */}
        <div className="relative">
          <button
            onClick={() => {
              setShowStyleMenu(!showStyleMenu);
              setShowLayerMenu(false);
            }}
            className="px-3 py-2 rounded-xl bg-slate-900/95 hover:bg-slate-800 text-white border border-slate-700/80 shadow-2xl backdrop-blur-md text-xs font-semibold flex items-center gap-1.5 transition-colors"
          >
            <Compass className="w-4 h-4 text-blue-400" />
            <span className="capitalize">{mapStyle.replace('google-', '').replace('-', ' ')}</span>
          </button>

          {showStyleMenu && (
            <div className="absolute right-0 mt-2 w-48 bg-slate-900/98 backdrop-blur-md border border-slate-700/90 rounded-xl p-2 shadow-2xl text-xs space-y-1 z-30">
              <div className="px-2 py-1 text-[10px] font-mono text-slate-400 uppercase tracking-wider font-bold">Map Base Tiles</div>
              <button
                onClick={() => { setMapStyle('google-roadmap'); setShowStyleMenu(false); }}
                className={`w-full text-left px-2.5 py-1.5 rounded-lg flex items-center justify-between ${mapStyle === 'google-roadmap' ? 'bg-blue-600 text-white font-bold' : 'text-slate-300 hover:bg-slate-800'}`}
              >
                <span>🗺️ Google Streets</span>
                {mapStyle === 'google-roadmap' && <CheckCircle2 className="w-3.5 h-3.5" />}
              </button>
              <button
                onClick={() => { setMapStyle('google-hybrid'); setShowStyleMenu(false); }}
                className={`w-full text-left px-2.5 py-1.5 rounded-lg flex items-center justify-between ${mapStyle === 'google-hybrid' ? 'bg-blue-600 text-white font-bold' : 'text-slate-300 hover:bg-slate-800'}`}
              >
                <span>🛰️ Google Satellite</span>
                {mapStyle === 'google-hybrid' && <CheckCircle2 className="w-3.5 h-3.5" />}
              </button>
              <button
                onClick={() => { setMapStyle('google-terrain'); setShowStyleMenu(false); }}
                className={`w-full text-left px-2.5 py-1.5 rounded-lg flex items-center justify-between ${mapStyle === 'google-terrain' ? 'bg-blue-600 text-white font-bold' : 'text-slate-300 hover:bg-slate-800'}`}
              >
                <span>⛰️ Google Terrain</span>
                {mapStyle === 'google-terrain' && <CheckCircle2 className="w-3.5 h-3.5" />}
              </button>
              <button
                onClick={() => { setMapStyle('google-light'); setShowStyleMenu(false); }}
                className={`w-full text-left px-2.5 py-1.5 rounded-lg flex items-center justify-between ${mapStyle === 'google-light' ? 'bg-blue-600 text-white font-bold' : 'text-slate-300 hover:bg-slate-800'}`}
              >
                <span>☀️ Google Light</span>
                {mapStyle === 'google-light' && <CheckCircle2 className="w-3.5 h-3.5" />}
              </button>
              <button
                onClick={() => { setMapStyle('tactical-dark'); setShowStyleMenu(false); }}
                className={`w-full text-left px-2.5 py-1.5 rounded-lg flex items-center justify-between ${mapStyle === 'tactical-dark' ? 'bg-blue-600 text-white font-bold' : 'text-slate-300 hover:bg-slate-800'}`}
              >
                <span>🌙 Tactical Dark</span>
                {mapStyle === 'tactical-dark' && <CheckCircle2 className="w-3.5 h-3.5" />}
              </button>
            </div>
          )}
        </div>

        {/* Tactical Layers Toggle */}
        <div className="relative">
          <button
            onClick={() => {
              setShowLayerMenu(!showLayerMenu);
              setShowStyleMenu(false);
            }}
            className={`p-2.5 rounded-xl border text-xs flex items-center gap-1.5 shadow-2xl backdrop-blur-md transition-colors ${
              showLayerMenu 
                ? 'bg-blue-600 text-white border-blue-500' 
                : 'bg-slate-900/95 text-slate-300 border-slate-700/80 hover:bg-slate-800'
            }`}
            title="Layer Overlay Toggles"
          >
            <Layers className="w-4 h-4" />
            <span className="text-xs font-semibold">Layers</span>
          </button>

          {showLayerMenu && (
            <div className="absolute right-0 mt-2 bg-slate-900/98 backdrop-blur-md border border-slate-700/90 rounded-xl p-3 shadow-2xl text-xs space-y-2.5 w-56 z-30">
              <div className="text-[11px] font-bold text-slate-300 border-b border-slate-800 pb-1.5 flex items-center justify-between">
                <span>Tactical Overlays</span>
                <span className="text-[10px] text-blue-400 font-mono">Live</span>
              </div>
              
              <label className="flex items-center justify-between text-slate-200 cursor-pointer select-none py-0.5">
                <span className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-red-500"></span>
                  Risk Circles (Area Radii)
                </span>
                <input
                  type="checkbox"
                  checked={showCircles}
                  onChange={e => setShowCircles(e.target.checked)}
                  className="accent-blue-500 rounded"
                />
              </label>

              <label className="flex items-center justify-between text-slate-200 cursor-pointer select-none py-0.5">
                <span className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 border border-indigo-400"></span>
                  Zone Boundaries (Polygons)
                </span>
                <input
                  type="checkbox"
                  checked={showPolygons}
                  onChange={e => setShowPolygons(e.target.checked)}
                  className="accent-blue-500 rounded"
                />
              </label>

              <label className="flex items-center justify-between text-slate-200 cursor-pointer select-none py-0.5">
                <span className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-red-600 animate-pulse"></span>
                  SOS Emergency Pins
                </span>
                <input
                  type="checkbox"
                  checked={showSos}
                  onChange={e => setShowSos(e.target.checked)}
                  className="accent-blue-500 rounded"
                />
              </label>

              <label className="flex items-center justify-between text-slate-200 cursor-pointer select-none py-0.5">
                <span className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-blue-500"></span>
                  Live Patrol Fleet & Vehicles
                </span>
                <input
                  type="checkbox"
                  checked={showPatrols}
                  onChange={e => setShowPatrols(e.target.checked)}
                  className="accent-blue-500 rounded"
                />
              </label>

              <label className="flex items-center justify-between text-slate-200 cursor-pointer select-none py-0.5">
                <span className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded bg-blue-700"></span>
                  Police Stations
                </span>
                <input
                  type="checkbox"
                  checked={showStations}
                  onChange={e => setShowStations(e.target.checked)}
                  className="accent-blue-500 rounded"
                />
              </label>

              <label className="flex items-center justify-between text-slate-200 cursor-pointer select-none py-0.5">
                <span className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded bg-cyan-400"></span>
                  AI CCTV Cameras (YOLO)
                </span>
                <input
                  type="checkbox"
                  checked={showCctv}
                  onChange={e => setShowCctv(e.target.checked)}
                  className="accent-blue-500 rounded"
                />
              </label>
            </div>
          )}
        </div>

        {/* Center Reset */}
        <button
          onClick={centerOnNagpur}
          title="Reset to Nagpur District Center"
          className="p-2.5 rounded-xl bg-slate-900/95 hover:bg-slate-800 text-slate-300 border border-slate-700/80 shadow-2xl backdrop-blur-md transition-colors"
        >
          <Crosshair className="w-4 h-4" />
        </button>
      </div>

      {/* Center Arrival & Completion Toast Notification Banner with Next Team Action */}
      {arrivalBanner && (
        <div className="absolute top-20 left-1/2 transform -translate-x-1/2 z-30 max-w-lg w-full px-4 animate-in slide-in-from-top-4">
          <div className={`p-4 rounded-2xl border-2 shadow-2xl backdrop-blur-md text-white flex flex-col gap-3 ${
            arrivalBanner.type === 'SOS_ARRIVED' 
              ? 'bg-red-950/95 border-red-500' 
              : 'bg-emerald-950/95 border-emerald-500'
          }`}>
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className={`p-2.5 rounded-xl ${arrivalBanner.type === 'SOS_ARRIVED' ? 'bg-red-600' : 'bg-emerald-600'}`}>
                  {arrivalBanner.type === 'SOS_ARRIVED' ? <ShieldAlert className="w-6 h-6" /> : <CheckCircle2 className="w-6 h-6" />}
                </div>
                <div>
                  <div className="font-bold text-sm flex items-center gap-2">
                    <span>{arrivalBanner.title}</span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-black/40 border border-white/20">
                      {arrivalBanner.unitCallSign}
                    </span>
                  </div>
                  <div className="text-xs text-slate-200 mt-0.5">{arrivalBanner.description}</div>
                </div>
              </div>
              <button
                onClick={() => setArrivalBanner(null)}
                className="text-slate-400 hover:text-white p-1 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* If Patrol Done, Offer Instant Start for Next Team */}
            {arrivalBanner.type === 'PATROL_DONE' && (() => {
              const nextRoute = recommendedRoutes.find(r => {
                const unit = patrolUnits.find(u => u.id === r.unitId);
                const isCompleted = r.status === 'COMPLETED' || unit?.activeMission?.isCompleted;
                const isInProgress = r.status === 'IN_PROGRESS' || (unit?.activeMission && !unit.activeMission.isCompleted);
                return !isCompleted && !isInProgress;
              });

              if (!nextRoute) {
                return (
                  <div className="text-[11px] text-emerald-300 font-medium bg-emerald-900/40 p-2 rounded-lg border border-emerald-700/50">
                    ✅ All registered patrol teams have completed their designated sector routes.
                  </div>
                );
              }

              return (
                <div className="pt-2 border-t border-emerald-800/60 flex items-center justify-between">
                  <span className="text-xs text-emerald-200">
                    Next in Queue: <strong>{nextRoute.unitCallSign}</strong> ({nextRoute.suggestedAreaName?.split(' ')[0] || 'Next Sector'})
                  </span>
                  <button
                    onClick={() => {
                      void apiService.startPatrolRoute(nextRoute.unitId, 1.0);
                      startTrackingUnit(nextRoute.unitId);
                      setArrivalBanner(null);
                    }}
                    className="px-3.5 py-1.5 bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-bold rounded-lg text-xs flex items-center gap-1.5 shadow transition-colors"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Start Patrol: {nextRoute.unitCallSign.split(' ')[0]}</span>
                  </button>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* Uber-Style Floating Dispatch Ride Panel Overlay (Top-Left Map Overlay) */}
      {(() => {
        const activeDispatchedUnit = patrolUnits.find(u => u.status === 'DISPATCHED' && u.activeMission);
        const activeDispatchedSos = activeDispatchedUnit 
          ? sosAlerts.find(s => s.id === activeDispatchedUnit.assignedSosId || s.id === activeDispatchedUnit.activeMission?.targetId)
          : null;

        if (!activeDispatchedUnit) return null;

        return (
          <div className="absolute top-16 left-4 z-20 max-w-sm w-full bg-slate-950/95 border-2 border-cyan-500/80 rounded-2xl p-4 shadow-[0_0_30px_rgba(2,132,199,0.35)] backdrop-blur-md animate-in slide-in-from-left duration-300 text-white space-y-3">
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-blue-600/20 border border-blue-500/40 flex items-center justify-center text-cyan-400 font-bold text-lg shrink-0">
                  🚔
                </div>
                <div>
                  <div className="text-xs font-bold text-cyan-300 flex items-center gap-1.5">
                    <span>Uber-Style Interceptor Live Ride</span>
                    <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping"></span>
                  </div>
                  <div className="text-[10px] text-slate-400 font-mono">
                    Real-Time Transit & Bearing Heading
                  </div>
                </div>
              </div>

              <span className="px-2.5 py-1 rounded-full text-[10px] font-mono font-bold bg-blue-500/20 text-cyan-300 border border-blue-500/40 flex items-center gap-1">
                <Navigation className="w-3 h-3 text-cyan-400 animate-spin" />
                EN ROUTE
              </span>
            </div>

            {/* Active Interceptor Unit & Driver / Officer Info */}
            <div className="bg-slate-900/90 p-3 rounded-xl border border-slate-800 flex items-center justify-between">
              <div>
                <div className="font-bold text-sm text-white">{activeDispatchedUnit.callSign}</div>
                <div className="text-xs text-slate-400 font-mono mt-0.5">{activeDispatchedUnit.officerInCharge} ({activeDispatchedUnit.vehicleNumber})</div>
              </div>
              <div className="text-right">
                <div className="text-xs font-mono font-bold text-cyan-400">{activeDispatchedUnit.speedKmph} km/h</div>
                <div className="text-[10px] text-slate-500 font-mono">Transit Speed</div>
              </div>
            </div>

            {/* Live Progress Bar & Distance / ETA Countdown */}
            {activeDispatchedUnit.activeMission && (
              <div className="space-y-1.5 bg-slate-900/80 p-3 rounded-xl border border-slate-800">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-slate-300">Remaining: <b className="text-cyan-300">{activeDispatchedUnit.activeMission.remainingDistanceKm} km</b></span>
                  <span className="text-slate-300">ETA: <b className="text-emerald-400">~{Math.max(1, Math.round(activeDispatchedUnit.activeMission.remainingSeconds / 60))} min</b></span>
                </div>
                <div className="w-full bg-slate-950 rounded-full h-2.5 overflow-hidden border border-slate-800">
                  <div
                    className="bg-gradient-to-r from-blue-600 via-cyan-400 to-emerald-400 h-full transition-all duration-300"
                    style={{ width: `${activeDispatchedUnit.activeMission.progressPercent}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono">
                  <span>Transit Progress</span>
                  <span>{activeDispatchedUnit.activeMission.progressPercent}%</span>
                </div>
              </div>
            )}

            {/* Victim Destination Info */}
            {activeDispatchedSos && (
              <div className="text-xs bg-slate-900/80 p-2.5 rounded-xl border border-slate-800 flex items-start gap-2">
                <MapPin className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <div className="truncate">
                  <div className="font-bold text-white truncate">{activeDispatchedSos.userName} ({activeDispatchedSos.emergencyType.replace(/_/g, ' ')})</div>
                  <div className="text-[11px] text-slate-400 truncate mt-0.5">📍 {activeDispatchedSos.address}</div>
                </div>
              </div>
            )}

            <button
              onClick={() => {
                if (mapInstanceRef.current) {
                  mapInstanceRef.current.flyTo(activeDispatchedUnit.currentLocation, 16, { duration: 1.0 });
                }
              }}
              className="w-full py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow transition-colors"
            >
              <Navigation className="w-3.5 h-3.5" />
              <span>Lock Camera on Moving Interceptor</span>
            </button>
          </div>
        );
      })()}

      {/* Selected SOS Incident Inspector Drawer */}
      {selectedSos && (
        <div className="absolute top-16 right-4 z-20 bg-slate-900/98 backdrop-blur-md border-2 border-red-500/80 rounded-2xl p-4 shadow-2xl text-xs w-84 max-h-[85vh] overflow-y-auto animate-in slide-in-from-right-4 space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-slate-800">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-xl bg-red-600/30 border border-red-500/40 text-red-400">
                <ShieldAlert className="w-5 h-5 animate-pulse" />
              </div>
              <div>
                <h3 className="font-bold text-sm text-white">{selectedSos.userName}</h3>
                <span className="text-red-400 font-mono text-[11px] font-bold">
                  {selectedSos.emergencyType.replace(/_/g, ' ')}
                </span>
              </div>
            </div>
            <button
              onClick={() => setSelectedSos(null)}
              className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Media Player Card */}
          <LiveAlertMediaCard alert={selectedSos} />

          {/* Incident Details */}
          <div className="bg-slate-950/70 p-3 rounded-xl border border-slate-800 space-y-1.5 text-slate-300">
            <div className="flex justify-between items-center">
              <span className="text-slate-400">Caller Phone:</span>
              <span className="font-mono text-white font-medium">{selectedSos.userPhone}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-slate-400">Alert Status:</span>
              <span className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                selectedSos.status === 'ACTIVE' ? 'bg-red-500/20 text-red-400' :
                selectedSos.status === 'DISPATCHED' ? 'bg-blue-500/20 text-blue-400' :
                'bg-emerald-500/20 text-emerald-400'
              }`}>
                {selectedSos.status}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-slate-400">Battery Level:</span>
              <span className="font-mono text-cyan-400">{selectedSos.batteryLevel || 78}%</span>
            </div>
            <div className="text-[11px] text-slate-400 pt-1 border-t border-slate-800">
              📍 <span className="text-slate-200">{selectedSos.address}</span>
            </div>
          </div>

          {/* Dispatch Action */}
          {selectedSos.status === 'ACTIVE' && (
            <button
              onClick={() => {
                onSelectSos(selectedSos);
              }}
              className="w-full py-2 bg-red-600 hover:bg-red-500 text-white rounded-xl font-bold flex items-center justify-center gap-1.5 shadow"
            >
              <Navigation className="w-3.5 h-3.5" />
              <span>Open in Dispatch Center</span>
            </button>
          )}
        </div>
      )}

      {/* Selected Zone Area Details Drawer (Right Panel) */}
      {selectedZone && (
        <div className="absolute top-16 right-4 z-20 bg-slate-900/98 backdrop-blur-md border border-slate-700/80 rounded-2xl p-4 shadow-2xl text-xs w-80 max-h-[80vh] overflow-y-auto animate-in slide-in-from-right-4">
          <div className="flex items-center justify-between pb-2.5 border-b border-slate-800">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-sm text-white">{selectedZone.name}</h3>
                <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-blue-500/20 text-blue-400 border border-blue-500/40">{selectedZone.code}</span>
              </div>
              <span className="text-slate-400 font-mono text-[11px]">{selectedZone.division}</span>
            </div>
            <button
              onClick={() => setSelectedZone(null)}
              className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="mt-3 space-y-3">
            {/* ML Calculated Area & Risk Card */}
            <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-slate-400 font-medium">ML Risk Forecast</span>
                <span className="font-bold text-sm px-2 py-0.5 rounded" style={{ color: selectedZone.colors?.strokeColor, backgroundColor: `${selectedZone.colors?.fillColor}22` }}>
                  {selectedZone.prediction?.riskLevel || selectedZone.currentRiskLevel} ({(((selectedZone.prediction?.riskScore ?? selectedZone.currentRiskScore)) * 100).toFixed(0)}%)
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-800/80 text-[11px]">
                <div>
                  <span className="text-slate-400 block text-[10px]">Calculated Area</span>
                  <span className="font-bold font-mono text-cyan-400">{selectedZone.calculatedArea || 3.8} km²</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Coverage Radius</span>
                  <span className="font-bold font-mono text-cyan-400">{selectedZone.calculatedRadius || 1200} meters</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Threat Density</span>
                  <span className="font-bold font-mono text-orange-400">{selectedZone.threatDensity || 12.4}/km²</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Active Patrols</span>
                  <span className="font-bold font-mono text-emerald-400">{selectedZone.activePatrols} Units</span>
                </div>
              </div>
            </div>

            {/* Jurisdiction Details */}
            <div className="bg-slate-950/50 p-3 rounded-xl border border-slate-800 space-y-2 text-slate-300">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Police Station:</span>
                <span className="font-semibold text-white">{selectedZone.policeStation}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">CCTV Camera Mesh:</span>
                <span className="font-medium text-emerald-400">{selectedZone.cctvCount} Connected HD Nodes</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Diurnal Window:</span>
                <span className="font-mono text-yellow-400">{simulatedHour.toString().padStart(2, '0')}:00 hrs</span>
              </div>
            </div>

            {/* Landmarks */}
            <div>
              <div className="text-[10px] uppercase text-slate-400 font-bold mb-1.5">Key Vulnerability & Chokepoint Landmarks</div>
              <div className="flex flex-wrap gap-1.5">
                {selectedZone.keyLandmarks.map((lm: string, idx: number) => (
                  <span key={idx} className="text-[10px] bg-slate-800/80 border border-slate-700 px-2 py-0.5 rounded text-slate-200">
                    {lm}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Selected Vehicle / Unit Inspector Drawer */}
      {selectedUnit && (
        <div className="absolute top-16 right-4 z-20 bg-slate-900/98 backdrop-blur-md border border-slate-700/80 rounded-2xl p-4 shadow-2xl text-xs w-80 animate-in slide-in-from-right-4">
          <div className="flex items-center justify-between pb-2.5 border-b border-slate-800">
            <div className="flex items-center gap-2">
              <Car className="w-5 h-5 text-blue-400" />
              <div>
                <h3 className="font-bold text-sm text-white">{selectedUnit.callSign}</h3>
                <span className="text-slate-400 font-mono text-[11px]">{selectedUnit.vehicleNumber}</span>
              </div>
            </div>
            <button
              onClick={() => setSelectedUnit(null)}
              className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="mt-3 space-y-3">
            <div className="bg-slate-950/70 p-3 rounded-xl border border-slate-800 space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-slate-400">Unit Status:</span>
                <span className={`font-bold px-2 py-0.5 rounded ${selectedUnit.status === 'DISPATCHED' ? 'bg-red-500/20 text-red-400' : 'bg-blue-500/20 text-blue-400'}`}>
                  {selectedUnit.status}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-400">Officer In-Charge:</span>
                <span className="font-medium text-white">{selectedUnit.officerInCharge}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-400">Current Speed:</span>
                <span className="font-mono text-cyan-400 font-bold">{selectedUnit.speedKmph} km/h</span>
              </div>
            </div>

            {selectedUnit.activeMission ? (
              <div className="bg-blue-950/40 border border-blue-500/40 p-3 rounded-xl space-y-2">
                <div className="font-bold text-blue-300 flex items-center justify-between">
                  <span>Live {selectedUnit.activeMission.type}</span>
                  <span className="text-cyan-400 font-mono">{selectedUnit.activeMission.progressPercent}%</span>
                </div>
                <div className="w-full bg-slate-800 rounded-full h-2 overflow-hidden">
                  <div className="bg-cyan-400 h-full transition-all duration-300" style={{ width: `${selectedUnit.activeMission.progressPercent}%` }} />
                </div>
                <div className="flex justify-between text-[11px] text-slate-300">
                  <span>Remaining: {selectedUnit.activeMission.remainingDistanceKm} km</span>
                  <span>ETA: ~{Math.round(selectedUnit.activeMission.remainingSeconds / 60)} mins</span>
                </div>
                <button
                  onClick={() => startTrackingUnit(selectedUnit.id)}
                  className="w-full mt-1 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg font-bold flex items-center justify-center gap-1.5"
                >
                  <Navigation className="w-3.5 h-3.5" />
                  Follow Vehicle on Map
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="font-semibold text-slate-300">Station Base Duty</div>
                <div className="text-[11px] text-slate-400">Unit is on standby at {selectedUnit.station}. Available for instant dispatch.</div>
                <button
                  onClick={() => startTrackingUnit(selectedUnit.id)}
                  className="w-full mt-1 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg font-bold flex items-center justify-center gap-1.5"
                >
                  <Navigation className="w-3.5 h-3.5" />
                  Locate Unit on Map
                </button>
              </div>
            )}
          </div>
        </div>
      )}


      {/* Bottom Bar: 24-Hour ML Risk Engine Time Slider & Simulation Controls */}
      <div className="bg-slate-900/95 backdrop-blur-md border-t border-slate-800 px-4 py-2.5 z-20 flex flex-col md:flex-row items-center justify-between gap-3 text-xs">
        {/* Left: Simulation Time Display & Playback Controls */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsPlayingSimulation(!isPlayingSimulation)}
              className={`p-2 rounded-xl text-white font-bold flex items-center gap-1.5 shadow transition-colors ${
                isPlayingSimulation ? 'bg-amber-600 hover:bg-amber-500' : 'bg-blue-600 hover:bg-blue-500'
              }`}
              title={isPlayingSimulation ? 'Pause Simulation' : 'Play 24h Time Loop'}
            >
              {isPlayingSimulation ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              <span className="hidden sm:inline">{isPlayingSimulation ? 'Pause' : 'Play 24h ML'}</span>
            </button>

            <button
              onClick={() => setSimSpeed(simSpeed === 1 ? 2 : simSpeed === 2 ? 5 : 1)}
              className="px-2 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-mono font-bold border border-slate-700 text-[11px]"
              title="Simulation Speed Multiplier"
            >
              {simSpeed}x
            </button>
          </div>

          <div className="flex items-center gap-2 font-mono">
            <Clock className="w-4 h-4 text-blue-400" />
            <span className="text-white font-bold text-sm">{simulatedHour.toString().padStart(2, '0')}:00 hrs</span>
            <span className="text-slate-400 text-[11px]">
              {simulatedHour >= 22 || simulatedHour <= 3 ? '🌙 Night Peak' : simulatedHour >= 18 ? '🌆 Evening Market' : simulatedHour >= 12 ? '☀️ Afternoon Lull' : '🌅 Morning Transit'}
            </span>
          </div>
        </div>

        {/* Center: 24h Time Scrubber Slider */}
        <div className="flex-1 max-w-xl w-full flex items-center gap-3">
          <span className="text-[10px] font-mono text-slate-400">00:00</span>
          <input
            type="range"
            min="0"
            max="23"
            step="1"
            value={simulatedHour}
            onChange={e => {
              setSimulatedHour(Number(e.target.value));
              setIsPlayingSimulation(false);
            }}
            className="w-full accent-blue-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
          />
          <span className="text-[10px] font-mono text-slate-400">23:00</span>
        </div>

        {/* Right: Quick Time Window Presets */}
        <div className="hidden lg:flex items-center gap-1.5">
          <button
            onClick={() => { setSimulatedHour(8); setIsPlayingSimulation(false); }}
            className={`px-2 py-1 rounded text-[11px] font-medium transition-colors ${simulatedHour === 8 ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'}`}
          >
            08:00 (Morning)
          </button>
          <button
            onClick={() => { setSimulatedHour(14); setIsPlayingSimulation(false); }}
            className={`px-2 py-1 rounded text-[11px] font-medium transition-colors ${simulatedHour === 14 ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'}`}
          >
            14:00 (Day)
          </button>
          <button
            onClick={() => { setSimulatedHour(20); setIsPlayingSimulation(false); }}
            className={`px-2 py-1 rounded text-[11px] font-medium transition-colors ${simulatedHour === 20 ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'}`}
          >
            20:00 (Evening)
          </button>
          <button
            onClick={() => { setSimulatedHour(23); setIsPlayingSimulation(false); }}
            className={`px-2 py-1 rounded text-[11px] font-medium transition-colors ${simulatedHour === 23 ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'}`}
          >
            23:00 (Night Risk)
          </button>
        </div>
      </div>
    </div>
  );
};
