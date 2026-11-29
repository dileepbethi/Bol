import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'memories.json');

app.use(express.json());

function ensureDataFile() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DATA_FILE)) {
    const today = new Date();
    const toISO = (d) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}`;
    const tomorrow = new Date(today);
    tomorrow.setDate(today.getDate() + 1);
    const nowIso = today.toISOString();

    const seed = [
      {
        id: 'seed_1',
        transcript: 'I had two idlis and two vadas for breakfast.',
        description: 'Had two idlis and two vadas for breakfast',
        category: 'Food & Meals',
        mealType: 'Breakfast',
        amount: null,
        eventDate: toISO(today),
        eventTime: 'Breakfast',
        recordedAt: nowIso,
        language: 'en-IN',
        completed: false
      },
      {
        id: 'seed_2',
        transcript: 'I spent 100 rupees on groceries.',
        description: 'Spent ₹100 on groceries',
        category: 'Expenses & Purchases',
        mealType: '',
        amount: 100,
        eventDate: toISO(today),
        eventTime: 'Morning',
        recordedAt: nowIso,
        language: 'en-IN',
        completed: false
      },
      {
        id: 'seed_3',
        transcript: 'Tomorrow I need to pay my electricity bill.',
        description: 'Pay electricity bill',
        category: 'Tasks & Reminders',
        mealType: '',
        amount: null,
        eventDate: toISO(tomorrow),
        eventTime: 'All day',
        recordedAt: nowIso,
        language: 'en-IN',
        completed: false
      },
      {
        id: 'seed_4',
        transcript: 'I have an idea for a new startup.',
        description: 'Idea for a new startup',
        category: 'Personal Ideas',
        mealType: '',
        amount: null,
        eventDate: toISO(today),
        eventTime: 'Afternoon',
        recordedAt: nowIso,
        language: 'en-IN',
        completed: false
      }
    ];
    fs.writeFileSync(DATA_FILE, JSON.stringify(seed, null, 2), 'utf8');
  }
}

function readMemories() {
  ensureDataFile();
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeMemories(list) {
  ensureDataFile();
  fs.writeFileSync(DATA_FILE, JSON.stringify(list, null, 2), 'utf8');
}

app.get('/api/health', (req, res) => {
  const hasExternalKey = Boolean(process.env.OPENAI_API_KEY || process.env.GEMINI_API_KEY);
  res.json({
    ok: true,
    aiMode: hasExternalKey ? 'external-llm' : 'local-parser (key not set)'
  });
});

app.get('/api/memories', (req, res) => {
  res.json({ memories: readMemories() });
});

app.post('/api/memories', (req, res) => {
  const items = Array.isArray(req.body?.items) ? req.body.items : [];
  if (items.length === 0) {
    return res.status(400).json({ error: 'No memory items provided' });
  }
  const current = readMemories();
  const updated = [...items, ...current];
  writeMemories(updated);
  res.status(201).json({ created: items });
});

app.patch('/api/memories/:id', (req, res) => {
  const { id } = req.params;
  const current = readMemories();
  let updatedItem = null;
  const next = current.map((item) => {
    if (item.id === id) {
      updatedItem = { ...item, ...req.body, id };
      return updatedItem;
    }
    return item;
  });
  if (!updatedItem) {
    return res.status(404).json({ error: 'Memory not found' });
  }
  writeMemories(next);
  res.json({ memory: updatedItem });
});

app.delete('/api/memories/:id', (req, res) => {
  const { id } = req.params;
  const current = readMemories();
  const next = current.filter((item) => item.id !== id);
  writeMemories(next);
  res.json({ deleted: id });
});

app.delete('/api/memories', (req, res) => {
  writeMemories([]);
  res.json({ cleared: true });
});

const distDir = path.join(__dirname, 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, '0.0.0.0', () => {
  ensureDataFile();
  console.log(`Bol running on http://localhost:${PORT}`);
});
