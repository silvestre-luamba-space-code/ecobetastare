export interface UserAddress {
  id: string;
  label: 'Casa' | 'Serviço' | 'Outro';
  neighborhood: string;
  street: string;
  houseNumber: string;
}

export interface User {
  _id: string;
  name: string;
  phone: string;
  email?: string | null;
  nif?: string | null;
  role: 'user' | 'agent' | 'admin';
  status: 'active' | 'suspended';
  pointsBalance: number;
  totalRecycledKg: number;
  tier: 'ECO START' | 'ECO PRATA' | 'ECO OURO';
  addresses: UserAddress[];
  createdAt: string;
  updatedAt: string;
}

export interface Deposit {
  _id: string;
  userId: string;
  material: string;
  description: string;
  estimatedWeightGrams: number;
  status: 'pending' | 'validated' | 'expired' | 'rejected';
  codePreview: string;
  pointsAwarded: number;
  rejectionReason?: string;
  eventId?: string;
  expiresAt: string;
  validatedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PointsTransaction {
  _id: string;
  userId: string;
  type: 'credit' | 'withdrawal' | 'redeem';
  title: string;
  referenceCode: string;
  points: number;
  kwanzaValue: number;
  weightKg: number;
  status: 'active' | 'used' | 'expired';
  atmCode?: string;
  atmPin?: string;
  createdAt: string;
}

export interface AgentApplication {
  _id: string;
  userId: string;
  status: 'pending' | 'approved' | 'rejected';
  motivation: string;
  availability: string;
  createdAt: string;
  updatedAt: string;
}

export interface EventScheduleItem {
  time: string;
  activity: string;
  description: string;
}

export interface EcoEvent {
  _id: string;
  title: string;
  subtitle: string;
  dates: string;
  hours: string;
  location: string;
  multiplier: number;
  status: 'active' | 'upcoming';
  schedule: EventScheduleItem[];
}

export interface PlatformSettings {
  _id: 'platform';
  acceptedMaterials: string[];
  materialLabels: Record<string, string>;
  pointsPerKg: Record<string, number>;
}

export interface RewardItem {
  _id: string;
  title: string;
  category: string;
  description: string;
  pointsCost: number;
  kwanzaEquivalent: number;
  stock: number;
  imageUrl?: string;
}

export interface LeaderboardEntry {
  _id: string;
  name: string;
  tier: 'ECO START' | 'ECO PRATA' | 'ECO OURO';
  pointsBalance: number;
  totalRecycledKg: number;
  referenceCode: string;
  lastActivity: string;
}

export interface CommunityHistoryEntry {
  _id: string;
  participantName: string;
  material: string;
  weightKg: number;
  pointsAwarded: number;
  validatedAt: string;
}

export type PortalTab = 'reciclar' | 'carteira' | 'ranking' | 'perfil';
export type AuthScreen = 'landing' | 'login' | 'register' | 'welcome';
