import { 
  NAGPUR_BOUNDS, 
  NAGPUR_CENTER, 
  NAGPUR_GEO_ZONES 
} from '../data/nagpurData';
import { 
  PatrolUnit, 
  GeoZone, 
  MLZoneRiskResult, 
  RecommendedPatrolRoute 
} from '../types';

export class SpatialDispatchEngine {
  /**
   * Normalizes coordinates between GeoJSON [lng, lat] and Leaflet/Google Maps [lat, lng]
   */
  public static normalizeCoordinates(
    coords: [number, number],
    sourceFormat: 'geojson' | 'leaflet' = 'geojson'
  ): [number, number] {
    if (sourceFormat === 'geojson') {
      const [lng, lat] = coords;
      return [lat, lng];
    }
    return coords;
  }

  /**
   * Calculates Haversine distance in kilometers between two geo coordinates [lat, lng]
   */
  public static calculateDistanceKm(
    point1: [number, number],
    point2: [number, number]
  ): number {
    const [lat1, lon1] = point1;
    const [lat2, lon2] = point2;

    const R = 6371; // Earth's mean radius in km
    const dLat = this.deg2rad(lat2 - lat1);
    const dLon = this.deg2rad(lon2 - lon1);

    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(this.deg2rad(lat1)) *
        Math.cos(this.deg2rad(lat2)) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return Number((R * c).toFixed(2));
  }

  /**
   * Calculates Haversine distance in meters between two geo coordinates [lat, lng]
   */
  public static calculateDistanceMeters(
    point1: [number, number],
    point2: [number, number]
  ): number {
    const [lat1, lon1] = point1;
    const [lat2, lon2] = point2;

    const R = 6371000; // Earth mean radius in meters
    const dLat = this.deg2rad(lat2 - lat1);
    const dLon = this.deg2rad(lon2 - lon1);

    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(this.deg2rad(lat1)) *
        Math.cos(this.deg2rad(lat2)) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return Number((R * c).toFixed(1));
  }

  private static deg2rad(deg: number): number {
    return deg * (Math.PI / 180);
  }

  /**
   * Calculates geographic compass bearing (0-360 degrees) from start to end point
   */
  public static calculateBearing(
    start: [number, number],
    end: [number, number]
  ): number {
    const lat1 = this.deg2rad(start[0]);
    const lon1 = this.deg2rad(start[1]);
    const lat2 = this.deg2rad(end[0]);
    const lon2 = this.deg2rad(end[1]);

    const y = Math.sin(lon2 - lon1) * Math.cos(lat2);
    const x = Math.cos(lat1) * Math.sin(lat2) -
              Math.sin(lat1) * Math.cos(lat2) * Math.cos(lon2 - lon1);
    const brng = Math.atan2(y, x);
    return Math.round(((brng * 180 / Math.PI) + 360) % 360);
  }

  /**
   * Generates interpolated GPS route points with Bezier curves
   */
  public static interpolatePath(
    start: [number, number],
    end: [number, number],
    steps: number = 20
  ): [number, number][] {
    const points: [number, number][] = [];
    // Slight curve to avoid straight-line artifact
    const midLat = (start[0] + end[0]) / 2 + (Math.random() - 0.5) * 0.0015;
    const midLng = (start[1] + end[1]) / 2 + (Math.random() - 0.5) * 0.0015;

    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      // Quadratic Bezier interpolation
      const lat = (1 - t) * (1 - t) * start[0] + 2 * (1 - t) * t * midLat + t * t * end[0];
      const lng = (1 - t) * (1 - t) * start[1] + 2 * (1 - t) * t * midLng + t * t * end[1];
      points.push([Number(lat.toFixed(6)), Number(lng.toFixed(6))]);
    }
    return points;
  }

  /**
   * Generates a multi-segment trajectory connecting multiple waypoints
   */
  public static generateMultiSegmentPath(
    origin: [number, number],
    waypoints: [number, number][],
    pointsPerSegment: number = 14
  ): [number, number][] {
    const fullPath: [number, number][] = [];
    let current = origin;

    for (let w = 0; w < waypoints.length; w++) {
      const target = waypoints[w];
      const segment = this.interpolatePath(current, target, pointsPerSegment);
      // Avoid duplicate joining point
      if (fullPath.length > 0) segment.shift();
      fullPath.push(...segment);
      current = target;
    }

    return fullPath;
  }

  /**
   * Calculates Estimated Time of Arrival (ETA) in minutes given distance and speed
   */
  public static calculateEtaMinutes(
    distanceKm: number,
    speedKmph: number = 45
  ): number {
    if (speedKmph <= 0) return 99;
    const hours = distanceKm / speedKmph;
    const minutes = Math.ceil(hours * 60);
    // Add 1-2 minutes for traffic & intersection navigation
    return Math.max(1, minutes + 1);
  }

  /**
   * Checks if given coordinates fall inside Nagpur Municipal Corporation / District bounds
   */
  public static isWithinNagpurBounds(lat: number, lng: number): boolean {
    return (
      lat >= NAGPUR_BOUNDS.minLat &&
      lat <= NAGPUR_BOUNDS.maxLat &&
      lng >= NAGPUR_BOUNDS.minLng &&
      lng <= NAGPUR_BOUNDS.maxLng
    );
  }

  /**
   * Finds the closest patrol units to an emergency coordinate
   */
  public static findClosestPatrolUnits(
    incidentCoords: [number, number],
    patrolUnits: PatrolUnit[],
    maxRadiusKm: number = 12.0
  ): { unit: PatrolUnit; distanceKm: number; etaMinutes: number }[] {
    const mapped = patrolUnits
      .map(unit => {
        const distanceKm = this.calculateDistanceKm(incidentCoords, unit.currentLocation);
        const etaMinutes = this.calculateEtaMinutes(distanceKm, unit.speedKmph || 45);
        return { unit, distanceKm, etaMinutes };
      });

    const withinRadius = mapped.filter(item => item.distanceKm <= maxRadiusKm);
    if (withinRadius.length === 0) {
      return mapped.sort((a, b) => a.distanceKm - b.distanceKm).slice(0, 3);
    }

    return withinRadius.sort((a, b) => a.distanceKm - b.distanceKm);
  }

  /**
   * Computes optimal recommended dynamic patrol routes connecting high-risk zones
   * with each patrol unit team in the fleet based on live shifting ML risk forecasts
   */
  public static generateRecommendedPatrolRoutes(
    riskPredictions: MLZoneRiskResult[],
    patrolUnits: PatrolUnit[]
  ): RecommendedPatrolRoute[] {
    const routes: RecommendedPatrolRoute[] = [];
    const assignedZoneIds = new Set<string>();

    // Sort zones by current predicted risk score descending
    const highRiskSortedZones = [...NAGPUR_GEO_ZONES].sort((a, b) => {
      const predA = riskPredictions.find(p => p.zoneId === a.id);
      const predB = riskPredictions.find(p => p.zoneId === b.id);
      const riskA = predA?.riskScore ?? a.currentRiskScore;
      const riskB = predB?.riskScore ?? b.currentRiskScore;
      return riskB - riskA;
    });

    // Map each patrol unit to a dedicated ML-suggested sector based on proximity & risk
    patrolUnits.forEach((unit, idx) => {
      // Find candidate zones sorted by proximity to unit's base or current position, prioritizing unassigned high-risk zones
      const sortedZones = [...highRiskSortedZones].sort((a, b) => {
        const predA = riskPredictions.find(p => p.zoneId === a.id);
        const predB = riskPredictions.find(p => p.zoneId === b.id);
        const riskScoreA = predA?.riskScore ?? a.currentRiskScore;
        const riskScoreB = predB?.riskScore ?? b.currentRiskScore;

        const distA = this.calculateDistanceKm(unit.currentLocation, a.center);
        const distB = this.calculateDistanceKm(unit.currentLocation, b.center);

        // Heavy weight on risk score to prioritize dangerous hotspots, with realistic travel proximity
        const isAssignedA = assignedZoneIds.has(a.id) ? 0.3 : 1.0;
        const isAssignedB = assignedZoneIds.has(b.id) ? 0.3 : 1.0;

        const weightA = (riskScoreA * 2.2 * isAssignedA) - (distA * 0.05);
        const weightB = (riskScoreB * 2.2 * isAssignedB) - (distB * 0.05);
        return weightB - weightA;
      });

      // Select top sector for this team
      const assignedZone = sortedZones[0] || highRiskSortedZones[idx % highRiskSortedZones.length];
      assignedZoneIds.add(assignedZone.id);

      const prediction = riskPredictions.find(p => p.zoneId === assignedZone.id);
      const riskScore = prediction?.riskScore ?? assignedZone.currentRiskScore;
      const topFactors = prediction?.topRiskFactors || assignedZone.vulnerabilityFactors;
      const primaryFactor = topFactors[0] || 'High Incident Density';

      // Build 3-4 realistic landmark checkpoints around this sector
      const landmarks = assignedZone.keyLandmarks;
      const waypoints = landmarks.slice(0, 4).map((lm, lIdx) => {
        // Offset coordinates slightly from zone center to simulate realistic landmark circuit
        const angle = (lIdx / landmarks.length) * 2 * Math.PI;
        const offsetLat = Math.sin(angle) * 0.0055;
        const offsetLng = Math.cos(angle) * 0.0055;
        const wpCoords: [number, number] = [
          Number((assignedZone.center[0] + offsetLat).toFixed(5)),
          Number((assignedZone.center[1] + offsetLng).toFixed(5))
        ];

        const checkpointFactor = topFactors[lIdx % topFactors.length] || primaryFactor;

        return {
          name: `${lm} (${assignedZone.name.split(' ')[0]})`,
          coordinates: wpCoords,
          riskScore: Number((riskScore * (1 - (lIdx * 0.04))).toFixed(2)),
          riskReason: `ML Hotspot #${lIdx + 1}: ${checkpointFactor} (Risk: ${Math.round(riskScore * 100)}%)`
        };
      });

      // Calculate total circuit distance
      let totalDist = this.calculateDistanceKm(unit.currentLocation, waypoints[0]?.coordinates || assignedZone.center);
      for (let i = 0; i < waypoints.length - 1; i++) {
        totalDist += this.calculateDistanceKm(waypoints[i].coordinates, waypoints[i + 1].coordinates);
      }
      totalDist = Number(totalDist.toFixed(1));

      const estMinutes = Math.max(12, Math.round((totalDist / 28) * 60) + (waypoints.length * 4));

      routes.push({
        unitId: unit.id,
        unitCallSign: unit.callSign,
        suggestedAreaName: assignedZone.name,
        targetZoneId: assignedZone.id,
        priorityScore: riskScore,
        estimatedCoverageMinutes: estMinutes,
        totalDistanceKm: totalDist,
        waypoints,
        summary: `ML Suggested ${assignedZone.name} Circuit covering ${waypoints.map(w => w.name.split(' (')[0]).join(' ➔ ')} (${primaryFactor}).`
      });
    });

    return routes;
  }
}
