# Bol: Verified Fix Guide (₹0 plan)

Repo checked: github.com/dileepbethi/Bol, commit ca1e194. Everything below was run or read by me, not copied.
Tags: [Certain] I ran it or read the exact code. [Likely] strong inference. [Not checked] I could not test it here.

## 0. What is in this package
Ready-to-copy files (all build, `npm ci` works, 11 parser tests pass, server limits tested):
`src/App.jsx`, `src/components/CallModal.jsx`, `src/components/AuthModal.jsx`, `src/utils/parser.js`, `server.js`, `Dockerfile`, `package.json`, `package-lock.json`, `tailwind.config.js`, `README.md`, `supabase/schema.sql`, `tests/parser.test.js`. `bol-fixes.patch` shows every line changed.
Copy them over your repo, then: `npm ci && npm run build && npm test`.

## 1. Corrections to the earlier audit you pasted
1. "npm audit shows 0 vulnerabilities" is wrong today [Certain]. I got 2 (esbuild and vite, 1 moderate, 1 high). The advisory is about the Vite dev server, not your built app, so it does not affect the live link [Likely]. Free fix: do not expose `npm run dev` to the internet. The only automatic fix is Vite 8 (breaking), so skip it for now.
2. The audit says `parser.fixed.js` and a regenerated lock file were "attached". They were not in what you pasted. I rebuilt both myself (in this package).
3. Render and Supabase free-tier limits in section 6 of that audit come from documentation summaries. I could not check them [Not checked]. Open both pricing pages once before the final submission.
4. Event name: your README says "Build for Bharat", the audit says "India Runs on Voice". Your own earlier prompts used both. Confirm the real name from the Scaler email and use one everywhere. I used "India Runs on Voice" in README; change it if wrong.

## 2. Priority A status
| ID | Problem | Verified | In package? |
|---|---|---|---|
| A1 | No SQL/RLS in repo | [Certain] no SQL file existed | `supabase/schema.sql` added. YOU must run it (step 3.1) |
| A2 | Render loses notes | [Likely] (docs) | `STORAGE_MODE=browser` switch in server.js. YOU set the env var (step 3.2) |
| A3 | "Saved" shown when save failed | [Certain] code | Fixed |
| A4 | Edit never reaches Supabase | [Likely] code-read (updater runs later, so the value is still null at the check) | Fixed: update is built from current state, not from inside the updater |
| A5 | Empty Bin / guest copy bring notes back | [Certain] code | Fixed with one `storageMode` ('cloud', 'server', 'browser') |
| A6 | `npm ci` fails, lock out of sync | [Certain] I ran it: "Missing @supabase/supabase-js from lock file" | Fixed, Dockerfile now uses `npm ci` |
| A7 | Parser bugs | [Certain] I ran 14 sentences, all 7 reported bugs reproduced | Fixed, tests added |
| A8 | Call mode loop + fake bars | [Certain] code | Fixed: stops after 3 errors, backoff, bars move only on real speech |
| A9 | README wrong | [Certain] | Rewritten (fill the AI line) |

A7 detail (today = Sat 5 Dec 2026): "I walked for 2 hours 30 minutes" was ₹30 expense, now Daily Activity. "Repu morning 8 ki doctor appointment undi" was ₹8, now Task, tomorrow, 8:00 Morning. "Meeting at 8 a.m. tomorrow" was two broken cards, now one Task, 8 AM. "I have a meeting on Friday" was today, now 11 Dec. పార్టీ / కూర్చున్నాము were Food, now not. "I had two idlis" no longer gets a fake Breakfast/time.
Limits that remain [Certain]: keyword matching only; Telugu number words stop near 100; unusual phrasing becomes a flagged General Note (this is the honest design).

New thing I found: if a signed-in user's Supabase read fails (for example the table was never created), the app silently falls back to server/browser storage. Test step 3.1 below catches this.

## 3. Things only you can do
3.1 Supabase: SQL Editor, paste `supabase/schema.sql`, Run. If you already created a `memories` table by hand, `create table if not exists` skips it, so compare columns and the primary key `(user_id, id)`. Then Table Editor: memories must show RLS enabled. Test with two accounts: each sees only its own notes. Signed out, a select must return nothing.
3.2 Render: Environment tab, add `STORAGE_MODE=browser`, redeploy. Add the two `VITE_SUPABASE_*` vars (Vite reads them at build time, so redeploy after adding).
3.3 README: fill the AI assistance line honestly, confirm event name.
3.4 Docker: not tested here (no Docker in my environment) [Not checked]. Run `docker compose up --build` on your laptop and a friend's.

## 4. Priority B and C: what is still open
Counts I verified: `backdrop-blur-xs` 4 uses (fixed to `-sm`), `text-xs` 48, `text-[11px]` 17, no `darkMode` in tailwind config (fixed to 'class', and first-visit theme now follows the phone).
Not yet done by me (design pass, do in this order):
1. B1 sidebar remount: turn `SidebarContent` into a plain function call (`renderSidebar()`) so typing does not rebuild it.
2. B4/B5 text size and tap targets: nothing under 14px for information, 44px buttons, Edit + "⋯" menu.
3. B6 contrast and B16/B18 look: use the paper-diary palette and self-hosted Noto Sans + Noto Sans Telugu from the earlier audit section 5 (all contrast values there are calculated; I did not re-check them).
4. B7 dialogs: role="dialog", aria-modal, Escape, htmlFor labels, autoComplete on login.
5. B8 Call button label on phones, B10 store time as 24h HH:MM + period, B11 "Looks right" button, B13 bigger call transcript, B14 "This month" total.
6. B9: either rename "Collaborate & Share" to "Tag people" or use `navigator.share`.
7. C2 import device notes after first sign-in, C3 JSON export, C4 forgot password, C5 privacy page, C6 keep Supabase awake (open dashboard weekly).
I did not verify B7, B9 to B15 and B17 in code; treat them as the earlier audit's claims until you see them.

## 5. Test checklist (shortened)
1. `npm ci && npm run build && npm test` all pass.
2. Say: "I walked for 2 hours 30 minutes" (no expense), "Meeting on Friday at 8 a.m." (next Friday, 8 AM), "I had two idlis" (Food, no fake time).
3. Add note, edit, refresh: edit persists in browser, server and signed-in modes.
4. Delete, Bin, Empty Bin, refresh: nothing returns, in all three modes.
5. Two accounts see only their own notes; signed-out query returns empty.
6. Call mode: turn Wi-Fi off, you must see an error within seconds, not endless "Listening".
7. Live link: add notes, wait 20 minutes, reload: notes still there.
8. Phone: dark mode on/off, thumb-tap every icon, type in the label box.
9. Run the same 20 Tenglish sentences in en-IN and te-IN, count correct ones, keep the better setting, put the count on the deck.
