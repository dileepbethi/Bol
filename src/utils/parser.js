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

const WORD_NUMBERS = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
  hundred: 100,
  thousand: 1000,
  oka: 1,
  rendu: 2,
  mudu: 3,
  nalugu: 4,
  aidu: 5,
  padi: 10,
  iravai: 20,
  muppai: 30,
  nalabhai: 40,
  yabhai: 50,
  vanda: 100,
  వంద: 100,
  వెయ్యి: 1000
};

function extractAmount(text) {
  const lower = text.toLowerCase();

  // Direct currency patterns: ₹100, Rs. 50, 100 rupees, 20075.75 పైసా
  const direct =
    text.match(/(?:₹|\$|(?<![a-z])(?:rs\.?|rupees?|inr)(?![a-z]))\s*(\d+(?:,\d+)*(?:\.\d+)?)/i) ||
    text.match(/(\d+(?:,\d+)*(?:\.\d+)?)\s*(?:₹|(?:rs\.?|rupees?|inr|rupai|bucks)(?![a-z])|రూపాయలు|పైసలు|పైసా)/i);
  if (direct) {
    return parseFloat(direct[1].replace(/,/g, ''));
  }

  // Spoken expense pattern: "100 rent ki iynaie" or "229.754 to rupees"
  const leadingNum = text.match(/\b(\d+(?:\.\d+)?)\s+(?:rent|petrol|auto|bus|cab|ticket|food|bill|recharge|groceries|kharchu|karchu)\b/i);
  if (leadingNum) {
    return parseFloat(leadingNum[1]);
  }

  // Word numbers before currency: "two hundred rupees", "వంద రూపాయలు"
  const wordMatch = lower.match(
    /\b(one|two|three|four|five|six|seven|eight|nine|ten|twenty|thirty|forty|fifty|hundred|oka|rendu|iravai|yabhai|vanda)\s*(?:(hundred|thousand)\s*)?(?:rupees?|rs\.?|rupai|bucks)\b/i
  );
  if (wordMatch) {
    const base = WORD_NUMBERS[wordMatch[1]] || 0;
    const mult = wordMatch[2] ? WORD_NUMBERS[wordMatch[2]] || 1 : 1;
    if (base > 0) return base * mult;
  }

  if (/వంద\s*రూపాయలు/.test(text)) return 100;
  if (/రెండు\s*వందల/.test(text)) return 200;
  if (/యాభై\s*రూపాయలు/.test(text)) return 50;

  return null;
}

const FOOD_RE =
  /\b(breakfast|lunch|dinner|supper|brunch|snack|snacks|idli|idlis|idly|vada|vadas|dosa|masala dosa|puri|poori|upma|poha|chapati|roti|paratha|biryani|rice|annam|dal|pappu|sambar|rasam|curry|koora|curd|perugu|paneer|chicken|mutton|fish|egg|eggs|omelette|bread|sandwich|burger|pizza|pasta|maggi|noodles|fruit|fruits|apple|banana|mango|milk|tea|chai|coffee|juice|tiffin|bhojanam|tinna|tinnanu|thinnanu|tintunna|thintunna|taganu|thaaganu)\b/i;
const teRe = (body) => new RegExp(`(?<![\\u0C00-\\u0C7F])(?:${body})(?![\\u0C4D])`);
const FOOD_TE_RE = teRe('టిఫిన్|భోజనం|అన్నం|కూర|పప్పు|ఇడ్లీ|దోస|వడ|ఉప్మా|చపాతీ|చికెన్|గుడ్డు|పాలు|టీ|కాఫీ|తిన్నాను|తింటున్నా|తాగాను');

const EXPENSE_RE =
  /\b(spent|spend|spending|paid|pay|paying|bought|buy|buying|purchase|purchased|cost|price|groceries|grocery|vegetables|veggies|fruits|recharge|petrol|diesel|fuel|auto|cab|uber|ola|rapido|bus|metro|train|ticket|rent|fee|fees|medicine|tablets|shopping|dress|clothes|swiggy|zomato|amazon|flipkart|kharchu|karchu|dabbulu|paisalu|konna|konnanu|kattanu|ichanu|iynaie|ayyayi)\b/i;
const EXPENSE_TE_RE = teRe('ఖర్చు|కొన్నాను|కొన్న|కట్టాను|డబ్బులు|పైసలు|పైసా|రూపాయలు|డ్రెస్');

const TASK_RE =
  /\b(need to|have to|got to|gotta|must|should|remind|reminder|remember|don't forget|dont forget|todo|to-do|task|submit|finish|complete|pay my|electricity bill|current bill|repu|cheyyali|cheyali|velali|vellali|matladali|kattali)\b/i;
const TASK_TE_RE = teRe('చేయాలి|వెళ్ళాలి|మాట్లాడాలి|కట్టాలి|గుర్తు చేయి');
const EVENT_RE = /\b(appointment|meeting)\b/i;
const EVENT_TE_RE = teRe('అపాయింట్మెంట్|మీటింగ్');
const PAST_RE = /\b(had|attended|was|were|went|yesterday|ninna|last)\b/i;
const FUTURE_INTENT_RE = /\b(plan to|planning to|going to|gonna|will|want to)\b/i;
const WEEKDAYS = [
  ['sunday', 'ఆదివారం'], ['monday', 'సోమవారం'], ['tuesday', 'మంగళవారం'], ['wednesday', 'బుధవారం'],
  ['thursday', 'గురువారం'], ['friday', 'శుక్రవారం'], ['saturday', 'శనివారం']
];

const IDEA_RE =
  /\b(idea|startup|concept|brainstorm|invent|app idea|project idea|business idea|thought of|what if|alochana)\b/i;
const IDEA_TE_RE = teRe('ఆలోచన');

const ACTIVITY_RE =
  /\b(walk|walked|walking|run|ran|running|jog|jogged|gym|workout|exercise|yoga|studied|study|studying|read|reading|coded|coding|worked|slept|sleep|woke up|bath|shower|drove|driving|travel|travelled|cleaned|cooked|cooking|meditated|visited|met|nadichanu|chadivanu|vellanu)\b/i;
const ACTIVITY_TE_RE = teRe('నడిచాను|చదివాను|వెళ్ళాను|వెళ్లాను|వంట');

export function parseSingleClause(rawText, languageMode) {
  const text = rawText.trim();
  const lower = text.toLowerCase();
  const now = new Date();
  const recordedAt = now.toISOString();

  let eventDate = toISODate(now);
  if (/\b(tomorrow|tmrw|repu|next day)\b/i.test(lower) || /రేపు/.test(text)) {
    eventDate = toISODate(addDays(now, 1));
  } else if (/\b(day after tomorrow|ellundi)\b/i.test(lower) || /ఎల్లుండి/.test(text)) {
    eventDate = toISODate(addDays(now, 2));
  } else if (/\b(yesterday|ninna)\b/i.test(lower) || /నిన్న/.test(text)) {
    eventDate = toISODate(addDays(now, -1));
  } else {
    const wd = WEEKDAYS.findIndex(([en, te]) => new RegExp(`\\b${en}\\b`, 'i').test(lower) || text.includes(te));
    if (wd >= 0) {
      let diff = (wd - now.getDay() + 7) % 7;
      if (diff === 0) diff = 7; // same weekday name means next week
      eventDate = toISODate(addDays(now, diff));
    }
  }

  let period = '';
  if (/\b(morning|udayam|mrng)\b/i.test(lower) || /ఉదయం/.test(text)) period = 'Morning';
  else if (/\b(afternoon|madhyahnam)\b/i.test(lower) || /మధ్యాహ్నం/.test(text)) period = 'Afternoon';
  else if (/\b(evening|sayantram|evng)\b/i.test(lower) || /సాయంత్రం/.test(text)) period = 'Evening';
  else if (/\b(night|tonight|ratri)\b/i.test(lower) || /రాత్రి/.test(text)) period = 'Night';

  let clock = '';
  const explicitTimeMatch = text.match(/\b(\d{1,2}(?::\d{2})?\s*(?:am|pm))\b/i);
  const tenglishTimeMatch = text.match(/\b(\d{1,2})\s*(?:ki|gantalaku|o'clock)\b/i);
  const teluguTimeMatch = text.match(/(\d{1,2})\s*గంటల(?:కు|కి)/);
  if (explicitTimeMatch) clock = explicitTimeMatch[1].replace(/\s+/, ' ').toUpperCase();
  else if (tenglishTimeMatch) clock = `${tenglishTimeMatch[1]}:00`;
  else if (teluguTimeMatch) clock = `${teluguTimeMatch[1]}:00`;
  const eventTime = clock ? (period && !/AM|PM/.test(clock) ? `${clock} ${period}` : clock) : period;

  const amount = extractAmount(text);

  // Scoring-based classifier
  const scores = {
    'Food & Meals': 0,
    'Expenses & Purchases': 0,
    'Tasks & Reminders': 0,
    'Personal Ideas': 0,
    'Daily Activities': 0
  };

  if (FOOD_RE.test(lower) || FOOD_TE_RE.test(text)) scores['Food & Meals'] += 3;
  if (/\b(ate|eat|eating|drank|drink)\b/i.test(lower)) scores['Food & Meals'] += 1;

  if (amount !== null) scores['Expenses & Purchases'] += 3;
  if (EXPENSE_RE.test(lower) || EXPENSE_TE_RE.test(text)) scores['Expenses & Purchases'] += 3;

  if (TASK_RE.test(lower) || TASK_TE_RE.test(text)) scores['Tasks & Reminders'] += 4;
  const isPast = PAST_RE.test(lower) || eventDate < toISODate(now);
  if ((EVENT_RE.test(lower) || EVENT_TE_RE.test(text)) && !isPast) scores['Tasks & Reminders'] += 4;
  if (FUTURE_INTENT_RE.test(lower)) scores['Tasks & Reminders'] += 3;
  if (eventDate !== toISODate(now) && /\b(need|pay|bill|call|meet|kattali|cheyyali)\b/i.test(lower)) {
    scores['Tasks & Reminders'] += 2;
  }

  if (IDEA_RE.test(lower) || IDEA_TE_RE.test(text)) scores['Personal Ideas'] += 4;
  if (ACTIVITY_RE.test(lower) || ACTIVITY_TE_RE.test(text)) scores['Daily Activities'] += 3;

  let bestCategory = 'General Notes';
  let bestScore = 0;
  for (const [cat, sc] of Object.entries(scores)) {
    if (sc > bestScore) {
      bestScore = sc;
      bestCategory = cat;
    }
  }

  let mealType = '';
  if (bestCategory === 'Food & Meals') {
    if (/\b(breakfast|tiffin|morning|udayam|mrng)\b/i.test(lower) || /ఉదయం|టిఫిన్/.test(text)) {
      mealType = 'Breakfast';
    } else if (/\b(lunch|afternoon|bhojanam|madhyahnam)\b/i.test(lower) || /మధ్యాహ్నం|భోజనం/.test(text)) {
      mealType = 'Lunch';
    } else if (/\b(dinner|supper|night|ratri)\b/i.test(lower) || /రాత్రి/.test(text)) {
      mealType = 'Dinner';
    } else if (/\b(snack|snacks|coffee|tea|chai|juice|evening)\b/i.test(lower)) {
      mealType = 'Snacks';
    }
  }

  let priority = 'medium';
  if (
    /\b(urgent|asap|important|immediately|critical|must|deadline|doctor|hospital|electricity bill|current bill|exam|mukhyam|ventane)\b/i.test(
      lower
    ) ||
    /ముఖ్యం|వెంటనే|అత్యవసరం/.test(text)
  ) {
    priority = 'high';
  } else if (/\b(later|someday|whenever|maybe|optional|free time|tarvata)\b/i.test(lower)) {
    priority = 'low';
  }

  const sorted = Object.values(scores).sort((a, b) => b - a);
  const needsReview = bestScore < 3 || (sorted[1] > 0 && sorted[0] - sorted[1] <= 1);
  const description = text.charAt(0).toUpperCase() + text.slice(1);

  return {
    id: `mem_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    transcript: text,
    description,
    category: bestCategory,
    mealType,
    amount,
    eventDate,
    eventTime,
    recordedAt,
    language: languageMode,
    completed: false,
    priority,
    needsReview
  };
}

export function pickBestTranscript(alternatives) {
  if (!Array.isArray(alternatives) || alternatives.length === 0) return '';
  let best = alternatives[0];
  let bestScore = -1;
  for (const alt of alternatives) {
    const parsed = parseSingleClause(alt, 'en-IN');
    const sc =
      (parsed.category !== 'General Notes' ? 2 : 0) +
      (parsed.amount !== null ? 2 : 0) +
      (!parsed.needsReview ? 1 : 0);
    if (sc > bestScore) {
      bestScore = sc;
      best = alt;
    }
  }
  return best;
}

export function parseMemoriesFromSpeech(rawText, languageMode) {
  const cleaned = rawText.trim().replace(/\b(\d{1,2}(?::\d{2})?)\s*([ap])\.?\s?m\b\.?/gi, '$1 $2m');
  if (!cleaned) return [];

  // Protect decimals & Rs. abbreviations before splitting
  const protectedText = cleaned
    .replace(/\bRs\./gi, 'Rs__DOT__')
    .replace(/(\d)\.(\d)/g, '$1__DEC__$2');

  const clauses = protectedText
    .split(
      /(?:[.!?]+|,\s*(?:and\s+)?(?=(?:i\s|tomorrow|repu|yesterday|spent|bought|paid|need|had|ate|got|today|my|we|nen|nenu)\b)|\b(?:and then|and also|mariyu|tarvata)\b|\s+and\s+(?=(?:i\s|tomorrow|repu|spent|bought|paid|need|had|ate|nen|nenu)\b))/i
    )
    .map((c) =>
      c
        .replace(/Rs__DOT__/g, 'Rs.')
        .replace(/__DEC__/g, '.')
        .replace(/^[,.\s]+|[,.\s]+$/g, '')
    )
    .filter((c) => c.length > 2);

  if (clauses.length === 0) {
    return [parseSingleClause(cleaned, languageMode)];
  }

  return clauses.map((clause) => parseSingleClause(clause, languageMode));
}
