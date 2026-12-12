# Deploying Verisite

Follow this top to bottom the first time. Every step is a click in a dashboard or a value to paste. Nothing here costs money.

The example domain below is `verisite.kashdigit.com`. Use whatever subdomain you pick.

**Hosting on your own Windows server instead of Netlify?** Use
[`deploy/windows-server/README.md`](deploy/windows-server/README.md) instead of sections 1-3
below (steps 4 onward — Supabase, Paystack, Resend, Cloudflare — are the same either way).

---

## 1. Put the code on GitHub

Netlify deploys from a Git repository.

1. Install Git for Windows (git-scm.com) if you haven't yet.
2. Create an empty **private** repository on GitHub called `verisite`.
3. In the project folder:
   ```powershell
   git init
   git add .
   git commit -m "Verisite phases 1 to 5"
   git branch -M main
   git remote add origin https://github.com/<you>/verisite.git
   git push -u origin main
   ```
4. Check `.env.local` is **not** on GitHub (it's in `.gitignore`). If it ever was pushed, rotate every key in it.

## 2. Create the Netlify site

1. Netlify > Add new site > Import an existing project > GitHub > pick `verisite`.
2. Leave the build settings as they are. `netlify.toml` already sets the build command, the output folder and Node 22.
3. Add the environment variables from section 3 **before** the first deploy (Site configuration > Environment variables).
4. Deploy. The site first appears at `https://<something>.netlify.app`.

## 3. Environment variables

Set these in Netlify (Site configuration > Environment variables). **Secret** means it must never start with `NEXT_PUBLIC_` and must never be pasted anywhere public.

| Variable | Value | Secret |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | `https://verisite.kashdigit.com` (no trailing slash) | no |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase > Project Settings > API > Project URL | no |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase > Project Settings > API > anon public key | no |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase > Project Settings > API > service_role key | **yes** |
| `NEXT_PUBLIC_CONTACT_EMAIL` | `webappdeveloper@kashdigit.com` | no |
| `NEXT_PUBLIC_WHATSAPP_NUMBER` | `2348139688707` | no |
| `PAYSTACK_SECRET_KEY` | Paystack > Settings > API Keys. `sk_test_...` first, `sk_live_...` when you go live | **yes** |
| `REPORT_PRICE_KOBO` | `500000` (5,000 naira) | no |
| `RESEND_API_KEY` | Resend > API Keys | **yes** |
| `ALERT_FROM_EMAIL` | `Verisite <alerts@kashdigit.com>` (domain verified in Resend) | no |
| `CRON_SECRET` | A random string, 16+ characters | **yes** |
| `MONITOR_BATCH` | `2` | no |
| `ADMIN_EMAILS` | `your-email@example.com` (owner: /admin, no limits, everything free) | no |
| `SCAN_OPT_OUT_DOMAINS` | Domains whose owners asked not to be scanned (comma-separated) | no |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Cloudflare Turnstile site key (section 8) | no |
| `TURNSTILE_SECRET_KEY` | Cloudflare Turnstile secret key | **yes** |
| `NEXT_PUBLIC_GOOGLE_LOGIN` | `on` once Google is set up in Supabase (section 5), otherwise leave empty | no |

Anything starting with `NEXT_PUBLIC_` is copied into the site at build time. After changing one, use Deploys > Trigger deploy > **Clear cache and deploy site**.

## 4. Custom subdomain

1. Netlify > Domain management > Add a domain > `verisite.kashdigit.com`.
2. Netlify shows a DNS record to add. At the company that manages `kashdigit.com`'s DNS, add:
   - Type `CNAME`, name `verisite`, value `<your-site>.netlify.app`
3. Wait for DNS (minutes to a few hours). Netlify then issues the HTTPS certificate on its own.
4. Set `NEXT_PUBLIC_SITE_URL` to the new address and redeploy (clear cache).

## 5. Supabase production checklist

1. **Migrations.** In SQL Editor, run in order: `0001` to `0009` from `supabase/migrations`. (`0005` gives the API roles access to the tables; newer Supabase projects don't do this on their own.)
2. **RLS is on everywhere.** Run this; every row must say `true`:
   ```sql
   select tablename, rowsecurity from pg_tables where schemaname = 'public' order by tablename;
   ```
   Expected tables: `monitors`, `payments`, `profiles`, `rate_limits`, `scans`, `usage_daily`, `whatsapp_clicks`.
3. **Service role key stays on the server.** It's only in Netlify's environment variables, never in a `NEXT_PUBLIC_` variable. After deploying, open your site, press Ctrl+U, then Ctrl+F for `service_role`: there must be no match. Better still, scan your own site with Verisite: the secrets check would catch it.
4. **Auth URLs.** Authentication > URL Configuration:
   - Site URL: `https://verisite.kashdigit.com`
   - Redirect URLs: `https://verisite.kashdigit.com/auth/callback` (keep `http://localhost:3000/auth/callback` for local testing)
5. **Email and password.** Authentication > Sign In / Providers > Email: on. Keep "Confirm email" on, so people must own the address they sign up with.
6. **Google.** In Google Cloud Console: APIs & Services > Credentials > Create credentials > OAuth client ID > Web application. Authorized redirect URI: `https://<your-project>.supabase.co/auth/v1/callback` (Supabase shows the exact one on its Google provider page). Paste the client ID and secret into Supabase > Authentication > Sign In / Providers > Google, and turn it on. Then set `NEXT_PUBLIC_GOOGLE_LOGIN=on`.
7. **Sign-up and reset emails.** Supabase's built-in email only sends a few messages an hour. For real users: Authentication > Emails > SMTP Settings, and use Resend's SMTP (host `smtp.resend.com`, port `465`, user `resend`, password = your Resend API key, sender on your verified domain). Free.
8. **Backups.** The free plan has no point-in-time restore. Every so often, Database > Backups, or export the tables you care about.

## 6. Paystack

1. Settings > API Keys & Webhooks > Webhook URL: `https://verisite.kashdigit.com/api/paystack/webhook`
2. Test mode first: unlock a report with Paystack's test card. The report should unlock within seconds of paying. If it doesn't, check Netlify > Logs > Functions for `[paystack]` lines.
3. Prices: a report is ₦5,000 (`REPORT_PRICE_KOBO`) and Pro is ₦15,000 for 30 days, one payment, no auto-renew (`PRO_PRICE_KOBO` in `src/lib/plans.ts`). Paystack's fee is added on top at checkout (`src/lib/paystack/fees.ts`), so you receive the full price. No Paystack plan is needed.
4. Going live: swap `PAYSTACK_SECRET_KEY` to `sk_live_...` and set the webhook URL in **live** mode too (test and live have separate settings).

## 7. Resend

1. Domains > Add domain > `kashdigit.com` (or a subdomain like `mail.kashdigit.com`). Add the DNS records it shows. Wait until it says Verified.
2. Create an API key with "Sending access" only.

## 8. Cloudflare

**Turnstile (bot check on sign-up, log in, password reset and scans).** Free, and usually invisible to people.
1. dash.cloudflare.com > Turnstile > Add widget. Hostnames: `verisite.kashdigit.com` and `localhost`. Widget mode: Managed.
2. Copy the site key into `NEXT_PUBLIC_TURNSTILE_SITE_KEY` and the secret key into `TURNSTILE_SECRET_KEY`. Redeploy (clear cache).
3. With both keys empty the check is skipped, which is how local testing works without an account.

**Cloudflare in front of the whole site (optional).** Adds Cloudflare's firewall and DDoS protection to every request.
1. The domain's DNS must be on Cloudflare (Add a site > `kashdigit.com`, then change the nameservers at your registrar).
2. DNS: `CNAME verisite -> <your-site>.netlify.app`, proxy on (orange cloud).
3. SSL/TLS > Overview: **Full (strict)**. Anything less breaks HTTPS or causes redirect loops.
4. Netlify still needs its own certificate: if it can't issue one through the proxy, turn the orange cloud off, let Netlify issue it, then turn it back on.
5. Security > Bots: Bot Fight Mode on. Security > WAF: a rate-limit rule on `/api/scan` (for example 20 requests a minute per IP) is a good second line behind the app's own limits.

## 9. After the first deploy

- [ ] Home page loads at your domain over HTTPS.
- [ ] Scan any public site, open the report, press "Fix this for me": WhatsApp opens with the message.
- [ ] Log in with the magic link, see your scan on the dashboard.
- [ ] Test-mode unlock works (section 6).
- [ ] `/admin` shows stats when logged in with an `ADMIN_EMAILS` address.
- [ ] Netlify > Logs > Functions > `weekly-rescan` runs every hour without errors.
- [ ] **Scan your own site with Verisite.** It should get A on both scores. (Checked locally on the production build: SEO 100, Security 100.)
- [ ] Google Search Console: add the domain, then submit `https://verisite.kashdigit.com/sitemap.xml`.

## What protects what

- Security headers (CSP, HSTS, X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy) are set for every page in `next.config.ts` via `src/lib/security-headers.ts`.
- The CSP allows inline scripts because Next.js needs them to start React. Scripts from any other site are still blocked.
- `/api/paystack/webhook` only acts on requests signed with your Paystack secret key.
- `/api/cron/rescan` only runs with `CRON_SECRET`.
- `/admin` shows a not-found page to everyone not in `ADMIN_EMAILS`.
