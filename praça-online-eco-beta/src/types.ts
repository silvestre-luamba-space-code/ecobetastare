export type UserRole = 'member' | 'agent' | 'admin';

export interface UserProfile {
  id: string;
  name: string;
  phone: string;
  email: string;
  role: UserRole;
  pointsBalance: number;
  schoolOrStation: string;
  status: 'active' | 'inactive';
}

export interface Product {
  id: string;
  name: string;
  description: string;
  category: string;
  vendor: string;
  stock: number;
  pricePoints: number;
  priceMoneyKz: number;
  rating: number;
  prepTime: string;
  deliveryFeeKz: number;
  ingredients: string[];
  allergens: string[];
  image: string | null;
  active: boolean;
}

export type PaymentMethod = 'manual' | 'points';
export type DeliveryType = 'pickup' | 'delivery';
export type PaymentStatus = 'pending' | 'review' | 'approved' | 'rejected' | 'not_required';
export type OrderStatus = 'awaiting_payment' | 'processing' | 'confirmed' | 'ready' | 'delivered' | 'cancelled';

export interface OrderItem {
  productId: string;
  name: string;
  quantity: number;
  unitPriceMoneyKz: number | null;
  unitPricePoints: number | null;
  image?: string | null;
}

export interface OrderAddress {
  street: string;
  municipality: string;
  province: string;
  reference?: string;
}

export interface OrderProof {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: string;
  proofId: string;
}

export interface Order {
  id: string;
  orderCode: string;
  userId: string;
  customerName: string;
  customerPhone: string;
  items: OrderItem[];
  totals: {
    points: number;
    subtotalKz: number | null;
    deliveryFeeKz: number | null;
    moneyTotalKz: number | null;
  };
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  status: OrderStatus;
  deliveryType: DeliveryType;
  address?: OrderAddress;
  proof?: OrderProof;
  paymentRejectionReason?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PointsTransaction {
  id: string;
  userId: string;
  type: 'credit' | 'debit';
  reason: string;
  amount: number;
  balanceChange: number;
  referenceCode?: string;
  createdAt: string;
}

export interface BankSettings {
  bankName: string;
  beneficiary: string;
  iban: string;
  deliveryFeeKz: number;
  pickupLocation: string;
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
  schedule: Array<{
    time: string;
    activity: string;
    description: string;
  }>;
}
