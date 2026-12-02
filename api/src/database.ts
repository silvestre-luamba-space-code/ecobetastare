import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

type ApiRecordRow = Record<string, unknown> & {
  id: string;
  app: string;
  resource: string;
  data: Json;
  created_at: string;
  updated_at: string;
};

export type UserRow = {
  id: string;
  name: string;
  role: string;
  role_label: string | null;
  email: string | null;
  phone: string | null;
  nif: string | null;
  status: string;
  points_balance: number;
  points_accumulated: number;
  points_used: number;
  total_recyclings: number;
  total_recycled_kg: number;
  tier: string | null;
  school_or_station: string | null;
  joined_at: string | null;
  access_code_hash: string | null;
  created_at: string;
  updated_at: string;
};

export type AgentRow = {
  id: string;
  user_id: string | null;
  name: string;
  phone: string;
  nif: string | null;
  badge_title: string | null;
  badge_role: string | null;
  zone: string | null;
  location: string | null;
  province: string | null;
  status: 'active' | 'inactive';
  validations: number;
  access_code_hash: string | null;
  created_at: string;
  updated_at: string;
};

export type DepositRow = {
  id: string;
  user_id: string | null;
  agent_id: string | null;
  event_id: string | null;
  participant_name: string;
  participant_type: string;
  material: string;
  description: string;
  estimated_weight_grams: number;
  weight_grams: number | null;
  points_earned: number | null;
  status: 'pending' | 'validated' | 'rejected' | 'expired';
  display_code: string;
  code_hash: string | null;
  location: string;
  proof_image_url: string | null;
  submitted_label: string | null;
  expires_at: string;
  validated_by: string | null;
  validated_at: string | null;
  validation_note: string | null;
  rejection_reason: string | null;
  created_at: string;
  updated_at: string;
};

export type RecyclingTransactionRow = {
  id: string;
  deposit_id: string | null;
  user_id: string | null;
  agent_id: string | null;
  user_name: string;
  agent_name: string;
  material: string;
  weight_grams: number;
  points: number;
  status: 'approved' | 'pending' | 'rejected';
  summary_text: string;
  occurred_at: string;
  created_at: string;
};

export type PointsTransactionRow = {
  id: string;
  user_id: string | null;
  created_by_agent: string | null;
  type: 'credit' | 'debit' | 'withdrawal' | 'redeem';
  title: string | null;
  reason: string | null;
  amount: number;
  balance_change: number;
  points: number | null;
  kwanza_value: number | null;
  weight_kg: number | null;
  status: 'active' | 'used' | 'expired' | null;
  reference_code: string | null;
  reference_type: string | null;
  reference_id: string | null;
  atm_code: string | null;
  atm_pin_hash: string | null;
  created_at: string;
};

export type BagSaleRow = {
  id: string;
  agent_id: string | null;
  item_type: 'resma' | 'sacola' | 'passe';
  item_label: string;
  quantity: number;
  unit_price_aoa: number;
  total_aoa: number;
  commission_aoa: number;
  buyer_name: string;
  location: string;
  created_at: string;
};

export type EventRow = {
  id: string;
  title: string;
  subtitle: string | null;
  edition: string | null;
  dates: string | null;
  hours: string | null;
  duration: string | null;
  location: string | null;
  sponsor: string | null;
  partner_ministry: string | null;
  note: string | null;
  multiplier: number;
  status: string;
  created_at: string;
  updated_at: string;
};

export type ScheduleItemRow = {
  id: string;
  event_id: string | null;
  agent_id: string | null;
  time_label: string | null;
  time_range: string | null;
  activity: string;
  description: string;
  responsible: string;
  completed: boolean;
  photo_proof_done: boolean;
  proof_note: string | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
};

export type EventDelegateRow = {
  id: string;
  event_id: string;
  user_id: string | null;
  name: string;
  badge_type: 'STARE BEACH MANAGER' | 'STARE BEACH TEAM' | 'STARE BEACH AGENT';
  organization: string;
  role_detail: string;
  phone: string | null;
  created_at: string;
};

export type EcopointRow = {
  id: string;
  code: string;
  location: string;
  zone: string;
  sede: string;
  fill_pct: number;
  temperature_c: number;
  connectivity: 'online' | 'offline';
  last_collection: string;
  pickup_scheduled: boolean;
  map_x: number;
  map_y: number;
  capacity_kg: number;
  created_at: string;
  updated_at: string;
};

export type CollectionRouteRow = {
  id: string;
  code: string;
  sede: string;
  vehicle: string;
  team: string;
  departure_time: string;
  stops_count: number;
  distance_km: number;
  fuel_saved_l: number;
  time_saved_min: number;
  status: 'planned' | 'in_progress' | 'completed';
  created_at: string;
  updated_at: string;
};

export type CollectionRouteStopRow = {
  id: number;
  route_id: string;
  ecopoint_id: string | null;
  stop_order: number;
  ecoponto_code: string;
  location: string;
  fill_pct: number;
  estimated_kg: number;
};

export type OperationalAlertRow = {
  id: string;
  ecopoint_id: string | null;
  ecoponto_code: string | null;
  severity: 'high' | 'medium' | 'low';
  category: 'fill' | 'temperature' | 'connectivity';
  title: string;
  location: string;
  detail: string;
  acknowledged: boolean;
  acknowledged_by: string | null;
  acknowledged_at: string | null;
  created_at: string;
  updated_at: string;
};

export type MunicipalIntegrationRow = {
  id: string;
  code: string;
  name: string;
  scope: string;
  status: 'synced' | 'pending';
  last_sync: string;
  created_at: string;
  updated_at: string;
};

export type ImpactDocumentRow = {
  id: string;
  type: 'PDF' | 'XLSX';
  title: string;
  subtitle: string;
  published_date: string;
  summary: string;
  created_at: string;
};

export type NotificationRow = {
  id: string;
  title: string;
  description: string;
  is_read: boolean;
  target_tab: 'dashboard' | 'users' | 'agents' | 'market' | 'reports' | 'settings';
  created_at: string;
};

export type PlatformSettingsRow = {
  id: string;
  points_per_gram: number;
  agent_points_per_gram: number;
  kwanza_per_point: number;
  accepted_materials: Json;
  material_labels: Json;
  points_per_kg: Json;
  validation_email: boolean;
  realtime_push: boolean;
  agent_sms_alerts: boolean;
  two_factor_auth: boolean;
  fill_alert_threshold: number;
  temp_alert_threshold: number;
  recycling_rate: number;
  recycling_target: number;
  co2_avoided_tonnes: number;
  trees_equivalent: number;
  updated_at: string;
};

export type ProductRow = {
  id: string;
  name: string;
  description: string;
  category: string;
  vendor: string;
  stock: number;
  price_points: number | null;
  price_money_kz: number | null;
  normal_price_kz: number | null;
  unit_cost_kz: number | null;
  planned_daily_production: number | null;
  produced_today: number | null;
  discount_enabled: boolean;
  discount_points_required: number | null;
  discount_kz: number | null;
  rating: number | null;
  prep_time: string | null;
  delivery_fee_kz: number | null;
  ingredients: string[];
  allergens: string[];
  image_url: string | null;
  active: boolean;
  created_at: string;
  updated_at: string;
};

export type RewardRow = {
  id: string;
  product_id: string | null;
  title: string;
  category: string;
  description: string;
  points_cost: number;
  kwanza_equivalent: number;
  stock: number;
  image_url: string | null;
  active: boolean;
  created_at: string;
  updated_at: string;
};

export type OrderRow = {
  id: string;
  order_code: string;
  user_id: string | null;
  customer_name: string;
  customer_phone: string;
  payment_method: 'manual' | 'points';
  payment_status: 'pending' | 'review' | 'approved' | 'rejected' | 'not_required';
  status: 'awaiting_payment' | 'processing' | 'confirmed' | 'ready' | 'delivered' | 'cancelled';
  delivery_type: 'pickup' | 'delivery';
  points_total: number;
  subtotal_kz: number | null;
  delivery_fee_kz: number | null;
  money_total_kz: number | null;
  address_street: string | null;
  address_municipality: string | null;
  address_province: string | null;
  address_reference: string | null;
  payment_rejection_reason: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
};

export type OrderItemRow = {
  id: number;
  order_id: string;
  product_id: string | null;
  product_name: string;
  quantity: number;
  unit_price_money_kz: number | null;
  unit_price_points: number | null;
  image_url: string | null;
  created_at: string;
};

export type OrderProofRow = {
  id: string;
  order_id: string;
  user_id: string | null;
  file_name: string;
  storage_path: string;
  mime_type: string;
  size_bytes: number;
  uploaded_at: string;
};

export type BankSettingsRow = {
  id: string;
  bank_name: string;
  beneficiary: string;
  iban: string;
  delivery_fee_kz: number;
  pickup_location: string;
  updated_at: string;
};

export type MarketplaceAdminSessionRow = {
  token_hash: string;
  expires_at: string;
  created_at: string;
};

export type AgentSessionRow = {
  token_hash: string;
  agent_id: string;
  expires_at: string;
  created_at: string;
};

export type ManagerSessionRow = {
  token_hash: string;
  user_id: string;
  expires_at: string;
  created_at: string;
};

type TableDefinition<Row> = {
  Row: Row;
  Insert: Partial<Row>;
  Update: Partial<Row>;
  Relationships: [];
};

type Database = {
  public: {
    Tables: {
      api_records: {
        Row: ApiRecordRow;
        Insert: Omit<ApiRecordRow, 'created_at' | 'updated_at'> & {
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Omit<ApiRecordRow, 'id'>>;
        Relationships: [];
      };
      users: TableDefinition<UserRow>;
      agents: TableDefinition<AgentRow>;
      events: TableDefinition<EventRow>;
      rewards: TableDefinition<RewardRow>;
      participant_sessions: TableDefinition<{
        token_hash: string;
        user_id: string;
        expires_at: string;
        created_at: string;
      }>;
      user_addresses: TableDefinition<{
        id: string;
        user_id: string;
        label: string;
        neighborhood: string;
        street: string;
        house_number: string;
        created_at: string;
      }>;
      agent_applications: TableDefinition<{
        id: string;
        user_id: string;
        status: 'pending' | 'approved' | 'rejected';
        motivation: string;
        availability: string;
        reviewed_by: string | null;
        reviewed_at: string | null;
        rejection_reason: string | null;
        created_at: string;
        updated_at: string;
      }>;
      deposits: TableDefinition<DepositRow>;
      recycling_transactions: TableDefinition<RecyclingTransactionRow>;
      points_transactions: TableDefinition<PointsTransactionRow>;
      bag_sales: TableDefinition<BagSaleRow>;
      schedule_items: TableDefinition<ScheduleItemRow>;
      event_delegates: TableDefinition<EventDelegateRow>;
      ecopoints: TableDefinition<EcopointRow>;
      collection_routes: TableDefinition<CollectionRouteRow>;
      collection_route_stops: TableDefinition<CollectionRouteStopRow>;
      operational_alerts: TableDefinition<OperationalAlertRow>;
      municipal_integrations: TableDefinition<MunicipalIntegrationRow>;
      impact_documents: TableDefinition<ImpactDocumentRow>;
      notifications: TableDefinition<NotificationRow>;
      platform_settings: TableDefinition<PlatformSettingsRow>;
      agent_sessions: TableDefinition<AgentSessionRow>;
      manager_sessions: TableDefinition<ManagerSessionRow>;
      marketplace_admin_sessions: TableDefinition<MarketplaceAdminSessionRow>;
      products: TableDefinition<ProductRow>;
      orders: TableDefinition<OrderRow>;
      order_items: TableDefinition<OrderItemRow>;
      order_proofs: TableDefinition<OrderProofRow>;
      bank_settings: TableDefinition<BankSettingsRow>;
    };
    Views: { [_ in never]: never };
    Functions: {
      create_agent_deposit: {
        Args: {
          p_user_id: string;
          p_deposit_id: string;
          p_agent_id: string;
          p_participant_name: string;
          p_participant_type: string;
          p_material: string;
          p_description: string;
          p_estimated_weight_grams: number;
          p_display_code: string;
          p_code_hash: string;
          p_location: string;
          p_submitted_label: string;
          p_expires_at: string;
          p_participant_phone?: string | null;
        };
        Returns: Json;
      };
      validate_agent_deposit: {
        Args: {
          p_deposit_id: string;
          p_agent_id: string;
          p_weight_grams: number;
          p_note: string;
          p_points_per_gram: number;
          p_points_transaction_id: string;
          p_recycling_transaction_id: string;
        };
        Returns: Json;
      };
      review_agent_application: {
        Args: {
          p_application_id: string;
          p_decision: string;
          p_reviewer_id: string;
          p_rejection_reason?: string;
          p_new_agent_id?: string | null;
          p_access_code_hash?: string | null;
        };
        Returns: Json;
      };
      withdraw_participant_points: {
        Args: {
          p_user_id: string;
          p_points: number;
          p_transaction_id: string;
          p_reference_code: string;
          p_atm_code: string;
          p_atm_pin_hash: string;
        };
        Returns: undefined;
      };
      redeem_participant_reward: {
        Args: {
          p_user_id: string;
          p_reward_id: string;
          p_transaction_id: string;
          p_reference_code: string;
          p_voucher_code: string;
        };
        Returns: undefined;
      };
      create_marketplace_order: {
        Args: {
          p_order_id: string;
          p_user_id: string;
          p_payment_method: string;
          p_delivery_type: string;
          p_address: Json;
          p_items: Json;
        };
        Returns: Json;
      };
      record_marketplace_order_proof: {
        Args: {
          p_order_id: string;
          p_user_id: string;
          p_proof_id: string;
          p_file_name: string;
          p_storage_path: string;
          p_mime_type: string;
          p_size_bytes: number;
        };
        Returns: undefined;
      };
      review_marketplace_order: {
        Args: {
          p_order_id: string;
          p_decision: string;
          p_reason: string;
          p_reviewer: string;
        };
        Returns: undefined;
      };
      credit_marketplace_points: {
        Args: {
          p_user_id: string;
          p_amount: number;
          p_reason: string;
          p_transaction_id: string;
          p_reference_code: string;
        };
        Returns: undefined;
      };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};

const supabaseUrl = process.env.SUPABASE_URL?.trim();
const supabaseSecretKey = process.env.SUPABASE_SECRET_KEY?.trim();

if (
  !supabaseUrl ||
  !supabaseSecretKey ||
  supabaseSecretKey.toLowerCase().startsWith('replace-')
) {
  throw new Error(
    'Set SUPABASE_URL and a valid SUPABASE_SECRET_KEY in api/.env before starting the API.',
  );
}

export const supabase: SupabaseClient<Database> = createClient<Database>(
  supabaseUrl,
  supabaseSecretKey,
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  },
);

export async function connectDatabase(): Promise<void> {
  await checkDatabase();
}

export async function checkDatabase(): Promise<void> {
  const { error } = await supabase.from('users').select('id').limit(1);
  if (error) throw error;
}
