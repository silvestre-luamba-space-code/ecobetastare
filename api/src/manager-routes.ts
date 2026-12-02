import crypto from 'node:crypto';
import type { Express, Request, RequestHandler, Response } from 'express';
import {
  supabase,
  type AgentRow,
  type CollectionRouteRow,
  type CollectionRouteStopRow,
  type DepositRow,
  type EcopointRow,
  type EventDelegateRow,
  type EventRow,
  type ImpactDocumentRow,
  type Json,
  type MunicipalIntegrationRow,
  type NotificationRow,
  type OperationalAlertRow,
  type PlatformSettingsRow,
  type RecyclingTransactionRow,
  type ScheduleItemRow,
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

interface AuthenticatedManagerRequest extends Request {
  manager?: UserRow;
}

export class ManagerApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

function asyncHandler(handler: (req: Request, res: Response) => Promise<void>): RequestHandler {
  return (req, res, next) => {
    void handler(req, res).catch(next);
  };
}

function normalizePhone(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const phone = value.trim().replace(/[\s()-]/g, '');
  if (/^\d{9}$/.test(phone)) return `+244${phone}`;
  if (/^\+?\d{8,15}$/.test(phone)) return phone.startsWith('+') ? phone : `+${phone}`;
  return null;
}

function isAccessCode(value: unknown): value is string {
  return typeof value === 'string' && /^\d{6,12}$/.test(value.trim());
}

function hashAccessCode(code: string): string {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(code, salt, 64);
  return `${salt.toString('hex')}:${hash.toString('hex')}`;
}

function verifyAccessCode(code: string, storedHash: string | null): boolean {
  if (!storedHash) return false;
  const [saltHex, hashHex] = storedHash.split(':');
  if (!saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, 'hex');
  const actual = crypto.scryptSync(code, Buffer.from(saltHex, 'hex'), expected.length);
  return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
}

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'EB';
  return parts.length === 1
    ? parts[0].slice(0, 2).toUpperCase()
    : `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function presentUser(user: UserRow) {
  const role = user.role as UserRow['role'];
  return {
    id: user.id,
    name: user.name,
    initials: initials(user.name),
    role,
    roleLabel: user.role_label || (role === 'admin' ? 'Administrador' : 'Gestor operacional'),
    phone: user.phone || '',
    nif: user.nif || '',
    email: user.email || undefined,
    institution: user.school_or_station || undefined,
    status: user.status === 'active' ? 'active' as const : 'inactive' as const,
    createdAt: user.created_at,
  };
}

function bearerToken(req: Request): string {
  const match = (req.get('authorization') || '').match(/^Bearer (.+)$/i);
  if (!match) throw new ManagerApiError(401, 'Autenticação necessária.');
  return match[1];
}

export async function requireManager(req: Request): Promise<UserRow> {
  const tokenHash = hashToken(bearerToken(req));
  const { data: session, error: sessionError } = await supabase
    .from('manager_sessions')
    .select('user_id,expires_at')
    .eq('token_hash', tokenHash)
    .gt('expires_at', new Date().toISOString())
    .maybeSingle();
  if (sessionError) throw new Error(sessionError.message);
  if (!session) throw new ManagerApiError(401, 'Sessão inválida ou expirada.');

  const { data: user, error: userError } = await supabase
    .from('users')
    .select('*')
    .eq('id', session.user_id)
    .eq('status', 'active')
    .maybeSingle();
  if (userError) throw new Error(userError.message);
  if (!user || !['admin', 'manager'].includes(user.role)) {
    throw new ManagerApiError(401, 'Conta indisponível.');
  }
  return user;
}

export const managerRecordAuth: RequestHandler = (req, _res, next) => {
  if (req.params.app !== 'manager') {
    next();
    return;
  }
  void requireManager(req).then(() => next()).catch(next);
};

function managerHandler(
  handler: (req: AuthenticatedManagerRequest, res: Response) => Promise<void>,
): RequestHandler {
  return (req, res, next) => {
    void requireManager(req)
      .then((manager) => {
        (req as AuthenticatedManagerRequest).manager = manager;
        return handler(req as AuthenticatedManagerRequest, res);
      })
      .catch(next);
  };
}

function throwOnDatabaseError(error: { code?: string; message: string } | null): void {
  if (!error) return;
  if (error.code && schemaErrorCodes.has(error.code)) {
    throw new ManagerApiError(503, 'O esquema da base de dados não está aplicado. Execute api/schema.sql.');
  }
  throw new Error(error.message);
}

function finiteNumber(value: unknown, fallback = 0): number {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function formatRelativeLabel(iso: string): string {
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return iso;
  const diffMin = Math.max(0, Math.floor((Date.now() - ts) / 60000));
  if (diffMin < 1) return 'Agora';
  if (diffMin < 60) return `há ${diffMin} min`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `há ${diffHours}h`;
  return new Date(ts).toLocaleDateString('pt-PT');
}

function normalizeDisplayMaterial(material: string): 'Plástico' | 'Vidro' | 'Metal' | 'Papelão' | 'Latas' | 'Orgânico' {
  const lower = material.toLowerCase();
  if (lower.includes('vidro') || lower === 'glass') return 'Vidro';
  if (lower.includes('papel') || lower.includes('cart') || lower === 'paper') return 'Papelão';
  if (lower.includes('lata')) return 'Latas';
  if (lower.includes('metal') || lower.includes('alum') || lower === 'metal') return 'Metal';
  if (lower.includes('org') || lower === 'organic') return 'Orgânico';
  return 'Plástico';
}

function toDepositRecord(deposit: DepositRow, agent?: AgentRow) {
  return {
    id: deposit.id,
    agentName: agent?.name || 'Agente não atribuído',
    agentPhone: agent?.phone || '',
    material: deposit.material,
    weightGrams: deposit.weight_grams ?? deposit.estimated_weight_grams,
    pointsEarned: deposit.points_earned ?? 0,
    ecopontoCode: deposit.location || '',
    status: deposit.status === 'validated' ? 'validated' as const : 'pending' as const,
    timestamp: deposit.created_at,
  };
}

async function loadDeposits(): Promise<{ rows: DepositRow[]; agents: AgentRow[] }> {
  const [{ data: rows, error: depositsError }, { data: agents, error: agentsError }] =
    await Promise.all([
      supabase
        .from('deposits')
        .select('*')
        .in('status', ['pending', 'validated'])
        .order('created_at', { ascending: false })
        .limit(1000),
      supabase.from('agents').select('*'),
    ]);
  throwOnDatabaseError(depositsError);
  throwOnDatabaseError(agentsError);
  return { rows: rows || [], agents: agents || [] };
}

function mapEcopoint(row: EcopointRow, fillThreshold: number, tempThreshold: number) {
  const fillPct = finiteNumber(row.fill_pct);
  const temperatureC = finiteNumber(row.temperature_c);
  const connectivity = row.connectivity === 'online' ? 'online' as const : 'offline' as const;
  const status =
    fillPct >= fillThreshold || temperatureC >= tempThreshold
      ? 'urgent' as const
      : connectivity === 'offline' || fillPct >= fillThreshold * 0.75
        ? 'warning' as const
        : 'normal' as const;
  return {
    id: row.id,
    code: row.code,
    location: row.location,
    zone: row.zone,
    fillPct,
    temperatureC,
    connectivity,
    status,
    lastCollection: row.last_collection,
    pickupScheduled: row.pickup_scheduled,
    mapX: finiteNumber(row.map_x),
    mapY: finiteNumber(row.map_y),
    capacityKg: finiteNumber(row.capacity_kg),
  };
}

function mapRoute(route: CollectionRouteRow, stops: CollectionRouteStopRow[]) {
  return {
    id: route.id,
    code: route.code,
    vehicle: route.vehicle,
    team: route.team,
    departureTime: route.departure_time,
    stopsCount: route.stops_count,
    distanceKm: finiteNumber(route.distance_km),
    fuelSavedL: finiteNumber(route.fuel_saved_l),
    timeSavedMin: route.time_saved_min,
    status: route.status,
    stops: stops
      .sort((a, b) => a.stop_order - b.stop_order)
      .map((s) => ({
        order: s.stop_order,
        ecopontoCode: s.ecoponto_code,
        location: s.location,
        fillPct: finiteNumber(s.fill_pct),
        estimatedKg: finiteNumber(s.estimated_kg),
      })),
  };
}

function mapAlert(row: OperationalAlertRow) {
  return {
    id: row.id,
    severity: row.severity,
    category: row.category,
    title: row.title,
    location: row.location,
    detail: row.detail,
    timeAgo: formatRelativeLabel(row.created_at),
    ecopontoCode: row.ecoponto_code ?? undefined,
    acknowledged: row.acknowledged,
  };
}

function mapIntegration(row: MunicipalIntegrationRow) {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    scope: row.scope,
    status: row.status,
    lastSync: row.last_sync,
  };
}

function mapDocument(row: ImpactDocumentRow) {
  return {
    id: row.id,
    type: row.type,
    title: row.title,
    subtitle: row.subtitle,
    date: row.published_date,
    summary: row.summary,
  };
}

function weekLabel(date: Date): string {
  return date.toLocaleDateString('pt-PT', { day: '2-digit', month: 'short' });
}

function makeWeeklyHistory(deposits: DepositRow[]) {
  const now = new Date();
  const weeks = Array.from({ length: 12 }, (_, index) => {
    const start = new Date(now);
    start.setDate(now.getDate() - (11 - index) * 7);
    start.setHours(0, 0, 0, 0);
    return {
      start,
      week: weekLabel(start),
      papelCartao: 0,
      vidro: 0,
      embalagens: 0,
      total: 0,
    };
  });
  const weekMs = 7 * 24 * 60 * 60 * 1000;
  const firstStart = weeks[0].start.getTime();
  for (const deposit of deposits) {
    if (deposit.status !== 'validated' || !deposit.weight_grams) continue;
    const timestamp = new Date(deposit.validated_at || deposit.created_at).getTime();
    const index = Math.floor((timestamp - firstStart) / weekMs);
    if (index < 0 || index >= weeks.length) continue;
    const kilograms = deposit.weight_grams / 1000;
    const material = deposit.material.toLocaleLowerCase();
    if (material.includes('papel') || material.includes('cart') || material === 'paper') {
      weeks[index].papelCartao += kilograms;
    } else if (material.includes('vidro') || material === 'glass') {
      weeks[index].vidro += kilograms;
    } else {
      weeks[index].embalagens += kilograms;
    }
    weeks[index].total += kilograms;
  }
  return weeks.map(({ start: _start, ...week }) => ({
    ...week,
    papelCartao: Number(week.papelCartao.toFixed(1)),
    vidro: Number(week.vidro.toFixed(1)),
    embalagens: Number(week.embalagens.toFixed(1)),
    total: Number(week.total.toFixed(1)),
  }));
}

function dateFilter(value: unknown, name: string, endOfDay = false): Date | null {
  if (value === undefined) return null;
  if (typeof value !== 'string' || Number.isNaN(Date.parse(value))) {
    throw new ManagerApiError(400, `Data ${name} inválida.`);
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return new Date(`${value}T${endOfDay ? '23:59:59.999' : '00:00:00.000'}Z`);
  }
  return new Date(value);
}

function reportRows(deposits: DepositRow[], from: Date | null, to: Date | null) {
  const totals = new Map<string, { deposits: number; kilograms: number; points: number }>();
  for (const deposit of deposits) {
    if (deposit.status !== 'validated' || !deposit.weight_grams) continue;
    const timestamp = new Date(deposit.validated_at || deposit.created_at);
    if (from && timestamp < from) continue;
    if (to && timestamp > to) continue;
    const label = normalizeDisplayMaterial(deposit.material);
    const current = totals.get(label) || { deposits: 0, kilograms: 0, points: 0 };
    current.deposits += 1;
    current.kilograms += deposit.weight_grams / 1000;
    current.points += deposit.points_earned || 0;
    totals.set(label, current);
  }
  const byMaterial = Array.from(totals.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([material, values]) => ({
      material,
      deposits: values.deposits,
      kilograms: Number(values.kilograms.toFixed(1)),
      points: values.points,
    }));
  const reportTotals = byMaterial.reduce(
    (result, row) => ({
      deposits: result.deposits + row.deposits,
      kilograms: Number((result.kilograms + row.kilograms).toFixed(1)),
      points: result.points + row.points,
    }),
    { deposits: 0, kilograms: 0, points: 0 },
  );
  return {
    from: from?.toISOString().slice(0, 10) || null,
    to: to?.toISOString().slice(0, 10) || null,
    byMaterial,
    totals: reportTotals,
  };
}

function csvCell(value: string | number): string {
  return `"${String(value).replace(/"/g, '""')}"`;
}

function userRole(value: unknown): UserRow['role'] {
  const roles = ['user', 'member', 'agent', 'admin', 'manager', 'partner', 'staff'];
  if (typeof value !== 'string' || !roles.includes(value)) {
    throw new ManagerApiError(400, 'Função de equipa inválida.');
  }
  return value as UserRow['role'];
}

function mapTeamUser(user: UserRow) {
  return {
    ...presentUser(user),
    institution: user.school_or_station || '',
  };
}

function mapNetParticipant(user: UserRow) {
  return {
    id: user.id,
    name: user.name,
    roleLabel: user.role_label || 'Participante ECO BETA',
    email: user.email || '',
    phone: user.phone || '',
    nif: user.nif || '',
    joinedDate: new Date(user.joined_at || user.created_at).toLocaleDateString('pt-PT'),
    totalRecyclings: Number(user.total_recyclings ?? 0),
    pointsBalance: Number(user.points_balance ?? 0),
    pointsAccumulated: Number(user.points_accumulated ?? 0),
    pointsUsed: Number(user.points_used ?? 0),
    status: user.status === 'active' ? 'Ativo' as const : 'Suspenso' as const,
  };
}

function mapNetAgent(agent: AgentRow) {
  return {
    id: agent.id,
    userId: agent.user_id,
    name: agent.name,
    location: agent.location || agent.zone || '',
    province: agent.province || 'Luanda',
    phone: agent.phone,
    nif: agent.nif || '',
    validations: Number(agent.validations ?? 0),
    status: agent.status === 'active' ? 'Ativo' as const : 'Inativo' as const,
    badgeRole: (agent.badge_title === 'STARE SCHOOL AGENT'
      ? 'STARE SCHOOL AGENT'
      : 'AGENTE REGIONAL') as 'STARE SCHOOL AGENT' | 'AGENTE REGIONAL',
  };
}

function mapNetSettings(row: PlatformSettingsRow | null) {
  const rawMaterials = row?.accepted_materials;
  const acceptedObj =
    rawMaterials && typeof rawMaterials === 'object' && !Array.isArray(rawMaterials)
      ? (rawMaterials as Record<string, unknown>)
      : {};
  const acceptedArr = Array.isArray(rawMaterials)
    ? rawMaterials.map((v) => String(v).toLowerCase())
    : [];
  const hasKey = (keys: string[], fallback: boolean) => {
    for (const k of keys) {
      if (k in acceptedObj) return Boolean(acceptedObj[k]);
      if (acceptedArr.includes(k)) return true;
    }
    return acceptedArr.length > 0 ? false : fallback;
  };

  return {
    pointsPerGram: Number(row?.points_per_gram ?? 0.5),
    agentPointsPerGram: Number(row?.agent_points_per_gram ?? 0.35),
    kwanzaPerPoint: Number(row?.kwanza_per_point ?? 0.5),
    channels: {
      validationEmail: row?.validation_email ?? true,
      realtimePush: row?.realtime_push ?? true,
      agentSmsAlerts: row?.agent_sms_alerts ?? false,
    },
    acceptedMaterials: {
      plastico: hasKey(['plastico', 'plastic'], true),
      vidro: hasKey(['vidro', 'glass'], true),
      metal: hasKey(['metal'], true),
      papel: hasKey(['papel', 'paper'], true),
      organico: hasKey(['organico', 'organic'], false),
    },
    twoFactorAuth: row?.two_factor_auth ?? true,
  };
}

export function registerManagerRoutes(app: Express): void {
  app.post('/api/manager/auth/login', asyncHandler(async (req, res) => {
    const phone = normalizePhone(req.body?.phone);
    const accessCode = req.body?.accessCode;
    if (!phone) throw new ManagerApiError(400, 'Informe um número de telefone válido.');
    if (!isAccessCode(accessCode)) throw new ManagerApiError(400, 'Código de acesso inválido.');

    const { data: user, error } = await supabase
      .from('users')
      .select('*')
      .eq('phone', phone)
      .eq('status', 'active')
      .maybeSingle();
    throwOnDatabaseError(error);
    if (
      !user ||
      !['admin', 'manager'].includes(user.role) ||
      !verifyAccessCode(accessCode.trim(), user.access_code_hash)
    ) {
      throw new ManagerApiError(401, 'Telefone ou código de acesso incorretos.');
    }

    const token = crypto.randomBytes(32).toString('base64url');
    const { error: sessionError } = await supabase.from('manager_sessions').insert({
      token_hash: hashToken(token),
      user_id: user.id,
      expires_at: new Date(Date.now() + sessionLifetimeMs).toISOString(),
    });
    throwOnDatabaseError(sessionError);
    res.json({ user: presentUser(user), token });
  }));

  app.get('/api/manager/auth/me', managerHandler(async (req, res) => {
    res.json({ user: presentUser(req.manager!) });
  }));

  app.post('/api/manager/auth/logout', managerHandler(async (req, res) => {
    const { error } = await supabase
      .from('manager_sessions')
      .delete()
      .eq('token_hash', hashToken(bearerToken(req)));
    throwOnDatabaseError(error);
    res.status(204).end();
  }));

  app.get('/api/manager/dashboard', managerHandler(async (req, res) => {
    const range = typeof req.query.range === 'string' ? req.query.range : '30d';
    const sede = typeof req.query.sede === 'string' ? req.query.sede : 'SEDE';
    const days = range === '7d' ? 7 : range === '90d' ? 90 : 30;
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    const [
      { data: ecopointRows, error: ecopointsError },
      { data: routeRows, error: routesError },
      { data: stopRows, error: stopsError },
      { data: alertRows, error: alertsError },
      { data: integrationRows, error: integrationsError },
      { data: documentRows, error: documentsError },
      { data: settingsRow, error: settingsError },
      depositsData,
      { data: users, error: usersError },
      { data: orders, error: ordersError },
    ] = await Promise.all([
      supabase.from('ecopoints').select('*').order('code'),
      supabase.from('collection_routes').select('*').order('created_at', { ascending: false }),
      supabase.from('collection_route_stops').select('*').order('stop_order'),
      supabase.from('operational_alerts').select('*').order('created_at', { ascending: false }).limit(200),
      supabase.from('municipal_integrations').select('*').order('code'),
      supabase.from('impact_documents').select('*').order('created_at', { ascending: false }),
      supabase.from('platform_settings').select('*').eq('id', 'platform').maybeSingle(),
      loadDeposits(),
      supabase.from('users').select('id,role,status'),
      supabase.from('orders').select('id,payment_status,money_total_kz,created_at'),
    ]);

    throwOnDatabaseError(ecopointsError);
    throwOnDatabaseError(routesError);
    throwOnDatabaseError(stopsError);
    throwOnDatabaseError(alertsError);
    throwOnDatabaseError(integrationsError);
    throwOnDatabaseError(documentsError);
    throwOnDatabaseError(settingsError);
    throwOnDatabaseError(usersError);
    throwOnDatabaseError(ordersError);

    const fillThreshold = finiteNumber(settingsRow?.fill_alert_threshold, 85);
    const tempThreshold = finiteNumber(settingsRow?.temp_alert_threshold, 40);

    const filteredEcopoints = (ecopointRows || []).filter(
      (row) => sede === 'SEDE' || row.sede === sede,
    );
    const ecopoints = filteredEcopoints.map((row) =>
      mapEcopoint(row, fillThreshold, tempThreshold),
    );

    const stopsByRoute = new Map<string, CollectionRouteStopRow[]>();
    for (const stop of stopRows || []) {
      const list = stopsByRoute.get(stop.route_id) ?? [];
      list.push(stop);
      stopsByRoute.set(stop.route_id, list);
    }
    const routes = (routeRows || [])
      .filter((r) => sede === 'SEDE' || r.sede === sede)
      .map((route) => mapRoute(route, stopsByRoute.get(route.id) ?? []));

    const windowDeposits = depositsData.rows.filter(
      (deposit) => new Date(deposit.created_at) >= since,
    );
    const validatedDeposits = windowDeposits.filter((deposit) => deposit.status === 'validated');
    const validatedWasteKg = validatedDeposits.reduce(
      (sum, deposit) => sum + (deposit.weight_grams || 0) / 1000,
      0,
    );
    const pointsIssued = validatedDeposits.reduce(
      (sum, deposit) => sum + (deposit.points_earned || 0),
      0,
    );
    const onlineCount = ecopoints.filter((point) => point.connectivity === 'online').length;
    const avgFill = ecopoints.length
      ? ecopoints.reduce((sum, point) => sum + point.fillPct, 0) / ecopoints.length
      : 0;
    const avgTemp = ecopoints.length
      ? ecopoints.reduce((sum, point) => sum + point.temperatureC, 0) / ecopoints.length
      : 0;
    const approvedOrders = (orders || []).filter((order) => order.payment_status === 'approved');
    const agentsById = new Map(depositsData.agents.map((agent) => [agent.id, agent]));
    const mappedDeposits = windowDeposits.map((deposit) =>
      toDepositRecord(deposit, deposit.agent_id ? agentsById.get(deposit.agent_id) : undefined),
    );

    res.json({
      sede,
      range,
      dateLabel: 'Dados operacionais da API ECO BETA',
      metrics: {
        activeUsers: (users || []).filter(
          (user) => user.status === 'active' && ['user', 'member'].includes(user.role),
        ).length,
        activeAgents: depositsData.agents.filter((agent) => agent.status === 'active').length,
        validatedDeposits: validatedDeposits.length,
        validatedWasteKg: Number(validatedWasteKg.toFixed(1)),
        pointsIssued,
        approvedOrders: approvedOrders.length,
        salesKz: approvedOrders.reduce((sum, order) => sum + finiteNumber(order.money_total_kz), 0),
        recyclingRate: finiteNumber(settingsRow?.recycling_rate),
        recyclingTarget: finiteNumber(settingsRow?.recycling_target),
        co2AvoidedTonnes: finiteNumber(settingsRow?.co2_avoided_tonnes),
        treesEquivalent: finiteNumber(settingsRow?.trees_equivalent),
        activeEcopoints: onlineCount,
        totalEcopoints: ecopoints.length,
      },
      telemetry: {
        sensorsOnline: onlineCount,
        totalSensors: ecopoints.length,
        avgFillPct: Math.round(avgFill),
        fillDeltaToday: ecopoints.length ? 'Telemetria ativa' : 'Sem sensores registados',
        avgTempC: Number(avgTemp.toFixed(1)),
        tempStatus: avgTemp >= tempThreshold && ecopoints.length ? 'atenção' : 'normal',
        connectivityPct: ecopoints.length ? Number(((onlineCount / ecopoints.length) * 100).toFixed(1)) : 0,
        lastSync: new Date().toLocaleTimeString('pt-PT', { hour12: false }),
      },
      weeklyHistory: makeWeeklyHistory(depositsData.rows),
      ecopoints,
      routes,
      alerts: (alertRows || []).map(mapAlert),
      integrations: (integrationRows || []).map(mapIntegration),
      documents: (documentRows || []).map(mapDocument),
      deposits: mappedDeposits,
    });
  }));

  app.post('/api/manager/alerts/:id/acknowledge', managerHandler(async (req, res) => {
    const { data: existing, error: readError } = await supabase
      .from('operational_alerts')
      .select('*')
      .eq('id', req.params.id)
      .maybeSingle();
    throwOnDatabaseError(readError);
    if (!existing) throw new ManagerApiError(404, 'Alerta não encontrado.');

    const nextAck = !existing.acknowledged;
    const { data: updated, error } = await supabase
      .from('operational_alerts')
      .update({
        acknowledged: nextAck,
        acknowledged_by: nextAck ? req.manager!.id : null,
        acknowledged_at: nextAck ? new Date().toISOString() : null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', req.params.id)
      .select('*')
      .single();
    throwOnDatabaseError(error);
    res.json({ alert: mapAlert(updated!) });
  }));

  app.post('/api/manager/ecopoints/:id/dispatch', managerHandler(async (req, res) => {
    const { data: existing, error: readError } = await supabase
      .from('ecopoints')
      .select('*')
      .eq('id', req.params.id)
      .maybeSingle();
    throwOnDatabaseError(readError);
    if (!existing) throw new ManagerApiError(404, 'Ecoponto não encontrado.');

    const { data: updated, error } = await supabase
      .from('ecopoints')
      .update({ pickup_scheduled: true, updated_at: new Date().toISOString() })
      .eq('id', req.params.id)
      .select('*')
      .single();
    throwOnDatabaseError(error);
    const { data: settingsRow } = await supabase
      .from('platform_settings')
      .select('fill_alert_threshold,temp_alert_threshold')
      .eq('id', 'platform')
      .maybeSingle();
    res.json({
      ecoponto: mapEcopoint(
        updated!,
        finiteNumber(settingsRow?.fill_alert_threshold, 85),
        finiteNumber(settingsRow?.temp_alert_threshold, 40),
      ),
      message: `Recolha agendada para ${updated!.code} (${updated!.location}).`,
    });
  }));

  app.post('/api/manager/deposits/validate', managerHandler(async (req, res) => {
    const depositId = typeof req.body?.depositId === 'string' ? req.body.depositId : '';
    if (!depositId) {
      throw new ManagerApiError(400, 'Selecione um depósito submetido por um agente.');
    }
    const { data: deposit, error } = await supabase
      .from('deposits')
      .select('*')
      .eq('id', depositId)
      .eq('status', 'pending')
      .maybeSingle();
    throwOnDatabaseError(error);
    if (!deposit) throw new ManagerApiError(404, 'Depósito pendente não encontrado.');
    if (!deposit.agent_id) {
      throw new ManagerApiError(409, 'O depósito ainda não está atribuído a um agente.');
    }
    const { data: settings, error: settingsError } = await supabase
      .from('platform_settings')
      .select('agent_points_per_gram')
      .eq('id', 'platform')
      .maybeSingle();
    throwOnDatabaseError(settingsError);
    if (!settings) throw new ManagerApiError(503, 'A taxa de pontos do agente não está configurada.');

    const { error: validationError } = await supabase.rpc('validate_agent_deposit', {
      p_deposit_id: deposit.id,
      p_agent_id: deposit.agent_id,
      p_weight_grams: deposit.weight_grams || deposit.estimated_weight_grams,
      p_note: 'Validado pelo Portal do Manager',
      p_points_per_gram: settings.agent_points_per_gram,
      p_points_transaction_id: `ptx-${crypto.randomUUID()}`,
      p_recycling_transaction_id: `trx-${crypto.randomUUID()}`,
    });
    if (validationError) {
      if (validationError.code === 'P0002') {
        throw new ManagerApiError(409, 'O depósito já foi processado ou expirou.');
      }
      throw new Error(validationError.message);
    }

    const { data: updated, error: updatedError } = await supabase
      .from('deposits')
      .select('*')
      .eq('id', deposit.id)
      .single();
    throwOnDatabaseError(updatedError);
    if (!updated) throw new Error('Deposit validation returned no record.');
    const { data: agent } = await supabase
      .from('agents')
      .select('*')
      .eq('id', deposit.agent_id)
      .maybeSingle();
    res.json({ deposit: toDepositRecord(updated, agent || undefined) });
  }));

  app.get('/api/manager/events', managerHandler(async (_req, res) => {
    const [
      { data: eventsData, error: eventsError },
      { data: scheduleData, error: scheduleError },
      { data: delegateData, error: delegateError },
    ] = await Promise.all([
      supabase.from('events').select('*').neq('status', 'inactive').order('created_at'),
      supabase.from('schedule_items').select('*').order('sort_order').order('created_at'),
      supabase.from('event_delegates').select('*').order('created_at'),
    ]);
    throwOnDatabaseError(eventsError);
    throwOnDatabaseError(scheduleError);
    throwOnDatabaseError(delegateError);

    const scheduleByEvent = new Map<string, ScheduleItemRow[]>();
    for (const item of scheduleData || []) {
      if (!item.event_id) continue;
      const list = scheduleByEvent.get(item.event_id) ?? [];
      list.push(item);
      scheduleByEvent.set(item.event_id, list);
    }

    const delegatesByEvent = new Map<string, EventDelegateRow[]>();
    for (const del of delegateData || []) {
      const list = delegatesByEvent.get(del.event_id) ?? [];
      list.push(del);
      delegatesByEvent.set(del.event_id, list);
    }

    const events = (eventsData || []).map((ev: EventRow) => ({
      id: ev.id,
      title: ev.title,
      subtitle: ev.subtitle || '',
      edition: ev.edition || '',
      date: ev.dates || '',
      duration: ev.duration || ev.hours || '',
      location: ev.location || '',
      sponsor: ev.sponsor || '',
      partnerMinistry: ev.partner_ministry || '',
      note: ev.note || '',
      multiplier: Number(ev.multiplier),
      status: ev.status,
      schedule: (scheduleByEvent.get(ev.id) ?? []).map((slot) => ({
        id: slot.id,
        time: slot.time_range || slot.time_label || '',
        activity: slot.activity,
        description: slot.description,
        responsible: slot.responsible || '',
        photoProofDone: slot.photo_proof_done,
      })),
      delegates: (delegatesByEvent.get(ev.id) ?? []).map((del) => ({
        id: del.id,
        name: del.name,
        badgeType: del.badge_type,
        organization: del.organization,
        roleDetail: del.role_detail,
        phone: del.phone ?? undefined,
      })),
    }));

    res.json({ events });
  }));

  app.post('/api/manager/events/schedule/:slotId/toggle', managerHandler(async (req, res) => {
    const { data: existing, error: readError } = await supabase
      .from('schedule_items')
      .select('*')
      .eq('id', req.params.slotId)
      .maybeSingle();
    throwOnDatabaseError(readError);
    if (!existing) throw new ManagerApiError(404, 'Atividade do cronograma não encontrada.');

    const nextDone = !existing.photo_proof_done;
    const { data: updated, error } = await supabase
      .from('schedule_items')
      .update({ photo_proof_done: nextDone, updated_at: new Date().toISOString() })
      .eq('id', req.params.slotId)
      .select('*')
      .single();
    throwOnDatabaseError(error);

    res.json({
      slot: {
        id: updated!.id,
        time: updated!.time_range || updated!.time_label || '',
        activity: updated!.activity,
        description: updated!.description,
        responsible: updated!.responsible || '',
        photoProofDone: updated!.photo_proof_done,
      },
    });
  }));

  app.get('/api/manager/team', managerHandler(async (_req, res) => {
    const [{ data: users, error: usersError }, { data: agents, error: agentsError }] =
      await Promise.all([
        supabase.from('users').select('*').order('created_at', { ascending: false }),
        supabase.from('agents').select('*').order('created_at', { ascending: false }),
      ]);
    throwOnDatabaseError(usersError);
    throwOnDatabaseError(agentsError);
    const linkedAgentIds = new Set(
      (users || []).filter((user) => user.role === 'agent').map((user) => user.id),
    );
    res.json({
      users: [
        ...(users || [])
          .filter((user) => ['admin', 'manager', 'agent', 'partner', 'staff'].includes(user.role))
          .map(mapTeamUser),
        ...(agents || [])
          .filter((agent) => !agent.user_id || !linkedAgentIds.has(agent.user_id))
          .map((agent) => ({
            id: agent.id,
            name: agent.name,
            initials: initials(agent.name),
            role: 'agent' as const,
            roleLabel: agent.badge_title || agent.badge_role || 'Agente',
            phone: agent.phone,
            nif: agent.nif || '',
            institution: agent.zone || agent.location || '',
            status: agent.status,
            createdAt: agent.created_at,
          })),
      ],
    });
  }));

  app.post('/api/manager/team', managerHandler(async (req, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const phone = normalizePhone(req.body?.phone);
    if (name.length < 3) throw new ManagerApiError(400, 'Nome obrigatório.');
    if (!phone) throw new ManagerApiError(400, 'Telefone inválido.');
    const role = userRole(req.body?.role);
    if (['admin', 'manager'].includes(role) && req.manager?.role !== 'admin') {
      throw new ManagerApiError(403, 'Só um administrador pode criar contas de gestão.');
    }
    const accessCode = String(crypto.randomInt(100000, 1000000));
    const id = `usr_${crypto.randomUUID()}`;
    const roleLabel = typeof req.body?.roleLabel === 'string' ? req.body.roleLabel.trim() : '';
    const institution =
      typeof req.body?.institution === 'string' ? req.body.institution.trim() : '';
    const userData = {
      id,
      name,
      role,
      role_label: roleLabel || 'Agente de coleta',
      phone,
      nif: typeof req.body?.nif === 'string' ? req.body.nif.trim().toUpperCase() : '',
      status: 'active' as const,
      school_or_station: institution,
      access_code_hash: hashAccessCode(accessCode),
    };
    const { data: user, error } = await supabase
      .from('users')
      .insert(userData)
      .select('*')
      .single();
    if (error?.code === '23505') throw new ManagerApiError(409, 'Telefone já existente na equipa.');
    throwOnDatabaseError(error);
    if (!user) throw new Error('Team member creation returned no record.');

    if (role === 'agent') {
      const { error: agentError } = await supabase.from('agents').insert({
        id: `agent_${crypto.randomUUID()}`,
        user_id: id,
        name,
        phone,
        nif: userData.nif,
        badge_title: userData.role_label,
        badge_role: 'AGENTE REGIONAL',
        zone: institution,
        location: institution,
        province: 'Luanda',
        status: 'active',
        access_code_hash: userData.access_code_hash,
      });
      if (agentError) {
        const { error: cleanupError } = await supabase.from('users').delete().eq('id', id);
        if (cleanupError) throw new Error(`${agentError.message}; failed to remove incomplete user: ${cleanupError.message}`);
        if (agentError.code === '23505') {
          throw new ManagerApiError(409, 'Telefone já existente na equipa.');
        }
        throw new Error(agentError.message);
      }
    }
    res.status(201).json({ user: mapTeamUser(user), accessCode });
  }));

  app.patch('/api/manager/team/:id/status', managerHandler(async (req, res) => {
    if (req.params.id === req.manager?.id) {
      throw new ManagerApiError(409, 'Não pode alterar o estado da sua própria conta.');
    }
    const { data: existing, error: readError } = await supabase
      .from('users')
      .select('id,status')
      .eq('id', req.params.id)
      .maybeSingle();
    throwOnDatabaseError(readError);
    if (!existing) {
      const { data: agent, error: agentReadError } = await supabase
        .from('agents')
        .select('*')
        .eq('id', req.params.id)
        .maybeSingle();
      throwOnDatabaseError(agentReadError);
      if (!agent) throw new ManagerApiError(404, 'Utilizador não encontrado.');
      const nextAgentStatus = agent.status === 'active' ? 'inactive' : 'active';
      const { data: updatedAgent, error: agentUpdateError } = await supabase
        .from('agents')
        .update({ status: nextAgentStatus, updated_at: new Date().toISOString() })
        .eq('id', req.params.id)
        .select('*')
        .single();
      throwOnDatabaseError(agentUpdateError);
      if (!updatedAgent) throw new Error('Agent status update returned no record.');
      res.json({
        user: {
          id: updatedAgent.id,
          name: updatedAgent.name,
          initials: initials(updatedAgent.name),
          role: 'agent',
          roleLabel: updatedAgent.badge_title || updatedAgent.badge_role || 'Agente',
          phone: updatedAgent.phone,
          nif: updatedAgent.nif || '',
          institution: updatedAgent.zone || updatedAgent.location || '',
          status: updatedAgent.status,
          createdAt: updatedAgent.created_at,
        },
      });
      return;
    }
    const nextStatus = existing.status === 'active' ? 'inactive' : 'active';
    const { data: user, error } = await supabase
      .from('users')
      .update({ status: nextStatus, updated_at: new Date().toISOString() })
      .eq('id', req.params.id)
      .select('*')
      .single();
    throwOnDatabaseError(error);
    if (!user) throw new Error('Team member status update returned no record.');
    const { error: agentError } = await supabase
      .from('agents')
      .update({ status: nextStatus, updated_at: new Date().toISOString() })
      .eq('user_id', req.params.id);
    throwOnDatabaseError(agentError);
    res.json({ user: mapTeamUser(user) });
  }));

  app.get('/api/manager/settings', managerHandler(async (_req, res) => {
    const { data, error } = await supabase
      .from('platform_settings')
      .select('fill_alert_threshold,temp_alert_threshold')
      .eq('id', 'platform')
      .maybeSingle();
    throwOnDatabaseError(error);
    res.json({
      settings: {
        fillAlertThreshold: finiteNumber(data?.fill_alert_threshold, 85),
        tempAlertThreshold: finiteNumber(data?.temp_alert_threshold, 40),
      },
    });
  }));

  app.put('/api/manager/settings', managerHandler(async (req, res) => {
    const fillAlertThreshold = Number(req.body?.fillAlertThreshold);
    const tempAlertThreshold = Number(req.body?.tempAlertThreshold);
    if (
      !Number.isFinite(fillAlertThreshold) || fillAlertThreshold < 50 || fillAlertThreshold > 99 ||
      !Number.isFinite(tempAlertThreshold) || tempAlertThreshold < 0 || tempAlertThreshold > 100
    ) {
      throw new ManagerApiError(400, 'Os limiares de telemetria estão fora do intervalo permitido.');
    }

    const { data, error } = await supabase
      .from('platform_settings')
      .upsert({
        id: 'platform',
        fill_alert_threshold: fillAlertThreshold,
        temp_alert_threshold: tempAlertThreshold,
        updated_at: new Date().toISOString(),
      })
      .select('fill_alert_threshold,temp_alert_threshold')
      .single();
    throwOnDatabaseError(error);
    res.json({
      settings: {
        fillAlertThreshold: finiteNumber(data?.fill_alert_threshold, 85),
        tempAlertThreshold: finiteNumber(data?.temp_alert_threshold, 40),
      },
    });
  }));

  app.get('/api/manager/reports/waste', managerHandler(async (req, res) => {
    const from = dateFilter(req.query.from, 'inicial');
    const to = dateFilter(req.query.to, 'final', true);
    if (from && to && from > to) throw new ManagerApiError(400, 'A data inicial deve anteceder a data final.');
    const { rows } = await loadDeposits();
    res.json(reportRows(rows, from, to));
  }));

  app.get('/api/manager/reports/waste.csv', managerHandler(async (req, res) => {
    const from = dateFilter(req.query.from, 'inicial');
    const to = dateFilter(req.query.to, 'final', true);
    if (from && to && from > to) throw new ManagerApiError(400, 'A data inicial deve anteceder a data final.');
    const { rows } = await loadDeposits();
    const report = reportRows(rows, from, to);
    const lines = [
      ['material', 'deposits', 'kilograms', 'points'].map(csvCell).join(','),
      ...report.byMaterial.map((row) =>
        [row.material, row.deposits, row.kilograms, row.points].map(csvCell).join(','),
      ),
    ];
    res.type('text/csv; charset=utf-8');
    res.set('Content-Disposition', 'attachment; filename="eco-beta-waste-report.csv"');
    res.send(`\uFEFF${lines.join('\r\n')}`);
  }));

  // ---------------------------------------------------------------------------
  // ECO BETA NET (Admin Backoffice) — Unified Normalized Endpoints
  // ---------------------------------------------------------------------------

  app.get('/api/manager/participants', managerHandler(async (_req, res) => {
    const { data, error } = await supabase
      .from('users')
      .select('*')
      .in('role', ['user', 'member'])
      .order('created_at', { ascending: false })
      .limit(1000);
    throwOnDatabaseError(error);
    res.json({ users: (data || []).map(mapNetParticipant) });
  }));

  app.post('/api/manager/participants', managerHandler(async (req, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const phone = normalizePhone(req.body?.phone);
    if (name.length < 2) throw new ManagerApiError(400, 'O nome deve ter pelo menos 2 caracteres.');
    if (!phone) throw new ManagerApiError(400, 'Telefone inválido. Use o formato +244 9XX XXX XXX.');
    const email = typeof req.body?.email === 'string' && req.body.email.trim()
      ? req.body.email.trim().toLowerCase()
      : null;
    const nif = typeof req.body?.nif === 'string' && req.body.nif.trim()
      ? req.body.nif.trim().toUpperCase().slice(0, 20)
      : null;
    const accessCode = String(crypto.randomInt(100000, 1000000));
    const now = new Date().toISOString();

    const { data: user, error } = await supabase
      .from('users')
      .insert({
        id: crypto.randomUUID(),
        name: name.toUpperCase(),
        role: 'user',
        role_label: 'Participante ECO BETA',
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
        access_code_hash: hashAccessCode(accessCode),
      })
      .select('*')
      .single();
    if (error?.code === '23505') {
      throw new ManagerApiError(409, 'Já existe um utilizador registado com este telefone ou e-mail.');
    }
    throwOnDatabaseError(error);
    res.status(201).json({ user: mapNetParticipant(user!), accessCode });
  }));

  app.patch('/api/manager/participants/:id', managerHandler(async (req, res) => {
    const updates: Partial<UserRow> = { updated_at: new Date().toISOString() };
    if (typeof req.body?.name === 'string' && req.body.name.trim().length >= 2) {
      updates.name = req.body.name.trim().toUpperCase();
    }
    if (typeof req.body?.email === 'string') {
      updates.email = req.body.email.trim().toLowerCase() || null;
    }
    if (typeof req.body?.phone === 'string') {
      const normalized = normalizePhone(req.body.phone);
      if (!normalized) throw new ManagerApiError(400, 'Telefone inválido.');
      updates.phone = normalized;
    }
    if (typeof req.body?.nif === 'string') {
      updates.nif = req.body.nif.trim().toUpperCase() || null;
    }
    if (typeof req.body?.roleLabel === 'string') {
      updates.role_label = req.body.roleLabel.trim() || null;
    }
    if (req.body?.status === 'Ativo' || req.body?.status === 'active') {
      updates.status = 'active';
    } else if (req.body?.status === 'Suspenso' || req.body?.status === 'suspended' || req.body?.status === 'inactive') {
      updates.status = 'suspended';
    }

    const { data: user, error } = await supabase
      .from('users')
      .update(updates)
      .eq('id', req.params.id)
      .select('*')
      .maybeSingle();
    if (error?.code === '23505') {
      throw new ManagerApiError(409, 'Telefone ou e-mail já utilizado por outra conta.');
    }
    throwOnDatabaseError(error);
    if (!user) throw new ManagerApiError(404, 'Utilizador não encontrado.');
    res.json({ user: mapNetParticipant(user) });
  }));

  app.get('/api/manager/agents', managerHandler(async (_req, res) => {
    const { data, error } = await supabase
      .from('agents')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(1000);
    throwOnDatabaseError(error);
    res.json({ agents: (data || []).map(mapNetAgent) });
  }));

  app.post('/api/manager/agents', managerHandler(async (req, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const phone = normalizePhone(req.body?.phone);
    const location = typeof req.body?.location === 'string' ? req.body.location.trim() : '';
    const province = typeof req.body?.province === 'string' && req.body.province.trim()
      ? req.body.province.trim()
      : 'Luanda';
    const badgeRole = req.body?.badgeRole === 'STARE SCHOOL AGENT'
      ? 'STARE SCHOOL AGENT'
      : 'AGENTE REGIONAL';
    const nif = typeof req.body?.nif === 'string' ? req.body.nif.trim().toUpperCase() : '';
    if (name.length < 3) throw new ManagerApiError(400, 'Nome do agente obrigatório (mínimo 3 caracteres).');
    if (!phone) throw new ManagerApiError(400, 'Telefone inválido.');
    if (!location) throw new ManagerApiError(400, 'Zona / Município obrigatório.');

    const accessCode = String(crypto.randomInt(100000, 1000000));
    const accessCodeHash = hashAccessCode(accessCode);
    const userId = `usr_${crypto.randomUUID()}`;
    const agentId = `agent-${crypto.randomUUID()}`;

    const { error: userError } = await supabase.from('users').insert({
      id: userId,
      name: name.toUpperCase(),
      role: 'agent',
      role_label: badgeRole,
      phone,
      nif: nif || null,
      status: 'active',
      school_or_station: location,
      joined_at: new Date().toISOString(),
      access_code_hash: accessCodeHash,
    });
    if (userError?.code === '23505') {
      throw new ManagerApiError(409, 'Já existe uma conta registada com este telefone.');
    }
    throwOnDatabaseError(userError);

    const { data: agent, error: agentError } = await supabase
      .from('agents')
      .insert({
        id: agentId,
        user_id: userId,
        name: name.toUpperCase(),
        phone,
        nif: nif || null,
        badge_title: badgeRole,
        badge_role: badgeRole,
        zone: location,
        location,
        province,
        status: 'active',
        validations: 0,
        access_code_hash: accessCodeHash,
      })
      .select('*')
      .single();
    if (agentError) {
      await supabase.from('users').delete().eq('id', userId);
      if (agentError.code === '23505') {
        throw new ManagerApiError(409, 'Já existe um agente registado com este telefone.');
      }
      throwOnDatabaseError(agentError);
    }

    res.status(201).json({ agent: mapNetAgent(agent!), accessCode });
  }));

  app.patch('/api/manager/agents/:id/status', managerHandler(async (req, res) => {
    const { data: existing, error: readError } = await supabase
      .from('agents')
      .select('*')
      .eq('id', req.params.id)
      .maybeSingle();
    throwOnDatabaseError(readError);
    if (!existing) throw new ManagerApiError(404, 'Agente não encontrado.');

    const nextStatus = existing.status === 'active' ? 'inactive' : 'active';
    const { data: updated, error } = await supabase
      .from('agents')
      .update({ status: nextStatus, updated_at: new Date().toISOString() })
      .eq('id', req.params.id)
      .select('*')
      .single();
    throwOnDatabaseError(error);
    if (existing.user_id) {
      await supabase
        .from('users')
        .update({ status: nextStatus, updated_at: new Date().toISOString() })
        .eq('id', existing.user_id);
    }
    res.json({ agent: mapNetAgent(updated!) });
  }));

  app.get('/api/manager/agent-applications', managerHandler(async (_req, res) => {
    const { data: apps, error } = await supabase
      .from('agent_applications')
      .select('*')
      .order('created_at', { ascending: false });
    throwOnDatabaseError(error);
    const userIds = [...new Set((apps || []).map((a) => a.user_id))];
    const { data: users, error: usersError } = userIds.length
      ? await supabase.from('users').select('id,name,phone,nif').in('id', userIds)
      : { data: [], error: null };
    throwOnDatabaseError(usersError);
    const userMap = new Map((users || []).map((u) => [u.id, u]));
    res.json({
      applications: (apps || []).map((a) => {
        const u = userMap.get(a.user_id);
        return {
          id: a.id,
          userId: a.user_id,
          applicantName: u?.name || 'Participante',
          applicantPhone: u?.phone || '',
          applicantNif: u?.nif || '',
          status: a.status,
          motivation: a.motivation,
          availability: a.availability,
          rejectionReason: a.rejection_reason ?? undefined,
          createdAt: a.created_at,
        };
      }),
    });
  }));

  app.post('/api/manager/agent-applications/:id/review', managerHandler(async (req, res) => {
    const decision = req.body?.decision;
    if (decision !== 'approve' && decision !== 'reject') {
      throw new ManagerApiError(400, 'Decisão inválida.');
    }
    const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : '';
    const tempCode = decision === 'approve' ? String(crypto.randomInt(100000, 1000000)) : null;

    const { data, error } = await supabase.rpc('review_agent_application', {
      p_application_id: req.params.id,
      p_decision: decision,
      p_reviewer_id: req.manager!.id,
      p_rejection_reason: reason,
      p_new_agent_id: `agent-${crypto.randomUUID()}`,
      p_access_code_hash: tempCode ? hashAccessCode(tempCode) : null,
    });
    if (error?.code === 'P0002') {
      throw new ManagerApiError(404, 'Candidatura não encontrada ou já processada.');
    }
    throwOnDatabaseError(error);
    res.json({ result: data, accessCode: tempCode ?? undefined });
  }));

  app.get('/api/manager/transactions', managerHandler(async (_req, res) => {
    const [{ data: deposits, error: depositsError }, { data: agents, error: agentsError }] =
      await Promise.all([
        supabase
          .from('deposits')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(1000),
        supabase.from('agents').select('id,name'),
      ]);
    throwOnDatabaseError(depositsError);
    throwOnDatabaseError(agentsError);
    const agentNames = new Map((agents || []).map((a) => [a.id, a.name]));

    const transactions = (deposits || []).map((dep) => {
      const status =
        dep.status === 'validated'
          ? 'Aprovada' as const
          : dep.status === 'pending'
            ? 'Pendente' as const
            : 'Rejeitada' as const;
      return {
        id: dep.id,
        userId: dep.user_id || '',
        userName: dep.participant_name,
        material: normalizeDisplayMaterial(dep.material),
        weightGrams: dep.weight_grams ?? dep.estimated_weight_grams,
        points: Number(dep.points_earned ?? 0),
        date: new Date(dep.validated_at || dep.created_at).toLocaleDateString('pt-PT'),
        createdAt: dep.created_at,
        timeAgo: formatRelativeLabel(dep.validated_at || dep.created_at),
        agentName:
          (dep.validated_by && agentNames.get(dep.validated_by)) ||
          (dep.agent_id && agentNames.get(dep.agent_id)) ||
          'Aguarda agente',
        status,
        summaryText:
          dep.description ||
          `${dep.material} (${((dep.weight_grams ?? dep.estimated_weight_grams) / 1000).toFixed(2)} kg)`,
      };
    });
    res.json({ transactions });
  }));

  app.post('/api/manager/deposits/:id/reject', managerHandler(async (req, res) => {
    const reason =
      typeof req.body?.reason === 'string' && req.body.reason.trim().length >= 4
        ? req.body.reason.trim().slice(0, 300)
        : 'Rejeitado na revisão administrativa.';
    const { data: rejected, error } = await supabase
      .from('deposits')
      .update({
        status: 'rejected',
        validated_at: new Date().toISOString(),
        rejection_reason: reason,
        code_hash: null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', req.params.id)
      .eq('status', 'pending')
      .select('id,status')
      .maybeSingle();
    throwOnDatabaseError(error);
    if (!rejected) throw new ManagerApiError(404, 'Depósito pendente não encontrado.');
    res.json({ deposit: rejected });
  }));

  app.get('/api/manager/platform-settings', managerHandler(async (_req, res) => {
    const { data, error } = await supabase
      .from('platform_settings')
      .select('*')
      .eq('id', 'platform')
      .maybeSingle();
    throwOnDatabaseError(error);
    res.json({ settings: mapNetSettings(data) });
  }));

  app.put('/api/manager/platform-settings', managerHandler(async (req, res) => {
    const body = req.body ?? {};
    const pointsPerGram = Number(body.pointsPerGram);
    if (!Number.isFinite(pointsPerGram) || pointsPerGram < 0.05 || pointsPerGram > 100) {
      throw new ManagerApiError(400, 'Taxa de pontos por grama inválida.');
    }
    const channels = body.channels ?? {};
    const materials = body.acceptedMaterials ?? {};
    const acceptedMaterialsObj = {
      plastico: Boolean(materials.plastico),
      vidro: Boolean(materials.vidro),
      metal: Boolean(materials.metal),
      papel: Boolean(materials.papel),
      organico: Boolean(materials.organico),
    };
    const perKg = Math.round(pointsPerGram * 1000);
    const { data, error } = await supabase
      .from('platform_settings')
      .upsert({
        id: 'platform',
        points_per_gram: pointsPerGram,
        agent_points_per_gram: pointsPerGram,
        accepted_materials: acceptedMaterialsObj as unknown as Json,
        points_per_kg: {
          plastic: perKg,
          glass: perKg,
          metal: perKg,
          paper: perKg,
          organic: perKg,
        } as unknown as Json,
        validation_email: Boolean(channels.validationEmail),
        realtime_push: Boolean(channels.realtimePush),
        agent_sms_alerts: Boolean(channels.agentSmsAlerts),
        two_factor_auth: Boolean(body.twoFactorAuth),
        updated_at: new Date().toISOString(),
      })
      .select('*')
      .single();
    throwOnDatabaseError(error);
    res.json({ settings: mapNetSettings(data) });
  }));

  app.get('/api/manager/notifications', managerHandler(async (_req, res) => {
    const { data, error } = await supabase
      .from('notifications')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(50);
    throwOnDatabaseError(error);
    res.json({
      notifications: (data || []).map((n: NotificationRow) => ({
        id: n.id,
        title: n.title,
        description: n.description,
        timeAgo: formatRelativeLabel(n.created_at),
        read: n.is_read,
        targetTab: n.target_tab,
      })),
    });
  }));

  app.patch('/api/manager/notifications/:id/read', managerHandler(async (req, res) => {
    const { error } = await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('id', req.params.id);
    throwOnDatabaseError(error);
    res.status(204).end();
  }));

  app.post('/api/manager/notifications/read-all', managerHandler(async (_req, res) => {
    const { error } = await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('is_read', false);
    throwOnDatabaseError(error);
    res.status(204).end();
  }));
}
