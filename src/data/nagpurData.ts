import { GeoZone, PatrolUnit, CrimeRecord, SosAlert, User } from '../types';

export const NAGPUR_CENTER: [number, number] = [21.1458, 79.0882]; // Zero Mile Stone, Nagpur
export const NAGPUR_BOUNDS = {
  minLat: 21.0500,
  maxLat: 21.2500,
  minLng: 78.9500,
  maxLng: 79.2000
};

export const INITIAL_USERS: User[] = [
  {
    id: 'off-001',
    name: 'Dr. Ravinder Singal, IPS',
    badgeNumber: 'MH-NGP-001',
    rank: 'Commissioner of Police',
    role: 'SUPER_ADMIN',
    station: 'CP Headquarters, Civil Lines',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80'
  },
  {
    id: 'off-002',
    name: 'Inspector Vijay S. Patil',
    badgeNumber: 'MH-NGP-1142',
    rank: 'Senior Police Inspector (Dispatch)',
    role: 'DISPATCHER',
    station: 'Dial 112 Central Command Cell',
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80'
  },
  {
    id: 'off-003',
    name: 'Sub-Inspector Anjali Deshmukh',
    badgeNumber: 'MH-NGP-2089',
    rank: 'Patrol Tactical Commander',
    role: 'PATROL_COMMANDER',
    station: 'Sitabuldi Police Station',
    avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80'
  }
];

export const NAGPUR_GEO_ZONES: GeoZone[] = [
  {
    id: 'zone-sitabuldi',
    name: 'Sitabuldi & Zero Mile',
    code: 'NGP-Z01',
    policeStation: 'Sitabuldi Police Station',
    division: 'Zone 2 (Central)',
    center: [21.1465, 79.0832],
    polygon: [
      [21.1520, 79.0760],
      [21.1540, 79.0910],
      [21.1440, 79.0940],
      [21.1390, 79.0850],
      [21.1420, 79.0750]
    ],
    baselineRisk: 0.68,
    currentRiskScore: 0.76,
    currentRiskLevel: 'HIGH',
    crimeDensityPerSqKm: 14.2,
    vulnerabilityFactors: ['High pedestrian transit', 'Metro interchange hub', 'Late-night retail corridors'],
    keyLandmarks: ['Zero Mile Stone', 'Sitabuldi Fort', 'Munje Square', 'Maharajbagh Zoo'],
    cctvCount: 68,
    activePatrols: 3
  },
  {
    id: 'zone-sadar',
    name: 'Sadar & Residency Road',
    code: 'NGP-Z02',
    policeStation: 'Sadar Police Station',
    division: 'Zone 2 (Central)',
    center: [21.1620, 79.0830],
    polygon: [
      [21.1710, 79.0740],
      [21.1730, 79.0910],
      [21.1550, 79.0930],
      [21.1540, 79.0750]
    ],
    baselineRisk: 0.42,
    currentRiskScore: 0.48,
    currentRiskLevel: 'MEDIUM',
    crimeDensityPerSqKm: 7.8,
    vulnerabilityFactors: ['High-end commercial restaurants', 'VIP transit zone', 'Nightlife lounges'],
    keyLandmarks: ['Raj Bhavan perimeter', 'Mount Road', 'Residency Road Market', 'Liberty Cinema Square'],
    cctvCount: 84,
    activePatrols: 2
  },
  {
    id: 'zone-dharampeth',
    name: 'Dharampeth & West High Court',
    code: 'NGP-Z03',
    policeStation: 'Ambazari / Dharampeth PS',
    division: 'Zone 1 (West)',
    center: [21.1420, 79.0620],
    polygon: [
      [21.1500, 79.0530],
      [21.1520, 79.0730],
      [21.1350, 79.0740],
      [21.1330, 79.0520]
    ],
    baselineRisk: 0.35,
    currentRiskScore: 0.38,
    currentRiskLevel: 'LOW',
    crimeDensityPerSqKm: 5.1,
    vulnerabilityFactors: ['Affluent residential villas', 'Boutique shopping lanes', 'Student coaching centers'],
    keyLandmarks: ['Coffee House Square', 'Laxmi Bhavan Chowk', 'Gokulpeth Market', 'Traffic Park'],
    cctvCount: 52,
    activePatrols: 2
  },
  {
    id: 'zone-ambazari',
    name: 'Ambazari & VNIT Campus',
    code: 'NGP-Z04',
    policeStation: 'Ambazari Police Station',
    division: 'Zone 1 (West)',
    center: [21.1270, 79.0510],
    polygon: [
      [21.1340, 79.0410],
      [21.1370, 79.0630],
      [21.1180, 79.0620],
      [21.1150, 79.0400]
    ],
    baselineRisk: 0.39,
    currentRiskScore: 0.44,
    currentRiskLevel: 'MEDIUM',
    crimeDensityPerSqKm: 6.2,
    vulnerabilityFactors: ['University student population', 'Isolated lake promenades after sunset', 'IT Park corridors'],
    keyLandmarks: ['Ambazari Lake Garden', 'VNIT Campus Gate', 'IT Park Gayatri Nagar', 'Subhash Nagar'],
    cctvCount: 45,
    activePatrols: 2
  },
  {
    id: 'zone-dhantoli',
    name: 'Dhantoli & Congress Nagar',
    code: 'NGP-Z05',
    policeStation: 'Dhantoli Police Station',
    division: 'Zone 2 (Central)',
    center: [21.1350, 79.0810],
    polygon: [
      [21.1410, 79.0730],
      [21.1420, 79.0900],
      [21.1280, 79.0910],
      [21.1270, 79.0720]
    ],
    baselineRisk: 0.45,
    currentRiskScore: 0.52,
    currentRiskLevel: 'MEDIUM',
    crimeDensityPerSqKm: 8.9,
    vulnerabilityFactors: ['Major hospital cluster (24/7 footfall)', 'Stadium transit crowd', 'Bridge underpasses'],
    keyLandmarks: ['Yashwant Stadium', 'Mehadia Square', 'Dhantoli Park', 'Panchsheel Cinema Square'],
    cctvCount: 56,
    activePatrols: 1
  },
  {
    id: 'zone-gandhibagh',
    name: 'Gandhibagh & Itwari Bazaar',
    code: 'NGP-Z06',
    policeStation: 'Tehsil / Kotwali PS',
    division: 'Zone 3 (East)',
    center: [21.1540, 79.1080],
    polygon: [
      [21.1630, 79.0970],
      [21.1640, 79.1200],
      [21.1460, 79.1210],
      [21.1450, 79.0980]
    ],
    baselineRisk: 0.72,
    currentRiskScore: 0.81,
    currentRiskLevel: 'CRITICAL',
    crimeDensityPerSqKm: 18.5,
    vulnerabilityFactors: ['Densely packed gold/cloth bullion market', 'High cash transit', 'Narrow congested alleyways'],
    keyLandmarks: ['Sarafa Bazaar Itwari', 'Shahid Chowk', 'Gandhibagh Garden', 'Teen Nal Chowk'],
    cctvCount: 78,
    activePatrols: 3
  },
  {
    id: 'zone-mahal',
    name: 'Mahal & Kotwali Old City',
    code: 'NGP-Z07',
    policeStation: 'Kotwali Police Station',
    division: 'Zone 3 (East)',
    center: [21.1430, 79.1040],
    polygon: [
      [21.1490, 79.0950],
      [21.1500, 79.1150],
      [21.1340, 79.1160],
      [21.1330, 79.0960]
    ],
    baselineRisk: 0.65,
    currentRiskScore: 0.74,
    currentRiskLevel: 'HIGH',
    crimeDensityPerSqKm: 15.1,
    vulnerabilityFactors: ['Heritage heritage lanes', 'Festive procession choke points', 'Dense residential bazaar'],
    keyLandmarks: ['Gandhi Gate', 'Kalyaneshwar Mandir', 'Tilak Statue Square', 'Chitnavis Centre'],
    cctvCount: 62,
    activePatrols: 2
  },
  {
    id: 'zone-sakkardara',
    name: 'Sakkardara & Ayodhya Nagar',
    code: 'NGP-Z08',
    policeStation: 'Sakkardara Police Station',
    division: 'Zone 4 (South)',
    center: [21.1210, 79.1150],
    polygon: [
      [21.1320, 79.1020],
      [21.1330, 79.1280],
      [21.1100, 79.1290],
      [21.1090, 79.1030]
    ],
    baselineRisk: 0.58,
    currentRiskScore: 0.64,
    currentRiskLevel: 'HIGH',
    crimeDensityPerSqKm: 11.3,
    vulnerabilityFactors: ['Highway junction to Umred', 'Lakeside night gathering', 'Mixed commercial fringe'],
    keyLandmarks: ['Sakkardara Lake', 'Sakkardara Flyover Chowk', 'Ayodhya Nagar Square', 'Reshimbagh Ground'],
    cctvCount: 48,
    activePatrols: 2
  },
  {
    id: 'zone-mankapur',
    name: 'Mankapur & Koradi Road',
    code: 'NGP-Z09',
    policeStation: 'Mankapur Police Station',
    division: 'Zone 5 (North)',
    center: [21.1920, 79.0780],
    polygon: [
      [21.2060, 79.0650],
      [21.2080, 79.0930],
      [21.1780, 79.0940],
      [21.1760, 79.0660]
    ],
    baselineRisk: 0.51,
    currentRiskScore: 0.59,
    currentRiskLevel: 'MEDIUM',
    crimeDensityPerSqKm: 9.2,
    vulnerabilityFactors: ['Outer ring road heavy truck corridor', 'Large indoor sports gatherings', 'Isolated outskirts'],
    keyLandmarks: ['Mankapur Indoor Sports Complex', 'Pagalkhana Chowk', 'Koradi Highway toll link', 'Godhani Junction'],
    cctvCount: 40,
    activePatrols: 2
  },
  {
    id: 'zone-hingna',
    name: 'Hingna MIDC Industrial Area',
    code: 'NGP-Z10',
    policeStation: 'MIDC Police Station',
    division: 'Zone 1 (West)',
    center: [21.1100, 79.0050],
    polygon: [
      [21.1250, 78.9850],
      [21.1280, 79.0250],
      [21.0920, 79.0260],
      [21.0900, 78.9860]
    ],
    baselineRisk: 0.61,
    currentRiskScore: 0.69,
    currentRiskLevel: 'HIGH',
    crimeDensityPerSqKm: 8.4,
    vulnerabilityFactors: ['Night shift factory workforce', 'Isolated warehouse stretches', 'Freight transit'],
    keyLandmarks: ['MIDC T-Point', 'ICAD Center', 'CRPF Camp gate', 'Electronic Zone'],
    cctvCount: 36,
    activePatrols: 2
  },
  {
    id: 'zone-wadi',
    name: 'Wadi & Amravati Road Hub',
    code: 'NGP-Z11',
    policeStation: 'Wadi Police Station',
    division: 'Zone 1 (West)',
    center: [21.1520, 79.0150],
    polygon: [
      [21.1650, 78.9950],
      [21.1680, 79.0350],
      [21.1380, 79.0360],
      [21.1350, 78.9960]
    ],
    baselineRisk: 0.55,
    currentRiskScore: 0.62,
    currentRiskLevel: 'MEDIUM',
    crimeDensityPerSqKm: 9.7,
    vulnerabilityFactors: ['National Highway 53 entrance', 'Long-haul truck stops', 'Rapid urban sprawl'],
    keyLandmarks: ['Wadi Toll Plaza', 'Amravati Road Naka', '8th Mile Stone', 'Ordnance Factory Ambajhari link'],
    cctvCount: 38,
    activePatrols: 1
  },
  {
    id: 'zone-pardi',
    name: 'Pardi & Kalamna APMC Market',
    code: 'NGP-Z12',
    policeStation: 'Kalamna / Pardi PS',
    division: 'Zone 3 (East)',
    center: [21.1680, 79.1450],
    polygon: [
      [21.1820, 79.1300],
      [21.1850, 79.1620],
      [21.1520, 79.1640],
      [21.1500, 79.1310]
    ],
    baselineRisk: 0.70,
    currentRiskScore: 0.79,
    currentRiskLevel: 'HIGH',
    crimeDensityPerSqKm: 16.4,
    vulnerabilityFactors: ['Asia biggest grains/chilli APMC market', 'Heavy interstate truck traffic', 'Unorganized labor settlements'],
    keyLandmarks: ['Kalamna APMC Yard', 'Pardi Flyover Octroi Naka', 'Bhandara Road Junction', 'Surya Nagar'],
    cctvCount: 50,
    activePatrols: 2
  },
  {
    id: 'zone-ajni',
    name: 'Ajni, Narendra Nagar & Manewada',
    code: 'NGP-Z13',
    policeStation: 'Ajni Police Station',
    division: 'Zone 4 (South)',
    center: [21.1150, 79.0850],
    polygon: [
      [21.1270, 79.0730],
      [21.1290, 79.0980],
      [21.1010, 79.1000],
      [21.0990, 79.0740]
    ],
    baselineRisk: 0.48,
    currentRiskScore: 0.55,
    currentRiskLevel: 'MEDIUM',
    crimeDensityPerSqKm: 8.6,
    vulnerabilityFactors: ['Ajni Railway Marshalling Yards', 'Ring Road vehicular speed', 'Suburban expansion'],
    keyLandmarks: ['Ajni Railway Station', 'Narendra Nagar Flyover', 'Manewada Ring Road Square', 'Medical College perimeter'],
    cctvCount: 54,
    activePatrols: 2
  },
  {
    id: 'zone-ganeshpeth',
    name: 'Ganeshpeth & Central Railway Hub',
    code: 'NGP-Z14',
    policeStation: 'Ganeshpeth Police Station',
    division: 'Zone 2 (Central)',
    center: [21.1480, 79.0950],
    polygon: [
      [21.1550, 79.0890],
      [21.1560, 79.1030],
      [21.1400, 79.1040],
      [21.1390, 79.0900]
    ],
    baselineRisk: 0.74,
    currentRiskScore: 0.83,
    currentRiskLevel: 'CRITICAL',
    crimeDensityPerSqKm: 19.8,
    vulnerabilityFactors: ['Mass transit terminal (MSRTC Bus Depot + Nagpur Central Rly)', 'High floating transient population', '24/7 luggage movements'],
    keyLandmarks: ['Nagpur Central Railway Station', 'Ganeshpeth Central Bus Station', 'Cotton Market', 'Empress Mall'],
    cctvCount: 92,
    activePatrols: 3
  }
];

export const INITIAL_PATROL_UNITS: PatrolUnit[] = [
  {
    id: 'TEST-PATROL-01',
    callSign: 'TEST-PATROL-01 (Zero Mile)',
    vehicleNumber: 'MH-31-AB-1234',
    vehicleType: 'SCORPIO_PATROL',
    station: 'Nagpur Central Control',
    officerInCharge: 'Inspector Test Officer',
    officerContact: '+91 98230 12345',
    officerRank: 'Police Inspector',
    crewCount: 3,
    currentLocation: [21.1458, 79.0882],
    heading: 90,
    speedKmph: 30,
    status: 'IDLE',
    currentFuelPercent: 100,
    lastUpdated: new Date().toISOString()
  },
  {
    id: 'unit-scorpio-01',
    callSign: 'CHETAK-01 (Delta Interceptor)',
    vehicleNumber: 'MH-31-EA-1101',
    vehicleType: 'SCORPIO_PATROL',
    station: 'Sitabuldi Police Station',
    officerInCharge: 'PSI Sachin Gaikwad',
    officerContact: '+91 98230 44101',
    officerRank: 'Police Sub-Inspector',
    crewCount: 4,
    currentLocation: [21.1445, 79.0815], // Near Maharajbagh / Variety Chowk
    heading: 45,
    speedKmph: 28,
    status: 'ON_PATROL',
    currentFuelPercent: 82,
    lastUpdated: new Date().toISOString()
  },
  {
    id: 'unit-bolero-02',
    callSign: 'GARUDA-04 (Quick Response)',
    vehicleNumber: 'MH-31-EA-2204',
    vehicleType: 'BOLERO_PCR',
    station: 'Sadar Police Station',
    officerInCharge: 'ASI Ramesh Borikar',
    officerContact: '+91 98230 44204',
    officerRank: 'Assistant Sub-Inspector',
    crewCount: 3,
    currentLocation: [21.1585, 79.0810], // Near Mount Road Sadar
    heading: 180,
    speedKmph: 0,
    status: 'IDLE',
    currentFuelPercent: 91,
    lastUpdated: new Date().toISOString()
  },
  {
    id: 'unit-ertiga-03',
    callSign: 'DAMINI-02 (Women Safety Squad)',
    vehicleNumber: 'MH-31-EA-3302',
    vehicleType: 'ERTIGA_INTERCEPTOR',
    station: 'Ambazari Police Station',
    officerInCharge: 'WPSI Smita Kulkarni',
    officerContact: '+91 98230 44302',
    officerRank: 'Woman Police Sub-Inspector',
    crewCount: 3,
    currentLocation: [21.1310, 79.0540], // Near VNIT / Coffee House Square
    heading: 90,
    speedKmph: 22,
    status: 'ON_PATROL',
    currentFuelPercent: 74,
    lastUpdated: new Date().toISOString()
  },
  {
    id: 'unit-scorpio-04',
    callSign: 'VAJRA-01 (Highway & Anti-Crime)',
    vehicleNumber: 'MH-31-EA-4401',
    vehicleType: 'SCORPIO_PATROL',
    station: 'Kalamna / Pardi PS',
    officerInCharge: 'PI Deepak Mane',
    officerContact: '+91 98230 44401',
    officerRank: 'Police Inspector',
    crewCount: 4,
    currentLocation: [21.1610, 79.1380], // Near Kalamna Market
    heading: 270,
    speedKmph: 35,
    status: 'ON_PATROL',
    currentFuelPercent: 65,
    lastUpdated: new Date().toISOString()
  },
  {
    id: 'unit-bike-05',
    callSign: 'BEAT-MARSHAL-09',
    vehicleNumber: 'MH-31-EA-5509',
    vehicleType: 'BEAT_BIKE',
    station: 'Ganeshpeth PS',
    officerInCharge: 'HC Sanjay Raut',
    officerContact: '+91 98230 44509',
    officerRank: 'Head Constable',
    crewCount: 2,
    currentLocation: [21.1495, 79.0965], // Railway Station / Cotton Market
    heading: 15,
    speedKmph: 18,
    status: 'ON_PATROL',
    currentFuelPercent: 88,
    lastUpdated: new Date().toISOString()
  },
  {
    id: 'unit-bolero-06',
    callSign: 'CHETAK-06 (South Sector)',
    vehicleNumber: 'MH-31-EA-6606',
    vehicleType: 'BOLERO_PCR',
    station: 'Sakkardara Police Station',
    officerInCharge: 'ASI Vinod Rathod',
    officerContact: '+91 98230 44606',
    officerRank: 'Assistant Sub-Inspector',
    crewCount: 3,
    currentLocation: [21.1220, 79.1120], // Sakkardara Chowk
    heading: 120,
    speedKmph: 0,
    status: 'IDLE',
    currentFuelPercent: 78,
    lastUpdated: new Date().toISOString()
  },
  {
    id: 'unit-ertiga-07',
    callSign: 'INTERCEPTOR-03 (Western Express)',
    vehicleNumber: 'MH-31-EA-7703',
    vehicleType: 'ERTIGA_INTERCEPTOR',
    station: 'Wadi Police Station',
    officerInCharge: 'PSI Nilesh Wankhede',
    officerContact: '+91 98230 44703',
    officerRank: 'Police Sub-Inspector',
    crewCount: 3,
    currentLocation: [21.1490, 79.0190], // Amravati Road
    heading: 85,
    speedKmph: 42,
    status: 'ON_PATROL',
    currentFuelPercent: 60,
    lastUpdated: new Date().toISOString()
  },
  {
    id: 'unit-scorpio-08',
    callSign: 'GARUDA-08 (North Ring Patrol)',
    vehicleNumber: 'MH-31-EA-8808',
    vehicleType: 'SCORPIO_PATROL',
    station: 'Mankapur Police Station',
    officerInCharge: 'PSI Anil Mohite',
    officerContact: '+91 98230 44808',
    officerRank: 'Police Sub-Inspector',
    crewCount: 4,
    currentLocation: [21.1890, 79.0810], // Mankapur Stadium
    heading: 310,
    speedKmph: 0,
    status: 'IDLE',
    currentFuelPercent: 95,
    lastUpdated: new Date().toISOString()
  }
];

export const INITIAL_ACTIVE_SOS: SosAlert[] = [];

export const HISTORICAL_CRIMES: CrimeRecord[] = [
  {
    id: 'crime-01',
    firNumber: 'FIR-2026/0412',
    category: 'CHAIN_SNATCHING',
    title: 'Gold chain snatched from evening walker near Coffee House Sq',
    timestamp: '2026-08-14T20:45:00.000Z',
    dayOfWeek: 5,
    hourOfDay: 20,
    coordinates: [21.1432, 79.0645],
    zoneId: 'zone-dharampeth',
    zoneName: 'Dharampeth & West High Court',
    severityScore: 3,
    status: 'UNDER_INVESTIGATION'
  },
  {
    id: 'crime-02',
    firNumber: 'FIR-2026/0413',
    category: 'VEHICLE_THEFT',
    title: 'Two-wheeler stolen from Railway Station west parking lot',
    timestamp: '2026-08-14T22:15:00.000Z',
    dayOfWeek: 5,
    hourOfDay: 22,
    coordinates: [21.1498, 79.0942],
    zoneId: 'zone-ganeshpeth',
    zoneName: 'Ganeshpeth & Central Railway Hub',
    severityScore: 2,
    status: 'CHARGE_SHEET_FILED'
  },
  {
    id: 'crime-03',
    firNumber: 'FIR-2026/0414',
    category: 'WOMEN_SAFETY_EVE_TEASING',
    title: 'Eve-teasing incident reported at Ambazari Lake promenade',
    timestamp: '2026-08-15T19:30:00.000Z',
    dayOfWeek: 6,
    hourOfDay: 19,
    coordinates: [21.1285, 79.0495],
    zoneId: 'zone-ambazari',
    zoneName: 'Ambazari & VNIT Campus',
    severityScore: 4,
    status: 'CLOSED'
  },
  {
    id: 'crime-04',
    firNumber: 'FIR-2026/0415',
    category: 'ASSAULT',
    title: 'Brawl between two groups over parking at Shahid Chowk',
    timestamp: '2026-08-15T23:40:00.000Z',
    dayOfWeek: 6,
    hourOfDay: 23,
    coordinates: [21.1555, 79.1102],
    zoneId: 'zone-gandhibagh',
    zoneName: 'Gandhibagh & Itwari Bazaar',
    severityScore: 4,
    status: 'UNDER_INVESTIGATION'
  },
  {
    id: 'crime-05',
    firNumber: 'FIR-2026/0416',
    category: 'HOUSE_BREAKING',
    title: 'Night burglary reported at locked residential bungalow',
    timestamp: '2026-08-13T03:15:00.000Z',
    dayOfWeek: 4,
    hourOfDay: 3,
    coordinates: [21.1185, 79.0832],
    zoneId: 'zone-ajni',
    zoneName: 'Ajni, Narendra Nagar & Manewada',
    severityScore: 4,
    status: 'UNDER_INVESTIGATION'
  },
  {
    id: 'crime-06',
    firNumber: 'FIR-2026/0417',
    category: 'ROBBERY_SNATCHING' as any,
    title: 'Cash bag snatching outside Kalamna APMC market gate 2',
    timestamp: '2026-08-12T21:10:00.000Z',
    dayOfWeek: 3,
    hourOfDay: 21,
    coordinates: [21.1710, 79.1480],
    zoneId: 'zone-pardi',
    zoneName: 'Pardi & Kalamna APMC Market',
    severityScore: 5,
    status: 'UNDER_INVESTIGATION'
  },
  {
    id: 'crime-07',
    firNumber: 'FIR-2026/0418',
    category: 'DRUNKEN_DRIVING',
    title: 'Reckless speeding vehicle intercepted on Amravati Highway',
    timestamp: '2026-08-15T00:50:00.000Z',
    dayOfWeek: 6,
    hourOfDay: 0,
    coordinates: [21.1530, 79.0120],
    zoneId: 'zone-wadi',
    zoneName: 'Wadi & Amravati Road Hub',
    severityScore: 3,
    status: 'CLOSED'
  },
  {
    id: 'crime-08',
    firNumber: 'FIR-2026/0419',
    category: 'VEHICLE_THEFT',
    title: 'Motorcycle stolen from Munje Square shopping alley',
    timestamp: '2026-08-11T18:20:00.000Z',
    dayOfWeek: 2,
    hourOfDay: 18,
    coordinates: [21.1450, 79.0840],
    zoneId: 'zone-sitabuldi',
    zoneName: 'Sitabuldi & Zero Mile',
    severityScore: 2,
    status: 'UNDER_INVESTIGATION'
  }
];

export const NAGPUR_POLICE_STATIONS = [
  { name: 'CP Headquarters Nagpur', coords: [21.1580, 79.0710], phone: '0712-2561234' },
  { name: 'Sitabuldi Police Station', coords: [21.1448, 79.0835], phone: '0712-2561100' },
  { name: 'Sadar Police Station', coords: [21.1640, 79.0815], phone: '0712-2561101' },
  { name: 'Ambazari Police Station', coords: [21.1315, 79.0520], phone: '0712-2561102' },
  { name: 'Dhantoli Police Station', coords: [21.1360, 79.0820], phone: '0712-2561103' },
  { name: 'Ganeshpeth Police Station', coords: [21.1475, 79.0960], phone: '0712-2561104' },
  { name: 'Kotwali Police Station (Mahal)', coords: [21.1440, 79.1050], phone: '0712-2561105' },
  { name: 'Tehsil Police Station', coords: [21.1560, 79.1090], phone: '0712-2561106' },
  { name: 'Sakkardara Police Station', coords: [21.1215, 79.1140], phone: '0712-2561107' },
  { name: 'Mankapur Police Station', coords: [21.1910, 79.0770], phone: '0712-2561108' },
  { name: 'MIDC Hingna Police Station', coords: [21.1110, 79.0060], phone: '0712-2561109' },
  { name: 'Wadi Police Station', coords: [21.1510, 79.0160], phone: '0712-2561110' },
  { name: 'Kalamna Police Station', coords: [21.1690, 79.1460], phone: '0712-2561111' },
  { name: 'Ajni Police Station', coords: [21.1160, 79.0860], phone: '0712-2561112' }
];
