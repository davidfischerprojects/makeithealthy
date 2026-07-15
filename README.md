# MakeItHealthy

A personalized nutrition coaching web app. Tell it about yourself once, then give it a
dish, a photo of a recipe, or what's in your kitchen — it returns a healthy,
macro-optimized version tuned to your goals, with an honest verdict and a modular
per-change breakdown. It hands you the numbers for your own tracker; it is not a
tracking app.

## Stack

- **Next.js 14 (App Router) + TypeScript**, Tailwind CSS, Lucide icons
- **Supabase** — magic-link auth, profile, saved recipes, usage counters (RLS everywhere)
- **Anthropic Claude** — Haiku for light tasks, Sonnet for recipe reasoning and vision;
  prompt caching on the coach persona. All calls server-side only.
- **PWA** — installable to the phone home screen (no offline support by design)
- Deploys to **Vercel**

## Setup

### 1. Supabase (free tier)

1. Create a project at [supabase.com](https://supabase.com).
2. In the SQL editor, run the contents of `supabase/schema.sql`.
3. In **Authentication → URL Configuration**, set the Site URL to your deployed URL
   (and add `http://localhost:3000` to redirect URLs for local dev).
4. Grab from **Settings → API**: the project URL, the `anon` key, and the
   `service_role` key.

### 2. Anthropic

Create an API key at [console.anthropic.com](https://console.anthropic.com).
Set a monthly spend limit there as an external backstop (e.g. $20/month).

### 3. Environment variables

Copy `.env.example` to `.env.local` and fill in:

```
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...   # server-only, never exposed
ANTHROPIC_API_KEY=...           # server-only, never exposed
```

### 4. Run locally

```
npm install
npm run dev
```

### 5. Deploy

Connect the GitHub repo to Vercel and add the same four environment variables in the
Vercel project settings. Deploys happen on push.

## Cost controls

Both knobs live in **`src/lib/ai/config.ts`**:

- `PER_USER_DAILY_CAP` — generations per signed-in user per day (default **10**)
- `GLOBAL_DAILY_CALL_BUDGET` — total daily calls across all users, a call-count proxy
  for the ~$2/day budget (default **150**)

Model routing (`MODELS.light` / `heavy` / `vision`) is in the same file.

## Architecture notes

- **AI key safety**: the browser never talks to Anthropic. Everything goes through
  `/api/chat` and `/api/parse-photo`, gated by auth + usage caps
  (`src/app/api/_lib/handler.ts`).
- **Macros are AI estimates** and labeled as such throughout. The verification seam for
  a future USDA FoodData Central lookup is `src/lib/ai/nutrition.ts` — plug it in there
  without touching call sites.
- **BYOK-ready**: the AI client (`src/lib/ai/client.ts`) accepts an optional per-call
  API key, so bring-your-own-key can be added later without rework.
- **Chat is ephemeral** by design. Only the profile and explicitly saved recipes persist.
