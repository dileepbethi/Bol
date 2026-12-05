import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const FIELDS = [
  'title',
  'transcript',
  'description',
  'category',
  'mealType',
  'amount',
  'eventDate',
  'eventTime',
  'recordedAt',
  'language',
  'completed',
  'needsReview',
  'pinned',
  'archived',
  'trashed',
  'color',
  'collaborators',
  'priority'
];

const STORAGE_MODE = process.env.STORAGE_MODE || 'server';
const MAX_DESC = 2000;
const MAX_NOTES_PER_CLIENT = 1000;
const MAX_CLIENT_FILES = 2000;

app.use(express.json({ limit: '100kb' }));

// Public deployments with an ephemeral disk (e.g. Render free) set STORAGE_MODE=browser:
// the app then falls back to browser storage / Supabase and never touches the disk.
if (STORAGE_MODE === 'browser') {
  app.use('/api/memories', (req, res) => res.status(404).json({ error: 'Server storage is off here' }));
}

// One file per browser (x-client-id). This separates visitors; it is not authentication.
const fileFor = (req) => {
  const id = String(req.get('x-client-id') || 'anon').replace(/[^a-zA-Z0-9-]/g, '').slice(0, 64) || 'anon';
  return path.join(DATA_DIR, `memories-${id}.json`);
};
const read = (file) => {
  try {
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};
const write = (file, list) => {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(file, JSON.stringify(list, null, 2), 'utf8');
};
const clean = (obj) => {
  const out = Object.fromEntries(Object.entries(obj || {}).filter(([k]) => FIELDS.includes(k)));
  if (typeof out.description === 'string') out.description = out.description.slice(0, MAX_DESC);
  if (typeof out.transcript === 'string') out.transcript = out.transcript.slice(0, MAX_DESC);
  if (typeof out.title === 'string') out.title = out.title.slice(0, 200);
  if ('amount' in out && out.amount !== null && !Number.isFinite(Number(out.amount))) out.amount = null;
  return out;
};

app.get('/api/health', (req, res) => res.json({ ok: true, aiMode: 'local-parser (no external AI, no keys)' }));

app.get('/api/memories', (req, res) => res.json({ memories: read(fileFor(req)) }));

app.post('/api/memories', (req, res) => {
  const items = Array.isArray(req.body?.items) ? req.body.items : [];
  const valid = items
    .filter((it) => it && typeof it.description === 'string' && it.description.trim())
    .map((it) => ({
      id: String(it.id || `mem_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`),
      ...clean(it)
    }));
  if (valid.length === 0) return res.status(400).json({ error: 'No valid memory items provided' });
  const file = fileFor(req);
  const existing = read(file);
  if (!fs.existsSync(file)) {
    const files = fs.existsSync(DATA_DIR) ? fs.readdirSync(DATA_DIR).length : 0;
    if (files >= MAX_CLIENT_FILES) return res.status(503).json({ error: 'Storage is full' });
  }
  if (existing.length + valid.length > MAX_NOTES_PER_CLIENT) {
    return res.status(413).json({ error: 'Too many notes for this browser' });
  }
  write(file, [...valid, ...existing]);
  res.status(201).json({ created: valid });
});

app.patch('/api/memories/:id', (req, res) => {
  const file = fileFor(req);
  let updated = null;
  const next = read(file).map((m) =>
    m.id === req.params.id ? (updated = { ...m, ...clean(req.body), id: m.id }) : m
  );
  if (!updated) return res.status(404).json({ error: 'Memory not found' });
  write(file, next);
  res.json({ memory: updated });
});

app.delete('/api/memories/:id', (req, res) => {
  const file = fileFor(req);
  write(file, read(file).filter((m) => m.id !== req.params.id));
  res.json({ deleted: req.params.id });
});

app.delete('/api/memories', (req, res) => {
  write(fileFor(req), []);
  res.json({ cleared: true });
});

const distDir = path.join(__dirname, 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (req, res) => res.sendFile(path.join(distDir, 'index.html')));
}

app.listen(PORT, '0.0.0.0', () => console.log(`Bol running on http://localhost:${PORT}`));
