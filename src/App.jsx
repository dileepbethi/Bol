import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Mic,
  Square,
  Phone,
  Search,
  X,
  Sun,
  Moon,
  AlertCircle,
  SlidersHorizontal,
  Sparkles,
  ChevronRight
} from 'lucide-react';
import MemoryCard from './components/MemoryCard.jsx';
import CallModal from './components/CallModal.jsx';
import {
  CATEGORIES,
  MEAL_TYPES,
  CATEGORY_DOT,
  toISODate,
  addDays,
  formatReadableDate,
  playActivationBeep,
  parseMemoriesFromSpeech,
  pickBestTranscript
} from './utils/parser.js';

const THEME_KEY = 'Bol_theme_v1';

// Each browser gets its own private memory file on the server (needed for a shared live link).
const CLIENT_ID = (() => {
  try {
    let id = localStorage.getItem('bol_client_id');
    if (!id) {
      id = (crypto.randomUUID && crypto.randomUUID()) || `c${Date.now()}${Math.random().toString(36).slice(2)}`;
      localStorage.setItem('bol_client_id', id);
    }
    return id;
  } catch {
    return 'anon';
  }
})();
const api = (url, opts = {}) =>
  fetch(url, { ...opts, headers: { ...(opts.headers || {}), 'x-client-id': CLIENT_ID } });

const LANGUAGES = [
  { id: 'en-IN', label: 'EN', full: 'English', speechLang: 'en-IN' },
  { id: 'te-IN', label: 'తె', full: 'Telugu', speechLang: 'te-IN' },
  { id: 'te-en', label: 'EN+తె', full: 'Mixed', speechLang: 'te-IN' }
];

const SAMPLE_PHRASES = [
  'I had two idlis and two vadas for breakfast.',
  'I spent 100 rupees on groceries.',
  'Tomorrow I need to pay my electricity bill.',
  'I have an idea for a new startup.',
  'Repu morning 8 ki doctor appointment undi.'
];

export default function App() {
  const [darkMode, setDarkMode] = useState(() => {
    try {
      return localStorage.getItem(THEME_KEY) === 'dark';
    } catch {
      return false;
    }
  });

  const [memories, setMemories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [serverMode, setServerMode] = useState('local-parser');

  const [activeTab, setActiveTab] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [dateFilter, setDateFilter] = useState('all');
  const [customDate, setCustomDate] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const [selectedLanguage, setSelectedLanguage] = useState('en-IN');
  const [status, setStatus] = useState('Idle');
  const [liveTranscript, setLiveTranscript] = useState('');
  const [manualText, setManualText] = useState('');
  const [speechError, setSpeechError] = useState('');

  const [callModeOpen, setCallModeOpen] = useState(false);
  const [callMuted, setCallMuted] = useState(false);

  const [showExamples, setShowExamples] = useState(false);
  const [wakeWordExperimental, setWakeWordExperimental] = useState(false);
  const [editingMemory, setEditingMemory] = useState(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  const recognitionRef = useRef(null);
  const transcriptBufferRef = useRef('');
  const callModeRef = useRef(false);
  const callMutedRef = useRef(false);
  const committedRef = useRef('');

  const speechSupported =
    typeof window !== 'undefined' &&
    Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);

  useEffect(() => {
    async function loadInitial() {
      try {
        const [memRes, healthRes] = await Promise.all([
          api('/api/memories'),
          api('/api/health')
        ]);
        if (memRes.ok) {
          const data = await memRes.json();
          setMemories(Array.isArray(data.memories) ? data.memories : []);
        }
        if (healthRes.ok) {
          const info = await healthRes.json();
          setServerMode(info.aiMode || 'local-parser');
        }
      } catch {
        setSpeechError('Could not reach backend API. Check that the server is running.');
      } finally {
        setLoading(false);
      }
    }
    loadInitial();
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(THEME_KEY, darkMode ? 'dark' : 'light');
    } catch {
      // Ignore storage failure
    }
  }, [darkMode]);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // Ignore
        }
      }
    };
  }, []);

  async function processAndSaveText(text) {
    const cleaned = text.trim();
    if (!cleaned) {
      setStatus('Idle');
      return;
    }
    setStatus('Processing');
    const parsedItems = parseMemoriesFromSpeech(cleaned, selectedLanguage);

    try {
      const res = await api('/api/memories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: parsedItems })
      });
      if (res.ok) {
        const data = await res.json();
        setMemories((prev) => [...data.created, ...prev]);
      } else {
        setMemories((prev) => [...parsedItems, ...prev]);
      }
    } catch {
      setMemories((prev) => [...parsedItems, ...prev]);
    }

    setStatus('Saved');
    setLiveTranscript('');
    setTimeout(() => {
      setStatus((curr) => (curr === 'Saved' ? 'Idle' : curr));
    }, 2000);
  }

  function startSpeechSession(isCall, keepText = false) {
    setSpeechError('');
    if (!speechSupported) {
      setSpeechError(
        'Browser speech recognition is unavailable here. Use the text box below to test extraction.'
      );
      if (isCall) setCallModeOpen(false);
      return;
    }

    try {
      const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
      const recognition = new SpeechRec();
      const langObj = LANGUAGES.find((l) => l.id === selectedLanguage) || LANGUAGES[0];
      recognition.lang = langObj.speechLang;
      recognition.interimResults = true;
      recognition.continuous = isCall;
      recognition.maxAlternatives = 3;

      if (!keepText) {
        transcriptBufferRef.current = '';
        committedRef.current = '';
        setLiveTranscript('');
      }
      setStatus('Listening');
      playActivationBeep();

      recognition.onresult = (event) => {
        let interim = '';
        let finalStr = '';
        for (let i = 0; i < event.results.length; i++) {
          const piece = event.results[i].isFinal
            ? pickBestTranscript(Array.from(event.results[i], (a) => a.transcript))
            : event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            finalStr += piece + ' ';
          } else {
            interim += piece;
          }
        }
        const combined = ((committedRef.current ? committedRef.current + ' ' : '') + finalStr + interim).trim();
        transcriptBufferRef.current = combined;
        setLiveTranscript(combined);
      };

      recognition.onerror = (event) => {
        const errCode = event.error || 'unknown';
        if (errCode === 'not-allowed' || errCode === 'service-not-allowed') {
          setSpeechError(
            'Microphone access was denied. Enable permissions in your browser or type in the bar.'
          );
        } else if (errCode === 'no-speech' && !callModeRef.current) {
          setSpeechError('No speech detected. Tap record and try speaking again.');
        } else if (errCode !== 'aborted') {
          setSpeechError(`Speech error (${errCode}). You can also type directly in the bar.`);
        }
        if (!callModeRef.current) setStatus('Idle');
      };

      recognition.onend = () => {
        if (callModeRef.current) {
          // Chrome ends continuous sessions after silence; keep the call alive and keep the text.
          if (!callMutedRef.current) {
            committedRef.current = transcriptBufferRef.current;
            try { recognition.start(); } catch { /* already running */ }
          }
          return;
        }
        if (!callModeRef.current) {
          const finalCaptured = transcriptBufferRef.current.trim();
          if (finalCaptured) {
            processAndSaveText(finalCaptured);
          } else {
            setStatus((curr) => (curr === 'Listening' ? 'Idle' : curr));
          }
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setSpeechError('Unable to start microphone capture.');
      setStatus('Idle');
      setCallModeOpen(false);
    }
  }

  function handleRecordClick() {
    if (status === 'Listening' && recognitionRef.current) {
      callModeRef.current = false;
      recognitionRef.current.stop();
      return;
    }
    callModeRef.current = false;
    startSpeechSession(false);
  }

  function openCallMode() {
    callModeRef.current = true;
    callMutedRef.current = false;
    setCallMuted(false);
    setCallModeOpen(true);
    startSpeechSession(true);
  }

  function toggleCallMute() {
    if (!recognitionRef.current) return;
    if (callMuted) {
      callMutedRef.current = false;
      setCallMuted(false);
      committedRef.current = transcriptBufferRef.current;
      startSpeechSession(true, true);
    } else {
      callMutedRef.current = true;
      setCallMuted(true);
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore
      }
    }
  }

  function hangUpCallMode() {
    callModeRef.current = false;
    const captured = transcriptBufferRef.current.trim();
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore
      }
    }
    setCallModeOpen(false);
    setCallMuted(false);
    if (captured) {
      processAndSaveText(captured);
    } else {
      setStatus('Idle');
    }
  }

  function handleManualSubmit(e) {
    e.preventDefault();
    if (!manualText.trim()) return;
    setSpeechError('');
    processAndSaveText(manualText);
    setManualText('');
  }

  async function toggleTaskComplete(id) {
    const target = memories.find((m) => m.id === id);
    if (!target) return;
    const nextCompleted = !target.completed;
    setMemories((prev) =>
      prev.map((m) => (m.id === id ? { ...m, completed: nextCompleted } : m))
    );
    try {
      await api(`/api/memories/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ completed: nextCompleted })
      });
    } catch {
      // Keep optimistic state
    }
  }

  async function deleteMemory(id) {
    setMemories((prev) => prev.filter((m) => m.id !== id));
    try {
      await api(`/api/memories/${id}`, { method: 'DELETE' });
    } catch {
      // Ignore
    }
  }

  async function saveEditedMemory(e) {
    e.preventDefault();
    if (!editingMemory) return;
    setMemories((prev) =>
      prev.map((m) => (m.id === editingMemory.id ? { ...editingMemory } : m))
    );
    const payload = { ...editingMemory };
    setEditingMemory(null);
    try {
      await api(`/api/memories/${payload.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
    } catch {
      // Ignore
    }
  }

  async function clearAllMemories() {
    setMemories([]);
    setConfirmClearAll(false);
    try {
      await api('/api/memories', { method: 'DELETE' });
    } catch {
      // Ignore
    }
  }

  const todayStr = toISODate(new Date());
  const tomorrowStr = toISODate(addDays(new Date(), 1));

  const filteredMemories = useMemo(() => {
    return memories.filter((m) => {
      if (activeTab === 'meals' && m.category !== 'Food & Meals') return false;
      if (activeTab === 'expenses' && m.category !== 'Expenses & Purchases') return false;
      if (activeTab === 'tasks' && m.category !== 'Tasks & Reminders') return false;
      if (categoryFilter !== 'All' && m.category !== categoryFilter) return false;
      if (dateFilter === 'today' && m.eventDate !== todayStr) return false;
      if (dateFilter === 'tomorrow' && m.eventDate !== tomorrowStr) return false;
      if (dateFilter === 'custom' && customDate && m.eventDate !== customDate) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hay = `${m.description} ${m.transcript} ${m.category} ${m.mealType || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [memories, activeTab, categoryFilter, dateFilter, customDate, searchQuery, todayStr, tomorrowStr]);

  const counts = useMemo(() => {
    const todayCount = memories.filter((m) => m.eventDate === todayStr).length;
    const totalExpenses = memories
      .filter((m) => m.category === 'Expenses & Purchases' && typeof m.amount === 'number')
      .reduce((sum, m) => sum + m.amount, 0);
    const openTasks = memories.filter((m) => m.category === 'Tasks & Reminders' && !m.completed).length;
    const mealCount = memories.filter((m) => m.category === 'Food & Meals').length;
    return { todayCount, totalExpenses, openTasks, mealCount, all: memories.length };
  }, [memories, todayStr]);

  const timelineGroups = useMemo(() => {
    const groups = {};
    filteredMemories.forEach((m) => {
      const key = m.eventDate || 'Unspecified';
      if (!groups[key]) groups[key] = [];
      groups[key].push(m);
    });
    return Object.entries(groups).sort(([a], [b]) => b.localeCompare(a));
  }, [filteredMemories]);

  const todayFormatted = new Date().toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric'
  });

  const shellBg = darkMode ? 'bg-[#111113] text-[#F4F4F5]' : 'bg-[#FAF9F6] text-[#18181B]';
  const sidebarBg = darkMode ? 'bg-[#141416] border-[#27272A]' : 'bg-[#F4F2ED] border-[#E5E3DC]';
  const cardSurface = darkMode
    ? 'bg-[#18181B] border-[#27272A]'
    : 'bg-white border-[#E6E4DD]';
  const muted = darkMode ? 'text-zinc-400' : 'text-zinc-500';
  const divider = darkMode ? 'border-[#27272A]' : 'border-[#E6E4DD]';

  const navItems = [
    { id: 'all', label: 'All Memories', count: counts.all },
    { id: 'timeline', label: 'Daily Timeline', count: null },
    { id: 'meals', label: 'Food & Meals', count: counts.mealCount },
    { id: 'expenses', label: 'Expenses', count: `₹${counts.totalExpenses.toLocaleString()}` },
    { id: 'tasks', label: 'Tasks', count: counts.openTasks }
  ];

  return (
    <div className={`min-h-screen flex flex-col md:flex-row transition-colors duration-200 ${shellBg}`}>
      <aside className={`hidden md:flex md:w-64 md:flex-col md:shrink-0 border-r p-5 justify-between ${sidebarBg}`}>
        <div className="space-y-7">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-base font-bold tracking-tight">Bol</span>
              <p className={`text-[11px] mt-0.5 ${muted}`}>Voice Memory</p>
            </div>
            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              aria-label="Toggle theme"
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                darkMode ? 'hover:bg-zinc-800 text-zinc-400' : 'hover:bg-black/5 text-zinc-600'
              }`}
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>

          <nav className="space-y-1" aria-label="Views">
            {navItems.map((item) => {
              const active = activeTab === item.id && categoryFilter === 'All';
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setCategoryFilter('All');
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-[13px] font-medium transition-colors cursor-pointer ${
                    active
                      ? darkMode
                        ? 'bg-zinc-800 text-white'
                        : 'bg-white text-zinc-900 shadow-[0_1px_2px_rgba(0,0,0,0.05)]'
                      : `${muted} hover:text-current`
                  }`}
                >
                  <span>{item.label}</span>
                  {item.count !== null && (
                    <span className={`font-mono-custom text-[11px] ${muted}`}>{item.count}</span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="space-y-1.5">
            <p className={`px-3 text-[11px] font-semibold uppercase tracking-wider ${muted}`}>
              Categories
            </p>
            {CATEGORIES.map((cat) => {
              const selected = categoryFilter === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setActiveTab('all');
                    setCategoryFilter(selected ? 'All' : cat);
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-[13px] transition-colors cursor-pointer ${
                    selected
                      ? darkMode
                        ? 'bg-zinc-800 text-white font-medium'
                        : 'bg-white text-zinc-900 font-medium shadow-[0_1px_2px_rgba(0,0,0,0.04)]'
                      : `${muted} hover:text-current`
                  }`}
                >
                  <span className={`w-2 h-2 rounded-full shrink-0 ${CATEGORY_DOT[cat]}`} />
                  <span className="truncate">{cat}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className={`pt-4 border-t space-y-2.5 ${divider}`}>
          <p className={`text-[11px] leading-relaxed ${muted}`}>
            No background listening. Mode: <span className="font-mono-custom">{serverMode}</span>.
          </p>
          {memories.length > 0 && (
            <div>
              {confirmClearAll ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={clearAllMemories}
                    className="text-xs px-2.5 py-1 rounded-md bg-rose-600 text-white font-medium cursor-pointer"
                  >
                    Delete All
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClearAll(false)}
                    className={`text-xs px-2 py-1 rounded-md cursor-pointer ${muted}`}
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClearAll(true)}
                  className={`text-xs font-medium hover:text-rose-500 transition-colors cursor-pointer ${muted}`}
                >
                  Clear all memories
                </button>
              )}
            </div>
          )}
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <header className={`md:hidden flex items-center justify-between px-4 py-3 border-b ${divider}`}>
          <span className="text-base font-bold tracking-tight">Bol</span>
          <button
            type="button"
            onClick={() => setDarkMode((d) => !d)}
            aria-label="Toggle theme"
            className={`p-1.5 rounded-lg ${muted}`}
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </header>

        <div className={`md:hidden flex items-center gap-1.5 px-4 py-2.5 overflow-x-auto border-b ${divider}`}>
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveTab(item.id);
                setCategoryFilter('All');
              }}
              className={`shrink-0 px-3 py-1 rounded-full text-xs font-medium cursor-pointer ${
                activeTab === item.id
                  ? darkMode
                    ? 'bg-zinc-800 text-white'
                    : 'bg-zinc-900 text-white'
                  : muted
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-8 py-6 sm:py-9 space-y-8">
          <section className="space-y-5">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className={`text-xs font-medium uppercase tracking-wider ${muted}`}>
                  {todayFormatted}
                </p>
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mt-1">
                  Don&apos;t type it. Just say it.
                </h1>
              </div>

              <div className="flex items-center gap-2">
                <div
                  className={`inline-flex rounded-lg p-0.5 border ${
                    darkMode ? 'bg-[#18181B] border-[#27272A]' : 'bg-[#F0EFE9] border-[#E5E3DC]'
                  }`}
                >
                  {LANGUAGES.map((lang) => (
                    <button
                      key={lang.id}
                      type="button"
                      onClick={() => setSelectedLanguage(lang.id)}
                      title={lang.full}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                        selectedLanguage === lang.id
                          ? darkMode
                            ? 'bg-zinc-700 text-white'
                            : 'bg-white text-zinc-900 shadow-sm'
                          : muted
                      }`}
                    >
                      {lang.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setWakeWordExperimental((w) => !w)}
                  title="Experimental wake-word info"
                  className={`p-2 rounded-lg border text-xs transition-colors cursor-pointer ${
                    wakeWordExperimental
                      ? 'border-amber-500/40 bg-amber-500/10 text-amber-500'
                      : `${cardSurface} ${muted}`
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {wakeWordExperimental && (
              <div
                className={`text-xs rounded-xl px-4 py-3 border ${
                  darkMode
                    ? 'bg-amber-950/20 border-amber-800/40 text-amber-200'
                    : 'bg-amber-50/80 border-amber-200 text-amber-900'
                }`}
              >
                <strong>Wake-Word (&quot;Hey Echo&quot;) — Experimental:</strong> Always-on wake
                words require an on-device engine (e.g. Porcupine). For privacy in public, use{' '}
                <strong>Call Bol</strong> below to speak discreetly like calling a friend.
              </div>
            )}

            <div className={`rounded-2xl border p-3 sm:p-4 space-y-3 ${cardSurface}`}>
              <div className="flex items-center gap-2.5 sm:gap-3">
                <button
                  type="button"
                  onClick={handleRecordClick}
                  aria-label={status === 'Listening' ? 'Stop recording' : 'Start recording'}
                  className="relative w-11 h-11 rounded-full bg-rose-600 hover:bg-rose-700 text-white flex items-center justify-center shrink-0 transition-transform active:scale-95 cursor-pointer"
                >
                  {status === 'Listening' ? (
                    <Square className="w-4 h-4 fill-current" />
                  ) : (
                    <Mic className="w-5 h-5" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={openCallMode}
                  title="Talk discreetly like calling a friend"
                  className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shrink-0 transition-colors cursor-pointer"
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Call Bol</span>
                </button>

                {status === 'Listening' && !callModeOpen ? (
                  <div className="flex-1 flex items-center justify-between gap-3 px-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-rose-500 uppercase tracking-wider">
                        Listening…
                      </p>
                      <p className="text-sm truncate mt-0.5">
                        {liveTranscript || 'Speak naturally in English or Telugu'}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 h-6 shrink-0" aria-hidden="true">
                      {[0, 0.15, 0.3, 0.1, 0.25].map((delay, idx) => (
                        <span
                          key={idx}
                          style={{ animationDelay: `${delay}s` }}
                          className="eq-bar w-1 h-5 rounded-full bg-rose-500"
                        />
                      ))}
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleManualSubmit} className="flex-1 flex items-center gap-2">
                    <label htmlFor="manual-input" className="sr-only">
                      Speak or type a memory
                    </label>
                    <input
                      id="manual-input"
                      type="text"
                      value={manualText}
                      onChange={(e) => setManualText(e.target.value)}
                      placeholder="Tap mic, Call Bol, or type a thought…"
                      className="flex-1 min-w-0 bg-transparent text-sm sm:text-[15px] placeholder:text-zinc-400 focus:outline-none py-2"
                    />
                    {manualText.trim() && (
                      <button
                        type="submit"
                        className={`shrink-0 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                          darkMode
                            ? 'bg-zinc-100 text-zinc-900 hover:bg-white'
                            : 'bg-zinc-900 text-white hover:bg-zinc-800'
                        }`}
                      >
                        Save
                      </button>
                    )}
                  </form>
                )}
              </div>

              <div
                className={`flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t text-xs ${divider} ${muted}`}
              >
                <div className="flex items-center gap-2">
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      status === 'Listening'
                        ? 'bg-rose-500'
                        : status === 'Processing'
                        ? 'bg-amber-500'
                        : status === 'Saved'
                        ? 'bg-emerald-500'
                        : 'bg-zinc-400'
                    }`}
                  />
                  <span>
                    {status === 'Saved'
                      ? 'Saved & categorized'
                      : status === 'Processing'
                      ? 'Organizing…'
                      : status === 'Listening'
                      ? 'Recording active'
                      : `${counts.todayCount} ${counts.todayCount === 1 ? 'memory' : 'memories'} today`}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setShowExamples((s) => !s)}
                  className="inline-flex items-center gap-1 hover:text-current transition-colors cursor-pointer"
                >
                  <span>Try sample phrases</span>
                  <ChevronRight
                    className={`w-3.5 h-3.5 transition-transform ${showExamples ? 'rotate-90' : ''}`}
                  />
                </button>
              </div>

              {showExamples && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {SAMPLE_PHRASES.map((phrase) => (
                    <button
                      key={phrase}
                      type="button"
                      onClick={() => setManualText(phrase)}
                      className={`text-xs px-2.5 py-1 rounded-md border transition-colors cursor-pointer ${
                        darkMode
                          ? 'border-zinc-800 bg-zinc-900 hover:bg-zinc-800 text-zinc-300'
                          : 'border-[#E6E4DD] bg-[#FAF9F6] hover:bg-[#F0EFE9] text-zinc-700'
                      }`}
                    >
                      {phrase}
                    </button>
                  ))}
                </div>
              )}

              {speechError && (
                <div className="flex items-start gap-2 text-xs text-rose-500 pt-1">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{speechError}</span>
                </div>
              )}
            </div>
          </section>

          <section className="space-y-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <div
                className={`flex-1 min-w-[200px] flex items-center gap-2 rounded-xl border px-3 py-2 ${cardSurface}`}
              >
                <Search className={`w-4 h-4 shrink-0 ${muted}`} />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search notes, meals, expenses…"
                  className="w-full bg-transparent text-sm focus:outline-none placeholder:text-zinc-400"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                    className={`${muted} cursor-pointer`}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs ${cardSurface}`}
              >
                <SlidersHorizontal className={`w-3.5 h-3.5 ${muted}`} />
                <select
                  aria-label="Filter by date"
                  value={dateFilter}
                  onChange={(e) => setDateFilter(e.target.value)}
                  className="bg-transparent focus:outline-none cursor-pointer font-medium"
                >
                  <option value="all" className={darkMode ? 'bg-zinc-900' : 'bg-white'}>
                    All dates
                  </option>
                  <option value="today" className={darkMode ? 'bg-zinc-900' : 'bg-white'}>
                    Today
                  </option>
                  <option value="tomorrow" className={darkMode ? 'bg-zinc-900' : 'bg-white'}>
                    Tomorrow
                  </option>
                  <option value="custom" className={darkMode ? 'bg-zinc-900' : 'bg-white'}>
                    Pick date…
                  </option>
                </select>
              </div>

              {dateFilter === 'custom' && (
                <input
                  type="date"
                  value={customDate}
                  onChange={(e) => setCustomDate(e.target.value)}
                  className={`rounded-xl border px-3 py-1.5 text-xs ${cardSurface}`}
                />
              )}
            </div>

            {loading ? (
              <div className={`rounded-2xl border p-12 text-center ${cardSurface}`}>
                <p className={`text-sm ${muted}`}>Loading memories…</p>
              </div>
            ) : filteredMemories.length === 0 ? (
              <div className={`rounded-2xl border p-12 text-center ${cardSurface}`}>
                <p className={`text-sm ${muted}`}>
                  Nothing here yet. Tap the record button or Call Bol above to capture a memory.
                </p>
              </div>
            ) : activeTab === 'timeline' ? (
              <div className="space-y-6">
                {timelineGroups.map(([dateKey, items]) => (
                  <div key={dateKey} className="space-y-2.5">
                    <h2 className={`text-xs font-semibold uppercase tracking-wider ${muted}`}>
                      {formatReadableDate(dateKey)}
                      <span className="font-mono-custom font-normal ml-2 opacity-70">{dateKey}</span>
                    </h2>
                    <div className="space-y-2.5">
                      {items.map((mem) => (
                        <MemoryCard
                          key={mem.id}
                          mem={mem}
                          darkMode={darkMode}
                          cardSurface={cardSurface}
                          muted={muted}
                          divider={divider}
                          onToggleTask={toggleTaskComplete}
                          onEdit={setEditingMemory}
                          onDelete={deleteMemory}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {filteredMemories.map((mem) => (
                  <MemoryCard
                    key={mem.id}
                    mem={mem}
                    darkMode={darkMode}
                    cardSurface={cardSurface}
                    muted={muted}
                    divider={divider}
                    onToggleTask={toggleTaskComplete}
                    onEdit={setEditingMemory}
                    onDelete={deleteMemory}
                  />
                ))}
              </div>
            )}
          </section>
        </main>
      </div>

      <CallModal
        isOpen={callModeOpen}
        liveTranscript={liveTranscript}
        isMuted={callMuted}
        onToggleMute={toggleCallMute}
        onHangUp={hangUpCallMode}
      />

      {editingMemory && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={saveEditedMemory}
            className={`w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl border p-6 space-y-4 shadow-xl ${cardSurface}`}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">Edit Memory</h2>
              <button
                type="button"
                onClick={() => setEditingMemory(null)}
                className={`p-1 rounded-lg ${muted} cursor-pointer`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className={`block text-xs font-medium mb-1 ${muted}`}>Note</label>
                <textarea
                  rows={2}
                  value={editingMemory.description}
                  onChange={(e) =>
                    setEditingMemory({ ...editingMemory, description: e.target.value })
                  }
                  className={`w-full rounded-xl border px-3 py-2 text-sm focus:outline-none ${
                    darkMode ? 'bg-zinc-900 border-zinc-800' : 'bg-[#FAF9F6] border-[#E6E4DD]'
                  }`}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={`block text-xs font-medium mb-1 ${muted}`}>Category</label>
                  <select
                    value={editingMemory.category}
                    onChange={(e) =>
                      setEditingMemory({ ...editingMemory, category: e.target.value })
                    }
                    className={`w-full rounded-xl border px-3 py-2 text-sm ${
                      darkMode ? 'bg-zinc-900 border-zinc-800' : 'bg-[#FAF9F6] border-[#E6E4DD]'
                    }`}
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className={`block text-xs font-medium mb-1 ${muted}`}>Event Date</label>
                  <input
                    type="date"
                    value={editingMemory.eventDate}
                    onChange={(e) =>
                      setEditingMemory({ ...editingMemory, eventDate: e.target.value })
                    }
                    className={`w-full rounded-xl border px-3 py-2 text-sm ${
                      darkMode ? 'bg-zinc-900 border-zinc-800' : 'bg-[#FAF9F6] border-[#E6E4DD]'
                    }`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={`block text-xs font-medium mb-1 ${muted}`}>Event Time</label>
                  <input
                    type="text"
                    value={editingMemory.eventTime}
                    onChange={(e) =>
                      setEditingMemory({ ...editingMemory, eventTime: e.target.value })
                    }
                    className={`w-full rounded-xl border px-3 py-2 text-sm ${
                      darkMode ? 'bg-zinc-900 border-zinc-800' : 'bg-[#FAF9F6] border-[#E6E4DD]'
                    }`}
                  />
                </div>

                {editingMemory.category === 'Expenses & Purchases' && (
                  <div>
                    <label className={`block text-xs font-medium mb-1 ${muted}`}>Amount (₹)</label>
                    <input
                      type="number"
                      value={editingMemory.amount ?? ''}
                      onChange={(e) =>
                        setEditingMemory({
                          ...editingMemory,
                          amount: e.target.value ? parseFloat(e.target.value) : null
                        })
                      }
                      className={`w-full rounded-xl border px-3 py-2 text-sm ${
                        darkMode ? 'bg-zinc-900 border-zinc-800' : 'bg-[#FAF9F6] border-[#E6E4DD]'
                      }`}
                    />
                  </div>
                )}

                {editingMemory.category === 'Food & Meals' && (
                  <div>
                    <label className={`block text-xs font-medium mb-1 ${muted}`}>Meal Type</label>
                    <select
                      value={editingMemory.mealType || 'Breakfast'}
                      onChange={(e) =>
                        setEditingMemory({ ...editingMemory, mealType: e.target.value })
                      }
                      className={`w-full rounded-xl border px-3 py-2 text-sm ${
                        darkMode ? 'bg-zinc-900 border-zinc-800' : 'bg-[#FAF9F6] border-[#E6E4DD]'
                      }`}
                    >
                      {MEAL_TYPES.map((mt) => (
                        <option key={mt} value={mt}>
                          {mt}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingMemory(null)}
                className={`px-4 py-2 rounded-lg text-xs font-medium cursor-pointer ${muted}`}
              >
                Cancel
              </button>
              <button
                type="submit"
                className={`px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                  darkMode
                    ? 'bg-zinc-100 text-zinc-900 hover:bg-white'
                    : 'bg-zinc-900 text-white hover:bg-zinc-800'
                }`}
              >
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
