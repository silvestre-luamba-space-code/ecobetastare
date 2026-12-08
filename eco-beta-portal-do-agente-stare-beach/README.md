# Portal do Agente ECO BETA

The portal uses the shared Supabase-backed API in [`../api`](../api). It does
not include a local mock server or seeded agent data.

## Local development

1. Start the shared API from `../api` with `npm run dev`.
2. From this directory, install dependencies with `npm install`.
3. Start the portal with `npm run dev`.
4. Open the Vite URL shown in the terminal. The `/api` requests are proxied to
   `http://127.0.0.1:4000`. Set `ECO_BETA_API_URL` before starting Vite if the
   API runs at a different address.

The API requires its server-side `SUPABASE_SECRET_KEY` in `api/.env`. Apply the
latest [`api/schema.sql`](../api/schema.sql) to the Supabase project before
using agent registration, login, deposits, validations, bag sales, or schedules.
The portal never receives the Supabase key. Its session bearer token is kept in
memory and cleared when the user logs out or refreshes the page.

You can optionally set `VITE_API_BASE_URL` when the API is hosted at a different
base URL; the default is `/api` for local Vite proxying.

## Cloudflare Workers

Deploy from this directory with `npm run build` followed by
`npx wrangler deploy`. The `wrangler.toml` config publishes `dist/` as static
assets and enables SPA routing. The checked-in `.env.production` sets
`VITE_API_BASE_URL` to `https://ecobeta.silvestreluamba8.workers.dev/api`.
The API client also accepts the API origin without the `/api` suffix.
The Worker URL is
`https://eco-beta-portal-do-agente-stare-beach.silvestreluamba8.workers.dev`.
Both this origin and `https://eco-beta-portal-do-agente.silvestreluamba8.workers.dev`
are included in the API's `CORS_ORIGINS`.

To use a custom domain, add it to this Worker under **Settings** >
**Domains & Routes** in the Cloudflare dashboard. The Wrangler assets
configuration supplies the SPA fallback for direct visits to client-side
routes.
