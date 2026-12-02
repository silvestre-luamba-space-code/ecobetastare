import crypto from 'node:crypto';
import express, {
  type Express,
  type NextFunction,
  type Request,
  type Response,
  type RequestHandler,
} from 'express';
import {
  supabase,
  type AgentRow,
  type BagSaleRow,
  type DepositRow,
  type ScheduleItemRow,
} from './database.js';

const sessionLifetimeMs = 12 * 60 * 60 * 1000;
const pointsPerGramDefault = 0.35;
const schemaMigrationMessage =
  'O esquema do Portal do Agente não está aplicado no Supabase. Execute api/schema.sql e tente novamente.';
const schemaErrorCodes = new Set([
  '42P01',
  '42703',
  '42883',
  'PGRST202',
  'PGRST204',
  'PGRST205',
]);

export class AgentApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

interface AgentProfile {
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

interface AuthenticatedAgentRequest extends Request {
  agent: AgentRow;
}

function asyncHandler(
  handler: (req: Request, res: Response) => Promise<void>,
): RequestHandler {
  return (req, res, next) => {
    void handler(req, res).catch(next);
  };
}

function authenticatedAgentHandler(
  handler: (req: AuthenticatedAgentRequest, res: Response) => Promise<void>,
): RequestHandler {
  return (req, res, next) => {
    void handler(req as AuthenticatedAgentRequest, res).catch(next);
  };
}

function throwOnSupabaseError(
  error: { code?: string; message: string } | null,
): void {
  if (!error) return;
  if (error.code && schemaErrorCodes.has(error.code)) {
    throw new AgentApiError(503, schemaMigrationMessage);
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

function hashOpaqueCode(value: string): string {
  return crypto.createHash('sha256').update(value.trim().toUpperCase()).digest('hex');
}

function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function publicAgent(agent: AgentRow): AgentProfile {
  return {
    id: agent.id,
    name: agent.name,
    phone: agent.phone,
    nif: agent.nif ?? '',
    role: 'agent',
    badgeTitle: agent.badge_title ?? agent.badge_role ?? 'STARE SCHOOL AGENT',
    zone: agent.zone ?? agent.location ?? '',
    status: 'active',
    createdAt: agent.created_at,
  };
}

function depositResponse(deposit: DepositRow) {
  return {
    id: deposit.id,
    userId: deposit.user_id ?? '',
    participantName: deposit.participant_name,
    participantType: deposit.participant_type,
    material: deposit.material,
    description: deposit.description,
    estimatedWeightGrams: deposit.estimated_weight_grams,
    weightGrams: deposit.weight_grams ?? undefined,
    pointsEarned: deposit.points_earned ?? undefined,
    status: deposit.status === 'expired' ? 'rejected' : deposit.status,
    displayCode: deposit.display_code,
    location: deposit.location,
    proofImage: deposit.proof_image_url ?? undefined,
    submittedLabel:
      deposit.submitted_label ??
      new Date(deposit.created_at).toLocaleString('pt-PT'),
    createdAt: deposit.created_at,
    expiresAt: deposit.expires_at,
    validatedBy: deposit.validated_by ?? undefined,
    validatedAt: deposit.validated_at ?? undefined,
    validationNote: deposit.validation_note ?? undefined,
    rejectionReason: deposit.rejection_reason ?? undefined,
  };
}

function bagSaleResponse(sale: BagSaleRow) {
  return {
    id: sale.id,
    agentId: sale.agent_id ?? '',
    itemType: sale.item_type,
    itemLabel: sale.item_label,
    quantity: sale.quantity,
    unitPriceAoa: Number(sale.unit_price_aoa),
    totalAoa: Number(sale.total_aoa),
    commissionAoa: Number(sale.commission_aoa),
    buyerName: sale.buyer_name,
    location: sale.location,
    createdAt: sale.created_at,
  };
}

function scheduleResponse(item: ScheduleItemRow) {
  return {
    id: item.id,
    timeRange: item.time_range ?? item.time_label ?? '',
    activity: item.activity,
    description: item.description,
    completed: item.completed,
    proofNote: item.proof_note ?? '',
  };
}

async function createSession(agentId: string): Promise<string> {
  const token = crypto.randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + sessionLifetimeMs).toISOString();
  const { error } = await supabase.from('agent_sessions').insert({
    token_hash: hashSessionToken(token),
    agent_id: agentId,
    expires_at: expiresAt,
  });
  throwOnSupabaseError(error);
  return token;
}

const authenticateAgent: RequestHandler = (req, _res, next) => {
  const authorization = req.get('authorization') ?? '';
  const match = authorization.match(/^Bearer (.+)$/i);
  if (!match) {
    next(new AgentApiError(401, 'Autenticação necessária.'));
    return;
  }

  void (async () => {
    const { data: session, error: sessionError } = await supabase
      .from('agent_sessions')
      .select('agent_id')
      .eq('token_hash', hashSessionToken(match[1]))
      .gt('expires_at', new Date().toISOString())
      .maybeSingle();
    throwOnSupabaseError(sessionError);
    if (!session) throw new AgentApiError(401, 'Sessão inválida ou expirada.');

    const { data: agent, error: agentError } = await supabase
      .from('agents')
      .select('*')
      .eq('id', session.agent_id)
      .eq('status', 'active')
      .maybeSingle();
    throwOnSupabaseError(agentError);
    if (!agent) throw new AgentApiError(401, 'Conta indisponível.');

    (req as AuthenticatedAgentRequest).agent = agent;
    next();
  })().catch(next);
};

async function pointsPerGram(): Promise<number> {
  const { data, error } = await supabase
    .from('platform_settings')
    .select('agent_points_per_gram')
    .eq('id', 'platform')
    .maybeSingle();
  throwOnSupabaseError(error);
  return Number(data?.agent_points_per_gram ?? pointsPerGramDefault);
}

async function computeSummary(agent: AgentRow) {
  const [validated, rejected, pending, sales, rate] = await Promise.all([
    supabase
      .from('deposits')
      .select('weight_grams,points_earned')
      .eq('validated_by', agent.id)
      .eq('status', 'validated'),
    supabase
      .from('deposits')
      .select('id')
      .eq('validated_by', agent.id)
      .eq('status', 'rejected'),
    supabase
      .from('deposits')
      .select('id,agent_id')
      .eq('status', 'pending')
      .gt('expires_at', new Date().toISOString()),
    supabase
      .from('bag_sales')
      .select('quantity,commission_aoa')
      .eq('agent_id', agent.id),
    pointsPerGram(),
  ]);
  throwOnSupabaseError(validated.error);
  throwOnSupabaseError(rejected.error);
  throwOnSupabaseError(pending.error);
  throwOnSupabaseError(sales.error);

  const validatedRows = validated.data ?? [];
  const salesRows = sales.data ?? [];
  const totalGrams = validatedRows.reduce(
    (sum, deposit) => sum + (deposit.weight_grams ?? 0),
    0,
  );
  const totalPointsAwarded = validatedRows.reduce(
    (sum, deposit) => sum + (deposit.points_earned ?? 0),
    0,
  );

  return {
    validations: validatedRows.length + (rejected.data?.length ?? 0),
    pendingCount: (pending.data ?? []).filter(
      (deposit) => deposit.agent_id === null || deposit.agent_id === agent.id,
    ).length,
    approvedCount: validatedRows.length,
    rejectedCount: rejected.data?.length ?? 0,
    validatedWasteKg: Number((totalGrams / 1000).toFixed(2)),
    totalPointsAwarded,
    bagsSold: salesRows.reduce((sum, sale) => sum + sale.quantity, 0),
    commissionAoa: salesRows.reduce(
      (sum, sale) => sum + Number(sale.commission_aoa),
      0,
    ),
    pointsPerGram: rate,
  };
}

function handleRpcError(error: { code?: string; message: string }): never {
  if (error.code && schemaErrorCodes.has(error.code)) {
    throw new AgentApiError(503, schemaMigrationMessage);
  }
  if (error.code === 'P0002') {
    throw new AgentApiError(404, 'Solicitação não encontrada, expirada ou já processada.');
  }
  if (error.code === '42501') {
    throw new AgentApiError(403, 'A solicitação está atribuída a outro agente.');
  }
  if (error.code === '23503') {
    throw new AgentApiError(409, 'A conta do participante não está disponível.');
  }
  if (error.code === '22023') {
    throw new AgentApiError(400, 'Peso ou taxa de pontos inválidos.');
  }
  throw new Error(error.message);
}

export function registerAgentRoutes(app: Express): void {
  app.post(
    '/api/auth/register',
    asyncHandler(async (req, res) => {
      const { name, phone, nif, zone } = req.body ?? {};
      if (typeof name !== 'string' || name.trim().length < 3) {
        throw new AgentApiError(400, 'Informe o nome completo (mínimo 3 caracteres).');
      }
      if (typeof nif !== 'string' || nif.trim().length < 6) {
        throw new AgentApiError(400, 'Informe um NIF ou Bilhete de Identidade válido.');
      }
      const normalizedPhone = normalizePhone(phone);
      if (!normalizedPhone) {
        throw new AgentApiError(400, 'Número de telefone inválido. Use formato +244 9XX XXX XXX.');
      }

      const { data: existing, error: existingError } = await supabase
        .from('agents')
        .select('id')
        .eq('phone', normalizedPhone)
        .maybeSingle();
      throwOnSupabaseError(existingError);
      if (existing) {
        throw new AgentApiError(409, 'Já existe uma conta de agente registada com este telefone.');
      }

      const generatedAccessCode = String(crypto.randomInt(100000, 1000000));
      const accessCodeHash = hashAccessCode(generatedAccessCode);
      const agentId = `agent-${crypto.randomUUID()}`;
      const cleanName = name.trim().toUpperCase();
      const cleanNif = nif.trim().toUpperCase();
      const cleanZone =
        typeof zone === 'string' && zone.trim()
          ? zone.trim()
          : 'Stare Beach · Luanda';

      const { data: existingUser, error: userLookupError } = await supabase
        .from('users')
        .select('id,role')
        .eq('phone', normalizedPhone)
        .maybeSingle();
      throwOnSupabaseError(userLookupError);

      let linkedUserId = existingUser?.id ?? null;
      let createdNewUser = false;
      if (!linkedUserId) {
        linkedUserId = `usr_${crypto.randomUUID()}`;
        const { error: userInsertError } = await supabase.from('users').insert({
          id: linkedUserId,
          name: cleanName,
          role: 'agent',
          role_label: 'AGENTE REGIONAL',
          phone: normalizedPhone,
          nif: cleanNif,
          status: 'active',
          school_or_station: cleanZone,
          joined_at: new Date().toISOString(),
          access_code_hash: accessCodeHash,
        });
        throwOnSupabaseError(userInsertError);
        createdNewUser = true;
      }

      const { data: agent, error: insertError } = await supabase
        .from('agents')
        .insert({
          id: agentId,
          user_id: linkedUserId,
          name: cleanName,
          phone: normalizedPhone,
          nif: cleanNif,
          badge_title: 'STARE SCHOOL AGENT',
          badge_role: 'AGENTE REGIONAL',
          zone: cleanZone,
          location: cleanZone,
          province: 'Luanda',
          status: 'active',
          validations: 0,
          access_code_hash: accessCodeHash,
        })
        .select('*')
        .single();
      if (insertError) {
        if (createdNewUser && linkedUserId) {
          await supabase.from('users').delete().eq('id', linkedUserId);
        }
        throwOnSupabaseError(insertError);
      }
      if (!agent) throw new Error('Agent registration returned no record.');

      await supabase.from('notifications').insert({
        id: `notif-${crypto.randomUUID()}`,
        title: 'Novo agente registado',
        description: `${cleanName} (${cleanZone})`,
        is_read: false,
        target_tab: 'agents',
      });

      let token: string;
      try {
        token = await createSession(agent.id);
      } catch (error) {
        const { error: cleanupError } = await supabase
          .from('agents')
          .delete()
          .eq('id', agent.id);
        if (cleanupError) {
          console.error('[agent registration cleanup]', cleanupError);
        }
        throw error;
      }

      res.status(201).json({
        token,
        agent: publicAgent(agent),
        generatedAccessCode,
      });
    }),
  );

  app.post(
    '/api/auth/login',
    asyncHandler(async (req, res) => {
      const { phone, accessCode } = req.body ?? {};
      const normalizedPhone = normalizePhone(phone);
      if (!normalizedPhone) {
        throw new AgentApiError(400, 'Telefone inválido. Use o formato +244 9XX XXX XXX.');
      }
      if (!validateAccessCode(accessCode)) {
        throw new AgentApiError(400, 'O código de acesso deve conter 6 a 12 dígitos.');
      }

      const { data: agent, error } = await supabase
        .from('agents')
        .select('*')
        .eq('phone', normalizedPhone)
        .eq('status', 'active')
        .maybeSingle();
      throwOnSupabaseError(error);
      if (!agent?.access_code_hash || !verifyAccessCode(accessCode.trim(), agent.access_code_hash)) {
        throw new AgentApiError(401, 'Telefone ou código de acesso incorretos.');
      }

      res.json({ token: await createSession(agent.id), agent: publicAgent(agent) });
    }),
  );

  app.get(
    '/api/auth/me',
    authenticateAgent,
    authenticatedAgentHandler(async (req, res) => {
      res.json({ agent: publicAgent(req.agent) });
    }),
  );

  app.post(
    '/api/auth/logout',
    authenticateAgent,
    authenticatedAgentHandler(async (req, res) => {
      const token = (req.get('authorization') ?? '').replace(/^Bearer /i, '');
      const { error } = await supabase
        .from('agent_sessions')
        .delete()
        .eq('token_hash', hashSessionToken(token));
      throwOnSupabaseError(error);
      res.status(204).end();
    }),
  );

  const agentRouter = express.Router();
  agentRouter.use(authenticateAgent);

  agentRouter.get(
    '/settings',
    authenticatedAgentHandler(async (_req, res) => {
      const { data, error } = await supabase
        .from('platform_settings')
        .select('agent_points_per_gram,accepted_materials,material_labels,points_per_kg')
        .eq('id', 'platform')
        .maybeSingle();
      throwOnSupabaseError(error);
      const rawMaterials = data?.accepted_materials;
      const acceptedMaterials: string[] = Array.isArray(rawMaterials)
        ? rawMaterials.filter((item): item is string => typeof item === 'string')
        : rawMaterials && typeof rawMaterials === 'object'
          ? Object.entries(rawMaterials)
              .filter(([, enabled]) => Boolean(enabled))
              .map(([key]) => key)
          : ['plastico', 'vidro', 'metal', 'papel'];
      const labels =
        data?.material_labels && typeof data.material_labels === 'object' && !Array.isArray(data.material_labels)
          ? (data.material_labels as Record<string, string>)
          : {};
      res.json({
        pointsPerGram: Number(data?.agent_points_per_gram ?? pointsPerGramDefault),
        acceptedMaterials,
        materialLabels: labels,
      });
    }),
  );

  agentRouter.get(
    '/me/summary',
    authenticatedAgentHandler(async (req, res) => {
      res.json(await computeSummary(req.agent));
    }),
  );

  agentRouter.get(
    '/requests',
    authenticatedAgentHandler(async (req, res) => {
      const status = typeof req.query.status === 'string' ? req.query.status : 'all';
      const queryText =
        typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
      let query = supabase
        .from('deposits')
        .select('*')
        .neq('status', 'expired')
        .order('created_at', { ascending: false })
        .limit(1000);
      if (status === 'pending' || status === 'validated' || status === 'rejected') {
        query = query.eq('status', status);
      }
      const { data, error } = await query;
      throwOnSupabaseError(error);

      const requests = (data ?? [])
        .filter((deposit) => {
          if (deposit.status === 'pending') {
            return (
              new Date(deposit.expires_at).getTime() > Date.now() &&
              (deposit.agent_id === null || deposit.agent_id === req.agent.id)
            );
          }
          return deposit.validated_by === req.agent.id;
        })
        .filter((deposit) => {
          if (!queryText) return true;
          return [
            deposit.participant_name,
            deposit.material,
            deposit.display_code,
            deposit.location,
          ].some((value) => value.toLowerCase().includes(queryText));
        })
        .map(depositResponse);
      res.json({ requests });
    }),
  );

  agentRouter.post(
    '/requests',
    authenticatedAgentHandler(async (req, res) => {
      const {
        participantName,
        participantPhone,
        participantType,
        material,
        estimatedWeightGrams,
        location,
      } = req.body ?? {};
      if (typeof participantName !== 'string' || participantName.trim().length < 2) {
        throw new AgentApiError(400, 'Informe o nome do participante.');
      }
      if (typeof material !== 'string' || material.trim().length < 2) {
        throw new AgentApiError(400, 'Selecione ou informe o material reciclado.');
      }
      const weight = Number(estimatedWeightGrams);
      if (!Number.isInteger(weight) || weight <= 0 || weight > 100000) {
        throw new AgentApiError(400, 'Peso estimado deve estar entre 1g e 100.000g.');
      }
      const normalizedParticipantPhone =
        typeof participantPhone === 'string' && participantPhone.trim()
          ? normalizePhone(participantPhone)
          : null;
      if (
        typeof participantPhone === 'string' &&
        participantPhone.trim() &&
        !normalizedParticipantPhone
      ) {
        throw new AgentApiError(400, 'Telefone do participante inválido.');
      }

      const name = participantName.trim().toUpperCase();
      const participantLabel =
        typeof participantType === 'string' && participantType.trim()
          ? participantType.trim()
          : 'Participante Stare Beach';
      const code = `ECO-BETA-${crypto.randomInt(100000, 1000000)}`;
      const now = new Date();
      const depositId = `dep-${crypto.randomUUID()}`;
      const { error } = await supabase.rpc('create_agent_deposit', {
        p_user_id: `user-${crypto.randomUUID()}`,
        p_deposit_id: depositId,
        p_agent_id: req.agent.id,
        p_participant_name: name,
        p_participant_type: participantLabel,
        p_material: material.trim(),
        p_description: 'Entrega registada em campo no posto Stare Beach',
        p_estimated_weight_grams: weight,
        p_display_code: code,
        p_code_hash: hashOpaqueCode(code),
        p_location:
          typeof location === 'string' && location.trim()
            ? location.trim()
            : req.agent.zone ?? '',
        p_submitted_label: `Hoje, ${now.toLocaleTimeString('pt-PT', {
          hour: '2-digit',
          minute: '2-digit',
        })}`,
        p_expires_at: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString(),
        p_participant_phone: normalizedParticipantPhone,
      });
      if (error) handleRpcError(error);

      const { data: deposit, error: readError } = await supabase
        .from('deposits')
        .select('*')
        .eq('id', depositId)
        .single();
      throwOnSupabaseError(readError);
      if (!deposit) throw new Error('Created deposit was not returned.');
      res.status(201).json({ request: depositResponse(deposit) });
    }),
  );

  agentRouter.post(
    '/validations/lookup',
    authenticatedAgentHandler(async (req, res) => {
      const { validationCode } = req.body ?? {};
      if (typeof validationCode !== 'string' || validationCode.trim().length < 8) {
        throw new AgentApiError(400, 'Código de validação inválido.');
      }
      const { data: deposit, error } = await supabase
        .from('deposits')
        .select('*')
        .eq('code_hash', hashOpaqueCode(validationCode))
        .eq('status', 'pending')
        .gt('expires_at', new Date().toISOString())
        .maybeSingle();
      throwOnSupabaseError(error);
      if (!deposit) {
        throw new AgentApiError(404, 'Código não encontrado, expirado ou já utilizado.');
      }
      if (deposit.agent_id && deposit.agent_id !== req.agent.id) {
        throw new AgentApiError(403, 'A solicitação está atribuída a outro agente.');
      }

      res.json({
        deposit: {
          id: deposit.id,
          participantName: deposit.participant_name,
          participantType: deposit.participant_type,
          material: deposit.material,
          description: deposit.description,
          estimatedWeightGrams: deposit.estimated_weight_grams,
          estimatedPoints: Math.floor(
            deposit.estimated_weight_grams * (await pointsPerGram()),
          ),
          displayCode: deposit.display_code,
          location: deposit.location,
          proofImage: deposit.proof_image_url ?? undefined,
          submittedLabel:
            deposit.submitted_label ??
            new Date(deposit.created_at).toLocaleString('pt-PT'),
          createdAt: deposit.created_at,
        },
      });
    }),
  );

  agentRouter.post(
    '/validations',
    authenticatedAgentHandler(async (req, res) => {
      const { validationCode, weightGrams, note } = req.body ?? {};
      const weight = Number(weightGrams);
      if (!Number.isInteger(weight) || weight <= 0 || weight > 100000) {
        throw new AgentApiError(
          400,
          'O peso validado deve ser superior a 0 e até 100.000 gramas.',
        );
      }
      if (typeof validationCode !== 'string' || validationCode.trim().length < 8) {
        throw new AgentApiError(400, 'Código de validação inválido.');
      }
      const { data: pendingDeposit, error: lookupError } = await supabase
        .from('deposits')
        .select('id')
        .eq('code_hash', hashOpaqueCode(validationCode))
        .eq('status', 'pending')
        .gt('expires_at', new Date().toISOString())
        .maybeSingle();
      throwOnSupabaseError(lookupError);
      if (!pendingDeposit) {
        throw new AgentApiError(404, 'Código não encontrado, expirado ou já utilizado.');
      }

      const { error } = await supabase.rpc('validate_agent_deposit', {
        p_deposit_id: pendingDeposit.id,
        p_agent_id: req.agent.id,
        p_weight_grams: weight,
        p_note: typeof note === 'string' ? note.trim().slice(0, 300) : '',
        p_points_per_gram: await pointsPerGram(),
        p_points_transaction_id: `ptx-${crypto.randomUUID()}`,
        p_recycling_transaction_id: `trx-${crypto.randomUUID()}`,
      });
      if (error) handleRpcError(error);

      const { data: updatedDeposit, error: readError } = await supabase
        .from('deposits')
        .select('*')
        .eq('id', pendingDeposit.id)
        .single();
      throwOnSupabaseError(readError);
      if (!updatedDeposit) throw new Error('Validated deposit was not returned.');

      res.json({
        deposit: {
          id: updatedDeposit.id,
          participantName: updatedDeposit.participant_name,
          material: updatedDeposit.material,
          weightGrams: updatedDeposit.weight_grams ?? weight,
          pointsEarned: updatedDeposit.points_earned ?? 0,
          validatedAt: updatedDeposit.validated_at ?? new Date().toISOString(),
        },
        summary: await computeSummary(req.agent),
      });
    }),
  );

  agentRouter.post(
    '/rejections',
    authenticatedAgentHandler(async (req, res) => {
      const { depositId, reason } = req.body ?? {};
      if (typeof depositId !== 'string' || !depositId.trim()) {
        throw new AgentApiError(400, 'Identificador do pedido obrigatório.');
      }
      const { data: existing, error: readError } = await supabase
        .from('deposits')
        .select('id,agent_id,status')
        .eq('id', depositId)
        .eq('status', 'pending')
        .gt('expires_at', new Date().toISOString())
        .maybeSingle();
      throwOnSupabaseError(readError);
      if (!existing) throw new AgentApiError(404, 'Solicitação pendente não encontrada.');
      if (existing.agent_id && existing.agent_id !== req.agent.id) {
        throw new AgentApiError(403, 'A solicitação está atribuída a outro agente.');
      }
      const cleanReason =
        typeof reason === 'string' && reason.trim().length >= 4
          ? reason.trim().slice(0, 300)
          : 'Material fora dos critérios de triagem Eco Beta.';
      const { data: rejected, error } = await supabase
        .from('deposits')
        .update({
          status: 'rejected',
          validated_by: req.agent.id,
          validated_at: new Date().toISOString(),
          rejection_reason: cleanReason,
          agent_id: req.agent.id,
          code_hash: null,
        })
        .eq('id', depositId)
        .eq('status', 'pending')
        .gt('expires_at', new Date().toISOString())
        .select('id,status,rejection_reason')
        .maybeSingle();
      throwOnSupabaseError(error);
      if (!rejected) throw new AgentApiError(409, 'A solicitação já foi processada.');

      res.json({
        deposit: {
          id: rejected.id,
          status: rejected.status,
          rejectionReason: rejected.rejection_reason,
        },
        summary: await computeSummary(req.agent),
      });
    }),
  );

  agentRouter.get(
    '/me/validations',
    authenticatedAgentHandler(async (req, res) => {
      const { data, error } = await supabase
        .from('deposits')
        .select('*')
        .eq('validated_by', req.agent.id)
        .eq('status', 'validated')
        .order('validated_at', { ascending: false })
        .limit(1000);
      throwOnSupabaseError(error);
      res.json({ deposits: (data ?? []).map(depositResponse) });
    }),
  );

  agentRouter.get(
    '/bags',
    authenticatedAgentHandler(async (req, res) => {
      const { data, error } = await supabase
        .from('bag_sales')
        .select('*')
        .eq('agent_id', req.agent.id)
        .order('created_at', { ascending: false })
        .limit(1000);
      throwOnSupabaseError(error);
      res.json({ sales: (data ?? []).map(bagSaleResponse) });
    }),
  );

  agentRouter.post(
    '/bags',
    authenticatedAgentHandler(async (req, res) => {
      const { quantity, buyerName, location } = req.body ?? {};
      const itemType: unknown = req.body?.itemType;
      const qty = Number(quantity);
      if (!Number.isInteger(qty) || qty < 1 || qty > 200) {
        throw new AgentApiError(400, 'Quantidade deve ser entre 1 e 200 unidades.');
      }
      if (typeof buyerName !== 'string' || buyerName.trim().length < 2) {
        throw new AgentApiError(400, 'Informe o nome do participante ou equipa.');
      }
      const catalog = {
        resma: {
          label: 'Resma de Sacolas (25 un.)',
          unitPriceAoa: 2500,
          commissionRate: 0.2,
        },
        sacola: {
          label: 'Sacola Individual Reutilizável',
          unitPriceAoa: 200,
          commissionRate: 0.25,
        },
        passe: {
          label: 'Passe Stare School Agent',
          unitPriceAoa: 1000,
          commissionRate: 0.2,
        },
      } as const;
      if (itemType !== 'resma' && itemType !== 'sacola' && itemType !== 'passe') {
        throw new AgentApiError(400, 'Tipo de produto inválido.');
      }
      const item = catalog[itemType];
      const totalAoa = item.unitPriceAoa * qty;
      const { data: sale, error } = await supabase
        .from('bag_sales')
        .insert({
          id: `bag-${crypto.randomUUID()}`,
          agent_id: req.agent.id,
          item_type: itemType,
          item_label: item.label,
          quantity: qty,
          unit_price_aoa: item.unitPriceAoa,
          total_aoa: totalAoa,
          commission_aoa: Math.round(totalAoa * item.commissionRate),
          buyer_name: buyerName.trim(),
          location:
            typeof location === 'string' && location.trim()
              ? location.trim()
              : req.agent.zone ?? '',
        })
        .select('*')
        .single();
      throwOnSupabaseError(error);
      if (!sale) throw new Error('Bag sale was not returned.');
      res.status(201).json({
        sale: bagSaleResponse(sale),
        summary: await computeSummary(req.agent),
      });
    }),
  );

  agentRouter.get(
    '/schedule',
    authenticatedAgentHandler(async (req, res) => {
      const { data, error } = await supabase
        .from('schedule_items')
        .select('*')
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: true })
        .limit(1000);
      throwOnSupabaseError(error);
      const items = (data ?? [])
        .filter((item) => item.agent_id === null || item.agent_id === req.agent.id)
        .map(scheduleResponse);
      res.json({ items });
    }),
  );

  agentRouter.patch(
    '/schedule/:id',
    authenticatedAgentHandler(async (req, res) => {
      const { data: existing, error: readError } = await supabase
        .from('schedule_items')
        .select('id,agent_id')
        .eq('id', req.params.id)
        .maybeSingle();
      throwOnSupabaseError(readError);
      if (!existing) {
        throw new AgentApiError(404, 'Atividade do cronograma não encontrada.');
      }
      if (existing.agent_id && existing.agent_id !== req.agent.id) {
        throw new AgentApiError(403, 'Esta atividade está atribuída a outro agente.');
      }
      const update: {
        completed?: boolean;
        proof_note?: string;
        updated_at: string;
      } = { updated_at: new Date().toISOString() };
      if (typeof req.body?.completed === 'boolean') {
        update.completed = req.body.completed;
      }
      if (typeof req.body?.proofNote === 'string') {
        update.proof_note = req.body.proofNote.trim().slice(0, 240);
      }
      const { data: item, error } = await supabase
        .from('schedule_items')
        .update(update)
        .eq('id', req.params.id)
        .select('*')
        .single();
      throwOnSupabaseError(error);
      if (!item) throw new Error('Schedule item update returned no record.');
      res.json({ item: scheduleResponse(item) });
    }),
  );

  app.use('/api/agent', agentRouter);
}
