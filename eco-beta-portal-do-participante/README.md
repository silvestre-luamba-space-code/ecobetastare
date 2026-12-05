# ECO BETA Participant Portal

The portal is a Vite/React frontend. Participant accounts, deposits, rewards,
events, rankings, and wallet transactions are read from the shared API in
[`../api`](../api).

## Local development

1. Configure and start the shared API using its [README](../api/README.md).
2. From this directory, install dependencies with `npm install`.
3. Start the portal with `npm run dev`. The Vite server proxies `/api` to
   `http://127.0.0.1:4000`; set `ECO_BETA_API_URL` before starting Vite if the
   API runs at a different address.
4. Add the portal origin (usually `http://localhost:5173`) to the API's
   `CORS_ORIGINS` environment variable.

The authenticated dashboard refreshes account data every 30 seconds and also
refreshes it after write operations. Deposit QR codes are validated by the
Agent Portal; participants cannot credit their own points.

## Build and deployment

Run `npm run build`, then serve `dist/` from the web host. Set
`VITE_API_BASE_URL` to the deployed shared API URL at build time when it is on a
different origin; the value may include or omit `/api`. Configure the API's
`CORS_ORIGINS` with the exact deployed portal origin. Supabase service
credentials must remain server-side in the API environment.

## Cloudflare Workers

Deploy from this directory with `npm run build` followed by
`npx wrangler deploy`. The `wrangler.toml` config publishes `dist/` as static
assets and enables SPA routing. The checked-in `.env.production` sets
`VITE_API_BASE_URL` to `https://ecobeta.silvestreluamba8.workers.dev`. This
portal accepts the shared API origin with or without the `/api` suffix. The
Worker URL is
`https://eco-beta-portal-do-participante.silvestreluamba8.workers.dev`; its
origin is included in the API's `CORS_ORIGINS`.

To use a custom domain, add it to this Worker under **Settings** >
**Domains & Routes** in the Cloudflare dashboard. The Wrangler assets
configuration supplies the SPA fallback for direct visits to client-side
routes.

## Badge QR codes

Set the deployed HTTPS URL for each portal and generate PNG and SVG files:

```powershell
$env:PORTAL_MANAGER_URL = "https://admin.example.com/"
$env:PORTAL_AGENT_URL = "https://agent.example.com/"
$env:PORTAL_PARTICIPANT_URL = "https://participant.example.com/"
npm run generate:qrs
```

The 1200-pixel, high-error-correction files are written to
`artifacts/qr-codes/`. Use the SVGs for print layouts or the PNGs where an image
is required. Replace each QR placeholder in the Figma or Illustrator badge
template with the matching exported file, preserve its square proportions, and
leave a clear margin around it. Test each printed-size code with iPhone and
Android cameras before printing the full batch.
