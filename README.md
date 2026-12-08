# WISHÉ — Full-stack starter

A premium wishlist/social-shopping starter built with React, Vite, TypeScript, and Supabase.

## Included in this foundation
- Email/password signup and sign-in
- User profile records created by a database trigger
- Create public, followers-only, and private wishlists
- Add products with retailer URL, image, price, affiliate program, and approved tracked URL
- Discover public products, like, comment, and follow users
- Basic report submission
- Row Level Security (RLS) policies for core tables
- Supabase Edge Function starter for server-side affiliate redirects and click logging

## 1. Create the Supabase project
1. Have a parent/guardian help create and manage third-party accounts if the provider requires an adult account.
2. Create a project at https://supabase.com/dashboard.
3. Choose a strong database password and keep it private.
4. In Project Settings → API, copy the Project URL and the **publishable/anon key**.
5. Never put the service-role key in the frontend or share it in chat.

## 2. Create the database
1. In Supabase, open SQL Editor → New query.
2. Open `supabase/schema.sql` from this project.
3. Paste it into SQL Editor and run it.
4. In Authentication → Providers, enable Email.
5. For early testing, keep email confirmation enabled. Configure the email provider before inviting testers.

## 3. Run the website locally
Install Node.js (LTS), then in this project folder:

```bash
npm install
cp .env.example .env
```

On Windows PowerShell, use:

```powershell
Copy-Item .env.example .env
```

Edit `.env` with your Supabase Project URL and publishable anon key:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_PUBLISHABLE_ANON_KEY
```

Then run:

```bash
npm run dev
```

Vite prints a local address, usually `http://localhost:5173`.

## 4. Affiliate link behavior
- WISHÉ stores the original retailer product URL and the affiliate URL issued by a network.
- The app does **not** create affiliate accounts or mint links from Amazon, Awin, CJ, Rakuten, or impact.com yet.
- Only paste tracked URLs from programs that have approved the publisher account and the relevant retailer/advertiser.
- The Edge Function logs WISHÉ redirect clicks; network-verified clicks, orders, returns, and commissions must still be reconciled with that network's reporting tools.
- Do not call local clicks or estimated commissions confirmed sales or payouts.
- Keep a clear affiliate disclosure close to product links.

## 5. Deploy the redirect function (later)
Install and authenticate the Supabase CLI, link your project, then deploy:

```bash
supabase link --project-ref YOUR_PROJECT_REF
supabase functions deploy affiliate-redirect
```

Supabase Edge Functions provide `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in the server environment by default. Confirm your project settings and function logs before production use.

**Important:** The current React UI still points at `/functions/v1/affiliate-redirect` as a relative path. For hosted use, update the shop link to the full function URL:
`https://YOUR_PROJECT.supabase.co/functions/v1/affiliate-redirect?product=PRODUCT_UUID`
or build the URL from `VITE_SUPABASE_URL`.

## 6. Before inviting real users
This is a working foundation, not a finished production social network. The following need work and security review:
- Profile editing and privacy settings UI
- Block controls and enforcement across all feed/query paths
- Moderator/admin console for reports, appeals, and takedowns
- Comment editing/deletion UX and abuse prevention
- Rate limiting, spam controls, audit logs, and account recovery
- Image upload storage and content validation
- Affiliate-network API integrations and conversion reporting
- Automated tests, accessibility checks, privacy policy, terms, and age-appropriate safety review

The database RLS policies are a starting point and should be reviewed by an experienced developer before launch. Do not use this prototype to collect sensitive personal information.

## Design direction
Charcoal, warm ivory, champagne accents, editorial serif headlines, and responsive product cards.
