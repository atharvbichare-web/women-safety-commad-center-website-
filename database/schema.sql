-- =========================================================================
-- NAGPUR POLICE SMART COMMAND & CONTROL CENTER (NP-CCC)
-- PostgreSQL + PostGIS Spatial Database Schema
-- Standard EPSG:4326 (WGS 84 GPS Lat/Lng Coordinates)
-- =========================================================================

-- Enable PostGIS extension for spatial queries and geometry indexing
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Officers & Command Personnel (RBAC)
CREATE TYPE officer_role AS ENUM ('SUPER_ADMIN', 'DISPATCHER', 'PATROL_COMMANDER', 'FIELD_OFFICER');

CREATE TABLE officers (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    badge_number VARCHAR(50) UNIQUE NOT NULL,
    full_name VARCHAR(150) NOT NULL,
    rank VARCHAR(100) NOT NULL,
    role officer_role NOT NULL DEFAULT 'FIELD_OFFICER',
    station_jurisdiction VARCHAR(150) NOT NULL,
    phone_number VARCHAR(20) NOT NULL,
    email VARCHAR(150) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    last_login_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_officers_badge ON officers(badge_number);

-- 2. Nagpur Police Geo-Zones & Sectors (Polygons)
CREATE TABLE nagpur_geo_zones (
    id VARCHAR(50) PRIMARY KEY,
    zone_name VARCHAR(150) NOT NULL,
    sector_code VARCHAR(50) UNIQUE NOT NULL,
    police_station VARCHAR(150) NOT NULL,
    division VARCHAR(100) NOT NULL,
    center_geom GEOMETRY(Point, 4326) NOT NULL,
    boundary_geom GEOMETRY(Polygon, 4326) NOT NULL,
    baseline_risk_score NUMERIC(4,3) DEFAULT 0.500,
    crime_density_sq_km NUMERIC(5,2) DEFAULT 0.00,
    cctv_surveillance_count INT DEFAULT 0,
    vulnerability_tags TEXT[] DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Spatial GIST index for fast point-in-polygon queries (ST_Contains, ST_Intersects)
CREATE INDEX idx_nagpur_zones_boundary_gist ON nagpur_geo_zones USING GIST (boundary_geom);
CREATE INDEX idx_nagpur_zones_center_gist ON nagpur_geo_zones USING GIST (center_geom);

-- 3. Patrol Fleet & Tactical Mobile Units
CREATE TYPE vehicle_type AS ENUM ('SCORPIO_PATROL', 'BOLERO_PCR', 'ERTIGA_INTERCEPTOR', 'BEAT_BIKE');
CREATE TYPE patrol_status AS ENUM ('IDLE', 'ON_PATROL', 'DISPATCHED', 'MAINTENANCE');

CREATE TABLE patrol_units (
    id VARCHAR(50) PRIMARY KEY,
    call_sign VARCHAR(100) UNIQUE NOT NULL,
    vehicle_reg_number VARCHAR(50) UNIQUE NOT NULL,
    vehicle_type vehicle_type NOT NULL,
    home_station VARCHAR(150) NOT NULL,
    in_charge_officer_id UUID REFERENCES officers(id),
    crew_capacity INT DEFAULT 3,
    current_location GEOMETRY(Point, 4326) NOT NULL,
    heading_degrees INT DEFAULT 0,
    speed_kmph NUMERIC(5,2) DEFAULT 0.00,
    status patrol_status DEFAULT 'IDLE',
    fuel_percentage INT DEFAULT 100,
    last_gps_ping_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_patrol_units_location_gist ON patrol_units USING GIST (current_location);
CREATE INDEX idx_patrol_units_status ON patrol_units(status);

-- 4. Historical & Live Crime Records (FIR Database)
CREATE TYPE crime_category AS ENUM (
    'VEHICLE_THEFT',
    'HOUSE_BREAKING',
    'CHAIN_SNATCHING',
    'ASSAULT',
    'WOMEN_SAFETY_EVE_TEASING',
    'NARCOTICS',
    'DRUNKEN_DRIVING',
    'CYBER_FRAUD',
    'ROBBERY_SNATCHING'
);

CREATE TABLE crime_records (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    fir_number VARCHAR(100) UNIQUE NOT NULL,
    category crime_category NOT NULL,
    incident_title TEXT NOT NULL,
    incident_timestamp TIMESTAMPTZ NOT NULL,
    day_of_week INT NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
    hour_of_day INT NOT NULL CHECK (hour_of_day BETWEEN 0 AND 23),
    location_geom GEOMETRY(Point, 4326) NOT NULL,
    zone_id VARCHAR(50) REFERENCES nagpur_geo_zones(id),
    severity_score INT DEFAULT 3 CHECK (severity_score BETWEEN 1 AND 5),
    investigation_status VARCHAR(50) DEFAULT 'UNDER_INVESTIGATION',
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_crime_records_geom_gist ON crime_records USING GIST (location_geom);
CREATE INDEX idx_crime_records_timestamp ON crime_records(incident_timestamp);
CREATE INDEX idx_crime_records_category ON crime_records(category);
CREATE INDEX idx_crime_records_zone ON crime_records(zone_id);

-- 5. Real-Time Emergency SOS Alerts (Ingested from Mobile App)
CREATE TYPE emergency_type AS ENUM (
    'WOMEN_SAFETY_THREAT',
    'PHYSICAL_ASSAULT',
    'ROBBERY_SNATCHING',
    'ROAD_ACCIDENT',
    'MEDICAL_DISTRESS',
    'STALKING_SUSPICION'
);

CREATE TYPE sos_status AS ENUM ('ACTIVE', 'ACKNOWLEDGED', 'DISPATCHED', 'RESOLVED');

CREATE TABLE sos_alerts (
    id VARCHAR(50) PRIMARY KEY,
    user_id VARCHAR(100) NOT NULL,
    caller_name VARCHAR(150) NOT NULL,
    caller_phone VARCHAR(20) NOT NULL,
    caller_gender VARCHAR(20),
    emergency_type emergency_type NOT NULL,
    caller_location GEOMETRY(Point, 4326) NOT NULL,
    street_address TEXT,
    zone_id VARCHAR(50) REFERENCES nagpur_geo_zones(id),
    status sos_status DEFAULT 'ACTIVE',
    battery_level INT,
    assigned_patrol_unit_id VARCHAR(50) REFERENCES patrol_units(id),
    eta_minutes INT,
    dispatch_notes TEXT[],
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    acknowledged_at TIMESTAMPTZ,
    resolved_at TIMESTAMPTZ
);

CREATE INDEX idx_sos_alerts_location_gist ON sos_alerts USING GIST (caller_location);
CREATE INDEX idx_sos_alerts_status ON sos_alerts(status);
CREATE INDEX idx_sos_alerts_created_at ON sos_alerts(created_at DESC);

-- =========================================================================
-- SPATIAL HELPER FUNCTIONS
-- =========================================================================

-- Function 1: Find Closest Available Patrol Unit to an SOS coordinate within N kilometers
CREATE OR REPLACE FUNCTION find_closest_patrol_unit(
    p_lat NUMERIC,
    p_lng NUMERIC,
    p_radius_meters FLOAT DEFAULT 5000
)
RETURNS TABLE (
    unit_id VARCHAR,
    call_sign VARCHAR,
    vehicle_type vehicle_type,
    distance_meters FLOAT,
    eta_minutes INT
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        pu.id AS unit_id,
        pu.call_sign,
        pu.vehicle_type,
        ST_Distance(
            pu.current_location::geography,
            ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326)::geography
        ) AS distance_meters,
        ROUND(
            (ST_Distance(
                pu.current_location::geography,
                ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326)::geography
            ) / 1000.0 / GREATEST(pu.speed_kmph, 35.0)) * 60.0 + 1
        )::INT AS eta_minutes
    FROM patrol_units pu
    WHERE pu.status IN ('IDLE', 'ON_PATROL')
      AND ST_DWithin(
          pu.current_location::geography,
          ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326)::geography,
          p_radius_meters
      )
    ORDER BY distance_meters ASC
    LIMIT 3;
END;
$$ LANGUAGE plpgsql;
