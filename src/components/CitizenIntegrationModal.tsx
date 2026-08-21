import React, { useState } from 'react';
import { 
  Radio, 
  ExternalLink, 
  Copy, 
  Check, 
  Zap, 
  Send, 
  ShieldAlert, 
  Phone, 
  MapPin, 
  Code2, 
  Activity, 
  ArrowRight,
  Sparkles,
  Database,
  X,
  Mic,
  Camera,
  Video,
  Square,
  RotateCcw
} from 'lucide-react';
import { apiService } from '../services/apiClient';
import { addSosAlertToFirestore, PRIMARY_DB_ID, AEGIS_SAFE_DB_ID } from '../services/firebase';
import { SosEmergencyType } from '../types';

interface CitizenIntegrationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSosTriggered?: (sosId: string) => void;
}

export const CitizenIntegrationModal: React.FC<CitizenIntegrationModalProps> = ({
  isOpen,
  onClose,
  onSosTriggered
}) => {
  const [copiedTab, setCopiedTab] = useState<string | null>(null);
  const [activeCodeTab, setActiveCodeTab] = useState<'firestore' | 'fetch' | 'curl' | 'react'>('firestore');
  
  // Custom Simulator State
  const [simName, setSimName] = useState('Shreya Sen');
  const [simPhone, setSimPhone] = useState('+91 98230 44551');
  const [simGender, setSimGender] = useState('Female');
  const [simType, setSimType] = useState<SosEmergencyType>('WOMEN_SAFETY_THREAT');
  const [simAddress, setSimAddress] = useState('Near Variety Square, Sitabuldi Metro Station, Nagpur');
  const [simLat, setSimLat] = useState('21.1462');
  const [simLng, setSimLng] = useState('79.0845');
  const [simBattery, setSimBattery] = useState(74);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [lastResponse, setLastResponse] = useState<any | null>(null);

  // Real Microphone Recording State
  const [isRecordingMic, setIsRecordingMic] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [recordedVoiceUrl, setRecordedVoiceUrl] = useState<string | null>(null);
  const mediaRecorderRef = React.useRef<MediaRecorder | null>(null);
  const audioChunksRef = React.useRef<Blob[]>([]);

  // Real Camera Photo Capture State
  const [capturedPhotoUrl, setCapturedPhotoUrl] = useState<string | null>(null);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const videoRef = React.useRef<HTMLVideoElement | null>(null);

  const startMicrophoneRecording = async () => {
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        alert('Microphone recording is not supported in this browser.');
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioChunksRef.current = [];
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const reader = new FileReader();
        reader.readAsDataURL(audioBlob);
        reader.onloadend = () => {
          setRecordedVoiceUrl(reader.result as string);
        };
        stream.getTracks().forEach(track => track.stop());
      };

      recorder.start();
      setIsRecordingMic(true);
      setRecordingSeconds(0);

      let currentSec = 0;
      const interval = setInterval(() => {
        currentSec += 1;
        setRecordingSeconds(currentSec);
        if (currentSec >= 5) {
          clearInterval(interval);
          if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
            mediaRecorderRef.current.stop();
          }
          setIsRecordingMic(false);
        }
      }, 1000);
    } catch (err) {
      alert('Microphone access permission denied or unavailable. Using default 5s voice tone.');
      setIsRecordingMic(false);
    }
  };

  const startCameraCapture = async () => {
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        alert('Camera is not supported in this browser.');
        return;
      }
      setIsCameraActive(true);
      const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480 } });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
      }
    } catch (err) {
      alert('Camera permission denied or unavailable.');
      setIsCameraActive(false);
    }
  };

  const capturePhotoFromCamera = () => {
    if (!videoRef.current) return;
    const canvas = document.createElement('canvas');
    canvas.width = videoRef.current.videoWidth || 640;
    canvas.height = videoRef.current.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg');
      setCapturedPhotoUrl(dataUrl);
    }
    const stream = videoRef.current.srcObject as MediaStream;
    if (stream) {
      stream.getTracks().forEach(t => t.stop());
    }
    setIsCameraActive(false);
  };

  if (!isOpen) return null;

  const currentOrigin = typeof window !== 'undefined' ? window.location.origin : 'https://ais-dev-...run.app';
  const citizenAppUrl = 'https://ai.studio/apps/beaf30e3-a068-4727-80e1-09fa88d06c73';

  const presets = [
    {
      name: 'Shreya Sen',
      phone: '+91 98230 44551',
      gender: 'Female',
      type: 'WOMEN_SAFETY_THREAT' as SosEmergencyType,
      address: 'Near Variety Square, Sitabuldi Metro Gate 2, Nagpur',
      lat: 21.1462,
      lng: 79.0845,
      battery: 74,
      desc: 'Women Safety Stalking Alert at Metro Hub'
    },
    {
      name: 'Pooja Verma',
      phone: '+91 98221 33410',
      gender: 'Female',
      type: 'WOMEN_SAFETY_THREAT' as SosEmergencyType,
      address: 'Opp. Coffee House, West High Court Rd, Dharampeth',
      lat: 21.1432,
      lng: 79.0612,
      battery: 62,
      desc: 'Eve-teasing incident at Dharampeth Market'
    },
    {
      name: 'Rahul Patil',
      phone: '+91 98902 77123',
      gender: 'Male',
      type: 'PHYSICAL_ASSAULT' as SosEmergencyType,
      address: 'Near Mount Road Crossing, Sadar Residency, Nagpur',
      lat: 21.1610,
      lng: 79.0825,
      battery: 88,
      desc: 'Physical confrontation outside commercial complex'
    },
    {
      name: 'Anjali Deshmukh',
      phone: '+91 97654 88900',
      gender: 'Female',
      type: 'ROAD_ACCIDENT' as SosEmergencyType,
      address: 'Near Ajni Square Overbridge, Wardha Road, Nagpur',
      lat: 21.1180,
      lng: 79.0760,
      battery: 45,
      desc: 'Road collision requiring urgent interceptor'
    }
  ];

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedTab(id);
    setTimeout(() => setCopiedTab(null), 2000);
  };

  const applyPreset = (p: typeof presets[0]) => {
    setSimName(p.name);
    setSimPhone(p.phone);
    setSimGender(p.gender);
    setSimType(p.type);
    setSimAddress(p.address);
    setSimLat(p.lat.toString());
    setSimLng(p.lng.toString());
    setSimBattery(p.battery);
  };

  const handleTriggerSimulatedSos = async () => {
    setIsSubmitting(true);
    setLastResponse(null);

    const latNum = parseFloat(simLat) || 21.1462;
    const lngNum = parseFloat(simLng) || 79.0845;

    // Dual transmission: Write to Firestore AND post to REST API
    try {
      // 1. Write to Firestore database directly
      let firestoreDocId = '';
      try {
        firestoreDocId = await addSosAlertToFirestore({
          name: simName,
          phone: simPhone,
          emergencyType: simType,
          address: simAddress,
          latitude: latNum,
          longitude: lngNum,
          batteryLevel: simBattery,
          sourceApp: citizenAppUrl
        });
      } catch (fErr) {
        console.warn('Firestore direct write notice:', fErr);
      }

      // 2. Transmit to In-Memory & REST Pipeline
      const payload = {
        name: simName,
        phone: simPhone,
        gender: simGender,
        emergencyType: simType,
        address: simAddress,
        coordinates: [latNum, lngNum] as [number, number],
        latitude: latNum,
        longitude: lngNum,
        batteryLevel: simBattery,
        sourceApp: citizenAppUrl,
        photoUrl: capturedPhotoUrl || 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=800&auto=format&fit=crop&q=80',
        voiceUrl: recordedVoiceUrl || 'https://actions.google.com/sounds/v1/human/human_voice_help.ogg',
        voiceDurationSeconds: 5,
        timestamp: new Date().toISOString()
      };

      const res = await apiService.postSosAlert(payload);
      setLastResponse({
        ...res,
        firestoreDocId: firestoreDocId || undefined,
        message: `🚨 SOS broadcast successfully ingested! (Firestore Doc: ${firestoreDocId || 'active'}, REST ID: ${res.sosId})`
      });

      if (onSosTriggered && res.sosId) {
        onSosTriggered(res.sosId);
      }
    } catch (e: any) {
      setLastResponse({ success: false, message: e.message || 'Trigger failed' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const firestoreCode = `// In Citizen React / Mobile App:
import { initializeApp } from 'firebase/app';
import { getFirestore, collection, addDoc, serverTimestamp } from 'firebase/firestore';

// 1. Target Nagpur Police Command Center Firestore DB:
const db = getFirestore(app, "${PRIMARY_DB_ID}");

// 2. Trigger SOS into 'sos_alerts' collection:
async function triggerSOS(userProfile, coords) {
  const docRef = await addDoc(collection(db, 'sos_alerts'), {
    name: userProfile.name,          // e.g. "Shreya Sen"
    phone: userProfile.phone,        // e.g. "+91 98230 44551"
    gender: userProfile.gender || "Female",
    emergencyType: "WOMEN_SAFETY_THREAT",
    location: {
      latitude: coords.latitude,     // e.g. 21.1462
      longitude: coords.longitude    // e.g. 79.0845
    },
    latitude: coords.latitude,
    longitude: coords.longitude,
    address: coords.address || "Sitabuldi, Nagpur",
    status: "ACTIVE",
    batteryLevel: userProfile.battery || 85,
    sourceApp: window.location.href,
    createdAt: serverTimestamp(),
    timestamp: new Date().toISOString()
  });

  console.log("SOS transmitted to Police Command Center with Doc ID:", docRef.id);
  return docRef.id;
}`;

  const fetchCode = `// In Citizen App (https://ai.studio/apps/beaf30e3-a068-4727-80e1-09fa88d06c73)
// Trigger SOS on Button Click via REST
async function triggerCitizenSos(userProfile, gpsLocation) {
  const response = await fetch('${currentOrigin}/api/v1/sos', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Citizen-App-ID': 'nagpur-citizen-sos-v1'
    },
    body: JSON.stringify({
      name: userProfile.name,              // e.g. "Shreya Sen"
      phone: userProfile.phone,            // e.g. "+91 98230 44551"
      gender: userProfile.gender || "Female",
      emergencyType: "WOMEN_SAFETY_THREAT",
      coordinates: [gpsLocation.lat, gpsLocation.lng],
      latitude: gpsLocation.lat,
      longitude: gpsLocation.lng,
      address: gpsLocation.address || "Sitabuldi Metro Station, Nagpur",
      batteryLevel: userProfile.batteryLevel || 80,
      sourceApp: window.location.href,
      timestamp: new Date().toISOString()
    })
  });

  const data = await response.json();
  console.log("Police Command Center Response:", data);
  return data;
}`;

  const curlCode = `curl -X POST "${currentOrigin}/api/v1/sos" \\
  -H "Content-Type: application/json" \\
  -H "X-Citizen-App-ID: nagpur-citizen-sos-v1" \\
  -d '{
    "name": "${simName}",
    "phone": "${simPhone}",
    "gender": "${simGender}",
    "emergencyType": "${simType}",
    "coordinates": [${simLat}, ${simLng}],
    "latitude": ${simLat},
    "longitude": ${simLng},
    "address": "${simAddress}",
    "batteryLevel": ${simBattery},
    "sourceApp": "${citizenAppUrl}",
    "timestamp": "${new Date().toISOString()}"
  }'`;

  const reactCode = `// React Hook to Track Dispatched Unit in Citizen App
import { useEffect, useState } from 'react';

export function useLivePoliceTracking(sosId) {
  const [tracking, setTracking] = useState(null);

  useEffect(() => {
    if (!sosId) return;
    const interval = setInterval(async () => {
      try {
        const res = await fetch(\`${currentOrigin}/api/v1/sos/\${sosId}/tracking\`);
        const data = await res.json();
        setTracking(data);
        if (data.isResolved) {
          alert("🚨 POLICE ARRIVED: " + data.resolutionMessage);
        }
      } catch (err) {
        console.error(err);
      }
    }, 1500);
    return () => clearInterval(interval);
  }, [sosId]);

  return tracking;
}`;

  const getActiveCode = () => {
    switch (activeCodeTab) {
      case 'firestore': return firestoreCode;
      case 'fetch': return fetchCode;
      case 'curl': return curlCode;
      case 'react': return reactCode;
      default: return firestoreCode;
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-700/80 rounded-2xl w-full max-w-4xl max-h-[90vh] overflow-hidden shadow-2xl flex flex-col">
        
        {/* Modal Header */}
        <div className="p-5 border-b border-slate-800 flex items-center justify-between bg-slate-950/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-red-500/20 border border-red-500/30 flex items-center justify-center text-red-400">
              <Radio className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-white">Citizen App SOS Live Integration</h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping"></span>
                  Real-time Ingestion Active
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Connect external Citizen SOS apps to trigger Dial 112 dispatch, map tracking, and automatic arrival resolution
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-slate-800/80 hover:bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body - 2 Columns */}
        <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
          
          {/* Left Column: Interactive 1-Click Trigger & Presets */}
          <div className="lg:col-span-6 space-y-4">
            
            {/* Target App Card */}
            <div className="bg-slate-950/60 p-3.5 rounded-xl border border-blue-500/30 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-blue-300 flex items-center gap-1.5">
                  <ExternalLink className="w-3.5 h-3.5" /> Target Citizen Application
                </span>
                <span className="text-[10px] font-mono text-cyan-400 bg-cyan-950/50 px-2 py-0.5 rounded border border-cyan-800/50">
                  App ID: beaf30e3
                </span>
              </div>
              <div className="text-xs text-slate-300 font-mono break-all bg-slate-900/80 p-2 rounded-lg border border-slate-800">
                {citizenAppUrl}
              </div>
              <div className="text-[11px] text-slate-400">
                Any SOS triggered from this app sends telemetry straight into this command center.
              </div>
            </div>

            {/* Presets Grid */}
            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                1-Click Quick Scenarios (Test Ingestion)
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {presets.map((p, idx) => (
                  <button
                    key={idx}
                    onClick={() => applyPreset(p)}
                    className="p-2.5 rounded-xl bg-slate-950/40 hover:bg-slate-800/60 border border-slate-800 text-left transition-all group hover:border-blue-500/50"
                  >
                    <div className="flex items-center justify-between text-xs font-bold text-white group-hover:text-cyan-300">
                      <span>{p.name}</span>
                      <span className="text-[9px] font-mono text-slate-500">{p.phone.slice(-5)}</span>
                    </div>
                    <div className="text-[11px] text-slate-400 truncate mt-0.5">{p.address}</div>
                    <div className="text-[10px] text-amber-400/90 font-mono mt-1 flex items-center gap-1">
                      <Zap className="w-2.5 h-2.5" /> {p.type.replace(/_/g, ' ')}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Custom Trigger Form */}
            <div className="bg-slate-950/50 p-4 rounded-xl border border-slate-800 space-y-3">
              <div className="text-xs font-semibold text-slate-200">Custom Emergency Payload</div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] text-slate-400">Citizen Name</label>
                  <input
                    type="text"
                    value={simName}
                    onChange={e => setSimName(e.target.value)}
                    className="w-full mt-0.5 bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-400">Phone Number</label>
                  <input
                    type="text"
                    value={simPhone}
                    onChange={e => setSimPhone(e.target.value)}
                    className="w-full mt-0.5 bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="text-[10px] text-slate-400">Emergency Type</label>
                <select
                  value={simType}
                  onChange={e => setSimType(e.target.value as SosEmergencyType)}
                  className="w-full mt-0.5 bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500"
                >
                  <option value="WOMEN_SAFETY_THREAT">Women Safety Threat</option>
                  <option value="PHYSICAL_ASSAULT">Physical Assault</option>
                  <option value="ROBBERY_SNATCHING">Robbery / Snatching</option>
                  <option value="ROAD_ACCIDENT">Road Accident</option>
                  <option value="STALKING_SUSPICION">Stalking Suspicion</option>
                </select>
              </div>

              <div>
                <label className="text-[10px] text-slate-400">Address / Landmark</label>
                <input
                  type="text"
                  value={simAddress}
                  onChange={e => setSimAddress(e.target.value)}
                  className="w-full mt-0.5 bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="text-[10px] text-slate-400">Latitude</label>
                  <input
                    type="text"
                    value={simLat}
                    onChange={e => setSimLat(e.target.value)}
                    className="w-full mt-0.5 bg-slate-900 border border-slate-800 rounded-lg px-2 py-1 text-xs text-white font-mono"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-400">Longitude</label>
                  <input
                    type="text"
                    value={simLng}
                    onChange={e => setSimLng(e.target.value)}
                    className="w-full mt-0.5 bg-slate-900 border border-slate-800 rounded-lg px-2 py-1 text-xs text-white font-mono"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-400">Battery %</label>
                  <input
                    type="number"
                    value={simBattery}
                    onChange={e => setSimBattery(Number(e.target.value))}
                    className="w-full mt-0.5 bg-slate-900 border border-slate-800 rounded-lg px-2 py-1 text-xs text-white font-mono"
                  />
                </div>
              </div>

              {/* Real Microphone & Live Camera Capture Tools */}
              <div className="p-3 bg-slate-900/90 rounded-xl border border-slate-800 space-y-2">
                <div className="text-[11px] font-bold text-slate-300 flex items-center justify-between">
                  <span>Device Sensor Capture (Live Mic & Camera)</span>
                  <span className="text-[9px] font-mono text-cyan-400">WebRTC Active</span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {/* Live Microphone Recorder */}
                  <div className="space-y-1">
                    <button
                      type="button"
                      onClick={startMicrophoneRecording}
                      disabled={isRecordingMic}
                      className={`w-full py-1.5 px-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                        isRecordingMic
                          ? 'bg-pink-600 text-white animate-pulse'
                          : recordedVoiceUrl
                          ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                          : 'bg-slate-800 hover:bg-slate-700 text-pink-300 border border-pink-500/30'
                      }`}
                    >
                      <Mic className="w-3.5 h-3.5" />
                      <span>{isRecordingMic ? `Recording (${recordingSeconds}s)...` : recordedVoiceUrl ? '✓ 5s Mic Audio Captured' : 'Record 5s Mic Voice'}</span>
                    </button>
                    {recordedVoiceUrl && (
                      <div className="text-[9px] text-emerald-400 font-mono text-center">
                        ✓ Real audio attached to payload
                      </div>
                    )}
                  </div>

                  {/* Live Camera Snapshot */}
                  <div className="space-y-1">
                    {!isCameraActive ? (
                      <button
                        type="button"
                        onClick={startCameraCapture}
                        className={`w-full py-1.5 px-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                          capturedPhotoUrl
                            ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                            : 'bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-cyan-500/30'
                        }`}
                      >
                        <Camera className="w-3.5 h-3.5" />
                        <span>{capturedPhotoUrl ? '✓ Camera Photo Captured' : 'Capture Live Photo'}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={capturePhotoFromCamera}
                        className="w-full py-1.5 px-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all animate-pulse"
                      >
                        <Camera className="w-3.5 h-3.5" />
                        <span>Snap Photo Now</span>
                      </button>
                    )}
                    {capturedPhotoUrl && (
                      <div className="text-[9px] text-emerald-400 font-mono text-center">
                        ✓ Camera image attached
                      </div>
                    )}
                  </div>
                </div>

                {/* Camera Live Stream Preview Box if camera is active */}
                {isCameraActive && (
                  <div className="relative aspect-video w-full bg-black rounded-lg overflow-hidden border border-cyan-500/50 mt-2">
                    <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover" />
                    <div className="absolute top-1 left-1 px-1.5 py-0.5 bg-black/70 rounded text-[9px] font-mono text-red-400 font-bold">
                      LIVE CAMERA STREAM
                    </div>
                  </div>
                )}
              </div>

              {/* Submit Trigger Button */}
              <button
                onClick={handleTriggerSimulatedSos}
                disabled={isSubmitting}
                className="w-full py-2.5 bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition-all shadow-lg flex items-center justify-center gap-2"
              >
                <ShieldAlert className="w-4 h-4" />
                {isSubmitting ? 'Transmitting to Command Center...' : 'Simulate Citizen SOS Button Press'}
              </button>

              {lastResponse && (
                <div className={`p-3 rounded-lg text-xs font-mono border ${
                  lastResponse.success ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-300' : 'bg-red-950/40 border-red-500/40 text-red-300'
                }`}>
                  <div className="font-bold flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5" />
                    {lastResponse.success ? 'SOS Ingested & Dispatched' : 'Error'}
                  </div>
                  <div className="mt-1 text-[11px] text-slate-300">{lastResponse.message}</div>
                  {lastResponse.sosId && (
                    <div className="mt-1 text-[10px] text-cyan-400">
                      SOS ID: {lastResponse.sosId} • ETA: ~{lastResponse.etaMinutes || 3} mins
                    </div>
                  )}
                </div>
              )}
            </div>

          </div>

          {/* Right Column: Code Snippets & API Docs */}
          <div className="lg:col-span-6 space-y-4 flex flex-col justify-between">
            
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                  <Code2 className="w-4 h-4 text-blue-400" />
                  Integration Code (Copy to Citizen App)
                </div>

                <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-lg border border-slate-800 text-[11px]">
                  {(['firestore', 'fetch', 'curl', 'react'] as const).map(tab => (
                    <button
                      key={tab}
                      onClick={() => setActiveCodeTab(tab)}
                      className={`px-2.5 py-0.5 rounded-md font-mono transition-colors ${
                        activeCodeTab === tab ? 'bg-blue-600 text-white font-bold' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {tab.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>

              {/* Code Snippet Box */}
              <div className="relative bg-slate-950 rounded-xl border border-slate-800 p-3 font-mono text-[11px] text-slate-300 overflow-x-auto max-h-72">
                <button
                  onClick={() => handleCopy(getActiveCode(), activeCodeTab)}
                  className="absolute top-2.5 right-2.5 px-2 py-1 bg-slate-800/80 hover:bg-slate-700 text-slate-300 rounded text-[10px] font-sans flex items-center gap-1 transition-colors border border-slate-700"
                >
                  {copiedTab === activeCodeTab ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  {copiedTab === activeCodeTab ? 'Copied' : 'Copy'}
                </button>

                <pre className="text-[11px] leading-relaxed">
                  {getActiveCode()}
                </pre>
              </div>
            </div>

            {/* Live Webhook Endpoints Reference Card */}
            <div className="bg-slate-950/60 p-4 rounded-xl border border-slate-800 space-y-2.5">
              <div className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-emerald-400" />
                Live Command Center API Specs
              </div>

              <div className="space-y-1.5 text-[11px] font-mono">
                <div className="flex items-center justify-between p-2 rounded-lg bg-slate-900 border border-slate-800/80">
                  <div>
                    <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 font-bold mr-2 text-[9px]">POST</span>
                    <span className="text-slate-200">/api/v1/sos</span>
                  </div>
                  <span className="text-slate-500 text-[10px]">Ingest Citizen Emergency</span>
                </div>

                <div className="flex items-center justify-between p-2 rounded-lg bg-slate-900 border border-slate-800/80">
                  <div>
                    <span className="px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-400 font-bold mr-2 text-[9px]">GET</span>
                    <span className="text-slate-200">/api/v1/sos/:id/tracking</span>
                  </div>
                  <span className="text-slate-500 text-[10px]">Live Police Car GPS & Status</span>
                </div>

                <div className="flex items-center justify-between p-2 rounded-lg bg-slate-900 border border-slate-800/80">
                  <div>
                    <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-400 font-bold mr-2 text-[9px]">POST</span>
                    <span className="text-slate-200">/api/v1/sos/:id/resolve</span>
                  </div>
                  <span className="text-slate-500 text-[10px]">Terminate on Scene Arrival</span>
                </div>
              </div>
            </div>

            {/* Footer Close Button */}
            <div className="pt-2 flex justify-end">
              <button
                onClick={onClose}
                className="px-5 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-semibold transition-colors"
              >
                Close Panel
              </button>
            </div>

          </div>

        </div>

      </div>
    </div>
  );
};
