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

export function parseSingleClause(rawText, languageMode) {
  const text = rawText.trim();
  const lower = text.toLowerCase();
  const now = new Date();
  const recordedAt = now.toISOString();

  let eventDate = toISODate(now);
  if (/\b(tomorrow|tmrw|repu)\b/i.test(lower) || /రేపు/.test(text)) {
    eventDate = toISODate(addDays(now, 1));
  } else if (/\b(yesterday|ninna)\b/i.test(lower) || /నిన్న/.test(text)) {
    eventDate = toISODate(addDays(now, -1));
  }

  let eventTime = '';
  const explicitTimeMatch = text.match(/\b(\d{1,2}(?::\d{2})?\s*(?:am|pm))\b/i);
  const tenglishTimeMatch = text.match(/\b(\d{1,2})\s*(?:ki|gantalaku)\b/i);
  if (explicitTimeMatch) {
    eventTime = explicitTimeMatch[1].toUpperCase();
  } else if (tenglishTimeMatch) {
    eventTime = `${tenglishTimeMatch[1]}:00`;
  } else if (/\b(morning|udayam)\b/i.test(lower) || /ఉదయం/.test(text)) {
    eventTime = 'Morning';
  } else if (/\b(afternoon|madhyahnam)\b/i.test(lower) || /మధ్యాహ్నం/.test(text)) {
    eventTime = 'Afternoon';
  } else if (/\b(evening|sayantram)\b/i.test(lower) || /సాయంత్రం/.test(text)) {
    eventTime = 'Evening';
  } else if (/\b(night|ratri)\b/i.test(lower) || /రాత్రి/.test(text)) {
    eventTime = 'Night';
  }

  let amount = null;
  const currencyMatch =
    text.match(/(?:₹|rs\.?|rupees?|inr|\$)\s*(\d+(?:[.,]\d+)?)/i) ||
    text.match(/(\d+(?:[.,]\d+)?)\s*(?:₹|rs\.?|rupees?|inr|rupai|రూపాయలు)/i);
  if (currencyMatch) {
    amount = parseFloat(currencyMatch[1].replace(',', ''));
  }

  let category = 'General Notes';
  let mealType = '';

  const isFood =
    /\b(breakfast|lunch|dinner|snack|snacks|ate|had|eat|eating|idli|idlis|vada|vadas|dosa|biryani|rice|coffee|tea|tiffin|bhojanam|tinnanu|thinnanu)\b/i.test(
      lower
    ) || /టిఫిన్|భోజనం|ఇడ్లీ|వడ|తిన్నాను/.test(text);

  const isExpense =
    amount !== null ||
    /\b(spent|spend|paid|pay|bought|buy|purchase|purchased|cost|price|groceries|bill|kharchu|karchu|dabbulu|konna)\b/i.test(
      lower
    ) ||
    /ఖర్చు|కొన్నాను|డబ్బులు/.test(text);

  const isTask =
    /\b(need to|have to|must|should|remind|reminder|todo|to-do|appointment|meeting|call|pay my|submit|repu|cheyyali|velali|undi)\b/i.test(
      lower
    ) || /చేయాలి|వెళ్ళాలి|అపాయింట్మెంట్/.test(text);

  const isIdea =
    /\b(idea|startup|concept|brainstorm|invent|app idea|project idea|thought of|alochana)\b/i.test(
      lower
    ) || /ఆలోచన/.test(text);

  const isActivity =
    /\b(walk|walked|run|ran|gym|workout|exercise|yoga|studied|study|read|drove|cleaned|cooked|meditated|nadichanu)\b/i.test(
      lower
    );

  if (isIdea) {
    category = 'Personal Ideas';
  } else if (
    isTask &&
    (eventDate !== toISODate(now) ||
      /\b(need to|remind|appointment|have to|must|cheyyali|undi)\b/i.test(lower))
  ) {
    category = 'Tasks & Reminders';
  } else if (isExpense && /\b(spent|spend|bought|buy|paid|kharchu|karchu|konna)\b/i.test(lower)) {
    category = 'Expenses & Purchases';
  } else if (isFood) {
    category = 'Food & Meals';
    if (/\b(breakfast|tiffin|morning|udayam)\b/i.test(lower) || /ఉదయం|టిఫిన్/.test(text)) {
      mealType = 'Breakfast';
    } else if (/\b(lunch|afternoon|bhojanam|madhyahnam)\b/i.test(lower) || /మధ్యాహ్నం/.test(text)) {
      mealType = 'Lunch';
    } else if (/\b(dinner|night|ratri)\b/i.test(lower) || /రాత్రి/.test(text)) {
      mealType = 'Dinner';
    } else if (/\b(snack|snacks|coffee|tea|evening)\b/i.test(lower)) {
      mealType = 'Snacks';
    } else {
      const hr = now.getHours();
      mealType = hr < 11 ? 'Breakfast' : hr < 16 ? 'Lunch' : hr < 19 ? 'Snacks' : 'Dinner';
    }
    if (!eventTime) eventTime = mealType;
  } else if (isExpense) {
    category = 'Expenses & Purchases';
  } else if (isTask) {
    category = 'Tasks & Reminders';
  } else if (isActivity) {
    category = 'Daily Activities';
  }

  const description = text.charAt(0).toUpperCase() + text.slice(1);

  return {
    id: `mem_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    transcript: text,
    description,
    category,
    mealType,
    amount,
    eventDate,
    eventTime: eventTime || formatTimestamp(recordedAt),
    recordedAt,
    language: languageMode,
    completed: false
  };
}

// Splits a multi-clause call transcript into distinct structured memories
export function parseMemoriesFromSpeech(rawText, languageMode) {
  const cleaned = rawText.trim();
  if (!cleaned) return [];

  const clauses = cleaned
    .split(/(?:[.!?]+|\b(?:and then|and also|also|mariyu|tarvata)\b|,\s+(?=(?:i\s|tomorrow|repu|spent|bought|need|had|ate)))/i)
    .map((c) => c.replace(/^[,.\s]+|[,.\s]+$/g, ''))
    .filter((c) => c.length > 2);

  if (clauses.length === 0) {
    return [parseSingleClause(cleaned, languageMode)];
  }

  return clauses.map((clause) => parseSingleClause(clause, languageMode));
}
