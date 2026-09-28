# GenZ TV News

Independent news site for GenZ TV News (`https://www.genztvnews.co.ke`). The public site is a React app. Articles, staff login, media uploads, sitemaps, and share previews are served by an Express API backed by Supabase.

## Stack

- React 19 and Vite
- Express (`server.ts` in development and production)
- Supabase (articles, auth, storage)
- Deployed on Vercel

## Setup

1. Copy the environment file and fill in your own keys:

   ```bash
   cp .env.example .env
   ```

2. Install dependencies and start the dev server:

   ```bash
   npm install
   npm run dev
   ```

   The site listens on [http://localhost:3000](http://localhost:3000).

`VITE_*` values are public and used in the browser. `SUPABASE_SERVICE_ROLE_KEY` stays on the server. Do not put the service role key in a `VITE_` variable.

| Variable | Used for |
| --- | --- |
| `APP_URL` | Canonical site URL for sitemaps and share links |
| `SUPABASE_URL` / `SUPABASE_ANON_KEY` | Server access to Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | Admin writes, media, and staff scripts |
| `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` | Browser client |
| `RESEND_API_KEY` / `RESEND_FROM` | Staff password-reset email |

Apply the SQL in `supabase/migrations` to a new Supabase project before the first login.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Local site and API |
| `npm run lint` | Typecheck (`tsc --noEmit`) |
| `npm run build` | Production client bundle and `dist/server.cjs` |
| `npm start` | Run the production server |
| `npm run seed` | Insert sample articles (needs the service role key) |
| `npm run clear-seed` | Remove those sample articles |
| `npm run ensure-admin -- staff@example.com` | Grant Publishing Studio access to an existing Supabase Auth user |

Create the staff user in Supabase Authentication before `ensure-admin`. The script does not set a password.

## Publishing Studio

Staff sign in at `/admin`. From the studio they can publish stories, build article posters, and export a video with the GenZ TV overlay (logo, site name, and heading). Overlay text uses the bundled Archivo Black font so it looks the same on every device. Video export stays in the browser and is not saved to the database.

## Deploy

Vercel runs the Vite build and the API routes in `api/`. Set the same variables from `.env.example` in the Vercel project, including `APP_URL=https://www.genztvnews.co.ke`, so sitemaps and `robots.txt` use the public domain.
