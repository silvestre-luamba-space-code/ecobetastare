# Praça Online ECO BETA

The storefront reads catalog, bank settings, events, participant accounts, and
orders from the shared ECO BETA API. It does not contain a local demo server or
seeded product, order, user, or points data.

## Local development

1. Apply `api/schema.sql` to the Supabase project used by the shared API.
2. Configure and start the API by following [`api/README.md`](../api/README.md).
   Set `MARKETPLACE_ADMIN_PASSCODE` in the API environment to enable the admin
   console.
3. Install storefront dependencies with `npm install`.
4. Set `VITE_API_BASE_URL` to `/api` for same-origin requests (Vite proxies
   them to `http://127.0.0.1:4000` in development), or to the shared API origin
   when it is hosted separately. Set `ECO_BETA_API_URL` before starting Vite to
   use a different local API address.
5. Start the frontend with `npm run dev`.

The Supabase catalog and `bank_settings` row must be populated for
products and payment/pickup details to appear. Events are read from the shared
`events` and `schedule_items` tables. Empty API results are shown as empty
states, not replaced with sample data.

## Production

Before building, set `VITE_API_BASE_URL` to the deployed shared API origin
(for example `https://api.example.com`) or leave it empty when production
routes `/api` through a same-origin reverse proxy. The client accepts the API
origin with or without the `/api` suffix and appends the API path exactly once.
Configure the API's `CORS_ORIGINS` to include the production storefront origin
when using a separate API host. Then run `npm run build` and serve
`dist/` with a static host. The Vite development proxy is not used in
production.

The storefront refreshes public catalog/settings/events, signed-in account
data, and administrative orders/users every 30 seconds. This is polling, not a
websocket subscription.

## Cloudflare Workers

Deploy from this directory with `npm run build` followed by
`npx wrangler deploy`. The `wrangler.toml` config publishes `dist/` as static
assets and enables SPA routing. The checked-in `.env.production` sets
`VITE_API_BASE_URL` to `https://ecobeta.silvestreluamba8.workers.dev`; the
storefront adds `/api` to its requests. The Worker URL is
`https://market-online-eco-beta.silvestreluamba8.workers.dev`, and its origin
must be allowed by the API's `CORS_ORIGINS`.
