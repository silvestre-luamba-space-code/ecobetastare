import crypto from 'node:crypto';
import path from 'node:path';
import type {
  Express,
  NextFunction,
  Request,
  RequestHandler,
  Response,
} from 'express';
import {
  supabase,
  type BankSettingsRow,
  type Json,
  type OrderItemRow,
  type OrderProofRow,
  type OrderRow,
  type PointsTransactionRow,
  type ProductRow,
  type UserRow,
} from './database.js';

const sessionLifetimeMs = 12 * 60 * 60 * 1000;
const schemaErrorCodes = new Set([
  '42P01',
  '42703',
  '42883',
  'PGRST202',
  'PGRST204',
  'PGRST205',
]);

export class MarketplaceApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

interface ParticipantRequest extends Request {
  participant: UserRow;
}

function asyncHandler(
  handler: (req: Request, res: Response) => Promise<void>,
): RequestHandler {
  return (req, res, next) => {
    void handler(req, res).catch(next);
  };
}

function throwOnSupabaseError(error: { code?: string; message: string } | null): void {
  if (!error) return;
  if (error.code && schemaErrorCodes.has(error.code)) {
    throw new MarketplaceApiError(
      503,
      'O esquema da Praça Online ainda não está aplicado no Supabase. Execute api/schema.sql.',
    );
  }
  if (error.code === 'P0002') {
    throw new MarketplaceApiError(409, 'O pedido não pode ser concluído: saldo, stock ou estado indisponível.');
  }
  if (error.code === '22023') {
    throw new MarketplaceApiError(400, 'Os dados enviados para esta operação são inválidos.');
  }
  if (error.code === '42501') {
    throw new MarketplaceApiError(403, 'Não tem permissão para esta operação.');
  }
  if (error.code === 'P0001') {
    throw new MarketplaceApiError(503, 'As definições da Praça Online ainda não estão configuradas.');
  }
  throw new Error(error.message);
}

function tokenHash(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function getBearerToken(req: Request): string | null {
  const match = (req.get('authorization') ?? '').match(/^Bearer (.+)$/i);
  return match?.[1] ?? null;
}

const authenticateParticipant: RequestHandler = (req, _res, next) => {
  const token = getBearerToken(req);
  if (!token) {
    next(new MarketplaceApiError(401, 'Inicie sessão para continuar.'));
    return;
  }
  void (async () => {
    const { data: session, error: sessionError } = await supabase
      .from('participant_sessions')
      .select('user_id')
      .eq('token_hash', tokenHash(token))
      .gt('expires_at', new Date().toISOString())
      .maybeSingle();
    throwOnSupabaseError(sessionError);
    if (!session) throw new MarketplaceApiError(401, 'Sessão inválida ou expirada.');

    const { data: participant, error } = await supabase
      .from('users')
      .select('*')
      .eq('id', session.user_id)
      .eq('status', 'active')
      .maybeSingle();
    throwOnSupabaseError(error);
    if (!participant || !['user', 'member', 'agent'].includes(participant.role)) {
      throw new MarketplaceApiError(401, 'A conta de participante não está disponível.');
    }
    (req as ParticipantRequest).participant = participant;
    next();
  })().catch(next);
};

async function verifyAdminToken(token: string): Promise<string | null> {
  const hash = tokenHash(token);
  const nowIso = new Date().toISOString();
  const [{ data: marketSession, error: marketError }, { data: managerSession, error: managerError }] =
    await Promise.all([
      supabase
        .from('marketplace_admin_sessions')
        .select('token_hash')
        .eq('token_hash', hash)
        .gt('expires_at', nowIso)
        .maybeSingle(),
      supabase
        .from('manager_sessions')
        .select('user_id')
        .eq('token_hash', hash)
        .gt('expires_at', nowIso)
        .maybeSingle(),
    ]);
  throwOnSupabaseError(marketError);
  throwOnSupabaseError(managerError);
  if (marketSession) return 'ECO BETA';
  if (managerSession) {
    const { data: user, error: userError } = await supabase
      .from('users')
      .select('name,role,status')
      .eq('id', managerSession.user_id)
      .eq('status', 'active')
      .maybeSingle();
    throwOnSupabaseError(userError);
    if (user && ['admin', 'manager'].includes(user.role)) {
      return user.name;
    }
  }
  return null;
}

const authenticateAdmin: RequestHandler = (req, _res, next) => {
  const token = getBearerToken(req);
  if (!token) {
    next(new MarketplaceApiError(401, 'Autenticação administrativa necessária.'));
    return;
  }
  void (async () => {
    const adminName = await verifyAdminToken(token);
    if (!adminName) throw new MarketplaceApiError(401, 'Sessão administrativa inválida ou expirada.');
    (req as Request & { adminName?: string }).adminName = adminName;
    next();
  })().catch(next);
};

function equalsSecret(candidate: string, expected: string): boolean {
  const candidateBuffer = Buffer.from(candidate);
  const expectedBuffer = Buffer.from(expected);
  return candidateBuffer.length === expectedBuffer.length &&
    crypto.timingSafeEqual(candidateBuffer, expectedBuffer);
}

function objectBody(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new MarketplaceApiError(400, 'O corpo do pedido deve ser um objecto JSON.');
  }
  return value as Record<string, unknown>;
}

function mapProduct(row: ProductRow) {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    category: row.category,
    vendor: row.vendor,
    stock: row.stock,
    pricePoints: Number(row.price_points ?? 0),
    priceMoneyKz: Number(row.price_money_kz ?? 0),
    rating: Number(row.rating ?? 0),
    prepTime: row.prep_time ?? '',
    deliveryFeeKz: Number(row.delivery_fee_kz ?? 0),
    ingredients: row.ingredients ?? [],
    allergens: row.allergens ?? [],
    image: row.image_url,
    active: row.active,
  };
}

function mapManagedProduct(row: ProductRow) {
  return {
    ...mapProduct(row),
    normalPriceKz: Number(row.normal_price_kz ?? row.price_money_kz ?? 0),
    unitCostKz: Number(row.unit_cost_kz ?? 0),
    plannedDailyProduction: Number(row.planned_daily_production ?? 0),
    producedToday: row.produced_today,
    discountRule: {
      enabled: row.discount_enabled,
      pointsRequired: Number(row.discount_points_required ?? 0),
      discountKz: Number(row.discount_kz ?? 0),
    },
  };
}

function textField(
  body: Record<string, unknown>,
  key: string,
  maxLength: number,
  required = false,
): string {
  const value = typeof body[key] === 'string' ? body[key].trim() : '';
  if ((required && !value) || value.length > maxLength) {
    throw new MarketplaceApiError(400, `O campo ${key} é obrigatório e deve ter até ${maxLength} caracteres.`);
  }
  return value;
}

function nonnegativeNumberField(
  body: Record<string, unknown>,
  key: string,
  max: number,
  integer = false,
): number {
  const value = Number(body[key]);
  if (!Number.isFinite(value) || value < 0 || value > max || (integer && !Number.isInteger(value))) {
    throw new MarketplaceApiError(400, `O campo ${key} contém um valor inválido.`);
  }
  return value;
}

function parseManagedProduct(value: unknown) {
  const body = objectBody(value);
  const rule = body.discountRule ? objectBody(body.discountRule) : {};
  const discountEnabled = rule.enabled === true;
  const discountPointsRequired = Number(rule.pointsRequired ?? 0);
  const discountKz = Number(rule.discountKz ?? 0);
  if (
    !Number.isSafeInteger(discountPointsRequired) ||
    discountPointsRequired < 0 ||
    !Number.isFinite(discountKz) ||
    discountKz < 0 ||
    (discountEnabled && discountPointsRequired < 1)
  ) {
    throw new MarketplaceApiError(400, 'A regra de desconto em pontos é inválida.');
  }

  const producedToday =
    body.producedToday === null || body.producedToday === undefined || body.producedToday === ''
      ? null
      : nonnegativeNumberField(body, 'producedToday', 1000000, true);
  const priceMoneyKz = nonnegativeNumberField(
    body,
    'normalPriceKz',
    1000000000,
  );
  const active =
    typeof body.active === 'boolean' ? body.active : body.status === 'Ativo';
  const ingredients = Array.isArray(body.ingredients)
    ? body.ingredients.filter((item): item is string => typeof item === 'string').slice(0, 100)
    : [];
  const allergens = Array.isArray(body.allergens)
    ? body.allergens.filter((item): item is string => typeof item === 'string').slice(0, 100)
    : [];
  const image = textField(body, 'imageUrl', 2048);

  return {
    name: textField(body, 'name', 160, true),
    description: textField(body, 'description', 2000),
    category: textField(body, 'category', 100),
    vendor: textField(body, 'vendor', 160),
    stock: nonnegativeNumberField(body, 'stock', 1000000, true),
    price_points: nonnegativeNumberField(body, 'pricePoints', 1000000000, true),
    price_money_kz: priceMoneyKz,
    normal_price_kz: priceMoneyKz,
    unit_cost_kz: nonnegativeNumberField(body, 'unitCostKz', 1000000000),
    planned_daily_production: nonnegativeNumberField(
      body,
      'plannedDailyProduction',
      1000000,
      true,
    ),
    produced_today: producedToday,
    discount_enabled: discountEnabled,
    discount_points_required: discountPointsRequired,
    discount_kz: discountKz,
    rating: nonnegativeNumberField(body, 'rating', 5),
    prep_time: textField(body, 'prepTime', 120),
    delivery_fee_kz: nonnegativeNumberField(body, 'deliveryFeeKz', 1000000000),
    ingredients,
    allergens,
    image_url: image || null,
    active,
    updated_at: new Date().toISOString(),
  };
}

function parseBankSettings(value: unknown) {
  const body = objectBody(value);
  return {
    bank_name: textField(body, 'bankName', 120, true),
    beneficiary: textField(body, 'beneficiary', 160, true),
    iban: textField(body, 'iban', 80, true),
    delivery_fee_kz: nonnegativeNumberField(body, 'deliveryFeeKz', 1000000000),
    pickup_location: textField(body, 'pickupLocation', 300, true),
    updated_at: new Date().toISOString(),
  };
}

function mapUser(row: UserRow) {
  return {
    id: row.id,
    name: row.name,
    phone: row.phone ?? '',
    email: row.email ?? '',
    role: row.role === 'admin' ? 'admin' : row.role === 'agent' ? 'agent' : 'member',
    pointsBalance: Number(row.points_balance),
    schoolOrStation: row.school_or_station ?? '',
    status: row.status === 'active' ? 'active' : 'inactive',
  };
}

function mapTransaction(row: PointsTransactionRow) {
  return {
    id: row.id,
    userId: row.user_id ?? '',
    type: row.type === 'credit' ? 'credit' : 'debit',
    reason: row.reason ?? row.title ?? '',
    amount: Number(row.amount),
    balanceChange: Number(row.balance_change),
    referenceCode: row.reference_code ?? undefined,
    createdAt: row.created_at,
  };
}

function mapOrder(
  row: OrderRow,
  items: OrderItemRow[],
  proof?: OrderProofRow,
) {
  return {
    id: row.id,
    orderCode: row.order_code,
    userId: row.user_id ?? '',
    customerName: row.customer_name,
    customerPhone: row.customer_phone,
    items: items.map((item) => ({
      productId: item.product_id ?? '',
      name: item.product_name,
      quantity: item.quantity,
      unitPriceMoneyKz: item.unit_price_money_kz === null ? null : Number(item.unit_price_money_kz),
      unitPricePoints: item.unit_price_points === null ? null : Number(item.unit_price_points),
      image: item.image_url,
    })),
    totals: {
      points: Number(row.points_total),
      subtotalKz: row.subtotal_kz === null ? null : Number(row.subtotal_kz),
      deliveryFeeKz: row.delivery_fee_kz === null ? null : Number(row.delivery_fee_kz),
      moneyTotalKz: row.money_total_kz === null ? null : Number(row.money_total_kz),
    },
    paymentMethod: row.payment_method,
    paymentStatus: row.payment_status,
    status: row.status,
    deliveryType: row.delivery_type,
    ...(row.address_street
      ? {
          address: {
            street: row.address_street,
            municipality: row.address_municipality ?? '',
            province: row.address_province ?? '',
            reference: row.address_reference ?? undefined,
          },
        }
      : {}),
    ...(proof
      ? {
          proof: {
            fileName: proof.file_name,
            mimeType: proof.mime_type,
            sizeBytes: Number(proof.size_bytes),
            uploadedAt: proof.uploaded_at,
            proofId: proof.id,
          },
        }
      : {}),
    paymentRejectionReason: row.payment_rejection_reason ?? undefined,
    reviewedBy: row.reviewed_by ?? undefined,
    reviewedAt: row.reviewed_at ?? undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function loadOrder(orderId: string) {
  const { data: order, error } = await supabase
    .from('orders')
    .select('*')
    .eq('id', orderId)
    .single();
  throwOnSupabaseError(error);
  if (!order) throw new MarketplaceApiError(404, 'Pedido não encontrado.');

  const [{ data: items, error: itemsError }, { data: proofs, error: proofsError }] =
    await Promise.all([
      supabase.from('order_items').select('*').eq('order_id', orderId).order('id'),
      supabase.from('order_proofs').select('*').eq('order_id', orderId).order('uploaded_at', { ascending: false }).limit(1),
    ]);
  throwOnSupabaseError(itemsError);
  throwOnSupabaseError(proofsError);
  return mapOrder(order, items ?? [], proofs?.[0]);
}

async function loadOrders(query: { userId?: string; limit?: number } = {}) {
  let orderQuery = supabase.from('orders').select('*').order('updated_at', { ascending: false });
  if (query.userId) orderQuery = orderQuery.eq('user_id', query.userId);
  if (query.limit) orderQuery = orderQuery.limit(query.limit);
  const { data: orders, error } = await orderQuery;
  throwOnSupabaseError(error);
  if (!orders?.length) return [];

  const orderIds = orders.map((order) => order.id);
  const [{ data: items, error: itemsError }, { data: proofs, error: proofsError }] =
    await Promise.all([
      supabase.from('order_items').select('*').in('order_id', orderIds).order('id'),
      supabase.from('order_proofs').select('*').in('order_id', orderIds).order('uploaded_at', { ascending: false }),
    ]);
  throwOnSupabaseError(itemsError);
  throwOnSupabaseError(proofsError);

  const itemsByOrder = new Map<string, OrderItemRow[]>();
  for (const item of items ?? []) {
    const list = itemsByOrder.get(item.order_id) ?? [];
    list.push(item);
    itemsByOrder.set(item.order_id, list);
  }
  const proofByOrder = new Map<string, OrderProofRow>();
  for (const proof of proofs ?? []) {
    if (!proofByOrder.has(proof.order_id)) proofByOrder.set(proof.order_id, proof);
  }
  return orders.map((order) =>
    mapOrder(order, itemsByOrder.get(order.id) ?? [], proofByOrder.get(order.id)),
  );
}

function validateProof(file: Buffer, mimeType: string): boolean {
  if (file.length < 4 || file.length > 10 * 1024 * 1024) return false;
  if (mimeType === 'application/pdf') return file.subarray(0, 4).toString('ascii') === '%PDF';
  if (mimeType === 'image/png') {
    return file[0] === 0x89 && file[1] === 0x50 && file[2] === 0x4e && file[3] === 0x47;
  }
  if (mimeType === 'image/jpeg') return file[0] === 0xff && file[1] === 0xd8 && file[2] === 0xff;
  return false;
}

export function registerMarketplaceRoutes(app: Express): void {
  app.get(
    '/api/marketplace/settings',
    asyncHandler(async (_req, res) => {
      const { data, error } = await supabase
        .from('bank_settings')
        .select('*')
        .eq('id', 'platform')
        .maybeSingle();
      throwOnSupabaseError(error);
      if (!data) {
        throw new MarketplaceApiError(503, 'As definições da Praça Online ainda não estão configuradas.');
      }
      const settings = data as BankSettingsRow;
      res.json({
        settings: {
          bankName: settings.bank_name,
          beneficiary: settings.beneficiary,
          iban: settings.iban,
          deliveryFeeKz: Number(settings.delivery_fee_kz),
          pickupLocation: settings.pickup_location,
        },
      });
    }),
  );

  app.get(
    '/api/marketplace/products',
    asyncHandler(async (req, res) => {
      const { data, error } = await supabase
        .from('products')
        .select('*')
        .eq('active', true)
        .order('created_at', { ascending: false });
      throwOnSupabaseError(error);
      const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
      const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
      const products = (data ?? [])
        .filter((product) => !category || category === 'Todos' || product.category === category)
        .filter((product) => {
          if (!search) return true;
          return `${product.name} ${product.description} ${product.category} ${product.vendor}`
            .toLowerCase()
            .includes(search);
        })
        .map((product) => mapProduct(product as ProductRow));
      res.json({ total: products.length, products });
    }),
  );

  app.post(
    '/api/marketplace/admin/login',
    asyncHandler(async (req, res) => {
      const expected = process.env.MARKETPLACE_ADMIN_PASSCODE?.trim();
      if (!expected) {
        throw new MarketplaceApiError(503, 'Configure MARKETPLACE_ADMIN_PASSCODE no ambiente da API.');
      }
      const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
      if (!equalsSecret(passcode, expected)) {
        throw new MarketplaceApiError(401, 'Senha administrativa incorreta.');
      }
      const token = crypto.randomBytes(32).toString('base64url');
      const { error } = await supabase.from('marketplace_admin_sessions').insert({
        token_hash: tokenHash(token),
        expires_at: new Date(Date.now() + sessionLifetimeMs).toISOString(),
      });
      throwOnSupabaseError(error);
      res.json({
        token,
        user: {
          id: 'marketplace-admin',
          name: 'ECO BETA',
          phone: '',
          email: '',
          role: 'admin',
          pointsBalance: 0,
          schoolOrStation: 'Administração da Praça Online',
          status: 'active',
        },
      });
    }),
  );

  app.get('/api/marketplace/admin-status', (_req, res) => {
    res.json({ configured: Boolean(process.env.MARKETPLACE_ADMIN_PASSCODE?.trim()) });
  });

  app.get(
    '/api/marketplace/admin/catalog',
    authenticateAdmin,
    asyncHandler(async (_req, res) => {
      const { data, error } = await supabase
        .from('products')
        .select('*')
        .order('created_at', { ascending: false });
      throwOnSupabaseError(error);
      res.json({
        products: (data ?? []).map((product) => mapManagedProduct(product as ProductRow)),
      });
    }),
  );

  app.post(
    '/api/marketplace/admin/catalog',
    authenticateAdmin,
    asyncHandler(async (req, res) => {
      const productInput = parseManagedProduct(req.body);
      const { data, error } = await supabase
        .from('products')
        .insert({ id: crypto.randomUUID(), ...productInput })
        .select('*')
        .single();
      throwOnSupabaseError(error);
      if (!data) throw new Error('Marketplace product creation returned no record.');
      res.status(201).json({ product: mapManagedProduct(data as ProductRow) });
    }),
  );

  app.patch(
    '/api/marketplace/admin/catalog/:productId',
    authenticateAdmin,
    asyncHandler(async (req, res) => {
      const productInput = parseManagedProduct(req.body);
      const { data, error } = await supabase
        .from('products')
        .update(productInput)
        .eq('id', req.params.productId)
        .select('*')
        .maybeSingle();
      throwOnSupabaseError(error);
      if (!data) throw new MarketplaceApiError(404, 'Produto não encontrado.');
      res.json({ product: mapManagedProduct(data as ProductRow) });
    }),
  );

  app.get(
    '/api/marketplace/admin/settings',
    authenticateAdmin,
    asyncHandler(async (_req, res) => {
      const { data, error } = await supabase
        .from('bank_settings')
        .select('*')
        .eq('id', 'platform')
        .maybeSingle();
      throwOnSupabaseError(error);
      const settings = data as BankSettingsRow | null;
      res.json({
        settings: settings
          ? {
              bankName: settings.bank_name,
              beneficiary: settings.beneficiary,
              iban: settings.iban,
              deliveryFeeKz: Number(settings.delivery_fee_kz),
              pickupLocation: settings.pickup_location,
            }
          : null,
      });
    }),
  );

  app.put(
    '/api/marketplace/admin/settings',
    authenticateAdmin,
    asyncHandler(async (req, res) => {
      const settingsInput = parseBankSettings(req.body);
      const { data, error } = await supabase
        .from('bank_settings')
        .upsert({ id: 'platform', ...settingsInput })
        .select('*')
        .single();
      throwOnSupabaseError(error);
      if (!data) throw new Error('Marketplace settings update returned no record.');
      const settings = data as BankSettingsRow;
      res.json({
        settings: {
          bankName: settings.bank_name,
          beneficiary: settings.beneficiary,
          iban: settings.iban,
          deliveryFeeKz: Number(settings.delivery_fee_kz),
          pickupLocation: settings.pickup_location,
        },
      });
    }),
  );

  app.get(
    '/api/marketplace/me',
    authenticateParticipant,
    asyncHandler(async (req, res) => {
      const participant = (req as ParticipantRequest).participant;
      const { data: transactions, error } = await supabase
        .from('points_transactions')
        .select('*')
        .eq('user_id', participant.id)
        .order('created_at', { ascending: false })
        .limit(100);
      throwOnSupabaseError(error);
      res.json({
        user: mapUser(participant),
        transactions: (transactions ?? []).map((transaction) =>
          mapTransaction(transaction as PointsTransactionRow),
        ),
      });
    }),
  );

  app.post(
    '/api/marketplace/orders',
    authenticateParticipant,
    asyncHandler(async (req, res) => {
      const participant = (req as ParticipantRequest).participant;
      const body = objectBody(req.body);
      if (!Array.isArray(body.items) || body.items.length < 1 || body.items.length > 20) {
        throw new MarketplaceApiError(400, 'O pedido deve conter entre 1 e 20 produtos.');
      }
      if (body.paymentMethod !== 'manual' && body.paymentMethod !== 'points') {
        throw new MarketplaceApiError(400, 'Método de pagamento inválido.');
      }
      if (body.deliveryType !== 'pickup' && body.deliveryType !== 'delivery') {
        throw new MarketplaceApiError(400, 'Método de entrega inválido.');
      }
      if (body.paymentMethod === 'points' && body.deliveryType !== 'pickup') {
        throw new MarketplaceApiError(400, 'Pedidos pagos com pontos só permitem levantamento.');
      }
      const items = body.items.map((item) => {
        if (!item || typeof item !== 'object' || Array.isArray(item)) {
          throw new MarketplaceApiError(400, 'Produto ou quantidade inválida.');
        }
        const entry = item as Record<string, unknown>;
        if (
          typeof entry.productId !== 'string' ||
          !Number.isInteger(entry.quantity) ||
          Number(entry.quantity) < 1 ||
          Number(entry.quantity) > 50
        ) {
          throw new MarketplaceApiError(400, 'Produto ou quantidade inválida.');
        }
        return { productId: entry.productId, quantity: Number(entry.quantity) };
      });
      const addressInput = body.address;
      let address: Record<string, string> | null = null;
      if (body.deliveryType === 'delivery') {
        if (!addressInput || typeof addressInput !== 'object' || Array.isArray(addressInput)) {
          throw new MarketplaceApiError(400, 'Indique uma morada válida para entrega.');
        }
        const input = addressInput as Record<string, unknown>;
        address = {
          street: typeof input.street === 'string' ? input.street.trim().slice(0, 200) : '',
          municipality: typeof input.municipality === 'string' ? input.municipality.trim().slice(0, 120) : '',
          province: typeof input.province === 'string' ? input.province.trim().slice(0, 120) : '',
          reference: typeof input.reference === 'string' ? input.reference.trim().slice(0, 200) : '',
        };
        if (address.street.length < 3 || !address.municipality || !address.province) {
          throw new MarketplaceApiError(400, 'Preencha a rua, município e província para entrega.');
        }
      }

      const orderId = crypto.randomUUID();
      const { error } = await supabase.rpc('create_marketplace_order', {
        p_order_id: orderId,
        p_user_id: participant.id,
        p_payment_method: body.paymentMethod,
        p_delivery_type: body.deliveryType,
        p_address: (address ?? null) as Json,
        p_items: items as unknown as Json,
      });
      throwOnSupabaseError(error);
      const order = await loadOrder(orderId);
      res.status(201).json({
        order,
        updatedPointsBalance:
          body.paymentMethod === 'points'
            ? Number((await supabase.from('users').select('points_balance').eq('id', participant.id).single()).data?.points_balance ?? 0)
            : Number(participant.points_balance),
      });
    }),
  );

  app.get(
    '/api/marketplace/orders',
    authenticateParticipant,
    asyncHandler(async (req, res) => {
      const participant = (req as ParticipantRequest).participant;
      const orders = await loadOrders({ userId: participant.id });
      res.json({ total: orders.length, orders });
    }),
  );

  app.post(
    '/api/marketplace/orders/:orderId/proof',
    authenticateParticipant,
    asyncHandler(async (req, res) => {
      const participant = (req as ParticipantRequest).participant;
      const body = objectBody(req.body);
      const fileName = typeof body.fileName === 'string' ? path.basename(body.fileName) : '';
      const mimeType = typeof body.mimeType === 'string' ? body.mimeType : '';
      const dataBase64 = typeof body.dataBase64 === 'string' ? body.dataBase64 : '';
      if (!fileName || !dataBase64 || !['application/pdf', 'image/jpeg', 'image/png'].includes(mimeType)) {
        throw new MarketplaceApiError(400, 'Anexe um comprovativo PDF, JPG ou PNG válido.');
      }
      if (dataBase64.length > 14 * 1024 * 1024) {
        throw new MarketplaceApiError(400, 'O ficheiro excede o limite de 10 MB.');
      }
      const file = Buffer.from(dataBase64, 'base64');
      if (!validateProof(file, mimeType)) {
        throw new MarketplaceApiError(400, 'Ficheiro inválido ou superior a 10 MB.');
      }

      const { data: order, error: orderError } = await supabase
        .from('orders')
        .select('id')
        .eq('id', req.params.orderId)
        .eq('user_id', participant.id)
        .eq('payment_method', 'manual')
        .in('payment_status', ['pending', 'rejected'])
        .maybeSingle();
      throwOnSupabaseError(orderError);
      if (!order) throw new MarketplaceApiError(409, 'O pedido não aceita comprovativo neste estado.');

      const proofId = crypto.randomUUID();
      const extension = mimeType === 'application/pdf' ? 'pdf' : mimeType === 'image/png' ? 'png' : 'jpg';
      const storagePath = `${participant.id}/${order.id}/${proofId}.${extension}`;
      const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 100);
      const { error: uploadError } = await supabase.storage
        .from('order-proofs')
        .upload(storagePath, file, { contentType: mimeType, upsert: false });
      if (uploadError) throw new Error(uploadError.message);

      const { error } = await supabase.rpc('record_marketplace_order_proof', {
        p_order_id: order.id,
        p_user_id: participant.id,
        p_proof_id: proofId,
        p_file_name: safeName,
        p_storage_path: storagePath,
        p_mime_type: mimeType,
        p_size_bytes: file.byteLength,
      });
      if (error) {
        const { error: cleanupError } = await supabase.storage.from('order-proofs').remove([storagePath]);
        if (cleanupError) console.error('[marketplace proof cleanup]', cleanupError);
        throwOnSupabaseError(error);
      }
      res.json({ order: await loadOrder(order.id) });
    }),
  );

  app.get(
    '/api/marketplace/proofs/:proofId',
    asyncHandler(async (req, res) => {
      const token = getBearerToken(req);
      if (!token) throw new MarketplaceApiError(401, 'Inicie sessão para abrir o comprovativo.');
      const hash = tokenHash(token);
      const [{ data: participantSession, error: participantError }, adminName] =
        await Promise.all([
          supabase.from('participant_sessions').select('user_id').eq('token_hash', hash)
            .gt('expires_at', new Date().toISOString()).maybeSingle(),
          verifyAdminToken(token),
        ]);
      throwOnSupabaseError(participantError);
      if (!participantSession && !adminName) throw new MarketplaceApiError(401, 'Sessão inválida ou expirada.');

      const { data: proof, error } = await supabase
        .from('order_proofs')
        .select('*')
        .eq('id', req.params.proofId)
        .maybeSingle();
      throwOnSupabaseError(error);
      if (!proof) throw new MarketplaceApiError(404, 'Comprovativo não encontrado.');
      if (participantSession && proof.user_id !== participantSession.user_id) {
        throw new MarketplaceApiError(403, 'Sem permissão para abrir este comprovativo.');
      }
      const { data: file, error: downloadError } = await supabase.storage
        .from('order-proofs')
        .download(proof.storage_path);
      if (downloadError || !file) {
        throw new MarketplaceApiError(404, 'Ficheiro do comprovativo indisponível.');
      }
      res.setHeader('Content-Type', proof.mime_type);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Disposition', `inline; filename="${proof.file_name.replace(/["\\]/g, '')}"`);
      res.send(Buffer.from(await file.arrayBuffer()));
    }),
  );

  app.get(
    '/api/marketplace/admin/orders',
    authenticateAdmin,
    asyncHandler(async (_req, res) => {
      const orders = await loadOrders();
      res.json({ total: orders.length, orders });
    }),
  );

  app.post(
    '/api/marketplace/admin/orders/:orderId/review',
    authenticateAdmin,
    asyncHandler(async (req, res) => {
      const body = objectBody(req.body);
      if (body.decision !== 'approve' && body.decision !== 'reject') {
        throw new MarketplaceApiError(400, 'Escolha aprovar ou recusar o pagamento.');
      }
      const reason = typeof body.reason === 'string' ? body.reason.trim() : '';
      if (body.decision === 'reject' && (reason.length < 5 || reason.length > 400)) {
        throw new MarketplaceApiError(400, 'Indique o motivo da recusa (entre 5 e 400 caracteres).');
      }
      const reviewer = (req as Request & { adminName?: string }).adminName || 'ECO BETA';
      const { error } = await supabase.rpc('review_marketplace_order', {
        p_order_id: req.params.orderId,
        p_decision: body.decision,
        p_reason: reason,
        p_reviewer: reviewer,
      });
      throwOnSupabaseError(error);
      res.json({ order: await loadOrder(req.params.orderId) });
    }),
  );

  app.patch(
    '/api/marketplace/admin/orders/:orderId/status',
    authenticateAdmin,
    asyncHandler(async (req, res) => {
      const body = objectBody(req.body);
      const allowedStatuses = ['processing', 'confirmed', 'ready', 'delivered', 'cancelled'] as const;
      if (typeof body.status !== 'string' || !(allowedStatuses as readonly string[]).includes(body.status)) {
        throw new MarketplaceApiError(400, 'Estado de encomenda inválido.');
      }
      const { data: order, error } = await supabase
        .from('orders')
        .update({ status: body.status as OrderRow['status'], updated_at: new Date().toISOString() })
        .eq('id', req.params.orderId)
        .select('id')
        .maybeSingle();
      throwOnSupabaseError(error);
      if (!order) throw new MarketplaceApiError(404, 'Pedido não encontrado.');
      res.json({ order: await loadOrder(req.params.orderId) });
    }),
  );

  app.get(
    '/api/marketplace/admin/users',
    authenticateAdmin,
    asyncHandler(async (_req, res) => {
      const { data, error } = await supabase
        .from('users')
        .select('*')
        .in('role', ['user', 'member', 'agent'])
        .order('created_at', { ascending: false });
      throwOnSupabaseError(error);
      res.json({ users: (data ?? []).map(mapUser) });
    }),
  );

  app.post(
    '/api/marketplace/admin/points/credit',
    authenticateAdmin,
    asyncHandler(async (req, res) => {
      const body = objectBody(req.body);
      const userId = typeof body.userId === 'string' ? body.userId : '';
      const amount = Number(body.amount);
      const reason = typeof body.reason === 'string' ? body.reason.trim() : '';
      if (!userId || !Number.isSafeInteger(amount) || amount < 50 || amount > 100000) {
        throw new MarketplaceApiError(400, 'Indique um participante e um valor entre 50 e 100.000 pontos.');
      }
      if (reason.length < 4 || reason.length > 180) {
        throw new MarketplaceApiError(400, 'A descrição deve ter entre 4 e 180 caracteres.');
      }
      const transactionId = crypto.randomUUID();
      const { error } = await supabase.rpc('credit_marketplace_points', {
        p_user_id: userId,
        p_amount: amount,
        p_reason: reason,
        p_transaction_id: transactionId,
        p_reference_code: `ECO-${crypto.randomInt(100, 1000)}`,
      });
      throwOnSupabaseError(error);
      const { data: user, error: userError } = await supabase
        .from('users')
        .select('*')
        .eq('id', userId)
        .single();
      const { data: transaction, error: transactionError } = await supabase
        .from('points_transactions')
        .select('*')
        .eq('id', transactionId)
        .single();
      throwOnSupabaseError(userError);
      throwOnSupabaseError(transactionError);
      if (!user || !transaction) throw new Error('Points credit result was not returned.');
      res.json({ user: mapUser(user), transaction: mapTransaction(transaction) });
    }),
  );

  app.patch(
    '/api/marketplace/admin/products/:productId',
    authenticateAdmin,
    asyncHandler(async (req, res) => {
      const stock = objectBody(req.body).stock;
      if (!Number.isInteger(stock) || Number(stock) < 0 || Number(stock) > 10000) {
        throw new MarketplaceApiError(400, 'Quantidade de stock inválida.');
      }
      const { data, error } = await supabase
        .from('products')
        .update({ stock: Number(stock), updated_at: new Date().toISOString() })
        .eq('id', req.params.productId)
        .select('*')
        .maybeSingle();
      throwOnSupabaseError(error);
      if (!data) throw new MarketplaceApiError(404, 'Produto não encontrado.');
      res.json({ product: mapProduct(data) });
    }),
  );

  app.post(
    '/api/marketplace/admin/logout',
    authenticateAdmin,
    asyncHandler(async (req, res) => {
      const token = getBearerToken(req)!;
      const { error } = await supabase
        .from('marketplace_admin_sessions')
        .delete()
        .eq('token_hash', tokenHash(token));
      throwOnSupabaseError(error);
      res.status(204).end();
    }),
  );
}
