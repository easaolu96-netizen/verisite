# Verisite: Project Spec for Claude Code

This file is the single source of truth for this project. Read all of it before you write any code, and re-read it at the start of every phase. If something I say in chat conflicts with this file, ask me which one to follow.

## Owner details
- App name: **Verisite**
- WhatsApp for consultations: +2348139688707 (`https://wa.me/2348139688707`)
- Contact email: webappdeveloper@kashdigit.com
- Figma file: https://www.figma.com/design/f5SBByQkLk2elD52OUMeeJ

## Progress tracker
Update this list yourself at the end of each phase (change `[ ]` to `[x]` and add a one-line note about what was built).
- [x] Phase 1 – Scanner core: Next.js 16 app, SSRF-safe fetcher, all SEO/security/secret checks, platform detection, scoring, Supabase scans + rate_limits (SQL in supabase/migrations), home + full report page, 141 unit tests.
- [x] Phase 2 – Accounts + free/paid view: magic-link login/signup, profiles (migration 0002), dashboard with rescan, scans linked to users, free view (top 3 + critical secrets, rest locked and stripped server-side) vs unlocked view, WhatsApp "Fix this for me" buttons, Copy fix prompt, PDF via print. Also the redesign (design.md Step 6), pricing/about pages, opt-out list. 161 tests. Not yet run against a real Supabase project.
- [ ] Phase 3 – Payments (Paystack): code done (migration 0003, hosted checkout for report unlock and Pro/Agency, signature-checked webhook as the only unlock path, renewals and cancellations, manage-subscription link, 185 tests). Tick once a test-mode payment has gone through end to end.
- [ ] Phase 4 – Monitoring + growth: code done (migration 0004, hourly Netlify function rescanning due watched sites weekly, Resend alerts on score drops and new keys, watched sites on the dashboard (Pro 1, Agency 20), "Passed by Verisite" badge for B+ on both, WhatsApp click counting, /admin stats for ADMIN_EMAILS, 205 tests). Tick once a real rescan has sent an alert after deploy.
- [ ] Phase 5 – Deploy: prep done (netlify.toml, security headers on every page, robots.txt, sitemap.xml, OG image, canonical + OG/Twitter tags, DEPLOY.md with env vars, Supabase, Paystack, Resend and domain checklists). Own production build scores SEO 100 / Security 100 on its own scanner. 208 tests. Tick once it's live on the custom subdomain.

## What we're building
You are helping me build **Verisite**, a web app that scans websites built with AI app builders (Lovable, Bolt, Replit, Base44, v0, Cursor-built React/Next.js apps) and reports SEO and security problems in plain English. Each problem has a "Fix this for me" button that opens a WhatsApp DM with me, where I offer a paid fix service.

I am a solo developer with **zero budget**. Everything must run on free tiers and need no paid APIs. Build in phases. **Stop at the end of each phase**, tell me what to test and what I need to set up (accounts, env vars), and wait for me before you continue.

## Tech stack (do not change without asking)

- Next.js (App Router), TypeScript, Tailwind CSS
- Supabase (Postgres + Auth, free tier), using `@supabase/ssr`
- `cheerio` to parse HTML. No headless browser, no Puppeteer, no paid scraping API.
- Paystack for payments (Phase 3)
- Deployed on Netlify (free tier allows commercial use)
- All secrets go in `.env.local`. Never hard-code keys and never commit `.env*`. Create `.env.example`.

## How the scan works

1. The user pastes a URL on the home page.
2. A server-side API route (`/api/scan`) fetches:
   - the page HTML (raw, without running JavaScript)
   - the response headers
   - `/robots.txt` and `/sitemap.xml`
   - the JavaScript files linked in the HTML with `<script src>` (same-origin only, max 10 files, max 5 MB in total)
3. It runs the checks below, scores the results and saves the report to Supabase.
4. It redirects to `/report/[id]`.

### Scanner safety rules (must have)

- **SSRF protection:** accept only `http`/`https` URLs. Resolve the hostname with DNS and refuse private, loopback, link-local and metadata IPs (10.x, 172.16–31.x, 192.168.x, 127.x, 169.254.x, ::1, fc00::/7). Check again after every redirect. Allow at most 5 redirects.
- Use a 10-second timeout for each request and a 5 MB cap on each response.
- Send a clear User-Agent: `Verisite-Scanner/1.0 (+https://<my Verisite domain>/about)` (read the domain from an env var `NEXT_PUBLIC_SITE_URL`).
- Rate limit by IP: 5 scans per hour for anonymous users and 30 per hour for logged-in users. Store the counts in Supabase.
- The scanner only **reads public files**. It must never log in, submit forms, test databases or send attack payloads.

## Checks (each one returns pass / warn / fail, a plain-English explanation and how to fix it)

### SEO
- `<title>` present and 10–60 characters long
- Meta description present and 50–160 characters long
- Exactly one `<h1>` in the raw HTML
- **Empty-shell check:** visible text in the raw HTML is under 200 characters while the page has a root div like `#root`/`#app`. Flag this as the main problem: "Google and social media see an almost blank page because your content only loads with JavaScript."
- Open Graph tags (`og:title`, `og:description`, `og:image`) and a Twitter card
- Canonical tag
- `robots.txt` exists and does not block the whole site
- `sitemap.xml` exists and has URLs in it
- `<html lang>` set
- Viewport meta tag
- Images in the raw HTML missing `alt`
- Favicon present

### Security
- HTTPS is used, and HTTP redirects to HTTPS
- Headers: `Strict-Transport-Security`, `Content-Security-Policy`, `X-Content-Type-Options`, `X-Frame-Options` or CSP `frame-ancestors`, `Referrer-Policy`, `Permissions-Policy`
- `Server`/`X-Powered-By` headers revealing version numbers (warn)
- Publicly reachable sensitive files: `/.env`, `/.git/config`, `/.env.local` (only a GET request, and fail only if the response is 200 and looks like real content, not an SPA fallback page. Compare it with the home page HTML.)
- Source maps (`.js.map`) publicly reachable (warn)

### Exposed secrets (scan the JS files)
Use regex. Show only the **first 6 and last 4 characters** of anything found and never store the full secret.
- OpenAI `sk-...` / `sk-proj-...`
- Anthropic `sk-ant-...`
- Stripe secret `sk_live_` / `rk_live_`
- Paystack secret `sk_live_` / `sk_test_`
- AWS access key `AKIA...`
- Google API key `AIza...` (warn only. These are often meant to be public, but they should be restricted.)
- GitHub tokens `ghp_` / `github_pat_`
- **Supabase:** find JWTs and decode their payload (without verifying them). If `role` is `service_role`, **fail as critical**. If `role` is `anon`, **pass** and explain that the anon key is meant to be public as long as Row Level Security is on.
- Firebase config: note that it's present and that it's normal (info only)

### Platform detection (info)
Detect Lovable, Bolt, Replit, Base44, Vercel, Netlify, Next.js, Vite/React from the HTML, headers and asset paths. Show "Built with: …" on the report and adjust the fix tips for that platform.

## Scoring
- Two scores from 0–100: **SEO** and **Security**.
- Each check has a weight. A fail scores 0, a warn scores half, and a pass scores the full weight. Any critical secret caps the Security score at 20.
- Grade: A (90+), B (75+), C (60+), D (40+), F.

## Database (Supabase)

- `profiles`: id (= auth user id), email, plan (`free`/`pro`/`agency`), created_at
- `scans`: id (uuid), user_id (nullable), url, final_url, platform, seo_score, security_score, results (jsonb), is_unlocked (bool), created_at
- `rate_limits`: key (ip or user id), window_start, count
- `payments`: id, user_id, scan_id (nullable), paystack_reference, amount, type (`report`/`subscription`), status, created_at
- `monitors` (Phase 4): id, user_id, url, frequency, last_scan_id, last_alert_at

Turn on **Row Level Security** on every table. Users can only read their own rows. A scan with `user_id` null can be read by anyone who has its id. All inserts happen on the server with the service role key, which must never reach the browser.

## Pages

- `/`: a plain hero with the headline "Paste your app link. See what Google and hackers can see.", URL input, a "Scan free" button, a short example report and how it works
- `/report/[id]`: score cards, grade, "Built with", checks grouped by category
  - **Free view:** both scores plus the 3 most serious problems in full. The other problems show titles only, blurred, with an "Unlock full report" button. Exception (owner's decision): exposed critical secrets are always shown in full, even beyond the 3, because a leaked key is an emergency for the site owner.
  - **Unlocked view:** every check, fix steps for each one, a "Copy fix prompt" button (a ready-made prompt the user can paste into Lovable or Cursor to fix the issue), and a PDF download (use the browser's print-to-PDF with a print stylesheet; no paid library)
  - Next to every failed check, and in a banner at the top: a **"Fix this for me"** button. It must open a **WhatsApp DM with me** at `https://wa.me/2348139688707?text=<message>` in a new tab (on phones it opens the WhatsApp app directly). The message is pre-filled and URL-encoded: "Hi, I scanned <site URL> on Verisite and I'd like you to fix the issues. Report: <report link>". When the button is next to a single check, add the check name to the message, e.g. "...fix this issue: Missing meta description". The button goes to WhatsApp only, never to email, Fiverr or a form. Use a WhatsApp-style green button with the WhatsApp icon (an inline SVG, no icon library needed). Keep the number in an env var `NEXT_PUBLIC_WHATSAPP_NUMBER` so I can change it later.
  - Put my email (`webappdeveloper@kashdigit.com`, env var `NEXT_PUBLIC_CONTACT_EMAIL`) only in the footer and on `/about`, not on the "Fix this for me" button.
  - A share button that copies the report URL
- `/login`, `/signup`: Supabase email magic link
- `/dashboard`: the user's past scans, a button to rescan, and their plan
- `/pricing`: Free, one-off report unlock, Pro monthly, Agency monthly
- `/about`: what the scanner does and doesn't do, and a contact for site owners to opt out (webappdeveloper@kashdigit.com)
- `/privacy`, `/terms`: simple pages, including that I only read public files

## Design
Clean, modern and mobile-first (many users are on phones). Use a dark-on-light layout with green/amber/red status colours, big readable score cards, and no clutter. It must look good on a 380 px screen.

## No AI patterns (strict)
Verisite must look and read like it was built by a person, not generated by AI. Ignore your usual defaults and avoid all of these:

**Design**
- No purple/blue/pink gradients, glowing blobs, glassmorphism or "aurora" backgrounds
- No sparkle ✨, rocket 🚀 or other emoji in headings, buttons or UI text
- No generic hero with a giant gradient headline, a badge saying "New" or "AI-powered" above it, and two buttons side by side
- No rows of identical feature cards with an icon in a rounded square, a bold title and one line of text
- No fake testimonials, fake logos ("Trusted by…"), fake user counts or made-up stats
- No default shadcn/Tailwind template look. Pick one plain, readable font (e.g. Inter or system font), a simple colour palette (near-black text, white background, one accent colour, plus green/amber/red only for results) and consistent spacing.
- No animations except small, useful ones (a loading state while scanning)

**Words (all text on the site, reports and emails)**
- Write like a real developer talking to another builder: short, direct, specific
- Never use these words or phrases: "unlock the power", "elevate", "seamless", "supercharge", "revolutionize", "game-changer", "cutting-edge", "harness", "empower", "dive into", "in today's digital landscape", "look no further", "robust", "leverage", "effortlessly", "next-level", "delve"
- No em dashes (—). Use full stops, commas or colons instead.
- No "Not just X, it's Y" sentences, no lists of three adjectives, no rhetorical questions stacked together
- Headlines say exactly what happens, like the home page headline above, never something vague like "Elevate your app's potential"
- Fix tips in reports must be concrete steps, not general advice

**Code**
- Comments explain why, briefly. No comments that just repeat what the code does, and no "This function elegantly…" style comments.
- No placeholder text like "Lorem ipsum" or "Your amazing product" left in the UI

## Build phases

**Phase 1 – Scanner core (no login, no payments)**
Set up the Next.js project, the scan API with every safety rule, all the checks, scoring, Supabase `scans` + `rate_limits`, the home page and the full report page (everything visible for now). Write unit tests for the checks and for SSRF blocking, using saved HTML samples. Explain how to run it locally.

**Phase 2 – Accounts + free/paid view**
Supabase Auth with magic link, `profiles`, the dashboard, linking scans to users, the free vs unlocked report view, the "Fix this for me" WhatsApp buttons, and the "Copy fix prompt" button.

**Phase 3 – Payments (Paystack)**
A one-off payment to unlock one report (amount from env, e.g. `REPORT_PRICE_KOBO`). Use Paystack's popup or a hosted checkout. A webhook at `/api/paystack/webhook` **must verify the `x-paystack-signature` HMAC** and only then mark the payment successful and set `is_unlocked = true`. Never unlock based on the browser redirect alone. Then add Pro/Agency subscriptions with Paystack Plans.

**Phase 4 – Monitoring + growth**
A weekly rescan for Pro users using a Netlify Scheduled Function. Email alerts when a score drops or a new secret appears, through a free email option (ask me which I want to use). A "Passed by Verisite" badge (an SVG at `/badge/[scanId].svg` that links to the report) for sites graded B or higher. Simple admin stats for me: scans per day, unlocks and "Fix this for me" WhatsApp clicks.

**Phase 5 – Deploy**
Netlify deploy settings, env vars checklist, a Supabase production checklist (RLS on, service key server-only), a custom subdomain on my domain, and basic SEO for my own site (title, meta, OG image, sitemap). Make sure my own app passes my own scanner with a grade of A.

## Rules for you, Claude Code
- Explain what you're about to do in 2–3 lines before each phase, then build it.
- Keep the code simple and well-commented. I'm a vibe coder, so name things clearly.
- After each phase, run the tests and the build, fix any errors, and then give me a short checklist: what to test in the browser, which env vars to add, and anything I must click in Supabase/Paystack/Netlify.
- Don't add paid services or extra libraries without asking me.
- Only work on the phase I ask for. Never start the next phase until I say so.
- At the end of each phase, update the Progress tracker at the top of this file.
- If you start a new chat with me, check the Progress tracker first and tell me which phase we're on.
