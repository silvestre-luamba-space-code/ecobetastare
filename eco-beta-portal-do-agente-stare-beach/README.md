# Portal do Agente ECO BETA

The portal uses the shared Supabase-backed API in [`../api`](../api). It does
not include a local mock server or seeded agent data.

## Local development

1. Start the shared API from `../api` with `npm run dev`.
2. From this directory, install dependencies with `npm install`.
3. Start the portal with `npm run dev`.
4. Open the Vite URL shown in the terminal. The `/api` requests are proxied to
   `http://127.0.0.1:4000`.

The API requires its server-side `SUPABASE_SECRET_KEY` in `api/.env`. Apply the
latest [`api/schema.sql`](../api/schema.sql) to the Supabase project before
using agent registration, login, deposits, validations, bag sales, or schedules.
The portal never receives the Supabase key. Its session bearer token is kept in
memory and cleared when the user logs out or refreshes the page.

You can optionally set `VITE_API_BASE_URL` when the API is hosted at a different
base URL; the default is `/api` for local Vite proxying.

## Cloudflare Pages

Deploy this portal as its own Cloudflare Pages project. Set the project root
directory to `eco-beta-portal-do-agente-stare-beach`, the build command to
`npm run build`, and the build output directory to `dist`. Set
`VITE_API_BASE_URL` to the deployed API URL at build time and allow this
portal's custom-domain origin in the API's `CORS_ORIGINS`.

In the Pages project, open **Custom domains** > **Set up a domain** and add a
domain such as `agent.example.com`. If the domain's DNS is managed by
Cloudflare, Pages can configure the DNS record. Otherwise, add the CNAME record
requested by Pages, pointing to the project's `<project>.pages.dev` hostname.
The `public/_redirects` file provides the SPA fallback for direct visits to
client-side routes. No `vercel.json` or `netlify.toml` is used.
