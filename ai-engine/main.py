import os
import time
import json
import httpx
from typing import Dict, List, Any, Optional
from fastapi import FastAPI, HTTPException, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from pipeline import CameraPipeline

app = FastAPI(
    title='Nagpur Women Safety AI Surveillance CV Microservice',
    description='YOLOv8/v11 Multi-Object Tracking, Behavior FSMs, Homography Projection, and Compound Temporal Risk Calculus',
    version='2.0.0'
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=['*'],
    allow_credentials=True,
    allow_methods=['*'],
    allow_headers=['*']
)

# Load camera profiles
camera_profiles = {}
try:
    with open(os.path.join(os.path.dirname(__file__), 'config', 'camera_profiles.json'), 'r') as f:
        profiles_list = json.load(f)
        for p in profiles_list:
            camera_profiles[p['id']] = p
except Exception as e:
    print(f"[AI-Engine] Could not load camera_profiles.json ({e})")

pipelines: Dict[str, CameraPipeline] = {}

def get_or_create_pipeline(camera_id: str) -> CameraPipeline:
    if camera_id not in pipelines:
        profile = camera_profiles.get(camera_id, {'id': camera_id})
        pipelines[camera_id] = CameraPipeline(camera_id, camera_profile=profile)
    return pipelines[camera_id]

# Request Models
class ObservationItem(BaseModel):
    cameraId: str
    zoneId: Optional[str] = 'zone-sitabuldi'
    locationLabel: Optional[str] = 'Nagpur CCTV Sector'
    signal: str
    confidence: float = Field(default=0.85, ge=0, le=1)
    isNightMode: Optional[bool] = False

class ScenarioFrameRequest(BaseModel):
    cameraId: str
    scenarioName: str
    detections: List[Dict[str, Any]]
    isNightMode: Optional[bool] = False
    passengerEgress: Optional[bool] = False

@app.get('/health')
def health():
    return {
        'status': 'ok',
        'service': 'nagpur-ai-surveillance-engine',
        'active_cameras': len(pipelines),
        'automatic_sos': False,
        'normal_interaction_protection': True
    }

@app.get('/api/cameras')
def list_cameras():
    return {'cameras': list(camera_profiles.values())}

@app.post('/observe')
async def observe(item: ObservationItem):
    pipeline = get_or_create_pipeline(item.cameraId)
    result = pipeline.observe(item.signal, item.confidence, time.time())
    
    # Forward observation to backend gateway
    gateway_url = os.getenv('GATEWAY_URL', 'http://localhost:5000')
    payload = {
        'cameraId': item.cameraId,
        'zoneId': item.zoneId,
        'locationLabel': item.locationLabel,
        'signals': result['signals'],
        'confidence': item.confidence,
        'durationSeconds': result['durationSeconds']
    }
    
    try:
        async with httpx.AsyncClient(timeout=3) as client:
            resp = await client.post(f"{gateway_url}/api/risk-events", json=payload)
            gw_status = resp.status_code
    except Exception as e:
        gw_status = f"Gateway unavailable ({str(e)})"

    return {
        'gatewayStatus': gw_status,
        'automaticSosCreated': False,
        'correlation': result
    }

@app.post('/api/pipeline/process-frame')
async def process_frame(req: ScenarioFrameRequest):
    """
    Executes complete end-to-end detection, tracking, homography, behavior analysis,
    and decaying risk score on a structured frame.
    """
    pipeline = get_or_create_pipeline(req.cameraId)
    telemetry = pipeline.process_frame(
        scenario_detections=req.detections,
        is_night_mode=req.isNightMode or False,
        passenger_egress_flag=req.passengerEgress or False
    )

    # If qualifies for alert, notify gateway
    if telemetry['qualifies_for_alert']:
        gateway_url = os.getenv('GATEWAY_URL', 'http://localhost:5000')
        payload = {
            'cameraId': req.cameraId,
            'zoneId': camera_profiles.get(req.cameraId, {}).get('zoneId', 'zone-sitabuldi'),
            'locationLabel': camera_profiles.get(req.cameraId, {}).get('label', 'Nagpur Hotspot'),
            'signals': telemetry['signals'],
            'confidence': 0.92,
            'durationSeconds': 45.0,
            'riskScore': telemetry['risk_score'],
            'reasons': telemetry['reasons']
        }
        try:
            async with httpx.AsyncClient(timeout=2) as client:
                await client.post(f"{gateway_url}/api/risk-events", json=payload)
        except Exception:
            pass

    return telemetry

@app.post('/api/videos/analyze')
async def analyze_video(video_metadata: Dict[str, Any]):
    """
    Video footage upload / test analyzer endpoint.
    Processes video clip and extracts behavioral risk trajectory timeline.
    """
    camera_id = video_metadata.get('cameraId', 'CAM-SIT-12')
    pipeline = get_or_create_pipeline(camera_id)
    
    # Analyze video timeline
    timeline_frames = video_metadata.get('frames', [])
    results = []
    
    for f in timeline_frames:
        t_res = pipeline.process_frame(
            scenario_detections=f.get('detections', []),
            is_night_mode=video_metadata.get('isNightMode', False),
            passenger_egress_flag=f.get('passengerEgress', False)
        )
        results.append(t_res)

    max_risk = max([r['risk_score'] for r in results]) if results else 0
    
    return {
        'cameraId': camera_id,
        'totalFramesProcessed': len(results),
        'maxRiskScore': max_risk,
        'overallRiskLevel': 'RED' if max_risk >= 80 else 'ORANGE' if max_risk >= 65 else 'YELLOW' if max_risk >= 35 else 'GREEN',
        'requiresOperatorReview': max_risk >= 65,
        'summary': f"Processed {len(results)} frames. Max risk score: {max_risk}/100.",
        'timeline': results
    }

if __name__ == '__main__':
    import uvicorn
    uvicorn.run(app, host='0.0.0.0', port=8000)
