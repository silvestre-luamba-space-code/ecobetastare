<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/a170411d-d778-45ea-97e9-024239784236

## Run Locally

**Prerequisites:**  Node.js

1. Install dependencies:
   `npm install`
2. Start the shared API in a separate terminal, from the workspace root:
   `cd api`, then `npm run dev`
3. From this app folder, run:
   `npm run dev`

The Vite development server proxies `/api` to `http://127.0.0.1:4000`. The
dashboard loads and updates its management records through Axios instead of
browser localStorage or bundled sample datasets. Marketplace management uses
the shared API's authenticated admin session and the same normalized catalog,
payment review, and bank/pickup settings as Praça Online. Set
`MARKETPLACE_ADMIN_PASSCODE` only in the API's secure environment and restart
the API after changing it. Manager login and dashboard requests use the shared
API's `/api/manager` endpoints.

If the API runs on another address, set `ECO_BETA_API_URL` before starting Vite.
For a deployed frontend, set `VITE_API_URL` to the public API origin, with or
without `/api` (for example, `https://ecobeta.silvestreluamba8.workers.dev`).
Do not include literal quote characters in Cloudflare's environment-variable
value. Do not put admin passcodes or Supabase credentials in frontend
environment variables.

## Cloudflare Workers

Deploy from this directory with `npm run build` followed by
`npx wrangler deploy`. The `wrangler.toml` config publishes `dist/` as static
assets and enables SPA routing. The checked-in `.env.production` sets
`VITE_API_URL` to `https://ecobeta.silvestreluamba8.workers.dev`. The API
Worker URL is `https://eco-beta-net.silvestreluamba8.workers.dev`; its origin
is included in the API's `CORS_ORIGINS`.

The dashboard reads and writes the `manager` resources `users`, `agents`,
`transactions`, `settings`, `notifications`, and `schedules`. Marketplace
products and orders are managed through the dedicated authenticated routes,
not the generic `manager/products` and `manager/orders` records. Apply the
latest `api/schema.sql` before using the marketplace features; the API server
must also be restarted after configuration changes.

Products previously stored through the generic `manager/products` resource are
not imported automatically into the shared marketplace catalog. Review or
migrate those records before rollout if they contain products that should remain
visible in Praça Online.
