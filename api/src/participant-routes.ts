import crypto from 'node:crypto';
import express, {
  type Express,
  type Request,
  type RequestHandler,
  type Response,
} from 'express';
import {
  supabase,
  type DepositRow,
  type PointsTransactionRow,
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

export class ParticipantApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

interface ParticipantAddressRow {
  id: string;
  user_id: string;
  label: 'Casa' | 'Serviço' | 'Outro';
  neighborhood: string;
  street: string;
  house_number: string;
  created_at: string;
}

interface AuthenticatedParticipantRequest extends Request {
  participant: UserRow;
  sessionToken: string;
}

function asyncHandler(
  handler: (req: Request, res: Response) => Promise<void>,
): RequestHandler {
  return (req, res, next) => {
    void handler(req, res).catch(next);
  };
}

function authenticatedHandler(
  handler: (
    req: AuthenticatedParticipantRequest,
    res: Response,
  ) => Promise<void>,
): RequestHandler {
  return (req, res, next) => {
    void handler(req as AuthenticatedParticipantRequest, res).catch(next);
  };
}

function throwOnSupabaseError(
  error: { code?: string; message: string } | null,
): void {
  if (!error) return;
  if (error.code && schemaErrorCodes.has(error.code)) {
    throw new ParticipantApiError(
      503,
      'O esquema do Portal do Participante não está aplicado no Supabase. Execute api/schema.sql e tente novamente.',
    );
  }
  throw new Error(error.message);
}

function normalizePhone(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const phone = value.trim().replace(/[\s()-]/g, '');
  if (/^\d{9}$/.test(phone)) return `+244${phone}`;
  if (/^\+?\d{8,15}$/.test(phone)) return phone.startsWith('+') ? phone : `+${phone}`;
  return null;
}

function validateAccessCode(value: unknown): value is string {
  return typeof value === 'string' && /^\d{6,12}$/.test(value.trim());
}

function hashAccessCode(code: string): string {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(code, salt, 64);
  return `${salt.toString('hex')}:${hash.toString('hex')}`;
}

function verifyAccessCode(code: string, storedHash: string): boolean {
  const [saltHex, hashHex] = storedHash.split(':');
  if (!saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, 'hex');
  const actual = crypto.scryptSync(code, Buffer.from(saltHex, 'hex'), expected.length);
  return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
}

function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function hashOpaqueCode(value: string): string {
  return crypto.createHash('sha256').update(value.trim().toUpperCase()).digest('hex');
}

function computeTier(totalRecycledKg: number): UserRow['tier'] {
  if (totalRecycledKg >= 50) return 'ECO OURO';
  if (totalRecycledKg >= 15) return 'ECO PRATA';
  return 'ECO START';
}

function publicAddress(address: ParticipantAddressRow) {
  return {
    id: address.id,
    label: address.label,
    neighborhood: address.neighborhood,
    street: address.street,
    houseNumber: address.house_number,
  };
}

async function publicUser(row: UserRow) {
  const { data: addresses, error } = await supabase
    .from('user_addresses')
    .select('*')
    .eq('user_id', row.id)
    .order('created_at', { ascending: false });
  throwOnSupabaseError(error);

  return {
    _id: row.id,
    name: row.name,
    phone: row.phone ?? '',
    email: row.email,
    nif: row.nif,
    role: row.role === 'agent' || row.role === 'admin' ? row.role : 'user',
    status: row.status === 'suspended' ? 'suspended' : 'active',
    pointsBalance: Number(row.points_balance),
    totalRecycledKg: Number(row.total_recycled_kg),
    tier: computeTier(Number(row.total_recycled_kg)),
    addresses: (addresses ?? []).map((address) =>
      publicAddress(address as ParticipantAddressRow),
    ),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function publicDeposit(row: DepositRow) {
  return {
    _id: row.id,
    userId: row.user_id ?? '',
    material: row.material,
    description: row.description,
    estimatedWeightGrams: row.estimated_weight_grams,
    status:
      row.status === 'pending' && new Date(row.expires_at).getTime() <= Date.now()
        ? 'expired'
        : row.status,
    codePreview: row.display_code,
    pointsAwarded: Number(row.points_earned ?? 0),
    rejectionReason: row.rejection_reason ?? undefined,
    eventId: row.event_id ?? undefined,
    expiresAt: row.expires_at,
    validatedAt: row.validated_at ?? undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function publicTransaction(
  row: PointsTransactionRow,
  atmPin?: string,
) {
  return {
    _id: row.id,
    userId: row.user_id ?? '',
    type: row.type === 'debit' ? 'withdrawal' : row.type,
    title: row.title ?? row.reason ?? '',
    referenceCode: row.reference_code ?? row.id,
    points: Number(row.points ?? row.amount),
    kwanzaValue: Number(row.kwanza_value ?? 0),
    weightKg: Number(row.weight_kg ?? 0),
    status: row.status ?? 'active',
    atmCode: row.atm_code ?? undefined,
    atmPin,
    createdAt: row.created_at,
  };
}

async function createSession(userId: string): Promise<string> {
  const token = crypto.randomBytes(32).toString('base64url');
  const { error } = await supabase.from('participant_sessions').insert({
    token_hash: hashSessionToken(token),
    user_id: userId,
    expires_at: new Date(Date.now() + sessionLifetimeMs).toISOString(),
  });
  throwOnSupabaseError(error);
  return token;
}

const authenticateParticipant: RequestHandler = (req, _res, next) => {
  const authorization = req.get('authorization') ?? '';
  const match = authorization.match(/^Bearer (.+)$/i);
  if (!match) {
    next(new ParticipantApiError(401, 'Autenticação necessária.'));
    return;
  }

  void (async () => {
    const { data: session, error: sessionError } = await supabase
      .from('participant_sessions')
      .select('user_id')
      .eq('token_hash', hashSessionToken(match[1]))
      .gt('expires_at', new Date().toISOString())
      .maybeSingle();
    throwOnSupabaseError(sessionError);
    if (!session) throw new ParticipantApiError(401, 'Sessão inválida ou expirada.');

    const { data: user, error: userError } = await supabase
      .from('users')
      .select('*')
      .eq('id', session.user_id)
      .eq('status', 'active')
      .maybeSingle();
    throwOnSupabaseError(userError);
    if (!user || !['user', 'member', 'agent'].includes(user.role)) {
      throw new ParticipantApiError(401, 'Conta de participante indisponível.');
    }

    const participantRequest = req as AuthenticatedParticipantRequest;
    participantRequest.participant = user;
    participantRequest.sessionToken = match[1];
    next();
  })().catch(next);
};

function withdrawalReference(): string {
  return `#666*${crypto.randomInt(77500, 77900)}*1#`;
}

function rewardReference(): string {
  return `#ECO*${crypto.randomInt(10000, 100000)}#`;
}

function hashPin(pin: string): string {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(pin, salt, 64);
  return `${salt.toString('hex')}:${hash.toString('hex')}`;
}

function parsePage(query: Request['query']) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 25));
  return { page, limit, from: (page - 1) * limit, to: page * limit - 1 };
}

function objectBody(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new ParticipantApiError(400, 'O corpo do pedido deve ser um objecto JSON.');
  }
  return value as Record<string, unknown>;
}

function getAcceptedMaterials(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value
      .filter((item): item is string => typeof item === 'string')
      .map(normalizeMaterial);
  }
  if (!value || typeof value !== 'object') return [];
  return Object.entries(value)
    .filter(([, enabled]) => Boolean(enabled))
    .map(([material]) => normalizeMaterial(material));
}

function normalizeMaterial(material: string): string {
  const aliases: Record<string, string> = {
    plastico: 'plastic',
    plastic: 'plastic',
    vidro: 'glass',
    glass: 'glass',
    metal: 'metal',
    papel: 'paper',
    paper: 'paper',
    organico: 'organic',
    organic: 'organic',
  };
  return aliases[material.toLowerCase()] ?? material;
}

function getStringMap(value: unknown): Record<string, string> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return Object.fromEntries(
    Object.entries(value)
      .filter((entry): entry is [string, string] => typeof entry[1] === 'string')
      .map(([key, label]) => [normalizeMaterial(key), label]),
  );
}

function getNumberMap(value: unknown): Record<string, number> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return Object.fromEntries(
    Object.entries(value)
      .map(([key, amount]) => [normalizeMaterial(key), Number(amount)] as const)
      .filter((entry) => Number.isFinite(entry[1])),
  );
}

async function loadParticipant(user: UserRow) {
  return { user: await publicUser(user) };
}

export function registerParticipantRoutes(app: Express): void {
  app.post(
    '/api/participants/register',
    asyncHandler(async (req, res) => {
      const body = objectBody(req.body);
      const name = typeof body.name === 'string' ? body.name.trim() : '';
      const phone = normalizePhone(body.phone);
      if (name.length < 2 || name.length > 120) {
        throw new ParticipantApiError(400, 'O nome deve ter entre 2 e 120 caracteres.');
      }
      if (!phone) {
        throw new ParticipantApiError(400, 'Telefone inválido. Use o formato +244 9XX XXX XXX.');
      }
      if (!validateAccessCode(body.accessCode)) {
        throw new ParticipantApiError(400, 'O código de acesso deve ter entre 6 e 12 algarismos.');
      }

      const email =
        typeof body.email === 'string' && body.email.trim()
          ? body.email.trim().toLowerCase()
          : null;
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        throw new ParticipantApiError(400, 'E-mail inválido.');
      }
      const nif =
        typeof body.nif === 'string' && body.nif.trim()
          ? body.nif.trim().toUpperCase().slice(0, 20)
          : null;
      const now = new Date().toISOString();
      const { data: user, error } = await supabase
        .from('users')
        .insert({
          id: crypto.randomUUID(),
          name,
          role: 'user',
          email,
          phone,
          nif,
          status: 'active',
          points_balance: 0,
          points_accumulated: 0,
          points_used: 0,
          total_recyclings: 0,
          total_recycled_kg: 0,
          tier: 'ECO START',
          joined_at: now,
          access_code_hash: hashAccessCode(body.accessCode.trim()),
        })
        .select('*')
        .single();
      if (error?.code === '23505') {
        throw new ParticipantApiError(409, 'Já existe uma conta com este telefone ou e-mail.');
      }
      throwOnSupabaseError(error);
      if (!user) throw new Error('Participant registration returned no record.');

      let token: string;
      try {
        token = await createSession(user.id);
      } catch (sessionError) {
        const { error: cleanupError } = await supabase
          .from('users')
          .delete()
          .eq('id', user.id);
        if (cleanupError) console.error('[participant registration cleanup]', cleanupError);
        throw sessionError;
      }
      res.status(201).json({ ...(await loadParticipant(user)), token });
    }),
  );

  app.post(
    '/api/participants/login',
    asyncHandler(async (req, res) => {
      const body = objectBody(req.body);
      const phone = normalizePhone(body.phone);
      if (!phone || !validateAccessCode(body.accessCode)) {
        throw new ParticipantApiError(401, 'Telefone ou código de acesso inválido.');
      }
      const { data: user, error } = await supabase
        .from('users')
        .select('*')
        .eq('phone', phone)
        .eq('status', 'active')
        .in('role', ['user', 'member', 'agent'])
        .maybeSingle();
      throwOnSupabaseError(error);
      if (!user?.access_code_hash || !verifyAccessCode(body.accessCode.trim(), user.access_code_hash)) {
        throw new ParticipantApiError(401, 'Telefone ou código de acesso inválido.');
      }
      res.json({ ...(await loadParticipant(user)), token: await createSession(user.id) });
    }),
  );

  const router = express.Router();
  router.use(authenticateParticipant);

  router.post(
    '/logout',
    authenticatedHandler(async (req, res) => {
      const { error } = await supabase
        .from('participant_sessions')
        .delete()
        .eq('token_hash', hashSessionToken(req.sessionToken));
      throwOnSupabaseError(error);
      res.status(204).end();
    }),
  );

  router.get(
    '/me',
    authenticatedHandler(async (req, res) => {
      res.json(await loadParticipant(req.participant));
    }),
  );

  router.patch(
    '/me',
    authenticatedHandler(async (req, res) => {
      const body = objectBody(req.body);
      const updates: Partial<UserRow> = {};
      if (body.name !== undefined) {
        if (typeof body.name !== 'string' || body.name.trim().length < 2 || body.name.trim().length > 120) {
          throw new ParticipantApiError(400, 'O nome deve ter entre 2 e 120 caracteres.');
        }
        updates.name = body.name.trim();
      }
      if (body.email !== undefined) {
        const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
        if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          throw new ParticipantApiError(400, 'E-mail inválido.');
        }
        updates.email = email || null;
      }
      if (body.nif !== undefined) {
        updates.nif =
          typeof body.nif === 'string' ? body.nif.trim().toUpperCase().slice(0, 20) || null : null;
      }
      if (Object.keys(updates).length === 0) {
        throw new ParticipantApiError(400, 'Indique os dados a atualizar.');
      }
      updates.updated_at = new Date().toISOString();
      const { data: user, error } = await supabase
        .from('users')
        .update(updates)
        .eq('id', req.participant.id)
        .select('*')
        .single();
      if (error?.code === '23505') {
        throw new ParticipantApiError(409, 'Este e-mail já está associado a outra conta.');
      }
      throwOnSupabaseError(error);
      if (!user) throw new Error('Updated participant was not returned.');
      res.json(await loadParticipant(user));
    }),
  );

  router.post(
    '/me/addresses',
    authenticatedHandler(async (req, res) => {
      const body = objectBody(req.body);
      const neighborhood = typeof body.neighborhood === 'string' ? body.neighborhood.trim().slice(0, 80) : '';
      const street = typeof body.street === 'string' ? body.street.trim().slice(0, 80) : '';
      const houseNumber = typeof body.houseNumber === 'string' ? body.houseNumber.trim().slice(0, 24) : '';
      if (!neighborhood || !street || !houseNumber) {
        throw new ParticipantApiError(400, 'Preencha todos os campos do endereço.');
      }
      const label = body.label === 'Serviço' || body.label === 'Outro' ? body.label : 'Casa';
      const { data: address, error } = await supabase
        .from('user_addresses')
        .insert({
          id: crypto.randomUUID(),
          user_id: req.participant.id,
          label,
          neighborhood,
          street,
          house_number: houseNumber,
        })
        .select('*')
        .single();
      throwOnSupabaseError(error);
      if (!address) throw new Error('Created address was not returned.');
      res.status(201).json({
        address: publicAddress(address as ParticipantAddressRow),
        ...(await loadParticipant(req.participant)),
      });
    }),
  );

  router.delete(
    '/me/addresses/:id',
    authenticatedHandler(async (req, res) => {
      const { error } = await supabase
        .from('user_addresses')
        .delete()
        .eq('id', req.params.id)
        .eq('user_id', req.participant.id);
      throwOnSupabaseError(error);
      res.json(await loadParticipant(req.participant));
    }),
  );

  router.get(
    '/me/deposits',
    authenticatedHandler(async (req, res) => {
      const { page, limit, from, to } = parsePage(req.query);
      const { data, error } = await supabase
        .from('deposits')
        .select('*')
        .eq('user_id', req.participant.id)
        .order('created_at', { ascending: false })
        .range(from, to);
      throwOnSupabaseError(error);
      res.json({ page, limit, deposits: (data ?? []).map(publicDeposit) });
    }),
  );

  router.post(
    '/me/deposits',
    authenticatedHandler(async (req, res) => {
      const body = objectBody(req.body);
      const material = typeof body.material === 'string' ? body.material.trim().toLowerCase() : '';
      const estimatedWeightGrams = Number(body.estimatedWeightGrams);
      if (!Number.isInteger(estimatedWeightGrams) || estimatedWeightGrams <= 0 || estimatedWeightGrams > 100000) {
        throw new ParticipantApiError(400, 'O peso estimado deve ser superior a 0 e até 100.000 gramas.');
      }
      const { data: settings, error: settingsError } = await supabase
        .from('platform_settings')
        .select('accepted_materials')
        .eq('id', 'platform')
        .maybeSingle();
      throwOnSupabaseError(settingsError);
      const accepted = getAcceptedMaterials(settings?.accepted_materials);
      if (!accepted.includes(material)) throw new ParticipantApiError(400, 'Material não aceite.');

      const eventId = typeof body.eventId === 'string' && body.eventId ? body.eventId : null;
      if (eventId) {
        const { data: event, error: eventError } = await supabase
          .from('events')
          .select('id')
          .eq('id', eventId)
          .neq('status', 'inactive')
          .maybeSingle();
        throwOnSupabaseError(eventError);
        if (!event) throw new ParticipantApiError(400, 'Evento não encontrado ou indisponível.');
      }

      const validationCode = `ECO-BETA-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
      const now = new Date();
      const { data: deposit, error } = await supabase
        .from('deposits')
        .insert({
          id: crypto.randomUUID(),
          user_id: req.participant.id,
          event_id: eventId,
          participant_name: req.participant.name,
          participant_type: 'Participante ECO BETA',
          material,
          description: typeof body.description === 'string' ? body.description.trim().slice(0, 160) : '',
          estimated_weight_grams: estimatedWeightGrams,
          status: 'pending',
          display_code: validationCode,
          code_hash: hashOpaqueCode(validationCode),
          location: '',
          submitted_label: now.toLocaleString('pt-PT'),
          expires_at: new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString(),
        })
        .select('*')
        .single();
      throwOnSupabaseError(error);
      if (!deposit) throw new Error('Created deposit was not returned.');
      res.status(201).json({ deposit: publicDeposit(deposit), validationCode });
    }),
  );

  router.get(
    '/me/transactions',
    authenticatedHandler(async (req, res) => {
      const { page, limit, from, to } = parsePage(req.query);
      const { data, error } = await supabase
        .from('points_transactions')
        .select('*')
        .eq('user_id', req.participant.id)
        .order('created_at', { ascending: false })
        .range(from, to);
      throwOnSupabaseError(error);
      res.json({
        page,
        limit,
        transactions: (data ?? []).map((row) => publicTransaction(row)),
      });
    }),
  );

  router.post(
    '/me/withdrawals',
    authenticatedHandler(async (req, res) => {
      const points = Number(objectBody(req.body).points);
      if (!Number.isSafeInteger(points) || points < 500) {
        throw new ParticipantApiError(400, 'O levantamento mínimo é de 500 pontos.');
      }
      const atmCode = String(crypto.randomInt(1000000000000, 9999999999999));
      const atmPin = String(crypto.randomInt(100, 1000));
      const transactionId = crypto.randomUUID();
      const { error } = await supabase.rpc('withdraw_participant_points', {
        p_user_id: req.participant.id,
        p_points: points,
        p_transaction_id: transactionId,
        p_reference_code: withdrawalReference(),
        p_atm_code: atmCode,
        p_atm_pin_hash: hashPin(atmPin),
      });
      if (error?.code === 'P0002') {
        throw new ParticipantApiError(400, 'Saldo insuficiente ou conta indisponível.');
      }
      if (error?.code === '22023') {
        throw new ParticipantApiError(400, 'O levantamento mínimo é de 500 pontos.');
      }
      throwOnSupabaseError(error);
      const [{ data: user, error: userError }, { data: transaction, error: txError }] =
        await Promise.all([
          supabase.from('users').select('*').eq('id', req.participant.id).single(),
          supabase.from('points_transactions').select('*').eq('id', transactionId).single(),
        ]);
      throwOnSupabaseError(userError);
      throwOnSupabaseError(txError);
      if (!user || !transaction) throw new Error('Withdrawal result was not returned.');
      res.status(201).json({
        transaction: publicTransaction(transaction, atmPin),
        ...(await loadParticipant(user)),
      });
    }),
  );

  router.post(
    '/me/redeem',
    authenticatedHandler(async (req, res) => {
      const rewardId = String(objectBody(req.body).rewardId ?? '');
      const [{ data: reward, error: rewardError }, { data: product, error: productError }] =
        await Promise.all([
          supabase.from('rewards').select('*').eq('id', rewardId).eq('active', true).maybeSingle(),
          supabase.from('products').select('*').eq('id', rewardId).eq('active', true).gt('price_points', 0).maybeSingle(),
        ]);
      throwOnSupabaseError(rewardError);
      throwOnSupabaseError(productError);
      const itemId = reward?.id ?? product?.id;
      if (!itemId) throw new ParticipantApiError(404, 'Produto não encontrado na Praça Online.');

      const transactionId = crypto.randomUUID();
      const voucherCode = `VOUCHER-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      const { error } = await supabase.rpc('redeem_participant_reward', {
        p_user_id: req.participant.id,
        p_reward_id: itemId,
        p_transaction_id: transactionId,
        p_reference_code: rewardReference(),
        p_voucher_code: voucherCode,
      });
      if (error?.code === 'P0002') {
        throw new ParticipantApiError(409, 'Pontos insuficientes ou recompensa indisponível.');
      }
      throwOnSupabaseError(error);

      const [{ data: user, error: userError }, { data: transaction, error: txError }, { data: updatedReward, error: updatedRewardError }, { data: updatedProduct, error: updatedProductError }] =
        await Promise.all([
          supabase.from('users').select('*').eq('id', req.participant.id).single(),
          supabase.from('points_transactions').select('*').eq('id', transactionId).single(),
          reward ? supabase.from('rewards').select('*').eq('id', itemId).maybeSingle() : Promise.resolve({ data: null, error: null }),
          product ? supabase.from('products').select('*').eq('id', itemId).maybeSingle() : Promise.resolve({ data: null, error: null }),
        ]);
      throwOnSupabaseError(userError);
      throwOnSupabaseError(txError);
      throwOnSupabaseError(updatedRewardError);
      throwOnSupabaseError(updatedProductError);
      if (!user || !transaction || (!updatedReward && !updatedProduct)) {
        throw new Error('Reward redemption result was not returned.');
      }
      res.status(201).json({
        transaction: publicTransaction(transaction),
        reward: updatedReward
          ? {
              _id: updatedReward.id,
              title: updatedReward.title,
              category: updatedReward.category,
              description: updatedReward.description,
              pointsCost: Number(updatedReward.points_cost),
              kwanzaEquivalent: Number(updatedReward.kwanza_equivalent),
              stock: updatedReward.stock,
              imageUrl: updatedReward.image_url ?? undefined,
            }
          : {
              _id: updatedProduct!.id,
              title: updatedProduct!.name,
              category: updatedProduct!.category,
              description: updatedProduct!.description,
              pointsCost: Number(updatedProduct!.price_points ?? 0),
              kwanzaEquivalent: Number(updatedProduct!.price_money_kz ?? 0),
              stock: updatedProduct!.stock,
              imageUrl: updatedProduct!.image_url ?? undefined,
            },
        ...(await loadParticipant(user)),
      });
    }),
  );

  router.post(
    '/me/agent-applications',
    authenticatedHandler(async (req, res) => {
      const body = objectBody(req.body);
      const motivation = typeof body.motivation === 'string' ? body.motivation.trim().slice(0, 1000) : '';
      if (motivation.length < 10) {
        throw new ParticipantApiError(400, 'Descreva a sua motivação (mínimo 10 caracteres).');
      }
      const availability = typeof body.availability === 'string'
        ? body.availability.trim().slice(0, 120)
        : '';
      const { data: application, error } = await supabase
        .from('agent_applications')
        .insert({
          id: crypto.randomUUID(),
          user_id: req.participant.id,
          motivation,
          availability,
        })
        .select('*')
        .single();
      if (error?.code === '23505') {
        throw new ParticipantApiError(409, 'Já existe uma candidatura para esta conta.');
      }
      throwOnSupabaseError(error);
      if (!application) throw new Error('Agent application was not returned.');
      await supabase.from('notifications').insert({
        id: `notif-${crypto.randomUUID()}`,
        title: 'Nova candidatura a Agente',
        description: `${req.participant.name} (${req.participant.phone ?? ''}) submeteu candidatura.`,
        is_read: false,
        target_tab: 'agents',
      });
      res.status(201).json({
        application: {
          _id: application.id,
          userId: application.user_id,
          status: application.status,
          motivation: application.motivation,
          availability: application.availability,
          createdAt: application.created_at,
          updatedAt: application.updated_at,
        },
      });
    }),
  );

  router.get(
    '/me/agent-application',
    authenticatedHandler(async (req, res) => {
      const { data: application, error } = await supabase
        .from('agent_applications')
        .select('*')
        .eq('user_id', req.participant.id)
        .maybeSingle();
      throwOnSupabaseError(error);
      res.json({
        application: application
          ? {
              _id: application.id,
              userId: application.user_id,
              status: application.status,
              motivation: application.motivation,
              availability: application.availability,
              createdAt: application.created_at,
              updatedAt: application.updated_at,
            }
          : null,
      });
    }),
  );

  app.use('/api/participants', router);

  app.get(
    '/api/events',
    asyncHandler(async (_req, res) => {
      const [eventsResult, scheduleResult, settingsResult] = await Promise.all([
        supabase.from('events').select('*').neq('status', 'inactive').order('created_at'),
        supabase.from('schedule_items').select('*').order('sort_order'),
        supabase.from('platform_settings').select('*').eq('id', 'platform').maybeSingle(),
      ]);
      throwOnSupabaseError(eventsResult.error);
      throwOnSupabaseError(scheduleResult.error);
      throwOnSupabaseError(settingsResult.error);
      const schedulesByEvent = new Map<string, Array<{ time: string; activity: string; description: string }>>();
      for (const item of scheduleResult.data ?? []) {
        if (!item.event_id) continue;
        const slots = schedulesByEvent.get(item.event_id) ?? [];
        slots.push({
          time: item.time_range ?? item.time_label ?? '',
          activity: item.activity,
          description: item.description,
        });
        schedulesByEvent.set(item.event_id, slots);
      }
      const settings = settingsResult.data;
      const accepted = getAcceptedMaterials(settings?.accepted_materials);
      const pointsPerKg = getNumberMap(settings?.points_per_kg);
      const defaultRatePerKg = Number(settings?.agent_points_per_gram) * 1000;
      if (Number.isFinite(defaultRatePerKg)) {
        for (const material of accepted) {
          pointsPerKg[material] ??= defaultRatePerKg;
        }
      }
      res.json({
        events: (eventsResult.data ?? []).map((event) => ({
          _id: event.id,
          title: event.title,
          subtitle: event.subtitle ?? '',
          dates: event.dates ?? '',
          hours: event.hours ?? '',
          location: event.location ?? '',
          multiplier: Number(event.multiplier),
          status: event.status === 'active' ? 'active' : 'upcoming',
          schedule: schedulesByEvent.get(event.id) ?? [],
        })),
        settings: {
          _id: 'platform',
          acceptedMaterials: accepted,
          materialLabels: getStringMap(settings?.material_labels),
          pointsPerKg,
          kwanzaPerPoint: Number(settings?.kwanza_per_point ?? 0.5),
        },
      });
    }),
  );

  app.get(
    '/api/rewards',
    asyncHandler(async (_req, res) => {
      const [{ data: rewardsData, error: rewardsError }, { data: productsData, error: productsError }, { data: settingsData, error: settingsError }] =
        await Promise.all([
          supabase.from('rewards').select('*').eq('active', true).order('created_at'),
          supabase.from('products').select('*').eq('active', true).gt('price_points', 0).order('created_at', { ascending: false }),
          supabase.from('platform_settings').select('kwanza_per_point').eq('id', 'platform').maybeSingle(),
        ]);
      throwOnSupabaseError(rewardsError);
      throwOnSupabaseError(productsError);
      throwOnSupabaseError(settingsError);
      const kzRate = Number(settingsData?.kwanza_per_point ?? 0.5);
      const linkedProductIds = new Set(
        (rewardsData ?? []).map((r) => r.product_id).filter((id): id is string => Boolean(id)),
      );
      const rewards = [
        ...(rewardsData ?? []).map((reward) => ({
          _id: reward.id,
          title: reward.title,
          category: reward.category,
          description: reward.description,
          pointsCost: Number(reward.points_cost),
          kwanzaEquivalent: Number(reward.kwanza_equivalent),
          stock: reward.stock,
          imageUrl: reward.image_url ?? undefined,
        })),
        ...(productsData ?? [])
          .filter((product) => !linkedProductIds.has(product.id))
          .map((product) => ({
            _id: product.id,
            title: product.name,
            category: product.category || 'Praça Online',
            description: product.description,
            pointsCost: Number(product.price_points ?? 0),
            kwanzaEquivalent: Number(product.price_money_kz ?? Number(product.price_points ?? 0) * kzRate),
            stock: product.stock,
            imageUrl: product.image_url ?? undefined,
          })),
      ];
      res.json({ rewards });
    }),
  );

  app.get(
    '/api/ranking',
    asyncHandler(async (_req, res) => {
      const [usersResult, depositsResult] = await Promise.all([
        supabase
          .from('users')
          .select('id,name,points_balance,total_recycled_kg')
          .in('role', ['user', 'member'])
          .eq('status', 'active')
          .order('points_balance', { ascending: false })
          .limit(100),
        supabase
          .from('deposits')
          .select('*')
          .eq('status', 'validated')
          .order('validated_at', { ascending: false })
          .limit(10),
      ]);
      throwOnSupabaseError(usersResult.error);
      throwOnSupabaseError(depositsResult.error);
      const userIds = [...new Set((depositsResult.data ?? []).map((deposit) => deposit.user_id).filter((id): id is string => Boolean(id)))];
      const ownersResult = userIds.length
        ? await supabase.from('users').select('id,name').in('id', userIds)
        : { data: [], error: null };
      throwOnSupabaseError(ownersResult.error);
      const ownerNames = new Map((ownersResult.data ?? []).map((owner) => [owner.id, owner.name]));
      const { data: settings, error: settingsError } = await supabase
        .from('platform_settings')
        .select('material_labels')
        .eq('id', 'platform')
        .maybeSingle();
      throwOnSupabaseError(settingsError);
      const labels = getStringMap(settings?.material_labels);
      res.json({
        leaderboard: (usersResult.data ?? []).map((user) => {
          const recycledKg = Number(user.total_recycled_kg);
          return {
            _id: user.id,
            name: user.name,
            tier: computeTier(recycledKg),
            pointsBalance: Number(user.points_balance),
            totalRecycledKg: recycledKg,
            referenceCode: '',
            lastActivity: recycledKg > 0
              ? `Reciclou ${recycledKg.toFixed(1)} kg acumulados`
              : 'Participante inscrito no portal',
          };
        }),
        recentHistory: (depositsResult.data ?? []).map((deposit) => ({
          _id: deposit.id,
          participantName: ownerNames.get(deposit.user_id ?? '') ?? deposit.participant_name,
          material: labels[deposit.material] ?? deposit.material,
          weightKg: Number(((deposit.weight_grams ?? deposit.estimated_weight_grams) / 1000).toFixed(2)),
          pointsAwarded: Number(deposit.points_earned ?? 0),
          validatedAt: deposit.validated_at ?? deposit.created_at,
        })),
      });
    }),
  );
}
