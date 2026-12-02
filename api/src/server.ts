import 'dotenv/config';
import crypto from 'node:crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import { checkDatabase, connectDatabase, supabase, type Json } from './database.js';
import { AgentApiError, registerAgentRoutes } from './agent-routes.js';
import { ManagerApiError, managerRecordAuth, registerManagerRoutes } from './manager-routes.js';
import { ParticipantApiError, registerParticipantRoutes } from './participant-routes.js';
import { MarketplaceApiError, registerMarketplaceRoutes } from './marketplace-routes.js';

const app = express();
const port = Number(process.env.API_PORT) || 4000;
const host = process.env.API_HOST?.trim() || '127.0.0.1';
const allowedOrigins = new Set(
  (process.env.CORS_ORIGINS ??
    'http://localhost:3000,http://127.0.0.1:3000,http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://127.0.0.1:4173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
);
const allowedApps = ['manager', 'agent', 'participant', 'marketplace'] as const;
const allowedResources = [
  'users',
  'agents',
  'deposits',
  'transactions',
  'products',
  'orders',
  'events',
  'rewards',
  'settings',
  'schedules',
  'bag-sales',
  'notifications',
  'ecopoints',
  'routes',
  'alerts',
  'integrations',
  'documents',
  'history',
] as const;

type AppName = (typeof allowedApps)[number];
type ResourceName = (typeof allowedResources)[number];
type ApiRecord = Record<string, Json> & {
  id: string;
  app: AppName;
  createdAt?: string;
  updatedAt?: string;
};

interface StoredApiRecord {
  id: string;
  app: AppName;
  resource: ResourceName;
  data: Json;
  created_at: string;
  updated_at: string;
}

class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

function isAppName(value: string): value is AppName {
  return (allowedApps as readonly string[]).includes(value);
}

function isResourceName(value: string): value is ResourceName {
  return (allowedResources as readonly string[]).includes(value);
}

function validateRecord(value: unknown): asserts value is Record<string, Json> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new ApiError(400, 'Request body must be a JSON object.');
  }

  const inspect = (item: unknown): void => {
    if (!item || typeof item !== 'object') return;
    if (Array.isArray(item)) {
      item.forEach(inspect);
      return;
    }

    for (const [key, nestedValue] of Object.entries(item)) {
      if (key.startsWith('$') || key.includes('.')) {
        throw new ApiError(400, 'Keys beginning with $ or containing dots are not allowed.');
      }
      inspect(nestedValue);
    }
  };

  inspect(value);
}

function present(row: StoredApiRecord): ApiRecord {
  return {
    ...row.data as Record<string, Json>,
    id: row.id,
    app: row.app,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  } as ApiRecord;
}

function throwOnSupabaseError(error: { message: string } | null): void {
  if (error) throw new Error(error.message);
}

function asyncHandler(
  handler: (req: Request, res: Response) => Promise<void>,
) {
  return (req: Request, res: Response, next: NextFunction) => {
    void handler(req, res).catch(next);
  };
}

app.disable('x-powered-by');
app.use((req, res, next) => {
  const origin = req.get('origin');
  if (origin && !allowedOrigins.has(origin)) {
    res.status(403).json({ error: 'Origin not allowed.' });
    return;
  }
  if (origin) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  }
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
});
app.use(express.json({ limit: '15mb' }));

app.get('/api/health', asyncHandler(async (_req, res) => {
  await checkDatabase();
  res.json({ status: 'ok', database: 'connected' });
}));

registerAgentRoutes(app);
registerParticipantRoutes(app);
registerMarketplaceRoutes(app);
registerManagerRoutes(app);

app.get('/api/v1', (_req, res) => {
  res.json({
    version: 'v1',
    apps: allowedApps,
    resources: allowedResources,
    endpoints: {
      list: 'GET /api/v1/:app/:resource',
      get: 'GET /api/v1/:app/:resource/:id',
      create: 'POST /api/v1/:app/:resource',
      update: 'PATCH /api/v1/:app/:resource/:id',
      remove: 'DELETE /api/v1/:app/:resource/:id',
    },
  });
});

app.get(
  '/api/v1/:app/:resource',
  managerRecordAuth,
  asyncHandler(async (req, res) => {
    const { app: appName, resource } = req.params;
    if (!isAppName(appName) || !isResourceName(resource)) {
      throw new ApiError(404, 'Unknown app or resource.');
    }

    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 50;
    if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 100) {
      throw new ApiError(400, 'Page must be positive and limit must be between 1 and 100.');
    }

    const start = (page - 1) * limit;
    const end = start + limit - 1;
    const { data, count, error } = await supabase
      .from('api_records')
      .select('*', { count: 'exact' })
      .eq('app', appName)
      .eq('resource', resource)
      .order('created_at', { ascending: false })
      .range(start, end);
    throwOnSupabaseError(error);

    res.json({
      items: (data ?? []).map((row) => present(row as StoredApiRecord)),
      total: count ?? 0,
      page,
      limit,
    });
  }),
);

app.get(
  '/api/v1/:app/:resource/:id',
  managerRecordAuth,
  asyncHandler(async (req, res) => {
    const { app: appName, resource, id } = req.params;
    if (!isAppName(appName) || !isResourceName(resource)) {
      throw new ApiError(404, 'Unknown app or resource.');
    }

    const { data: item, error } = await supabase
      .from('api_records')
      .select('*')
      .eq('app', appName)
      .eq('resource', resource)
      .eq('id', id)
      .maybeSingle();
    throwOnSupabaseError(error);
    if (!item) throw new ApiError(404, 'Record not found.');
    res.json({ item: present(item as StoredApiRecord) });
  }),
);

app.post(
  '/api/v1/:app/:resource',
  managerRecordAuth,
  asyncHandler(async (req, res) => {
    const { app: appName, resource } = req.params;
    if (!isAppName(appName) || !isResourceName(resource)) {
      throw new ApiError(404, 'Unknown app or resource.');
    }
    validateRecord(req.body);

    if ('id' in req.body || 'app' in req.body || 'createdAt' in req.body || 'updatedAt' in req.body) {
      throw new ApiError(400, 'id, app, createdAt, and updatedAt are managed by the API.');
    }

    const now = new Date().toISOString();
    const row = {
      id: crypto.randomUUID(),
      app: appName,
      resource,
      data: req.body as Json,
      created_at: now,
      updated_at: now,
    };
    const { data: inserted, error } = await supabase
      .from('api_records')
      .insert(row)
      .select('*')
      .single();
    throwOnSupabaseError(error);
    res.status(201).json({ item: present(inserted as StoredApiRecord) });
  }),
);

app.patch(
  '/api/v1/:app/:resource/:id',
  managerRecordAuth,
  asyncHandler(async (req, res) => {
    const { app: appName, resource, id } = req.params;
    if (!isAppName(appName) || !isResourceName(resource)) {
      throw new ApiError(404, 'Unknown app or resource.');
    }
    validateRecord(req.body);

    const protectedFields = ['id', 'app', 'createdAt', 'updatedAt'];
    if (protectedFields.some((field) => field in req.body)) {
      throw new ApiError(400, 'id, app, createdAt, and updatedAt cannot be changed.');
    }

    const { data: existing, error: readError } = await supabase
      .from('api_records')
      .select('data')
      .eq('app', appName)
      .eq('resource', resource)
      .eq('id', id)
      .maybeSingle();
    throwOnSupabaseError(readError);
    if (!existing) throw new ApiError(404, 'Record not found.');

    const currentData = existing.data as Record<string, Json>;
    const { data: updated, error } = await supabase
      .from('api_records')
      .update({
        data: { ...currentData, ...req.body } as Json,
        updated_at: new Date().toISOString(),
      })
      .eq('app', appName)
      .eq('resource', resource)
      .eq('id', id)
      .select('*')
      .single();
    throwOnSupabaseError(error);
    if (!updated) throw new ApiError(404, 'Record not found.');
    res.json({ item: present(updated as StoredApiRecord) });
  }),
);

app.delete(
  '/api/v1/:app/:resource/:id',
  managerRecordAuth,
  asyncHandler(async (req, res) => {
    const { app: appName, resource, id } = req.params;
    if (!isAppName(appName) || !isResourceName(resource)) {
      throw new ApiError(404, 'Unknown app or resource.');
    }

    const { data: deleted, error } = await supabase
      .from('api_records')
      .delete()
      .eq('app', appName)
      .eq('resource', resource)
      .eq('id', id)
      .select('id')
      .maybeSingle();
    throwOnSupabaseError(error);
    if (!deleted) throw new ApiError(404, 'Record not found.');
    res.status(204).end();
  }),
);

app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (
    error instanceof ApiError ||
    error instanceof AgentApiError ||
    error instanceof ManagerApiError ||
    error instanceof ParticipantApiError ||
    error instanceof MarketplaceApiError
  ) {
    res.status(error.status).json({ error: error.message });
    return;
  }
  if (error instanceof SyntaxError && 'body' in error) {
    res.status(400).json({ error: 'Request body must contain valid JSON.' });
    return;
  }
  console.error('[api error]', error);
  res.status(500).json({ error: 'Internal server error.' });
});

async function start(): Promise<void> {
  await connectDatabase();
  const server = app.listen(port, host, () => {
    console.log(`ECO BETA shared API listening at http://${host}:${port}`);
  });

  const shutdown = () => {
    server.close(() => process.exit(0));
  };

  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
}

start().catch(async (error: unknown) => {
  console.error('Failed to start ECO BETA API:', error);
  process.exitCode = 1;
});
