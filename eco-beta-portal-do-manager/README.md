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

## Cloudflare Pages

Deploy this portal as its own Cloudflare Pages project. Set the project root
directory to `eco-beta-portal-do-manager`, the build command to `npm run build`,
and the build output directory to `dist`. The checked-in `.env.production`
sets `VITE_API_BASE_URL` to `https://ecobeta.silvestreluamba8.workers.dev/api`;
Cloudflare Pages can use that value or override it with the same variable. Add
this portal's deployed origin to the API's `CORS_ORIGINS`.

In the Pages project, open **Custom domains** > **Set up a domain** and add a
domain such as `admin.example.com`. If the domain's DNS is managed by
Cloudflare, Pages can configure the DNS record. Otherwise, add the CNAME record
requested by Pages, pointing to the project's `<project>.pages.dev` hostname.
The `public/_redirects` file provides the SPA fallback for direct visits to
client-side routes. No `vercel.json` or `netlify.toml` is used.
