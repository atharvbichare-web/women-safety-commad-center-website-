import React, { useState } from 'react';
import { 
  Database, 
  Server, 
  BrainCircuit, 
  Check, 
  Copy
} from 'lucide-react';

export const ArchitectureDocs: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'SCHEMA' | 'SERVER' | 'ML'>('SCHEMA');
  const [copied, setCopied] = useState(false);

  const copyCode = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const schemaSql = `-- PostgreSQL + PostGIS Spatial Schema for Nagpur Police CAD
CREATE EXTENSION IF NOT EXISTS postgis;

-- 1. Geo-Zones
CREATE TABLE nagpur_geo_zones (
    id VARCHAR(50) PRIMARY KEY,
    zone_name VARCHAR(150) NOT NULL,
    police_station VARCHAR(150) NOT NULL,
    boundary_geom GEOMETRY(Polygon, 4326) NOT NULL,
    risk_score NUMERIC(4,3) DEFAULT 0.500
);
CREATE INDEX idx_zones_geom ON nagpur_geo_zones USING GIST (boundary_geom);

-- 2. Patrol Fleet GPS
CREATE TABLE patrol_units (
    id VARCHAR(50) PRIMARY KEY,
    call_sign VARCHAR(100) UNIQUE NOT NULL,
    vehicle_type VARCHAR(50) NOT NULL,
    current_location GEOMETRY(Point, 4326) NOT NULL,
    status VARCHAR(50) DEFAULT 'IDLE' -- IDLE, ON_PATROL, DISPATCHED
);
CREATE INDEX idx_patrol_geom ON patrol_units USING GIST (current_location);

-- 3. SOS Ingestion
CREATE TABLE sos_alerts (
    id VARCHAR(50) PRIMARY KEY,
    caller_name VARCHAR(150) NOT NULL,
    caller_phone VARCHAR(20) NOT NULL,
    emergency_type VARCHAR(50) NOT NULL,
    caller_location GEOMETRY(Point, 4326) NOT NULL,
    status VARCHAR(50) DEFAULT 'ACTIVE'
);
CREATE INDEX idx_sos_geom ON sos_alerts USING GIST (caller_location);`;

  const nodeServerJs = `// Node.js + Socket.io Real-Time Dispatch Gateway
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

io.on('connection', (socket) => {
  socket.on('join_station', (stationId) => {
    socket.join(\`station:\${stationId}\`);
  });

  socket.on('emergency_sos_trigger', async (sosPayload) => {
    io.emit('cad_new_emergency', sosPayload);
  });

  socket.on('pcr_gps_drift', (locationUpdate) => {
    io.emit('pcr_location_update', locationUpdate);
  });
});

server.listen(4000, () => console.log('CAD Socket Server on :4000'));`;

  const pythonMl = `# FastAPI + Scikit-Learn Random Forest Service
from fastapi import FastAPI
import joblib
import numpy as np

app = FastAPI(title="Nagpur Police ML Risk API")
model = joblib.load("nagpur_crime_rf_v2.pkl")

@app.post("/predict_risk")
def predict_zone_risk(zone_id: str, hour: int, day_of_week: int, is_festival: bool):
    features = np.array([[hour, day_of_week, int(is_festival)]])
    risk_prob = float(model.predict_proba(features)[0][1])
    return {
        "zone_id": zone_id,
        "risk_score": round(risk_prob, 3),
        "priority": "HIGH" if risk_prob > 0.65 else "MEDIUM"
    }`;

  const currentCode = activeTab === 'SCHEMA' ? schemaSql : activeTab === 'SERVER' ? nodeServerJs : pythonMl;

  return (
    <div className="p-5 bg-slate-950 min-h-[calc(100vh-105px)] text-white space-y-5 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800">
        <div>
          <h2 className="text-base font-semibold text-white">
            System Architecture & Specifications
          </h2>
          <p className="text-xs text-slate-400">
            Database schema, real-time WebSocket server, and ML inference service specs
          </p>
        </div>

        <button
          onClick={() => copyCode(currentCode)}
          className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-medium text-slate-200 transition-colors flex items-center gap-1.5"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? 'Copied' : 'Copy Code'}</span>
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-slate-800 pb-2">
        <button
          onClick={() => setActiveTab('SCHEMA')}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
            activeTab === 'SCHEMA' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white bg-slate-900 border border-slate-800'
          }`}
        >
          PostGIS Schema (SQL)
        </button>
        <button
          onClick={() => setActiveTab('SERVER')}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
            activeTab === 'SERVER' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white bg-slate-900 border border-slate-800'
          }`}
        >
          Socket.io Gateway (Node.js)
        </button>
        <button
          onClick={() => setActiveTab('ML')}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
            activeTab === 'ML' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white bg-slate-900 border border-slate-800'
          }`}
        >
          Risk Inference API (Python)
        </button>
      </div>

      {/* Code Block */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 overflow-x-auto">
        <pre className="font-mono text-xs text-slate-300 leading-relaxed">
          <code>{currentCode}</code>
        </pre>
      </div>
    </div>
  );
};
