# GenZ TV News

News website for **GenZ TV News** (`https://www.genztvnews.co.ke`) built with React, Vite, Express (`server.ts`), and Supabase.

## Setup

```bash
cp .env.example .env
npm install
npm run dev
```

Runs at `http://localhost:3000`. Apply the SQL files in `supabase/migrations/` to a new Supabase project before first login.

## Environment Variables

| Variable | Purpose |
| --- | --- |
| `APP_URL` | Canonical site URL for sitemaps, `robots.txt`, and share previews |
| `SUPABASE_URL` / `SUPABASE_PUBLISHABLE_KEY` | Server Supabase access |
| `SUPABASE_SECRET_KEY` | Server-only admin writes, media uploads, and staff scripts (never expose as `VITE_`) |
| `VITE_SUPABASE_URL` / `VITE_SUPABASE_PUBLISHABLE_KEY` | Browser Supabase client |
| `RESEND_API_KEY` / `RESEND_FROM` | Staff password-reset email |

## Commands

| Command | Action |
| --- | --- |
| `npm run dev` | Start dev server and API |
| `npm run lint` | Typecheck (`tsc --noEmit`) |
| `npm run build` | Build client bundle and `dist/server.cjs` |
| `npm start` | Run production server |
| `npm run ensure-admin -- staff@example.com` | Grant `/admin` access to an existing Supabase Auth user |

## Publishing & Ads

- Staff sign in at `/admin` to publish articles (with inline links, images, and topics), manage categories/authors, and export posters/videos.
- Live SEO endpoints: `/robots.txt`, `/sitemap.xml`, `/sitemap-news.xml`, and `/ads.txt` (Google AdSense `ca-pub-4396753566838892`).

## Deploy

Deploy on Vercel with the same environment variables from `.env.example`, including `APP_URL=https://www.genztvnews.co.ke`.

### Redeploy `admin-auth` Supabase Edge Function

Run after changing `supabase/functions/admin-auth/index.ts`:

```bash
supabase login
supabase link --project-ref <YOUR_PROJECT_REF>
supabase functions deploy admin-auth
```
