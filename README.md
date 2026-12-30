# Parsiani Real Estate - Opportunities Report

A basic opportunities dashboard for GoHighLevel, hosted on Netlify, with data in Supabase.

```
GHL API --(sync)--> Supabase --(Netlify function, checks ?auth key)--> report page (totals only)
```

- The page (`public/`) holds no data and no keys. It reads `?auth=` from the URL and sends it to
  `/api/report`, which checks it against `REPORT_AUTH_KEY` on the server.
- Only the server (Netlify function and sync script) uses the Supabase service-role key.
  The tables have row level security on and no policies, so the public key can read nothing.
- The report returns totals only. No contact names, emails or phones are stored or shown.

## Report contents
- Tiles: total, open, won, open pipeline value, new in last 30 days
- Opportunities by pipeline (with open / won / lost / value in the table view)
- Stages of a chosen pipeline, in pipeline order
- New opportunities per month (last 12 months)
- Open opportunities by time in their current stage
- Opportunities by source

## Setup
1. **Supabase**: create a project. SQL Editor > run `supabase/schema.sql`.
   Copy the Project URL and the `service_role` key (Project Settings > API).
2. **Local `.env`**: copy `.env.example` to `.env` and fill it in.
3. **First data load**: `node scripts/sync.mjs`
4. **Netlify**: new site from this repo (or `netlify deploy`). Build command: none. Publish dir: `public`.
   Environment variables: `REPORT_AUTH_KEY`, `SUPABASE_PROJECT_ID` (or `SUPABASE_URL`), `SUPABASE_SERVICE_ROLE_KEY` (or `SUPABASE_SERVICE_KEY`).
   Never add the anon key or database password to Netlify - they are not needed.
   Add `GHL_API_TOKEN` and `GHL_LOCATION_ID` too if you want the nightly sync
   (`netlify/functions/sync-scheduled.mjs`, 06:00 UTC); without them it does nothing.
5. **GHL**: Settings > Custom Menu Links > add `https://<site>.netlify.app/?auth=<REPORT_AUTH_KEY>`.

## Status
- 2026-12-30: Supabase tables created (RLS on); first sync loaded 13 pipelines / 2,953 opportunities.
  Local runs use `../.env`: `node scripts/sync.mjs ../.env`, `node scripts/preview.mjs ../.env`.

## Local preview
`node scripts/preview.mjs` then open `http://localhost:8888/?auth=parsiani2026`.
Without Supabase settings, the preview reads live from GHL (handy before Supabase exists).

## Changing the access key
Change `REPORT_AUTH_KEY` in Netlify, redeploy, and update the GHL custom menu link.
