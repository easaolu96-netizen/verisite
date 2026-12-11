# Verisite

Scans sites built with AI app builders (Lovable, Bolt, Replit, Base44, v0, Cursor) and reports SEO and security problems in plain English, with steps to fix each one.

The full spec and progress tracker live in [prompt.md](prompt.md).

## Run it locally

1. Install Node.js 20 or newer.
2. Install dependencies:
   ```
   npm install
   ```
3. Create a free Supabase project at supabase.com.
4. In Supabase, open **SQL Editor > New query**, paste all of [supabase/migrations/0001_phase1_scans_and_rate_limits.sql](supabase/migrations/0001_phase1_scans_and_rate_limits.sql) and click **Run**.
5. Copy `.env.example` to `.env.local` and fill in the Supabase values from **Project Settings > API**.
6. Start the dev server:
   ```
   npm run dev
   ```
7. Open http://localhost:3000 and scan a site.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server on http://localhost:3000 |
| `npm test` | Unit tests (checks, scoring, secrets, SSRF blocking) |
| `npm run build` | Production build |
| `npm run lint` | ESLint |

## Where things are

- `src/lib/scanner/safe-fetch.ts`: every outgoing request. SSRF blocking, 5 redirects max, 10 s timeout, 5 MB cap.
- `src/lib/scanner/ip.ts`: the list of blocked IP ranges.
- `src/lib/scanner/checks/`: SEO, security and secret checks. Each returns pass / warn / fail with a fix.
- `src/lib/scanner/tips.ts`: platform-specific fix steps (Lovable, Next.js, Netlify...).
- `src/lib/scanner/scoring.ts`: weights, the critical-secret cap, grades.
- `src/lib/scanner/run-scan.ts`: runs a whole scan.
- `src/app/api/scan/route.ts`: the `POST /api/scan` endpoint (rate limit, scan, save).
- `src/app/report/[id]/page.tsx`: the report page.
- `tests/`: unit tests and saved HTML samples in `tests/fixtures/`.
