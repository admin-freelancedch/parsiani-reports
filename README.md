# Parsiani Real Estate - Reports

Reporting for GoHighLevel, hosted on Netlify, with data in Supabase. Three tabs:
**Opportunities**, **Agents** (the AGENT custom object) and **Contacts**.

```
GHL API --(sync: scripts/sync.mjs or nightly GitHub Action)--> Supabase
Supabase report_snapshots --(Netlify function /api/report?tab=..., checks ?auth key)--> report page
```

- The page (`public/`) holds no data and no keys. It reads `?auth=` from the URL and sends it to
  `/api/report`, which checks it against `REPORT_AUTH_KEY` on the server.
- Only the server side (Netlify function, sync) uses the Supabase service-role key.
  All tables have row level security on and no policies, so the public key can read nothing.
- Each sync stores slim rows and saves one pre-computed report per tab (`report_snapshots`),
  so a tab loads with a single small read.
- Privacy: contacts are stored as flags/categories only (no names, emails, phones, addresses).
  Agent emails are stored only as a SHA-256 fingerprint (used to count unique agents).
  Agent, brokerage and salesperson names are shown in the Agents tab "top" lists.

## Tabs
- **Opportunities**: totals, by pipeline, stages of a chosen pipeline, new per month, time in stage, source.
- **Agents**: agent directory (unique agents, duplicates, brokerages with spelling variants grouped,
  fields filled in, records added per month) and Aria Reserve deals (units by building / contract year /
  salesperson / contract type, top co-broker companies and agents, sales volume).
  Deal volume counts each building + unit once (the furthest-along contract).
- **Contacts**: added per month, DND (workflow vs opted out), email/phone, tags, last activity,
  fields filled in, how added, leads vs customers, country, state.

## Setup
1. **Supabase**: run `supabase/schema.sql` (idempotent; safe to re-run).
2. **`.env`** (see `.env.example`). Locally the scripts are run with `../.env`.
3. **Sync**: `node scripts/sync.mjs ../.env` (about 4 minutes).
4. **Netlify** env vars: `REPORT_AUTH_KEY`, `SUPABASE_PROJECT_ID`, `SUPABASE_SERVICE_ROLE_KEY`.
   Never add the anon key or database password - they are not needed.
5. **Nightly sync** (optional): GitHub repo > Settings > Secrets and variables > Actions, add
   `GHL_API_TOKEN`, `GHL_LOCATION_ID`, `SUPABASE_PROJECT_ID`, `SUPABASE_SERVICE_ROLE_KEY`.
   `.github/workflows/sync.yml` runs at 06:00 UTC and can also be run by hand (Actions > Nightly sync > Run).
   (Netlify scheduled functions stop after 30 seconds - too short for the ~4 minute sync.)
6. **GHL**: Settings > Custom Menu Links > `https://parsiani-reports.netlify.app/?auth=<REPORT_AUTH_KEY>`.
   Tabs can be linked directly: add `#agents` or `#contacts` to the end.

## Local preview
`node scripts/preview.mjs ../.env` then open `http://localhost:8888/?auth=parsiani2026`.

## Status
- 2026-12-30: v1 live (opportunities). Supabase tables created (RLS on).
- 2026-12-30: v2 built locally (tabs, agents, contacts). Schema v2 applied and synced:
  2,953 opportunities, 18,478 contacts, 19,522 agent records. Not yet pushed / deployed.

## Changing the access key
Change `REPORT_AUTH_KEY` in Netlify, redeploy, and update the GHL custom menu link.
