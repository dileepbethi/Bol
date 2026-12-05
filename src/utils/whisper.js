const GROQ_KEY_STORAGE = 'bol_groq_key_v1';

export function getGroqKey() {
  const envKey = (import.meta.env.VITE_GROQ_API_KEY || '').trim();
  if (envKey) return envKey;
  try {
    return (localStorage.getItem(GROQ_KEY_STORAGE) || '').trim();
  } catch {
    return '';
  }
}

export function setGroqKey(key) {
  try {
    const clean = (key || '').trim();
    if (clean) localStorage.setItem(GROQ_KEY_STORAGE, clean);
    else localStorage.removeItem(GROQ_KEY_STORAGE);
  } catch {
    // Ignore storage error
  }
}

export async function transcribeWithGroq(audioBlob, apiKey, languageMode) {
  const form = new FormData();
  const ext = audioBlob.type.includes('mp4') ? 'mp4' : 'webm';
  form.append('file', audioBlob, `recording.${ext}`);
  form.append('model', 'whisper-large-v3-turbo');
  // Guide Whisper for Telugu + English (Tenglish) code-switching
  if (languageMode === 'te-IN') {
    form.append('language', 'te');
  } else if (languageMode === 'te-en') {
    form.append(
      'prompt',
      'Telugu and English mixed Tenglish speech: idly, dosa, tinnanu, repu, kattali, rupees, groceries, current bill, appointment undi.'
    );
  } else {
    form.append('language', 'en');
  }

  const res = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`
    },
    body: form
  });

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody?.error?.message || `Whisper API error (${res.status})`);
  }

  const data = await res.json();
  return (data?.text || '').trim();
}
