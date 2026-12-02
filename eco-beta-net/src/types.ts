export type ActiveTab =
  | 'dashboard'
  | 'users'
  | 'agents'
  | 'market'
  | 'reports'
  | 'settings';

export type UserStatus = 'Ativo' | 'Suspenso';

export interface AdminIdentity {
  id: string;
  name: string;
  initials: string;
  role: string;
  roleLabel: string;
  phone: string;
}

export interface EcoUser {
  id: string;
  name: string;
  roleLabel: string;
  email: string;
  phone: string;
  nif: string;
  joinedDate: string;
  totalRecyclings: number;
  pointsBalance: number;
  pointsAccumulated: number;
  pointsUsed: number;
  status: UserStatus;
}

export type AgentStatus = 'Ativo' | 'Inativo';

export interface EcoAgent {
  id: string;
  userId?: string | null;
  name: string;
  location: string;
  province: string;
  phone: string;
  nif?: string;
  validations: number;
  status: AgentStatus;
  badgeRole: 'STARE SCHOOL AGENT' | 'AGENTE REGIONAL';
}

export interface AgentApplicationItem {
  id: string;
  userId: string;
  applicantName: string;
  applicantPhone: string;
  applicantNif: string;
  status: 'pending' | 'approved' | 'rejected';
  motivation: string;
  availability: string;
  rejectionReason?: string;
  createdAt: string;
}

export type TransactionStatus = 'Aprovada' | 'Pendente' | 'Rejeitada';

export interface RecyclingTransaction {
  id: string;
  userId: string;
  userName: string;
  material: 'Plástico' | 'Vidro' | 'Metal' | 'Papelão' | 'Latas' | 'Orgânico';
  weightGrams: number;
  points: number;
  date: string;
  createdAt?: string;
  timeAgo: string;
  agentName: string;
  status: TransactionStatus;
  summaryText: string;
}

export type PaymentStatus = 'Pendente' | 'Aprovado' | 'Recusado';

export interface ManualPaymentOrder {
  id: string;
  orderCode: string;
  customerName: string;
  itemsSummary: string;
  amountKz: number;
  pointsReserved: number;
  timeAgo: string;
  attachmentName: string;
  attachmentType: string;
  attachmentSize: string;
  proofId: string | null;
  deliveryType: 'pickup' | 'delivery';
  status: PaymentStatus | 'Aguarda Comprovativo';
  rejectionReason?: string;
}

export interface MarketProduct {
  id: string;
  name: string;
  description: string;
  category: string;
  vendor: string;
  imageUrl: string | null;
  status: 'Ativo' | 'Inativo';
  stock: number;
  pricePoints: number;
  normalPriceKz: number;
  rating: number;
  prepTime: string;
  deliveryFeeKz: number;
  ingredients: string[];
  allergens: string[];
  unitCostKz: number;
  plannedDailyProduction: number;
  producedToday: number | null;
  discountRule: {
    enabled: boolean;
    pointsRequired: number;
    discountKz: number;
  };
}

export interface MarketplaceBankSettings {
  bankName: string;
  beneficiary: string;
  iban: string;
  deliveryFeeKz: number;
  pickupLocation: string;
}

export interface SystemSettings {
  pointsPerGram: number;
  channels: {
    validationEmail: boolean;
    realtimePush: boolean;
    agentSmsAlerts: boolean;
  };
  acceptedMaterials: {
    plastico: boolean;
    vidro: boolean;
    metal: boolean;
    papel: boolean;
    organico: boolean;
  };
  twoFactorAuth: boolean;
}

export interface NotificationItem {
  id: string;
  title: string;
  description: string;
  timeAgo: string;
  read: boolean;
  targetTab: ActiveTab;
}

export interface StareScheduleItem {
  id: string;
  time: string;
  activity: string;
  description: string;
}

export interface EventOverview {
  id: string;
  title: string;
  subtitle: string;
  date: string;
  duration: string;
  location: string;
  schedule: StareScheduleItem[];
}
