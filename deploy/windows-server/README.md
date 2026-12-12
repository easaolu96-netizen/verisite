# Running Verisite on your own Windows server (RDP)

This replaces Netlify with your own server. Nothing here costs money: Node.js, Git and Caddy
are all free and installed through winget (Windows' own package manager, same trusted source
used elsewhere in this project). Supabase, Resend, Cloudflare and Paystack stay exactly as
they are - only *where the website runs* changes.

**What this sets up:**
| Job | How |
|---|---|
| Runs the site | Node.js, as a Scheduled Task that starts at boot and restarts itself if it ever crashes |
| HTTPS certificate | Caddy, a small free web server that gets and renews it from Let's Encrypt on its own |
| Hourly cleanup + rescans | A Scheduled Task, replacing Netlify's scheduled function |

**Before you start, confirm on the server (not your own PC):**
1. You're signed in to the RDP session as an **Administrator** account.
2. **If ports 80/443 already belong to another Caddy** serving a different site on this same
   server (as is the case on this box - see "Sharing this server's existing Caddy" below),
   `install.ps1` detects that on its own and skips installing a second Caddy.
3. If your hosting company has its **own** firewall panel (separate from Windows), note that
   you'll need 80 and 443 open there too - likely already true if another site is already live.

## If winget isn't on this server

Some Windows Server images don't have `winget` at all (it normally comes bundled with the
Microsoft Store, which Server editions often lack). `install.ps1` detects this per-package and
tells you exactly what to do; for Node.js and Git specifically, this one-liner does it without
needing a browser:

```powershell
cd C:\Verisite\deploy\windows-server
& .\install-prereqs.ps1
```

It downloads Node.js straight from `nodejs.org` (checking its official SHA256 checksum before
installing) and Git straight from its official GitHub releases (the same place git-scm.com's
own download button points to), installs both silently, and tells you to open a new PowerShell
window afterward (so it picks up the updated PATH) and run `install.ps1` again.

## Sharing this server's existing Caddy

This server already runs Caddy for another site (`scout.promwrite.com`, via the Scheduled Task
"CityFood Caddy", config at `C:\Caddy\Caddyfile`). `install.ps1` detects that ports 80/443
already belong to a Caddy process and automatically skips installing a second one, opening
firewall rules again, and registering a `VerisiteCaddy` task - all of that is already done.

Instead, after `install.ps1` finishes, run the extra script it tells you to:

```powershell
cd C:\Verisite\deploy\windows-server
& .\add-verisite-site.ps1 -Domain verisite.kashdigit.com -CaddyfilePath C:\Caddy\Caddyfile
```

It only **appends** a new site block to that file - it never touches the existing
`scout.promwrite.com` block or the global settings above it. Before changing anything it:
backs up the file with a timestamp, checks the result is valid with `caddy validate`, and
only then reloads the running Caddy (`caddy reload`, which applies the change with no
downtime for the other site). If validation or the reload fails, it restores the backup
automatically rather than leaving a broken config live.

Running it again later is harmless: it checks whether Verisite's block is already in the
file and does nothing if so.

## 1. Get the code onto the server

Open PowerShell **as Administrator** on the server, then:

```powershell
git clone https://github.com/easaolu96-netizen/verisite.git C:\Verisite
```

(If Git isn't installed yet, `install.ps1` below installs it for you - run the clone again
after it finishes, or just let step 2 below handle everything in order.)

## 2. Add your `.env.local`

On the server, create `C:\Verisite\.env.local` with the same values as the one on your own PC
- copy each value over by hand. **Never paste secret values into chat, with Claude or anyone
else.** One line needs to change for the server:

```
NEXT_PUBLIC_SITE_URL=https://verisite.kashdigit.com
```

## 3. Run the installer

Still in an elevated PowerShell window:

```powershell
cd C:\Verisite\deploy\windows-server
& .\install.ps1 -Domain verisite.kashdigit.com
```

It installs Node.js, Git and Caddy (via winget), builds the site, opens the Windows Firewall
for ports 80/443, and sets up the three Scheduled Tasks (`VerisiteApp`, `VerisiteCaddy`,
`VerisiteCron`). It finishes by checking the app answers on `http://127.0.0.1:3000`.

### If winget has no Caddy package

`install.ps1` still sets up the app itself; you'd add HTTPS by hand:
1. Download Caddy yourself from **https://caddyserver.com/download** (the official site) -
   pick the Windows amd64 build, and verify that's really what you intend to run before
   opening it.
2. Put `caddy.exe` somewhere on PATH (e.g. `C:\Caddy\caddy.exe`, then add `C:\Caddy` to the
   System PATH).
3. Re-run `install.ps1` - it'll find `caddy` on PATH and register `VerisiteCaddy` for you.

## 4. Test before you cut over

**Don't touch DNS yet.** First prove the server itself works:

```powershell
Invoke-WebRequest http://127.0.0.1:3000/ -UseBasicParsing
```

Then check Caddy itself is routing the domain to the app correctly, **on the server**, before
DNS points there - this works whether Caddy is fresh or shared with another site:

```powershell
curl.exe -H "Host: verisite.kashdigit.com" http://127.0.0.1/
```

That should return the home page's HTML. If instead you get Caddy's own 404, the site block
isn't there yet (run `add-verisite-site.ps1` - see "Sharing this server's existing Caddy"), or
the domain in that block doesn't match exactly.

If this is a fresh Caddy install (not sharing one - see above), you can also open
`http://<the server's public IP>:80` in a browser from your own PC: Caddy's `:80` block there
answers "Verisite" so you know the port is reachable from outside, though it won't show the
real site yet (the certificate only covers your domain name, and Caddy only has it once DNS
points there).

Once Caddy has a domain name pointing at it, it gets a real certificate automatically - so
the full end-to-end test (real HTTPS, the real site) only works after DNS points here. That's
the next step.

## 5. Point the domain here (no downtime)

In Vercel DNS (where `kashdigit.com`'s records are):
1. Open the `verisite` record.
2. Change it from the Netlify CNAME to an **A record** pointing at the server's public IP.

Within a few minutes, Caddy sees real traffic for the domain, requests its Let's Encrypt
certificate automatically, and HTTPS starts working. Visit `https://verisite.kashdigit.com`
to confirm.

## 6. Turn off Netlify (stop using credits)

Once the server has served the site correctly for a while:
1. In Cloudflare Turnstile, make sure `verisite.kashdigit.com` is still an allowed hostname
   (it already is - Netlify's address isn't needed there any more).
2. In Supabase, **Authentication > URL Configuration**: the Site URL and redirect URLs stay
   the same domain, so nothing to change there.
3. In Paystack, the webhook URL is the same domain too - nothing to change.
4. In Netlify, you can now pause or delete the site (Project configuration > General > Delete
   project), or just stop pushing to it. Keeping the GitHub repo is enough; Netlify isn't
   needed to keep developing.

## Deploying a change later

Whenever new code should go live, on the server:

```powershell
cd C:\Verisite\deploy\windows-server
& .\update.ps1
```

This pulls the latest from GitHub, rebuilds, and restarts the app. There's no automatic
"deploy on every push" the way Netlify had, unless you set one up - ask if you'd like that
(it would need a small webhook listener on the server, or a scheduled `update.ps1` run).

## Checking on it

- App log: `C:\Verisite\logs\app.log`
- Caddy log: `C:\Caddy\logs\access.log`
- See the three tasks: `Get-ScheduledTask Verisite*`
- Restart the app without a code change: `Stop-ScheduledTask VerisiteApp; Start-ScheduledTask VerisiteApp`
- Run the hourly job by hand (to test it): `& .\cron-rescan.ps1`

## What's different from Netlify

- **No automatic deploy on push** - run `update.ps1` yourself (or ask about automating it).
- **One server, no failover** - if the machine reboots unexpectedly, the three Scheduled Tasks
  start everything again at boot on their own; if the machine loses power for good, the site
  is down until it's back. Netlify ran on infrastructure that doesn't have this limit.
- **Backups and security updates are yours** - Windows Update, and keeping Node/Caddy current,
  aren't handled by anyone else now.
