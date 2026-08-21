import L from 'leaflet';

export interface NormalizedVehicleLocation {
  lat: number;
  lng: number;
  isValid: boolean;
}

/**
 * Normalizes vehicle coordinates from any structure:
 * - latitude / lat, longitude / lng
 * - location.latitude, location.longitude
 * - currentLocation.latitude, currentLocation.longitude
 * - currentLocation array [lat, lng] or [lng, lat]
 * - coordinates array [lat, lng] or [lng, lat]
 */
export function normalizeVehicleLocation(vehicle: any): NormalizedVehicleLocation {
  if (!vehicle) {
    return { lat: NaN, lng: NaN, isValid: false };
  }

  let rawLat: any = undefined;
  let rawLng: any = undefined;

  // 1. Direct properties: vehicle.latitude / vehicle.lat
  if (vehicle.latitude !== undefined && vehicle.latitude !== null) rawLat = vehicle.latitude;
  else if (vehicle.lat !== undefined && vehicle.lat !== null) rawLat = vehicle.lat;

  if (vehicle.longitude !== undefined && vehicle.longitude !== null) rawLng = vehicle.longitude;
  else if (vehicle.lng !== undefined && vehicle.lng !== null) rawLng = vehicle.lng;

  // 2. Nested object: vehicle.location.latitude / vehicle.location.lat
  if (rawLat === undefined && vehicle.location && typeof vehicle.location === 'object') {
    if (vehicle.location.latitude !== undefined && vehicle.location.latitude !== null) rawLat = vehicle.location.latitude;
    else if (vehicle.location.lat !== undefined && vehicle.location.lat !== null) rawLat = vehicle.location.lat;
  }
  if (rawLng === undefined && vehicle.location && typeof vehicle.location === 'object') {
    if (vehicle.location.longitude !== undefined && vehicle.location.longitude !== null) rawLng = vehicle.location.longitude;
    else if (vehicle.location.lng !== undefined && vehicle.location.lng !== null) rawLng = vehicle.location.lng;
  }

  // 3. Nested object: vehicle.currentLocation.latitude / vehicle.currentLocation.lat
  if (rawLat === undefined && vehicle.currentLocation && typeof vehicle.currentLocation === 'object' && !Array.isArray(vehicle.currentLocation)) {
    if (vehicle.currentLocation.latitude !== undefined && vehicle.currentLocation.latitude !== null) rawLat = vehicle.currentLocation.latitude;
    else if (vehicle.currentLocation.lat !== undefined && vehicle.currentLocation.lat !== null) rawLat = vehicle.currentLocation.lat;
  }
  if (rawLng === undefined && vehicle.currentLocation && typeof vehicle.currentLocation === 'object' && !Array.isArray(vehicle.currentLocation)) {
    if (vehicle.currentLocation.longitude !== undefined && vehicle.currentLocation.longitude !== null) rawLng = vehicle.currentLocation.longitude;
    else if (vehicle.currentLocation.lng !== undefined && vehicle.currentLocation.lng !== null) rawLng = vehicle.currentLocation.lng;
  }

  // 4. Array formats: vehicle.currentLocation: [lat, lng] or vehicle.coordinates: [lat, lng]
  if (rawLat === undefined && Array.isArray(vehicle.currentLocation) && vehicle.currentLocation.length >= 2) {
    rawLat = vehicle.currentLocation[0];
    rawLng = vehicle.currentLocation[1];
  }
  if (rawLat === undefined && Array.isArray(vehicle.coordinates) && vehicle.coordinates.length >= 2) {
    rawLat = vehicle.coordinates[0];
    rawLng = vehicle.coordinates[1];
  }
  if (rawLat === undefined && Array.isArray(vehicle.position) && vehicle.position.length >= 2) {
    rawLat = vehicle.position[0];
    rawLng = vehicle.position[1];
  }

  const lat = Number(rawLat);
  const lng = Number(rawLng);

  // Validate coordinates: finite numbers, within [-90, 90] and [-180, 180], and not 0,0
  const isValid =
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180 &&
    !(lat === 0 && lng === 0);

  if (!isValid) {
    console.warn('⚠️ [FleetLocation] Invalid vehicle coordinates ignored:', {
      id: vehicle.id || vehicle.vehicleNumber || 'Unknown',
      rawLat,
      rawLng,
      lat,
      lng
    });
  }

  return { lat, lng, isValid };
}

/**
 * Fits Leaflet map bounds around all valid fleet vehicle coordinates
 */
export function autoFitFleetBounds(map: L.Map, vehicles: any[]): boolean {
  if (!map || !Array.isArray(vehicles) || vehicles.length === 0) return false;

  const bounds = L.latLngBounds([]);
  let validCount = 0;

  vehicles.forEach(vehicle => {
    const { lat, lng, isValid } = normalizeVehicleLocation(vehicle);
    if (isValid) {
      bounds.extend([lat, lng]);
      validCount++;
    }
  });

  if (validCount > 0 && bounds.isValid()) {
    map.fitBounds(bounds, {
      padding: [50, 50],
      maxZoom: 15,
      animate: true
    });
    return true;
  }

  return false;
}
