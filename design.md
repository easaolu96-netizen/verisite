# Verisite: UI/UX Redesign Brief (Figma first, then apply to the existing app)

Read this file together with `prompt.md`. `prompt.md` describes the product. **The app is already built and working.** Only the UI/UX is left. This file describes how to design the UI in Figma with the Figma MCP, then apply that design to the existing code without breaking anything.

Before designing, look through the existing pages and components in this project so the Figma screens match what the app really does (same pages, same data, same buttons). If the app has a page or feature that isn't listed below, design it too.

All the "No AI patterns (strict)" rules in `prompt.md` apply to the design too.

## Step 0: Check the connection
- Confirm the Figma MCP is connected (`whoami`). If it isn't, stop and tell me.
- Use the Figma skills that come with the MCP (`figma-use`, `figma-generate-design`, `figma-generate-library`) and follow them.

## Step 1: Create the file
- Create a new Figma design file called **Verisite – UI**.
- Pages in this order: `Foundations`, `Components`, `Mobile screens`, `Desktop screens`, `States`.
- Paste the file link into `prompt.md` under "Owner details" as `Figma file: <link>`.

## Step 2: Foundations (Figma variables, so they map straight to Tailwind)
Create these as **Figma variables**, not loose colours. Use names that match the Tailwind tokens we'll use in code.

**Colours**
- `text/primary` #111111, `text/secondary` #555555, `text/muted` #8A8A8A
- `bg/page` #FFFFFF, `bg/subtle` #F6F6F4, `border/default` #E4E4E0
- `accent/default` #1F4FD8 (one accent only, used for main buttons and links), `accent/hover` #183FB0
- `status/pass` #15803D, `status/pass-bg` #E9F7EE
- `status/warn` #B45309, `status/warn-bg` #FDF3E6
- `status/fail` #B91C1C, `status/fail-bg` #FDECEC
- `whatsapp/default` #25D366, `whatsapp/hover` #1EBE5A, `whatsapp/text` #0B3D1F

**Type** (Inter, or system font if Inter isn't available)
- `display` 32/40 semibold (desktop 44/52)
- `h1` 24/32 semibold, `h2` 20/28 semibold, `h3` 16/24 semibold
- `body` 16/24 regular, `small` 14/20 regular, `mono` 13/20 (for URLs and masked keys)

**Spacing** 4, 8, 12, 16, 24, 32, 48, 64
**Radius** `sm` 6, `md` 10, `lg` 14. No pill-shaped everything.
**Shadow** one only: a subtle card shadow. Most things use a 1 px border instead.

## Step 3: Components (with variants, Auto Layout everywhere)
Every component uses Auto Layout, clear layer names (no "Frame 123"), and variants:

- **Button**: `primary` / `secondary` / `ghost`, sizes `md` / `lg`, states `default` / `hover` / `disabled` / `loading`
- **WhatsApp button** ("Fix this for me"): WhatsApp green with the WhatsApp icon, sizes `sm` (next to a check) / `lg` (top banner)
- **URL input**: with the "Scan free" button attached, states `default` / `focus` / `error` (with error text)
- **Score card**: label (SEO / Security), big number, grade letter, coloured bar; variants for grades A–F
- **Check row**: status icon + title + one-line explanation + expandable "How to fix" + small WhatsApp button; variants `pass` / `warn` / `fail` / `info` / `locked` (blurred title, lock icon)
- **Secret finding row**: masked key in mono (`sk-pro…a9f2`), severity tag
- **Tag**: `critical` / `warning` / `info` / `built-with`
- **Fix banner**: "Want this fixed? I'll do it for you." with the large WhatsApp button
- **Unlock box**: what you get + price + "Unlock full report" button
- **Navbar**: logo text "Verisite", links (Pricing, About), Login / Dashboard; mobile version with a menu button
- **Footer**: links, email webappdeveloper@kashdigit.com, small print
- **Scan history row** (dashboard): URL, date, two mini scores, "View" and "Rescan"
- **Pricing card**: plan name, price, 4–5 plain feature lines, button
- **Empty state**, **Error message**, **Toast** ("Link copied")

## Step 4: Screens
Design every screen at **mobile 390 px** first, then **desktop 1440 px**. Use the components and variables only (no one-off colours or detached components).

1. **Home**: headline "Paste your app link. See what Google and hackers can see.", short subline, URL input, a real-looking example report preview (use a made-up app like `my-bakery.lovable.app`, clearly an example), "What we check" as a simple two-column list (not icon cards), how it works in 3 plain steps, footer
2. **Scanning**: the URL being scanned, a simple progress list ticking through "Loading page, Checking SEO, Checking headers, Looking for exposed keys"
3. **Report: free view**: both score cards, "Built with: Lovable", top banner with the WhatsApp button, the 3 most serious problems open, the rest as locked rows, the unlock box, share button
4. **Report: unlocked view**: all checks grouped (SEO, Security, Exposed secrets), each fail/warn row expanded with fix steps and "Copy fix prompt", WhatsApp button on every fail, "Download PDF"
5. **Report: critical secret found**: a red alert at the top explaining that a secret key is exposed and what to do right now
6. **Login**: email field + "Send magic link", and the "Check your email" state
7. **Dashboard**: scan history list, plan, "New scan" button, empty state for new users
8. **Pricing**: Free, Full report (one-off), Pro monthly, Agency monthly. Prices as placeholders I can change.
9. **About**: what Verisite checks, what it never does (no logins, no attacks), opt-out contact
10. **Error states** (on the `States` page): invalid URL, site didn't load, rate limit reached, private/blocked address

## Step 5: Check your work
- Take a screenshot of each screen with the Figma MCP and check it against the "No AI patterns" rules in `prompt.md`. Fix anything that breaks them.
- Check text contrast is readable (body text at least 4.5:1).
- Check every frame uses Auto Layout and variables, so the code can copy spacing and colours exactly.

Then **stop** and send me: the Figma link, a list of screens, and anything you weren't sure about. Wait for my changes or approval before changing any code.

## Step 6: Apply the design to the existing app
**Only change how things look. Do not change the scanner logic, API routes, database, auth, payments or env vars.** If a design change needs a logic change, ask me first.

- Before you start, make a git commit (or a backup copy) of the current working app so we can go back if anything breaks.
- Restyle one screen at a time, in this order: shared components, Home, Report, Scanning, Dashboard, Login, Pricing, About, error states.
- For each screen, read the matching Figma frame with the Figma MCP (design context + screenshot) before changing its code.
- Put the Figma variables into the Tailwind config (`tailwind.config.ts` or the CSS `@theme`) using the same names, e.g. `text-text-primary`, `bg-status-fail-bg`. Never hard-code a hex colour in a component.
- Build each Figma component once as a React component in `components/ui/` with the same name and variants, and replace the old one-off styles with it. Delete old styles that are no longer used.
- After each screen, run the build and the existing tests, then do a real scan in the browser to make sure everything still works.
- Compare each finished screen with the Figma screenshot at 390 px and 1440 px and fix any differences.
- After each screen, tell me what changed and what to check, then wait for me before the next screen.
- If the design and `prompt.md` disagree, ask me.
