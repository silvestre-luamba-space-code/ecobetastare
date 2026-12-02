# ECO BETA Participant Portal

The portal is a Vite/React frontend. Participant accounts, deposits, rewards,
events, rankings, and wallet transactions are read from the shared API in
[`../api`](../api).

## Local development

1. Configure and start the shared API using its [README](../api/README.md).
2. From this directory, install dependencies with `npm install`.
3. Copy `.env.example` to `.env`. Set `VITE_API_BASE_URL` to the shared API
   origin, for example `http://127.0.0.1:4000`.
4. Add the portal origin (usually `http://localhost:5173`) to the API's
   `CORS_ORIGINS` environment variable.
5. Run `npm run dev`.

The authenticated dashboard refreshes account data every 30 seconds and also
refreshes it after write operations. Deposit QR codes are validated by the
Agent Portal; participants cannot credit their own points.

## Build and deployment

Run `npm run build`, then serve `dist/` from the web host. Set
`VITE_API_BASE_URL` to the deployed shared API URL at build time. Configure the
API's `CORS_ORIGINS` with the exact deployed portal origin. Supabase service
credentials must remain server-side in the API environment.

## Cloudflare Pages

Deploy this portal as its own Cloudflare Pages project. Set the project root
directory to `eco-beta-portal-do-participante`, the build command to
`npm run build`, and the build output directory to `dist`. Set
`VITE_API_BASE_URL` to the deployed API URL at build time and allow this
portal's custom-domain origin in the API's `CORS_ORIGINS`.

In the Pages project, open **Custom domains** > **Set up a domain** and add a
domain such as `participant.example.com`. If the domain's DNS is managed by
Cloudflare, Pages can configure the DNS record. Otherwise, add the CNAME record
requested by Pages, pointing to the project's `<project>.pages.dev` hostname.
The `public/_redirects` file provides the SPA fallback for direct visits to
client-side routes. No `vercel.json` or `netlify.toml` is used.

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
