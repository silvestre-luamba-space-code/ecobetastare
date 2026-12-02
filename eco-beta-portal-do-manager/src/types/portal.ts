export type UserRole = 'admin' | 'manager' | 'agent' | 'partner' | 'staff';

export interface PortalUser {
  id: string;
  name: string;
  initials: string;
  role: UserRole;
  roleLabel: string;
  phone: string;
  nif: string;
  email?: string;
  institution?: string;
  status: 'active' | 'inactive';
  avatarUrl?: string;
  createdAt: string;
}

export interface DashboardMetrics {
  activeUsers: number;
  activeAgents: number;
  validatedDeposits: number;
  validatedWasteKg: number;
  pointsIssued: number;
  approvedOrders: number;
  salesKz: number;
  recyclingRate: number;
  recyclingTarget: number;
  co2AvoidedTonnes: number;
  treesEquivalent: number;
  activeEcopoints: number;
  totalEcopoints: number;
}

export interface TelemetrySummary {
  sensorsOnline: number;
  totalSensors: number;
  avgFillPct: number;
  fillDeltaToday: string;
  avgTempC: number;
  tempStatus: string;
  connectivityPct: number;
  lastSync: string;
}

export interface WeeklyVolumePoint {
  week: string;
  papelCartao: number;
  vidro: number;
  embalagens: number;
  total: number;
}

export interface EcopontoNode {
  id: string;
  code: string;
  location: string;
  zone: string;
  fillPct: number;
  temperatureC: number;
  connectivity: 'online' | 'offline';
  status: 'normal' | 'warning' | 'urgent';
  lastCollection: string;
  pickupScheduled: boolean;
  mapX: number;
  mapY: number;
  capacityKg: number;
}

export interface RouteStop {
  order: number;
  ecopontoCode: string;
  location: string;
  fillPct: number;
  estimatedKg: number;
}

export interface CollectionRoute {
  id: string;
  code: string;
  vehicle: string;
  team: string;
  departureTime: string;
  stopsCount: number;
  distanceKm: number;
  fuelSavedL: number;
  timeSavedMin: number;
  status: 'planned' | 'in_progress' | 'completed';
  stops: RouteStop[];
}

export interface OperationalAlert {
  id: string;
  severity: 'high' | 'medium' | 'low';
  category: 'fill' | 'temperature' | 'connectivity';
  title: string;
  location: string;
  detail: string;
  timeAgo: string;
  ecopontoCode?: string;
  acknowledged: boolean;
}

export interface MunicipalIntegration {
  id: string;
  code: string;
  name: string;
  scope: string;
  status: 'synced' | 'pending';
  lastSync: string;
}

export interface ImpactDocument {
  id: string;
  type: 'PDF' | 'XLSX';
  title: string;
  subtitle: string;
  date: string;
  summary: string;
}

export interface DepositRecord {
  id: string;
  agentName: string;
  agentPhone: string;
  material: string;
  weightGrams: number;
  pointsEarned: number;
  ecopontoCode: string;
  status: 'validated' | 'pending';
  timestamp: string;
}

export interface DashboardPayload {
  sede: string;
  range: string;
  dateLabel: string;
  metrics: DashboardMetrics;
  telemetry: TelemetrySummary;
  weeklyHistory: WeeklyVolumePoint[];
  ecopoints: EcopontoNode[];
  routes: CollectionRoute[];
  alerts: OperationalAlert[];
  integrations: MunicipalIntegration[];
  documents: ImpactDocument[];
  deposits: DepositRecord[];
}

export interface WasteMaterialRow {
  material: string;
  deposits: number;
  kilograms: number;
  points: number;
}

export interface WasteReportResponse {
  from: string | null;
  to: string | null;
  byMaterial: WasteMaterialRow[];
  totals: {
    deposits: number;
    kilograms: number;
    points: number;
  };
}

export interface ManagerSettings {
  fillAlertThreshold: number;
  tempAlertThreshold: number;
}

export interface EventScheduleItem {
  id: string;
  time: string;
  activity: string;
  description: string;
  responsible: string;
  photoProofDone: boolean;
}

export interface EventDelegate {
  id: string;
  name: string;
  badgeType: 'STARE BEACH MANAGER' | 'STARE BEACH TEAM' | 'STARE BEACH AGENT';
  organization: string;
  roleDetail: string;
  phone?: string;
}

export interface StareBeachEvent {
  id: string;
  title: string;
  subtitle: string;
  edition: string;
  date: string;
  duration: string;
  location: string;
  sponsor: string;
  partnerMinistry: string;
  note: string;
  schedule: EventScheduleItem[];
  delegates: EventDelegate[];
}
