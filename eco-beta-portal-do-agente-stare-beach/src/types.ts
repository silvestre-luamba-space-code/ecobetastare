export interface AgentProfile {
  id: string;
  name: string;
  phone: string;
  nif: string;
  role: 'agent';
  badgeTitle: string;
  zone: string;
  status: 'active';
  createdAt: string;
}

export interface AgentSummary {
  validations: number;
  pendingCount: number;
  approvedCount: number;
  rejectedCount: number;
  validatedWasteKg: number;
  totalPointsAwarded: number;
  bagsSold: number;
  commissionAoa: number;
  pointsPerGram: number;
}

export interface DepositRequest {
  id: string;
  userId: string;
  participantName: string;
  participantType: string;
  material: string;
  description: string;
  estimatedWeightGrams: number;
  weightGrams?: number;
  pointsEarned?: number;
  status: 'pending' | 'validated' | 'rejected';
  displayCode: string;
  location: string;
  proofImage?: string;
  submittedLabel: string;
  createdAt: string;
  expiresAt: string;
  validatedBy?: string;
  validatedAt?: string;
  validationNote?: string;
  rejectionReason?: string;
}

export interface BagSale {
  id: string;
  agentId: string;
  itemType: 'resma' | 'sacola' | 'passe';
  itemLabel: string;
  quantity: number;
  unitPriceAoa: number;
  totalAoa: number;
  commissionAoa: number;
  buyerName: string;
  location: string;
  createdAt: string;
}

export interface ScheduleItem {
  id: string;
  timeRange: string;
  activity: string;
  description: string;
  completed: boolean;
  proofNote: string;
}

export type AuthView = 'landing' | 'login' | 'register' | 'welcome';
export type PortalTab = 'dashboard' | 'scanner' | 'bags' | 'schedule';
export type ValidationStep = 'details' | 'scan' | 'confirm' | 'credit' | 'success';
