export const CATEGORIES = [
  'Food & Meals',
  'Expenses & Purchases',
  'Tasks & Reminders',
  'Personal Ideas',
  'Daily Activities',
  'General Notes'
];

export const MEAL_TYPES = ['Breakfast', 'Lunch', 'Dinner', 'Snacks'];

export const CATEGORY_DOT = {
  'Food & Meals': 'bg-amber-500',
  'Expenses & Purchases': 'bg-emerald-500',
  'Tasks & Reminders': 'bg-blue-500',
  'Personal Ideas': 'bg-violet-500',
  'Daily Activities': 'bg-rose-500',
  'General Notes': 'bg-zinc-400'
};

export function toISODate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDays(date, days) {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + days);
  return copy;
}

export function formatReadableDate(isoDate) {
  if (!isoDate) return '';
  const today = toISODate(new Date());
  const tomorrow = toISODate(addDays(new Date(), 1));
  const yesterday = toISODate(addDays(new Date(), -1));
  if (isoDate === today) return 'Today';
  if (isoDate === tomorrow) return 'Tomorrow';
  if (isoDate === yesterday) return 'Yesterday';
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric'
  });
}

export function formatTimestamp(isoString) {
  if (!isoString) return '';
  return new Date(isoString).toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit'
  });
}

export function playActivationBeep() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.08);
    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.14);
    osc.onended = () => {
      if (ctx.state !== 'closed') ctx.close().catch(() => {});
    };
  } catch {
    // Audio playback blocked by browser policy
  }
}

const rx = (latin, telugu = '') =>
  new RegExp(`\\b(?:${latin})\\b${telugu ? `|(?:${telugu})` : ''}`, 'i');

const FOOD_NOUN = rx(
  'idli|idly|idlis|idlies|vada|vadas|dosa|dosas|biryani|rice|curd|chapati|roti|pappu|sambar|curry|tiffin|breakfast|lunch|dinner|snack|snacks|coffee|tea|chai|annam|bhojanam|upma|poori|pulao|meals',
  'టిఫిన్|భోజనం|అన్నం|ఇడ్లీ|ఇడ్లి|దోస|వడ|పప్పు|కూర|పెరుగు|చాయ్|కాఫీ'
);
const EAT_VERB = rx('ate|eat|eating|tinnanu|thinnanu|tinna|thagenu|tagenu', 'తిన్నాను|తిన్నా|తాగాను|తాగా');
const MONEY_VERB = rx(
  'spent|spend|paid|bought|buy|purchased|kharchu|karchu|konnanu|konna|chellinchanu',
  'ఖర్చు|కొన్నాను|కొన్నా|చెల్లించా'
);
const OBLIGATION = rx(
  'need to|have to|must|should|remind me|reminder|todo|cheyali|cheyyali|kattali|velali|vellali|gurtu',
  'చేయాలి|కట్టాలి|వెళ్ళాలి|గుర్తు'
);
const EVENT_NOUN = rx('appointment|meeting|exam|interview', 'అపాయింట్మెంట్|మీటింగ్');
const IDEA = rx('idea|alochana|aalochana', 'ఆలోచన|ఐడియా');
const ACTIVITY = rx(
  'gym|walk|walked|walking|run|ran|yoga|workout|exercise|studied|read|cooked|cleaned|meditated|vellanu|nadichanu|chadivanu',
  'జిమ్|నడిచా|వాకింగ్|చదివా'
);
const PAST = /\b(ate|had|spent|paid|bought|went|tinnanu|konnanu|vellanu)\b/i;

const NUM_WORDS = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  twenty: 20, thirty: 30, forty: 40, fifty: 50, hundred: 100, thousand: 1000,
  okati: 1, rendu: 2, moodu: 3, nalugu: 4, aidu: 5, aaru: 6, edu: 7, enimidi: 8, tommidi: 9,
  padi: 10, iravai: 20, muppai: 30, nalabhai: 40, yabhai: 50, vanda: 100, veyyi: 1000
};

function wordsToNumber(phrase) {
  let total = 0;
  let cur = 0;
  for (const w of phrase.toLowerCase().split(/\s+/).filter(Boolean)) {
    const n = NUM_WORDS[w];
    if (n === 100) cur = (cur || 1) * 100;
    else if (n === 1000) { total += (cur || 1) * 1000; cur = 0; }
    else cur += n;
  }
  return total + cur;
}

function extractAmount(text) {
  const digits =
    text.match(/(?:₹|\brs\b|\binr\b|rupees?)\s*(\d[\d,]*(?:\.\d+)?)/i) ||
    text.match(/(\d[\d,]*(?:\.\d+)?)\s*(?:₹|rs\b|inr\b|rupees?|rupai|rupayalu|రూపాయలు|రూపాయ)/i);
  if (digits) return parseFloat(digits[1].replace(/,/g, ''));
  const words = Object.keys(NUM_WORDS).join('|');
  const w = text.match(new RegExp(`((?:\\b(?:${words})\\b\\s*)+)\\s*(?:rupees?|rs\\b|rupayalu|rupai)`, 'i'));
  return w ? wordsToNumber(w[1]) : null;
}

function dayOffset(lower, text) {
  if (/\b(tomorrow|tmrw|repu)\b/.test(lower) || /రేపు/.test(text)) return 1;
  if (/\b(yesterday|ninna)\b/.test(lower) || /నిన్న/.test(text)) return -1;
  return 0;
}

function extractTime(text, lower) {
  const period =
    /\b(morning|udayam)\b/.test(lower) || /ఉదయం/.test(text) ? 'Morning'
    : /\b(afternoon|madhyahnam)\b/.test(lower) || /మధ్యాహ్నం/.test(text) ? 'Afternoon'
    : /\b(evening|sayantram)\b/.test(lower) || /సాయంత్రం/.test(text) ? 'Evening'
    : /\b(night|ratri)\b/.test(lower) || /రాత్రి/.test(text) ? 'Night' : '';
  const ampm = text.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i);
  if (ampm) return `${ampm[1]}:${ampm[2] || '00'} ${ampm[3].toUpperCase()}`;
  const ki = text.match(/\b(\d{1,2})\s*(?:ki|gantalaku|gantalaki|o'?clock)\b/i);
  if (ki) return `${ki[1]}:00${period ? ' ' + period : ''}`;
  return period; // empty string means "not stated" - never the recording time
}

export function parseSingleClause(rawText, languageMode) {
  const text = rawText.trim();
  const lower = text.toLowerCase();
  const now = new Date();
  const recordedAt = now.toISOString();
  const offset = dayOffset(lower, text);
  const amount = extractAmount(text);

  const s = { idea: 0, task: 0, expense: 0, food: 0, activity: 0 };
  if (IDEA.test(text)) s.idea += 3;
  if (OBLIGATION.test(text)) s.task += 3;
  if (EVENT_NOUN.test(text) && offset >= 0) s.task += 2;
  if (offset > 0 && !PAST.test(lower)) s.task += 1;
  if (MONEY_VERB.test(text)) s.expense += 2;
  if (amount !== null) s.expense += 1;
  if (FOOD_NOUN.test(text)) s.food += 2;
  if (EAT_VERB.test(text)) s.food += 2;
  if (ACTIVITY.test(text)) s.activity += 2;

  const order = [['idea', 'Personal Ideas'], ['task', 'Tasks & Reminders'], ['expense', 'Expenses & Purchases'], ['food', 'Food & Meals'], ['activity', 'Daily Activities']];
  let best = null;
  for (const [key, label] of order) {
    if (s[key] > 0 && (!best || s[key] > best.score)) best = { label, score: s[key] };
  }
  const category = best ? best.label : 'General Notes';
  // Low evidence -> keep the entry but flag it, instead of forcing a random label
  const needsReview = !best || best.score < 2;

  let mealType = '';
  if (category === 'Food & Meals') {
    if (/\b(breakfast|tiffin)\b/i.test(lower) || /టిఫిన్/.test(text)) mealType = 'Breakfast';
    else if (/\b(lunch|madhyahnam)\b/i.test(lower) || /మధ్యాహ్నం/.test(text)) mealType = 'Lunch';
    else if (/\b(dinner|ratri)\b/i.test(lower) || /రాత్రి/.test(text)) mealType = 'Dinner';
    else if (/\b(snack|snacks|coffee|tea|chai)\b/i.test(lower)) mealType = 'Snacks';
    else {
      const hr = now.getHours();
      mealType = hr < 11 ? 'Breakfast' : hr < 16 ? 'Lunch' : hr < 19 ? 'Snacks' : 'Dinner';
    }
  }

  return {
    id: `mem_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    transcript: text,
    description: text.charAt(0).toUpperCase() + text.slice(1),
    category,
    mealType,
    amount,
    eventDate: toISODate(addDays(now, offset)),
    eventTime: extractTime(text, lower),
    recordedAt,
    language: languageMode,
    completed: false,
    needsReview
  };
}

// Splits a multi-clause transcript. Decimals and "Rs. 50" are protected from the sentence splitter.
export function parseMemoriesFromSpeech(rawText, languageMode) {
  const cleaned = rawText
    .trim()
    .replace(/\b(rs|inr)\.\s*/gi, '$1 ')
    .replace(/(\d)\.(\d)/g, '$1§$2');
  if (!cleaned) return [];
  const clauses = cleaned
    .split(/[.!?]+|\s+(?:and then|and also|mariyu|tarvata|taruvata)\s+|,\s+(?=(?:i|nenu|tomorrow|repu|spent|bought|need|had|ate)\s)/i)
    .map((c) => c.replace(/§/g, '.').replace(/^[,.\s]+|[,.\s]+$/g, ''))
    .filter((c) => c.length > 2);
  if (clauses.length === 0) return [parseSingleClause(rawText.trim(), languageMode)];
  return clauses.map((c) => parseSingleClause(c, languageMode));
}

// The recogniser returns several guesses; keep the one the parser understands best.
export function pickBestTranscript(alternatives) {
  let best = alternatives[0];
  let bestScore = -1;
  for (const alt of alternatives) {
    const score = parseMemoriesFromSpeech(alt, 'x').reduce(
      (n, m) => n + (m.needsReview ? 0 : 1) + (m.amount !== null ? 1 : 0),
      0
    );
    if (score > bestScore) { best = alt; bestScore = score; }
  }
  return best;
}
