# ECO BETA shared API

The API persists app-scoped resources in Supabase Postgres through the
server-side Supabase client. It listens on `127.0.0.1:4000` for local
development. Configure `API_HOST` and `CORS_ORIGINS` when deploying behind a
TLS reverse proxy.

## Local setup

1. Copy [`.env.example`](./.env.example) to `api/.env`.
2. Set `SUPABASE_SECRET_KEY` in `api/.env` to a newly generated server-side
   secret key from the Supabase dashboard. The publishable key is not enough
   for this API because the API accesses the database with privileged
   permissions.
3. Apply [`schema.sql`](./schema.sql) to the Supabase database.
4. From this directory, run `npm install` once and then `npm run dev`.
5. Confirm the connection at `http://127.0.0.1:4000/api/health`.

The secret key bypasses Row Level Security. Keep it server-side and out of
source control. `API_HOST` defaults to loopback. For deployment, set it to the
interface required by the hosting platform and set `CORS_ORIGINS` to a
comma-separated allowlist of exact portal origins. Generic CRUD requests for
the `manager` app require an authenticated Manager or Administrator session.
Other generic CRUD resources still need app-specific authorization before
public exposure.

## Cloudflare Workers deployment

The Worker entry point is `src/worker.ts`; `src/server.ts` remains the local
Node.js entry point. In the Cloudflare dashboard, set the project's root
directory to `api` and use `npm run deploy` as the deploy command. The
`wrangler.toml` file identifies the Worker and enables the Node.js HTTP server
compatibility required by Express.
For the Worker bundle, Wrangler aliases `iconv-lite` to a small
`TextDecoder`-based shim used by Express JSON body parsing. The shim supports
the encodings available to the runtime's `TextDecoder`; the local Node.js
server continues to use the full `iconv-lite` package.

Before deploying, add `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, and
`MARKETPLACE_ADMIN_PASSCODE` as Worker secrets in **Settings → Variables and
Secrets**. `CORS_ORIGINS` is configured as a Worker variable in `wrangler.toml`;
keep it as a comma-separated list of exact portal origins and add any additional
deployed portals before publishing. Do not include the API's own origin in this
list. Never copy secrets from a committed file or expose them in the frontend.
Install dependencies from this directory with `npm install`; use
`npm run typecheck` to check the API and Worker entry points.

## API

`GET /api/v1` lists the supported app and resource names. Resources are scoped
to `manager`, `agent`, `participant`, or `marketplace`.

- `GET /api/v1/:app/:resource?page=1&limit=50` lists records
- `GET /api/v1/:app/:resource/:id` reads a record
- `POST /api/v1/:app/:resource` creates a record
- `PATCH /api/v1/:app/:resource/:id` updates a record
- `DELETE /api/v1/:app/:resource/:id` deletes a record

Supported resources: `users`, `agents`, `deposits`, `transactions`, `products`,
`orders`, `events`, `rewards`, `settings`, `schedules`, `bag-sales`,
`notifications`, `ecopoints`, `routes`, `alerts`, `integrations`, `documents`,
and `history`.
New records receive an `id`, app scope, and timestamps from the API.

The Manager Portal uses its own database-backed session endpoints:

- `POST /api/manager/auth/login`, `GET /api/manager/auth/me`,
  `POST /api/manager/auth/logout`
- `GET /api/manager/dashboard?range=30d&sede=SEDE`
- `GET|POST /api/manager/events`,
  `POST /api/manager/events/schedule/:slotId/toggle`
- `GET|POST /api/manager/team`, `PATCH /api/manager/team/:id/status`
- `GET|PUT /api/manager/settings`
- `POST /api/manager/alerts/:id/acknowledge`,
  `POST /api/manager/ecopoints/:id/dispatch`
- `POST /api/manager/deposits/validate`
- `GET /api/manager/reports/waste`, `GET /api/manager/reports/waste.csv`

Manager accounts must be provisioned in `public.users` with role `manager` or
`admin`, active status, and a scrypt-hashed access code in
`access_code_hash`. Public manager registration and demo/SSO login are not
available. New team members are created through the authenticated team API;
their one-time access code is returned to the Manager once.
For initial setup or account resets, run `npm run provision:manager` from the
API directory in a trusted interactive terminal; the access code is masked
while entered.

To seed the initial ECO BETA Net, Manager, Agent, and Participant accounts,
set `SEED_ADMIN_ACCESS_CODE`, `SEED_MANAGER_ACCESS_CODE`,
`SEED_AGENT_ACCESS_CODE`, and `SEED_PARTICIPANT_ACCESS_CODE` in the local
`api/.env`, then run `npm run seed:accounts`. Each value must be 6-12 digits.
The seeder writes the access codes as scrypt hashes and can be run again to
update these accounts. It stops rather than changing an existing account's
role if the phone number is already assigned to a different role.

Dashboard operational data comes from the normalized users, agents, deposits,
and orders tables plus authenticated `manager` records in `api_records`.
Records for ecopoints, routes, alerts, integrations, documents, event payloads,
and weekly history should be created or synchronized by trusted backend
integrations; no demo records are seeded. The portal polls the API every 30
seconds. Sensor data is only as current as the upstream integration that writes
the ecopoint records.

Manager `ecopoints` records should include `code`, `location`, `zone`,
`fillPct`, `temperatureC`, `connectivity` (`online` or `offline`),
`lastCollection`, `pickupScheduled`, `mapX`, `mapY`, and `capacityKg`.
Manager `events` records use the portal event shape, including a `schedule`
array; `alerts`, `routes`, `integrations`, and `documents` use the corresponding
portal fields. These records are managed through authenticated
`/api/v1/manager/:resource` endpoints.

## Domain schema

`schema.sql` models the selected apps' data: shared `users` and `agents`,
`deposits`, `recycling_transactions`, `points_transactions`, `bag_sales`,
`schedule_items`, `products`, `orders` and `order_items`, `order_proofs`,
`payment_reviews`, `events`, `rewards`, settings, manager notifications, and
the community leaderboard. Proof file bytes belong in the private
`order-proofs` Storage bucket; `order_proofs` stores their metadata and path.
Access codes and admin passwords are represented as hashes, never plaintext.

The generic CRUD routes still use `api_records`. The Agent Portal now uses the
normalized domain tables through authenticated endpoints:

- `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`,
  `POST /api/auth/logout`
- `GET /api/agent/me/summary`
- `GET|POST /api/agent/requests`
- `POST /api/agent/validations/lookup`, `POST /api/agent/validations`,
  `POST /api/agent/rejections`
- `GET|POST /api/agent/bags`
- `GET /api/agent/schedule`, `PATCH /api/agent/schedule/:id`

Agent endpoints require a bearer token. Registration returns a one-time access
code for the agent to save; delivery by SMS is not configured. Apply the latest
schema before using these routes.

The Participant Portal uses these authenticated shared-API endpoints:

- `POST /api/participants/register`, `POST /api/participants/login`
- `GET|PATCH /api/participants/me`, `POST /api/participants/logout`
- `GET|POST /api/participants/me/deposits`
- `GET /api/participants/me/transactions`
- `POST /api/participants/me/withdrawals`, `POST /api/participants/me/redeem`
- `GET|POST /api/participants/me/addresses`,
  `DELETE /api/participants/me/addresses/:id`
- `GET /api/participants/me/agent-application`,
  `POST /api/participants/me/agent-applications`
- `GET /api/events`, `GET /api/rewards`, `GET /api/ranking`

Participant sessions, addresses, and agent applications have dedicated tables.
Withdrawals and reward redemption use database functions so balances, stock,
and transaction records are updated atomically. Apply the updated `schema.sql`
before deploying these endpoints.

The Praça Online storefront uses these marketplace endpoints:

- `GET /api/marketplace/settings`, `GET /api/marketplace/products`
- `GET /api/marketplace/me`, `GET|POST /api/marketplace/orders`
- `POST /api/marketplace/orders/:id/proof`,
  `GET /api/marketplace/proofs/:proofId`
- `GET /api/marketplace/admin-status`,
  `POST /api/marketplace/admin/login`, `POST /api/marketplace/admin/logout`
- `GET /api/marketplace/admin/orders`,
  `POST /api/marketplace/admin/orders/:id/review`,
  `GET /api/marketplace/admin/users`,
  `POST /api/marketplace/admin/points/credit`,
  `PATCH /api/marketplace/admin/products/:id`
- `GET|POST /api/marketplace/admin/catalog`,
  `PATCH /api/marketplace/admin/catalog/:productId`
- `GET|PUT /api/marketplace/admin/settings`

Participant routes require a participant bearer token; admin routes require a
database-backed admin session. Set `MARKETPLACE_ADMIN_PASSCODE` to a strong
secret in the API environment; never put it in storefront configuration.
Marketplace orders, payment reviews, and point credits use database functions
for atomic updates. ECO BETA Net uses the same admin session and normalized
catalog/settings endpoints as Praça Online. Product management preserves the
Net discount rule and stores stock and full-points price separately. Apply the
latest schema and configure the catalog/payment settings before enabling the
storefront. Existing products in generic `manager/products` records are not
automatically imported into the normalized catalog; review or migrate them
before rollout if they must remain available to customers.

`GET /api/health` checks the shared API's generic storage table. A healthy
response does not confirm that the app-specific tables and RPC functions from
`schema.sql` are available; domain endpoints return `503` with migration
guidance when their schema is missing.

## Postman smoke tests

Import `postman/ECO-BETA-API.postman_collection.json` and
`postman/ECO-BETA-Local.postman_environment.json`. Start the API, select the
`ECO BETA - Local API` environment, then run the collection in order. It
creates a disposable `agent/deposits` record, exercises list/read/update/delete,
and removes the record at the end. No Supabase key belongs in Postman; the API
uses its server-side key.

The collection tests the generic `api_records` REST endpoints. Domain routes
require an app account and bearer token and are not currently included in the
collection.
