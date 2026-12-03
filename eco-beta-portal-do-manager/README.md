# ECO BETA Manager Portal

The portal is a Vite/React frontend backed by the shared API in `../api`.
Dashboard data is fetched from the API and refreshed every 30 seconds; there
are no seeded demo accounts or frontend operational fixtures.

## Local development

1. Configure and start the shared API using [`../api/README.md`](../api/README.md).
2. In this directory, install dependencies with `npm install`.
3. Copy `.env.example` to `.env.local` if a non-default API URL is needed.
   The default `/api` path is proxied to `http://127.0.0.1:4000` by Vite.
4. Start the frontend with `npm run dev`.

For production, build with `npm run build` and serve `dist/` behind a same-origin
`/api` reverse proxy to the shared API. Configure `VITE_API_BASE_URL` when the
API is hosted at another URL and allow the portal origin in the API's
`CORS_ORIGINS`.

Manager login requires an active `manager` or `admin` row in `public.users`
with a scrypt-hashed access code. Account provisioning and the API's required
database migration are documented in the shared API README.

## Cloudflare Workers

Deploy from this directory with `npm run build` followed by
`npx wrangler deploy`. The `wrangler.jsonc` config publishes `dist/` as static
assets and enables SPA routing. The checked-in `.env.production` sets
`VITE_API_BASE_URL` to `https://ecobeta.silvestreluamba8.workers.dev/api`.
The Worker URL is
`https://eco-beta-portal-do-manager.silvestreluamba8.workers.dev`; its origin
is included in the API's `CORS_ORIGINS`.

To use a custom domain, add it to this Worker under **Settings** >
**Domains & Routes** in the Cloudflare dashboard. The Wrangler assets
configuration supplies the SPA fallback for direct visits to client-side
routes.
