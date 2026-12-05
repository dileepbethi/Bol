# Bol: Don't type it. Just say it. Bol remembers it.

Voice-first personal memory app for **India Runs on Voice (Scaler × Wispr Flow)**, theme: Everyday access for all.
Team: B. Dileep Kumar, B. Deepika, CH. Chakridar Reddy.
Live demo: https://bol-lky4.onrender.com

## Run it (no keys needed)

```bash
git clone https://github.com/dileepbethi/Bol.git
cd Bol
docker compose up --build
```

Open http://localhost:3000 in Chrome or Edge. If port 3000 is busy, change `3000:3000` to `3001:3000` in `docker-compose.yml`.

Without Docker: `npm install && npm run build && npm start`. Tests: `npm test`.

## What it does

Speak or type. Bol splits one message into cards: Food, Expenses, Tasks, Ideas, Activities, Notes.
The event date/time is kept separate from when you recorded it. Uncertain items show "Check category".

## Where your data goes

- Speech recognition uses your browser's Web Speech API. In Chrome and Edge the audio is processed by the browser vendor's servers.
- Sorting into categories runs in your browser with a keyword parser. No AI model, no keys.
- Docker: notes are stored on the machine running Docker, one file per browser (`/app/data/memories-<browser id>.json`).
- Live demo: notes stay in your browser unless you sign in (Supabase). Signed-in notes are protected by row level security (`supabase/schema.sql`).

## Optional: cloud login (Supabase, free tier)

1. Create a Supabase project, run `supabase/schema.sql` in the SQL Editor.
2. Copy `.env.example` to `.env` and fill `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
3. For a public host with a temporary disk (for example Render free), set `STORAGE_MODE=browser`.

## Known limits

Voice works in Chrome/Edge only. Telugu and Tenglish accuracy varies. The wake word is not built.
No sync across devices unless you sign in. Categories come from keyword matching, so unusual phrasing becomes a flagged General Note.

## AI assistance

[FILL: tools used and for what]
