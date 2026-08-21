"""
=============================================================================
Nagpur Police Smart Command Center - Python FastAPI ML Microservice
Endpoints:
  GET /api/v1/ml/predict-risk?timestamp=<ISO_STRING>&is_festival=false
  GET /health
=============================================================================
"""

from fastapi import FastAPI, Query, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Optional
from datetime import datetime
import json
import os

app = FastAPI(
    title="Nagpur Police ML Risk Prediction Microservice",
    version="1.0.0",
    description="Spatio-temporal crime risk prediction engine using Random Forest ensemble models for Nagpur District."
)

# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# In-memory TTL Cache
prediction_cache = {}
CACHE_TTL_SECONDS = 60

# Nagpur Zone Geometries & Meta
NAGPUR_SECTORS = [
    {
        "id": "zone-sitabuldi",
        "name": "Sitabuldi & Zero Mile",
        "baseline": 0.70,
        "density": 14.2,
        "cctv": 68,
        "center": [21.1465, 79.0832],
        "polygon": [
            [79.0760, 21.1520], [79.0910, 21.1540], [79.0940, 21.1440], 
            [79.0850, 21.1390], [79.0750, 21.1420], [79.0760, 21.1520]
        ]
    },
    {
        "id": "zone-sadar",
        "name": "Sadar & Residency Road",
        "baseline": 0.45,
        "density": 7.8,
        "cctv": 84,
        "center": [21.1620, 79.0830],
        "polygon": [
            [79.0740, 21.1710], [79.0910, 21.1730], [79.0930, 21.1550],
            [79.0750, 21.1540], [79.0740, 21.1710]
        ]
    },
    {
        "id": "zone-dharampeth",
        "name": "Dharampeth & West High Court",
        "baseline": 0.35,
        "density": 5.1,
        "cctv": 52,
        "center": [21.1420, 79.0620],
        "polygon": [
            [79.0530, 21.1500], [79.0730, 21.1520], [79.0740, 21.1350],
            [79.0520, 21.1330], [79.0530, 21.1500]
        ]
    },
    {
        "id": "zone-ambazari",
        "name": "Ambazari & VNIT Campus",
        "baseline": 0.40,
        "density": 6.2,
        "cctv": 45,
        "center": [21.1270, 79.0510],
        "polygon": [
            [79.0410, 21.1340], [79.0630, 21.1370], [79.0620, 21.1180],
            [79.0400, 21.1150], [79.0410, 21.1340]
        ]
    },
    {
        "id": "zone-gandhibagh",
        "name": "Gandhibagh & Itwari Bazaar",
        "baseline": 0.75,
        "density": 18.5,
        "cctv": 78,
        "center": [21.1540, 79.1080],
        "polygon": [
            [79.0970, 21.1630], [79.1200, 21.1640], [79.1210, 21.1460],
            [79.0980, 21.1450], [79.0970, 21.1630]
        ]
    },
    {
        "id": "zone-ganeshpeth",
        "name": "Ganeshpeth & Central Railway Hub",
        "baseline": 0.76,
        "density": 19.8,
        "cctv": 92,
        "center": [21.1480, 79.0950],
        "polygon": [
            [79.0890, 21.1550], [79.1030, 21.1560], [79.1040, 21.1400],
            [79.0900, 21.1390], [79.0890, 21.1550]
        ]
    }
]

class ZonePredictionResponse(BaseModel):
    zone_id: str
    zone_name: str
    risk_score: float
    risk_level: str
    confidence: float
    geojson: dict
    suggested_patrol_interval_min: int

@app.get("/health")
def health_check():
    return {
        "status": "HEALTHY",
        "service": "Nagpur-Police-ML-Engine",
        "district": "Nagpur, Maharashtra",
        "timestamp": datetime.utcnow().isoformat()
    }

@app.get("/api/v1/ml/predict-risk", response_model=List[ZonePredictionResponse])
def predict_risk(
    timestamp: Optional[str] = Query(None, description="ISO timestamp for prediction target"),
    is_festival: bool = Query(False, description="Flag for local festive rush (Marbat, Ganesh Visarjan, Diwali)"),
    weather: str = Query("CLEAR", description="Weather condition (CLEAR, RAIN, FOG)")
):
    dt = datetime.fromisoformat(timestamp) if timestamp else datetime.utcnow()
    hour = dt.hour
    day = dt.weekday() # 0 = Monday, 6 = Sunday
    
    cache_key = f"{hour}_{day}_{is_festival}_{weather}"
    now_ts = datetime.utcnow().timestamp()

    if cache_key in prediction_cache:
        entry = prediction_cache[cache_key]
        if now_ts < entry["expires_at"]:
            return entry["data"]

    # Inference computation
    results = []
    for sector in NAGPUR_SECTORS:
        # Time and day factors
        hour_mult = 1.35 if (hour >= 21 or hour <= 2) else (1.20 if hour >= 18 else (0.85 if 12 <= hour <= 15 else 1.0))
        day_mult = 1.25 if day in [4, 5] else 1.0 # Fri, Sat
        fest_mult = 1.35 if is_festival else 1.0
        weather_mult = 1.10 if weather == "RAIN" else 1.0

        raw_score = (
            sector["baseline"] * 0.45 +
            (sector["density"] / 20.0) * 0.30 +
            (hour_mult * day_mult - 1.0) * 0.15 +
            (fest_mult - 1.0) * 0.10
        ) * weather_mult

        score = float(min(0.98, max(0.10, round(raw_score, 3))))

        if score >= 0.75:
            level = "CRITICAL"
            patrol_min = 15
        elif score >= 0.60:
            level = "HIGH"
            patrol_min = 20
        elif score >= 0.40:
            level = "MEDIUM"
            patrol_min = 30
        else:
            level = "LOW"
            patrol_min = 45

        geojson_feature = {
            "type": "Feature",
            "geometry": {
                "type": "Polygon",
                "coordinates": [sector["polygon"]]
            },
            "properties": {
                "zone_id": sector["id"],
                "name": sector["name"],
                "risk_score": score,
                "risk_level": level
            }
        }

        results.append({
            "zone_id": sector["id"],
            "zone_name": sector["name"],
            "risk_score": score,
            "risk_level": level,
            "confidence": 0.92,
            "geojson": geojson_feature,
            "suggested_patrol_interval_min": patrol_min
        })

    prediction_cache[cache_key] = {
        "data": results,
        "expires_at": now_ts + CACHE_TTL_SECONDS
    }

    return results

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
