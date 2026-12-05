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
  ChevronRight,
  Menu,
  Pin,
  Copy,
  Check,
  UserPlus,
  Plus,
  LogIn,
  LogOut
} from 'lucide-react';
import MemoryCard, { CARD_TINTS } from './components/MemoryCard.jsx';
import CallModal from './components/CallModal.jsx';
import AuthModal from './components/AuthModal.jsx';
import { getGroqKey, setGroqKey, transcribeWithGroq } from './utils/whisper.js';
import { supabase, isSupabaseConfigured, rowToMemory, memoryToRow } from './utils/supabase.js';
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

const THEME_KEY = 'bol_theme_v1';
const LABELS_KEY = 'bol_custom_labels_v1';
const GUEST_KEY = 'bol_guest_memories_v1';

const readGuest = () => {
  try {
    const raw = localStorage.getItem(GUEST_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};
const writeGuest = (list) => {
  try {
    localStorage.setItem(GUEST_KEY, JSON.stringify(list));
  } catch {
    // Ignore
  }
};

const CLIENT_ID = (() => {
  try {
    let id = localStorage.getItem('bol_client_id');
    if (!id) {
      id =
        (crypto.randomUUID && crypto.randomUUID()) ||
        `c_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
      localStorage.setItem('bol_client_id', id);
    }
    return id;
  } catch {
    return 'anon';
  }
})();

const api = (url, opts = {}) =>
  fetch(url, {
    ...opts,
    headers: { ...(opts.headers || {}), 'x-client-id': CLIENT_ID }
  });

const LANGUAGES = [
  { id: 'en-IN', label: 'EN', full: 'English (India)', speechLang: 'en-IN' },
  { id: 'te-IN', label: 'తె', full: 'Telugu (తెలుగు)', speechLang: 'te-IN' },
  { id: 'te-en', label: 'EN+తె', full: 'Tenglish (Mixed)', speechLang: 'en-IN' }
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
      const saved = localStorage.getItem(THEME_KEY);
      if (saved) return saved === 'dark';
      return window.matchMedia?.('(prefers-color-scheme: dark)').matches || false;
    } catch {
      return false;
    }
  });

  const [customLabels, setCustomLabels] = useState(() => {
    try {
      const saved = localStorage.getItem(LABELS_KEY);
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [newLabelName, setNewLabelName] = useState('');
  const [addingLabel, setAddingLabel] = useState(false);

  const [user, setUser] = useState(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [voiceModalOpen, setVoiceModalOpen] = useState(false);
  const [groqKeyInput, setGroqKeyInput] = useState(getGroqKey);
  const [activeGroqKey, setActiveGroqKey] = useState(getGroqKey);
  const [memories, setMemories] = useState([]);
  const [loading, setLoading] = useState(true);
  // 'cloud' (Supabase) | 'server' (Express files) | 'browser' (localStorage). Set once in loadMemories.
  const [storageMode, setStorageMode] = useState('browser');
  const [serverMode, setServerMode] = useState('local-parser (no external AI, no keys)');

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('all'); // all | timeline | meals | expenses | tasks | archive | bin
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [dateFilter, setDateFilter] = useState('all');
  const [customDate, setCustomDate] = useState('');
  const [taskStatusFilter, setTaskStatusFilter] = useState('all'); // all | pending | done
  const [sortBy, setSortBy] = useState('newest'); // newest | eventDate | priority
  const [searchQuery, setSearchQuery] = useState('');

  const [selectedLanguage, setSelectedLanguage] = useState('en-IN');
  const [status, setStatus] = useState('Idle');
  const [liveTranscript, setLiveTranscript] = useState('');

  const [composerExpanded, setComposerExpanded] = useState(false);
  const [noteTitle, setNoteTitle] = useState('');
  const [manualText, setManualText] = useState('');
  const [noteColor, setNoteColor] = useState('default');
  const [notePinned, setNotePinned] = useState(false);
  const [speechError, setSpeechError] = useState('');

  const [callModeOpen, setCallModeOpen] = useState(false);
  const [callMuted, setCallMuted] = useState(false);

  const [showExamples, setShowExamples] = useState(false);
  const [wakeWordExperimental, setWakeWordExperimental] = useState(false);
  const [editingMemory, setEditingMemory] = useState(null);
  const [sharingMemory, setSharingMemory] = useState(null);
  const [collabInput, setCollabInput] = useState('');
  const [copiedId, setCopiedId] = useState(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  const recognitionRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const audioStreamRef = useRef(null);
  const audioChunksRef = useRef([]);
  const analyserTimerRef = useRef(null);
  const finalBufferRef = useRef('');
  const interimBufferRef = useRef('');
  const callModeRef = useRef(false);
  const callMutedRef = useRef(false);
  const errorStreakRef = useRef(0);
  const [hearing, setHearing] = useState(false);

  const allCategories = useMemo(
    () => [...CATEGORIES, ...customLabels],
    [customLabels]
  );

  const speechSupported =
    typeof window !== 'undefined' &&
    Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      setUser(data?.session?.user || null);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user || null);
    });
    return () => sub?.subscription?.unsubscribe();
  }, []);

  useEffect(() => {
    async function loadMemories() {
      setLoading(true);
      if (supabase && user) {
        const { data, error } = await supabase
          .from('memories')
          .select('*')
          .order('recorded_at', { ascending: false });
        if (!error && Array.isArray(data)) {
          setMemories(data.map(rowToMemory));
          setStorageMode('cloud');
          setServerMode('cloud-sync (Supabase)');
          setLoading(false);
          return;
        }
      }
      try {
        const [memRes, healthRes] = await Promise.all([
          api('/api/memories'),
          api('/api/health')
        ]);
        if (memRes.ok) {
          const data = await memRes.json();
          setMemories(Array.isArray(data.memories) ? data.memories : []);
          setStorageMode('server');
          if (healthRes.ok) {
            const info = await healthRes.json();
            if (info.aiMode) setServerMode(info.aiMode);
          }
          setLoading(false);
          return;
        }
      } catch {
        // Static hosting fallback (Vercel / Cloudflare without Express)
      }
      setMemories(readGuest());
      setStorageMode('browser');
      setServerMode(isSupabaseConfigured ? 'local-browser (sign in to sync)' : 'local-parser (no keys)');
      setLoading(false);
    }
    loadMemories();
  }, [user]);

  // The browser copy is written only when the browser is the real storage.
  useEffect(() => {
    if (!loading && storageMode === 'browser') writeGuest(memories);
  }, [memories, storageMode, loading]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem(THEME_KEY, darkMode ? 'dark' : 'light');
    } catch {
      // Ignore
    }
  }, [darkMode]);

  useEffect(() => {
    try {
      localStorage.setItem(LABELS_KEY, JSON.stringify(customLabels));
    } catch {
      // Ignore
    }
  }, [customLabels]);

  useEffect(() => {
    return () => {
      callModeRef.current = false;
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // Ignore
        }
      }
    };
  }, []);

  function handleAddLabel(e) {
    e.preventDefault();
    const trimmed = newLabelName.trim();
    if (!trimmed) return;
    if (!allCategories.some((c) => c.toLowerCase() === trimmed.toLowerCase())) {
      setCustomLabels((prev) => [...prev, trimmed]);
    }
    setNewLabelName('');
    setAddingLabel(false);
  }

  function removeCustomLabel(label) {
    setCustomLabels((prev) => prev.filter((l) => l !== label));
    if (categoryFilter === label) setCategoryFilter('All');
  }

  async function processAndSaveText(text, meta = {}) {
    const cleaned = text.trim();
    if (!cleaned) {
      setStatus('Idle');
      return;
    }
    setStatus('Processing');
    const parsedItems = parseMemoriesFromSpeech(cleaned, selectedLanguage).map((item, idx) => ({
      ...item,
      title: idx === 0 && meta.title ? meta.title.trim() : '',
      color: meta.color || 'default',
      pinned: Boolean(meta.pinned),
      archived: false,
      trashed: false,
      collaborators: []
    }));

    let saved = false;
    if (storageMode === 'cloud') {
      const rows = parsedItems.map((m) => memoryToRow(m, user.id));
      const { error } = await supabase.from('memories').insert(rows);
      if (!error) {
        setMemories((prev) => [...parsedItems, ...prev]);
        saved = true;
      } else {
        setSpeechError('Could not save to your account: ' + error.message);
      }
    } else {
      if (storageMode === 'server') {
        try {
          const res = await api('/api/memories', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ items: parsedItems })
          });
          if (res.ok) {
            const data = await res.json();
            setMemories((prev) => [...data.created, ...prev]);
            saved = true;
          }
        } catch {
          // fall through to browser storage
        }
      }
      if (!saved) {
        // Browser mode (or server unreachable): the browser effect persists it.
        setMemories((prev) => [...parsedItems, ...prev]);
        saved = true;
      }
    }

    if (!saved) {
      setStatus('Idle');
      return;
    }
    setStatus('Saved');
    setLiveTranscript('');
    setTimeout(() => {
      setStatus((curr) => (curr === 'Saved' ? 'Idle' : curr));
    }, 2000);
  }

  function stopAudioCapture(discard = false) {
    if (analyserTimerRef.current) {
      clearInterval(analyserTimerRef.current);
      analyserTimerRef.current = null;
    }
    const mr = mediaRecorderRef.current;
    mediaRecorderRef.current = null;
    if (mr && mr.state !== 'inactive') {
      if (discard) mr.onstop = null;
      try {
        mr.stop();
      } catch {
        // Ignore
      }
    }
    if (audioStreamRef.current) {
      audioStreamRef.current.getTracks().forEach((t) => t.stop());
      audioStreamRef.current = null;
    }
  }

  async function startWhisperSession(isCall) {
    setSpeechError('');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setSpeechError('Microphone recording is not supported in this browser.');
      if (isCall) setCallModeOpen(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioStreamRef.current = stream;
      audioChunksRef.current = [];

      const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : '';
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) audioChunksRef.current.push(e.data);
      };
      recorder.onstop = async () => {
        const chunks = audioChunksRef.current;
        audioChunksRef.current = [];
        if (audioStreamRef.current) {
          audioStreamRef.current.getTracks().forEach((t) => t.stop());
          audioStreamRef.current = null;
        }
        if (analyserTimerRef.current) {
          clearInterval(analyserTimerRef.current);
          analyserTimerRef.current = null;
        }
        setHearing(false);
        if (!chunks.length) {
          setStatus('Idle');
          return;
        }
        const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
        setStatus('Processing');
        try {
          const text = await transcribeWithGroq(blob, activeGroqKey, selectedLanguage);
          if (text) {
            await processAndSaveText(text);
          } else {
            setSpeechError('No speech detected in recording.');
            setStatus('Idle');
          }
        } catch (err) {
          setSpeechError(err.message || 'Whisper transcription failed.');
          setStatus('Idle');
        }
      };

      // Real audio level meter for waveform bars
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          const src = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 256;
          src.connect(analyser);
          const data = new Uint8Array(analyser.frequencyBinCount);
          analyserTimerRef.current = setInterval(() => {
            analyser.getByteFrequencyData(data);
            const avg = data.reduce((a, b) => a + b, 0) / data.length;
            setHearing(avg > 6);
          }, 120);
        }
      } catch {
        setHearing(true);
      }

      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setStatus('Listening');
      setLiveTranscript('');
      playActivationBeep();
    } catch (err) {
      setSpeechError(
        err?.name === 'NotAllowedError'
          ? 'Microphone permission denied. Allow microphone access in browser settings.'
          : 'Could not access microphone.'
      );
      setStatus('Idle');
      if (isCall) setCallModeOpen(false);
    }
  }

  function startSpeechSession(isCall, preserveBuffer = false) {
    if (activeGroqKey) {
      startWhisperSession(isCall);
      return;
    }

    setSpeechError('');
    if (!speechSupported) {
      setSpeechError(
        'Browser speech recognition is unavailable here. Use Google Chrome, add a free Groq Whisper key, or type below.'
      );
      if (isCall) setCallModeOpen(false);
      return;
    }

    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.abort();
      } catch {
        // Ignore
      }
      recognitionRef.current = null;
    }

    try {
      const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
      const recognition = new SpeechRec();
      const langObj = LANGUAGES.find((l) => l.id === selectedLanguage) || LANGUAGES[0];
      recognition.lang = langObj.speechLang;
      recognition.interimResults = true;
      recognition.continuous = true;
      recognition.maxAlternatives = 3;

      if (!preserveBuffer) {
        finalBufferRef.current = '';
        setLiveTranscript('');
      }
      interimBufferRef.current = '';
      setStatus('Listening');

      recognition.onresult = (event) => {
        errorStreakRef.current = 0;
        setHearing(true);
        let newFinal = '';
        let currentInterim = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const res = event.results[i];
          if (res.isFinal) {
            const alts = [];
            for (let j = 0; j < res.length; j++) alts.push(res[j].transcript);
            const best =
              typeof pickBestTranscript === 'function'
                ? pickBestTranscript(alts)
                : alts[0];
            newFinal += best + ' ';
          } else {
            currentInterim += res[0].transcript;
          }
        }
        if (newFinal) {
          finalBufferRef.current = (finalBufferRef.current + ' ' + newFinal).trim();
        }
        interimBufferRef.current = currentInterim.trim();
        setLiveTranscript((finalBufferRef.current + ' ' + interimBufferRef.current).trim());
      };

      recognition.onspeechstart = () => setHearing(true);
      recognition.onspeechend = () => setHearing(false);

      recognition.onerror = (event) => {
        const errCode = event.error || 'unknown';
        if (callModeRef.current && ['network', 'audio-capture', 'service-not-allowed'].includes(errCode)) {
          errorStreakRef.current += 1;
        }
        if (errCode === 'not-allowed' || errCode === 'service-not-allowed') {
          setSpeechError(
            'Microphone access blocked. Allow mic permission in Chrome, or add a free Groq Whisper key.'
          );
          callModeRef.current = false;
          setCallModeOpen(false);
        } else if (errCode === 'language-not-supported') {
          setSpeechError('Telugu speech model unavailable here. Switch to EN or add a free Groq key.');
        } else if (errCode === 'no-speech' && !callModeRef.current) {
          setSpeechError('No speech detected. Tap the mic and speak clearly.');
        } else if (errCode === 'network') {
          setSpeechError('Browser speech needs Google Chrome with internet (blocked on Brave/Edge).');
        } else if (errCode !== 'aborted' && !callModeRef.current) {
          setSpeechError(`Speech error (${errCode}). You can also type directly.`);
        }
        if (!callModeRef.current) setStatus('Idle');
      };

      recognition.onend = () => {
        setHearing(false);
        if (callModeRef.current && !callMutedRef.current) {
          if (errorStreakRef.current >= 3) {
            setSpeechError('Voice service is not responding. Use Chrome or add a free Groq Whisper key.');
            errorStreakRef.current = 0;
            hangUpCallMode();
            return;
          }
          if (interimBufferRef.current) {
            finalBufferRef.current = (
              finalBufferRef.current +
              ' ' +
              interimBufferRef.current
            ).trim();
            interimBufferRef.current = '';
          }
          const wait = errorStreakRef.current
            ? Math.min(1000 * 2 ** errorStreakRef.current, 8000)
            : 250;
          setTimeout(() => {
            if (callModeRef.current && !callMutedRef.current) startSpeechSession(true, true);
          }, wait);
          return;
        }
        if (!callModeRef.current) {
          const finalCaptured = (
            finalBufferRef.current +
            ' ' +
            interimBufferRef.current
          ).trim();
          finalBufferRef.current = '';
          interimBufferRef.current = '';
          if (finalCaptured) {
            processAndSaveText(finalCaptured);
          } else {
            setStatus((curr) => (curr === 'Listening' ? 'Idle' : curr));
          }
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
      if (!preserveBuffer) playActivationBeep();
    } catch {
      setSpeechError('Unable to start microphone capture.');
      setStatus('Idle');
      setCallModeOpen(false);
    }
  }

  function handleRecordClick() {
    if (status === 'Listening') {
      callModeRef.current = false;
      if (activeGroqKey && mediaRecorderRef.current) {
        stopAudioCapture(false);
      } else if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
      return;
    }
    callModeRef.current = false;
    startSpeechSession(false, false);
  }

  function openCallMode() {
    callModeRef.current = true;
    callMutedRef.current = false;
    errorStreakRef.current = 0;
    setCallMuted(false);
    setCallModeOpen(true);
    startSpeechSession(true, false);
  }

  function toggleCallMute() {
    if (activeGroqKey && mediaRecorderRef.current) {
      if (callMuted) {
        callMutedRef.current = false;
        setCallMuted(false);
        if (mediaRecorderRef.current.state === 'paused') mediaRecorderRef.current.resume();
      } else {
        callMutedRef.current = true;
        setCallMuted(true);
        if (mediaRecorderRef.current.state === 'recording') mediaRecorderRef.current.pause();
      }
      return;
    }

    if (callMuted) {
      callMutedRef.current = false;
      setCallMuted(false);
      startSpeechSession(true, true);
    } else {
      callMutedRef.current = true;
      setCallMuted(true);
      if (interimBufferRef.current) {
        finalBufferRef.current = (
          finalBufferRef.current +
          ' ' +
          interimBufferRef.current
        ).trim();
        interimBufferRef.current = '';
      }
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // Ignore
        }
      }
    }
  }

  function hangUpCallMode() {
    callModeRef.current = false;
    callMutedRef.current = false;
    setCallModeOpen(false);
    setCallMuted(false);

    if (activeGroqKey && mediaRecorderRef.current) {
      stopAudioCapture(false);
      return;
    }

    const captured = (finalBufferRef.current + ' ' + interimBufferRef.current).trim();
    finalBufferRef.current = '';
    interimBufferRef.current = '';
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {
        // Ignore
      }
    }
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
    processAndSaveText(manualText, {
      title: noteTitle,
      color: noteColor,
      pinned: notePinned
    });
    setManualText('');
    setNoteTitle('');
    setNoteColor('default');
    setNotePinned(false);
    setComposerExpanded(false);
  }

  async function patchMemory(id, updates) {
    const current = memories.find((m) => m.id === id);
    if (!current) return;
    const updated = { ...current, ...updates };
    setMemories((prev) => prev.map((m) => (m.id === id ? updated : m)));

    if (storageMode === 'cloud') {
      const { error } = await supabase
        .from('memories')
        .update(memoryToRow(updated, user.id))
        .eq('id', id)
        .eq('user_id', user.id);
      if (error) setSpeechError('Could not sync this change: ' + error.message);
      return;
    }
    if (storageMode === 'server') {
      try {
        await api(`/api/memories/${id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(updates)
        });
      } catch {
        // Keep optimistic state
      }
    }
  }

  function toggleTaskComplete(id) {
    const target = memories.find((m) => m.id === id);
    if (target) patchMemory(id, { completed: !target.completed });
  }

  function togglePin(id) {
    const target = memories.find((m) => m.id === id);
    if (target) patchMemory(id, { pinned: !target.pinned });
  }

  function toggleArchive(id) {
    const target = memories.find((m) => m.id === id);
    if (target) patchMemory(id, { archived: !target.archived, pinned: false });
  }

  function restoreFromBin(id) {
    patchMemory(id, { trashed: false, archived: false });
  }

  function changeCategory(id, category) {
    patchMemory(id, { category, needsReview: false });
  }

  async function addCollaborator(e) {
    e.preventDefault();
    if (!sharingMemory || !collabInput.trim()) return;
    const name = collabInput.trim();
    const existing = Array.isArray(sharingMemory.collaborators)
      ? sharingMemory.collaborators
      : [];
    if (!existing.includes(name)) {
      const next = [...existing, name];
      setSharingMemory({ ...sharingMemory, collaborators: next });
      await patchMemory(sharingMemory.id, { collaborators: next });
    }
    setCollabInput('');
  }

  async function removeCollaborator(name) {
    if (!sharingMemory) return;
    const next = (sharingMemory.collaborators || []).filter((c) => c !== name);
    setSharingMemory({ ...sharingMemory, collaborators: next });
    await patchMemory(sharingMemory.id, { collaborators: next });
  }

  function copyShareText(mem) {
    const lines = [
      mem.title ? `*${mem.title}*` : null,
      mem.description,
      typeof mem.amount === 'number' ? `Amount: ₹${mem.amount}` : null,
      `Category: ${mem.category}`,
      `Date: ${formatReadableDate(mem.eventDate)}${mem.eventTime ? ` · ${mem.eventTime}` : ''}`
    ]
      .filter(Boolean)
      .join('\n');

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(lines).catch(() => {});
    } else {
      const el = document.createElement('textarea');
      el.value = lines;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
    }
    setCopiedId(mem.id);
    setTimeout(() => setCopiedId(null), 1800);
  }

  async function deleteMemory(id) {
    const target = memories.find((m) => m.id === id);
    if (!target) return;

    // First delete moves to Bin; deleting inside Bin removes permanently
    if (!target.trashed) {
      await patchMemory(id, { trashed: true, pinned: false });
      return;
    }

    setMemories((prev) => prev.filter((m) => m.id !== id));
    if (storageMode === 'cloud') {
      await supabase.from('memories').delete().eq('id', id).eq('user_id', user.id);
    } else if (storageMode === 'server') {
      try {
        await api(`/api/memories/${id}`, { method: 'DELETE' });
      } catch {
        // Ignore
      }
    }
  }

  async function emptyBin() {
    const ids = memories.filter((m) => m.trashed).map((m) => m.id);
    if (ids.length === 0) return;
    setMemories((prev) => prev.filter((m) => !m.trashed));
    if (storageMode === 'cloud') {
      await supabase.from('memories').delete().in('id', ids).eq('user_id', user.id);
    } else if (storageMode === 'server') {
      await Promise.all(ids.map((id) => api(`/api/memories/${id}`, { method: 'DELETE' }).catch(() => {})));
    }
  }

  async function saveEditedMemory(e) {
    e.preventDefault();
    if (!editingMemory) return;
    const payload = { ...editingMemory, needsReview: false };
    setEditingMemory(null);
    await patchMemory(payload.id, payload);
  }

  async function clearAllMemories() {
    setMemories([]);
    setConfirmClearAll(false);
    if (storageMode === 'cloud') {
      await supabase.from('memories').delete().eq('user_id', user.id);
    } else if (storageMode === 'server') {
      try {
        await api('/api/memories', { method: 'DELETE' });
      } catch {
        // Ignore
      }
    }
  }

  async function handleSignOut() {
    if (supabase) await supabase.auth.signOut();
    setUser(null);
  }

  const todayStr = toISODate(new Date());
  const tomorrowStr = toISODate(addDays(new Date(), 1));

  const filteredMemories = useMemo(() => {
    return memories.filter((m) => {
      if (activeTab === 'bin') {
        if (!m.trashed) return false;
      } else if (activeTab === 'archive') {
        if (!m.archived || m.trashed) return false;
      } else {
        if (m.archived || m.trashed) return false;
      }

      if (activeTab === 'meals' && m.category !== 'Food & Meals') return false;
      if (activeTab === 'expenses' && m.category !== 'Expenses & Purchases') return false;
      if (activeTab === 'tasks' && m.category !== 'Tasks & Reminders') return false;
      if (categoryFilter !== 'All' && m.category !== categoryFilter) return false;
      if (dateFilter === 'today' && m.eventDate !== todayStr) return false;
      if (dateFilter === 'tomorrow' && m.eventDate !== tomorrowStr) return false;
      if (dateFilter === 'custom' && customDate && m.eventDate !== customDate) return false;

      if (activeTab === 'tasks') {
        if (taskStatusFilter === 'pending' && m.completed) return false;
        if (taskStatusFilter === 'done' && !m.completed) return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const collabs = Array.isArray(m.collaborators) ? m.collaborators.join(' ') : '';
        const hay = `${m.title || ''} ${m.description} ${m.transcript} ${m.category} ${
          m.mealType || ''
        } ${collabs}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    }).sort((a, b) => {
      if (sortBy === 'eventDate') {
        return String(a.eventDate || '').localeCompare(String(b.eventDate || ''));
      }
      if (sortBy === 'priority') {
        const rank = { high: 0, medium: 1, low: 2 };
        return (rank[a.priority] ?? 1) - (rank[b.priority] ?? 1);
      }
      return String(b.recordedAt || '').localeCompare(String(a.recordedAt || ''));
    });
  }, [memories, activeTab, categoryFilter, dateFilter, customDate, taskStatusFilter, sortBy, searchQuery, todayStr, tomorrowStr]);

  const pinnedMemories = useMemo(
    () => filteredMemories.filter((m) => m.pinned),
    [filteredMemories]
  );
  const unpinnedMemories = useMemo(
    () => filteredMemories.filter((m) => !m.pinned),
    [filteredMemories]
  );

  const counts = useMemo(() => {
    const active = memories.filter((m) => !m.archived && !m.trashed);
    const todayCount = active.filter((m) => m.eventDate === todayStr).length;
    const totalExpenses = active
      .filter((m) => m.category === 'Expenses & Purchases' && typeof m.amount === 'number')
      .reduce((sum, m) => sum + m.amount, 0);
    const allTasks = active.filter((m) => m.category === 'Tasks & Reminders');
    const openTasks = allTasks.filter((m) => !m.completed).length;
    const doneTasks = allTasks.filter((m) => m.completed).length;
    const totalTasks = allTasks.length;
    const mealCount = active.filter((m) => m.category === 'Food & Meals').length;
    const archiveCount = memories.filter((m) => m.archived && !m.trashed).length;
    const binCount = memories.filter((m) => m.trashed).length;
    return {
      todayCount,
      totalExpenses,
      openTasks,
      mealCount,
      archiveCount,
      binCount,
      totalTasks,
      doneTasks,
      all: active.length
    };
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
    { id: 'tasks', label: 'Tasks', count: counts.openTasks },
    { id: 'archive', label: 'Archive', count: counts.archiveCount },
    { id: 'bin', label: 'Bin', count: counts.binCount }
  ];

  function SidebarContent({ onSelect }) {
    return (
      <>
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-base font-bold tracking-tight">Bol</span>
              <p className={`text-[11px] mt-0.5 ${muted}`}>Voice &amp; Note Memory</p>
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
                    if (onSelect) onSelect();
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
            <div className="flex items-center justify-between px-3">
              <p className={`text-[11px] font-semibold uppercase tracking-wider ${muted}`}>
                Labels
              </p>
              <button
                type="button"
                onClick={() => setAddingLabel((v) => !v)}
                aria-label="Create new label"
                title="New label"
                className={`p-0.5 rounded hover:text-current cursor-pointer ${muted}`}
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            {addingLabel && (
              <form onSubmit={handleAddLabel} className="px-2 pb-1 flex gap-1.5">
                <input
                  type="text"
                  value={newLabelName}
                  onChange={(e) => setNewLabelName(e.target.value)}
                  placeholder="New label…"
                  autoFocus
                  className={`flex-1 min-w-0 rounded-lg border px-2.5 py-1 text-xs focus:outline-none ${
                    darkMode ? 'bg-zinc-900 border-zinc-700' : 'bg-white border-[#E6E4DD]'
                  }`}
                />
                <button
                  type="submit"
                  className={`px-2 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                    darkMode ? 'bg-zinc-100 text-zinc-900' : 'bg-zinc-900 text-white'
                  }`}
                >
                  Add
                </button>
              </form>
            )}

            {allCategories.map((cat) => {
              const selected = categoryFilter === cat;
              const isCustom = customLabels.includes(cat);
              return (
                <div key={cat} className="flex items-center group">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('all');
                      setCategoryFilter(selected ? 'All' : cat);
                      if (onSelect) onSelect();
                    }}
                    className={`flex-1 min-w-0 flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-[13px] transition-colors cursor-pointer ${
                      selected
                        ? darkMode
                          ? 'bg-zinc-800 text-white font-medium'
                          : 'bg-white text-zinc-900 font-medium shadow-[0_1px_2px_rgba(0,0,0,0.04)]'
                        : `${muted} hover:text-current`
                    }`}
                  >
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        CATEGORY_DOT[cat] || 'bg-indigo-400'
                      }`}
                    />
                    <span className="truncate">{cat}</span>
                  </button>
                  {isCustom && (
                    <button
                      type="button"
                      onClick={() => removeCustomLabel(cat)}
                      aria-label={`Delete label ${cat}`}
                      className={`p-1 opacity-70 hover:text-rose-500 cursor-pointer ${muted}`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className={`pt-4 border-t space-y-2.5 ${divider}`}>
          {isSupabaseConfigured && (
            user ? (
              <div className="flex items-center justify-between gap-2">
                <span className={`text-[11px] truncate ${muted}`} title={user.email}>
                  {user.email}
                </span>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className={`inline-flex items-center gap-1 text-[11px] font-medium hover:text-rose-500 shrink-0 cursor-pointer ${muted}`}
                >
                  <LogOut className="w-3 h-3" />
                  Sign out
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setAuthModalOpen(true);
                  if (onSelect) onSelect();
                }}
                className={`w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  darkMode
                    ? 'bg-zinc-800 hover:bg-zinc-700 text-white'
                    : 'bg-white hover:bg-zinc-50 text-zinc-900 border border-[#E6E4DD]'
                }`}
              >
                <LogIn className="w-3.5 h-3.5" />
                Sign in to sync
              </button>
            )
          )}
          <button
            type="button"
            onClick={() => setVoiceModalOpen(true)}
            className={`text-[11px] font-medium underline hover:opacity-80 cursor-pointer ${muted}`}
          >
            Voice: {activeGroqKey ? 'Groq Whisper AI (Free)' : 'Browser Speech (Chrome)'}
          </button>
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
      </>
    );
  }

  return (
    <div className={`min-h-screen flex flex-col md:flex-row transition-colors duration-200 ${shellBg}`}>
      <aside className={`hidden md:flex md:w-64 md:flex-col md:shrink-0 border-r p-5 justify-between ${sidebarBg}`}>
        <SidebarContent />
      </aside>

      {mobileMenuOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className={`relative z-10 w-72 max-w-[82vw] h-full border-r p-5 flex flex-col justify-between overflow-y-auto ${sidebarBg}`}>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close menu"
              className={`self-end p-1.5 rounded-lg mb-2 ${muted}`}
            >
              <X className="w-5 h-5" />
            </button>
            <SidebarContent onSelect={() => setMobileMenuOpen(false)} />
          </aside>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className={`md:hidden flex items-center justify-between px-4 py-3 border-b ${divider}`}>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className={`p-1.5 rounded-lg ${darkMode ? 'hover:bg-zinc-800' : 'hover:bg-black/5'}`}
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-base font-bold tracking-tight">Bol</span>
          </div>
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
                <strong>Wake-Word (&quot;Hey Bol&quot;) — Experimental:</strong> Always-on wake
                words require an on-device engine (e.g. Porcupine). Use <strong>Call Bol</strong>{' '}
                below to speak discreetly like calling a friend, or type directly when in quiet
                places.
              </div>
            )}

            <div className={`rounded-2xl border p-3 sm:p-4 space-y-3 ${cardSurface}`}>
              <div className="flex items-start gap-2.5 sm:gap-3">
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
                  <span>Call Bol</span>
                </button>

                {status === 'Listening' && !callModeOpen ? (
                  <div className="flex-1 flex items-center justify-between gap-3 px-2 py-1 min-w-0">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-rose-500 uppercase tracking-wider">
                        Listening (tap stop to save)…
                      </p>
                      <p className="text-sm truncate mt-0.5">
                        {liveTranscript || 'Speak naturally in English, Telugu, or Tenglish'}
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
                  <form onSubmit={handleManualSubmit} className="flex-1 min-w-0 space-y-2">
                    {composerExpanded && (
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={noteTitle}
                          onChange={(e) => setNoteTitle(e.target.value)}
                          placeholder="Title (optional)…"
                          className="flex-1 min-w-0 bg-transparent text-sm font-semibold placeholder:text-zinc-400 focus:outline-none py-1"
                        />
                        <button
                          type="button"
                          onClick={() => setNotePinned((p) => !p)}
                          title={notePinned ? 'Unpin' : 'Pin note'}
                          className={`p-1.5 rounded-lg cursor-pointer ${
                            notePinned ? 'text-amber-500' : muted
                          }`}
                        >
                          <Pin className={`w-4 h-4 ${notePinned ? 'fill-current' : ''}`} />
                        </button>
                      </div>
                    )}

                    <div className="flex items-center gap-2">
                      <input
                        id="manual-input"
                        type="text"
                        value={manualText}
                        onFocus={() => setComposerExpanded(true)}
                        onChange={(e) => setManualText(e.target.value)}
                        placeholder="Tap mic, Call Bol, or type a note…"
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
                    </div>

                    {composerExpanded && (
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <div className="flex items-center gap-1.5">
                          {Object.entries(CARD_TINTS).map(([key, cfg]) => (
                            <button
                              key={key}
                              type="button"
                              onClick={() => setNoteColor(key)}
                              aria-label={`Set card color ${key}`}
                              className={`w-4 h-4 rounded-full border ${cfg.swatch} ${
                                noteColor === key
                                  ? 'ring-2 ring-offset-1 ring-zinc-500'
                                  : 'border-black/15'
                              } cursor-pointer`}
                            />
                          ))}
                        </div>
                        <button
                          type="button"
                          onClick={() => setComposerExpanded(false)}
                          className={`text-xs cursor-pointer ${muted}`}
                        >
                          Close
                        </button>
                      </div>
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
                      ? 'Recording active — tap stop when done'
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
                  placeholder="Search notes, meals, expenses, collaborators…"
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

              <div
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs ${cardSurface}`}
              >
                <select
                  aria-label="Sort memories"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="bg-transparent focus:outline-none cursor-pointer font-medium"
                >
                  <option value="newest" className={darkMode ? 'bg-zinc-900' : 'bg-white'}>
                    Newest first
                  </option>
                  <option value="eventDate" className={darkMode ? 'bg-zinc-900' : 'bg-white'}>
                    Event date
                  </option>
                  <option value="priority" className={darkMode ? 'bg-zinc-900' : 'bg-white'}>
                    Priority (High first)
                  </option>
                </select>
              </div>

              {activeTab === 'bin' && filteredMemories.length > 0 && (
                <button
                  type="button"
                  onClick={emptyBin}
                  className="text-xs font-semibold px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white cursor-pointer"
                >
                  Empty Bin
                </button>
              )}
            </div>

            {activeTab === 'tasks' && (
              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-2.5">
                  <div className={`rounded-xl border px-3.5 py-2.5 ${cardSurface}`}>
                    <p className={`text-[11px] font-medium ${muted}`}>Total</p>
                    <p className="font-mono-custom text-lg font-bold mt-0.5">{counts.totalTasks}</p>
                  </div>
                  <div className={`rounded-xl border px-3.5 py-2.5 ${cardSurface}`}>
                    <p className="text-[11px] font-medium text-amber-500">Pending</p>
                    <p className="font-mono-custom text-lg font-bold text-amber-500 mt-0.5">
                      {counts.openTasks}
                    </p>
                  </div>
                  <div className={`rounded-xl border px-3.5 py-2.5 ${cardSurface}`}>
                    <p className="text-[11px] font-medium text-emerald-500">Done</p>
                    <p className="font-mono-custom text-lg font-bold text-emerald-500 mt-0.5">
                      {counts.doneTasks}
                    </p>
                  </div>
                </div>

                <div
                  className={`inline-flex rounded-xl p-1 border ${
                    darkMode ? 'bg-[#18181B] border-[#27272A]' : 'bg-[#F0EFE9] border-[#E5E3DC]'
                  }`}
                >
                  {[
                    { id: 'all', label: 'All' },
                    { id: 'pending', label: 'Pending' },
                    { id: 'done', label: 'Done' }
                  ].map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setTaskStatusFilter(st.id)}
                      className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                        taskStatusFilter === st.id
                          ? darkMode
                            ? 'bg-zinc-700 text-white'
                            : 'bg-white text-zinc-900 shadow-sm'
                          : muted
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {loading ? (
              <div className={`rounded-2xl border p-12 text-center ${cardSurface}`}>
                <p className={`text-sm ${muted}`}>Loading memories…</p>
              </div>
            ) : filteredMemories.length === 0 ? (
              <div className={`rounded-2xl border p-12 text-center ${cardSurface}`}>
                <p className={`text-sm ${muted}`}>
                  {activeTab === 'archive'
                    ? 'No archived notes yet.'
                    : activeTab === 'bin'
                    ? 'Bin is empty.'
                    : 'Nothing here yet. Tap the record button, Call Bol, or type a note above.'}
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
                          allCategories={allCategories}
                          darkMode={darkMode}
                          muted={muted}
                          divider={divider}
                          onToggleTask={toggleTaskComplete}
                          onTogglePin={togglePin}
                          onChangeCategory={changeCategory}
                          onShare={setSharingMemory}
                          onArchive={toggleArchive}
                          onRestore={restoreFromBin}
                          onEdit={setEditingMemory}
                          onDelete={deleteMemory}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-6">
                {pinnedMemories.length > 0 && (
                  <div className="space-y-2.5">
                    <p className={`text-[11px] font-semibold uppercase tracking-wider ${muted}`}>
                      Pinned
                    </p>
                    <div className="columns-1 sm:columns-2 gap-3.5 space-y-3.5">
                      {pinnedMemories.map((mem) => (
                        <MemoryCard
                          key={mem.id}
                          mem={mem}
                          allCategories={allCategories}
                          darkMode={darkMode}
                          muted={muted}
                          divider={divider}
                          onToggleTask={toggleTaskComplete}
                          onTogglePin={togglePin}
                          onChangeCategory={changeCategory}
                          onShare={setSharingMemory}
                          onArchive={toggleArchive}
                          onRestore={restoreFromBin}
                          onEdit={setEditingMemory}
                          onDelete={deleteMemory}
                        />
                      ))}
                    </div>
                  </div>
                )}

                {unpinnedMemories.length > 0 && (
                  <div className="space-y-2.5">
                    {pinnedMemories.length > 0 && (
                      <p className={`text-[11px] font-semibold uppercase tracking-wider ${muted}`}>
                        Others
                      </p>
                    )}
                    <div className="columns-1 sm:columns-2 gap-3.5 space-y-3.5">
                      {unpinnedMemories.map((mem) => (
                        <MemoryCard
                          key={mem.id}
                          mem={mem}
                          allCategories={allCategories}
                          darkMode={darkMode}
                          muted={muted}
                          divider={divider}
                          onToggleTask={toggleTaskComplete}
                          onTogglePin={togglePin}
                          onChangeCategory={changeCategory}
                          onShare={setSharingMemory}
                          onArchive={toggleArchive}
                          onRestore={restoreFromBin}
                          onEdit={setEditingMemory}
                          onDelete={deleteMemory}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>
        </main>
      </div>

      <CallModal
        isOpen={callModeOpen}
        liveTranscript={liveTranscript}
        isMuted={callMuted}
        hearing={hearing}
        errorText={speechError}
        usingWhisper={Boolean(activeGroqKey)}
        onToggleMute={toggleCallMute}
        onHangUp={hangUpCallMode}
      />

      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        darkMode={darkMode}
        cardSurface={cardSurface}
        muted={muted}
      />

      {sharingMemory && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className={`w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl border p-6 space-y-4 shadow-xl ${cardSurface}`}>
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">Collaborate &amp; Share</h2>
              <button
                type="button"
                onClick={() => setSharingMemory(null)}
                className={`p-1 rounded-lg ${muted} cursor-pointer`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={addCollaborator} className="flex gap-2">
              <input
                type="text"
                value={collabInput}
                onChange={(e) => setCollabInput(e.target.value)}
                placeholder="Add collaborator name or email (e.g. Deepika)…"
                className={`flex-1 min-w-0 rounded-xl border px-3 py-2 text-sm focus:outline-none ${
                  darkMode ? 'bg-zinc-900 border-zinc-800' : 'bg-[#FAF9F6] border-[#E6E4DD]'
                }`}
              />
              <button
                type="submit"
                className={`inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                  darkMode ? 'bg-zinc-100 text-zinc-900' : 'bg-zinc-900 text-white'
                }`}
              >
                <UserPlus className="w-3.5 h-3.5" />
                Add
              </button>
            </form>

            {Array.isArray(sharingMemory.collaborators) && sharingMemory.collaborators.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {sharingMemory.collaborators.map((person) => (
                  <span
                    key={person}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs ${
                      darkMode ? 'bg-zinc-800 text-zinc-200' : 'bg-[#F4F2ED] text-zinc-800'
                    }`}
                  >
                    {person}
                    <button
                      type="button"
                      onClick={() => removeCollaborator(person)}
                      aria-label={`Remove ${person}`}
                      className="hover:text-rose-500 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            <div className={`pt-3 border-t flex items-center justify-between ${divider}`}>
              <button
                type="button"
                onClick={() => copyShareText(sharingMemory)}
                className={`inline-flex items-center gap-1.5 text-xs font-medium px-3 py-2 rounded-lg border cursor-pointer ${
                  darkMode ? 'border-zinc-700 hover:bg-zinc-800' : 'border-[#E6E4DD] hover:bg-[#F4F2ED]'
                }`}
              >
                {copiedId === sharingMemory.id ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                    Copied for WhatsApp / Chat
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copy formatted note
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setSharingMemory(null)}
                className={`text-xs font-semibold px-4 py-2 rounded-lg cursor-pointer ${
                  darkMode ? 'bg-zinc-100 text-zinc-900' : 'bg-zinc-900 text-white'
                }`}
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {editingMemory && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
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
                <label className={`block text-xs font-medium mb-1 ${muted}`}>Title (optional)</label>
                <input
                  type="text"
                  value={editingMemory.title || ''}
                  onChange={(e) =>
                    setEditingMemory({ ...editingMemory, title: e.target.value })
                  }
                  className={`w-full rounded-xl border px-3 py-2 text-sm focus:outline-none ${
                    darkMode ? 'bg-zinc-900 border-zinc-800' : 'bg-[#FAF9F6] border-[#E6E4DD]'
                  }`}
                />
              </div>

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

              <div className="flex items-center gap-2">
                <span className={`text-xs ${muted}`}>Color:</span>
                {Object.entries(CARD_TINTS).map(([key, cfg]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setEditingMemory({ ...editingMemory, color: key })}
                    aria-label={`Set color ${key}`}
                    className={`w-4 h-4 rounded-full border ${cfg.swatch} ${
                      (editingMemory.color || 'default') === key
                        ? 'ring-2 ring-offset-1 ring-zinc-500'
                        : 'border-black/15'
                    } cursor-pointer`}
                  />
                ))}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={`block text-xs font-medium mb-1 ${muted}`}>Category / Label</label>
                  <select
                    value={editingMemory.category}
                    onChange={(e) =>
                      setEditingMemory({ ...editingMemory, category: e.target.value })
                    }
                    className={`w-full rounded-xl border px-3 py-2 text-sm ${
                      darkMode ? 'bg-zinc-900 border-zinc-800' : 'bg-[#FAF9F6] border-[#E6E4DD]'
                    }`}
                  >
                    {allCategories.map((c) => (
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
                    type="time"
                    value={editingMemory.eventTime || ''}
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

                {editingMemory.category === 'Tasks & Reminders' && (
                  <div>
                    <label className={`block text-xs font-medium mb-1 ${muted}`}>Priority</label>
                    <select
                      value={editingMemory.priority || 'medium'}
                      onChange={(e) =>
                        setEditingMemory({ ...editingMemory, priority: e.target.value })
                      }
                      className={`w-full rounded-xl border px-3 py-2 text-sm ${
                        darkMode ? 'bg-zinc-900 border-zinc-800' : 'bg-[#FAF9F6] border-[#E6E4DD]'
                      }`}
                    >
                      <option value="high">High</option>
                      <option value="medium">Medium</option>
                      <option value="low">Low</option>
                    </select>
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

      {voiceModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Voice Engine Settings"
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setGroqKey(groqKeyInput);
              setActiveGroqKey(groqKeyInput.trim());
              setVoiceModalOpen(false);
            }}
            className={`w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl border p-6 space-y-4 shadow-xl ${cardSurface}`}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">Voice Engine (Tenglish Accuracy)</h2>
              <button
                type="button"
                onClick={() => setVoiceModalOpen(false)}
                aria-label="Close"
                className={`p-1 rounded-lg ${muted} cursor-pointer`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className={`text-xs leading-relaxed ${muted}`}>
              Browser Web Speech API only listens to one language at a time. For accurate{' '}
              <strong>English + Telugu + Tenglish</strong> voice recognition, paste a free{' '}
              <a
                href="https://console.groq.com/keys"
                target="_blank"
                rel="noreferrer"
                className="underline font-medium"
              >
                Groq API key
              </a>{' '}
              (₹0, no card needed). Leave empty to use built-in browser speech.
            </p>
            <div>
              <label htmlFor="groq-key-input" className={`block text-xs font-medium mb-1 ${muted}`}>
                Optional Groq Key (stored only in this browser)
              </label>
              <input
                id="groq-key-input"
                type="password"
                value={groqKeyInput}
                onChange={(e) => setGroqKeyInput(e.target.value)}
                placeholder="gsk_..."
                className={`w-full rounded-xl border px-3 py-2 text-sm focus:outline-none ${
                  darkMode ? 'bg-zinc-900 border-zinc-800' : 'bg-[#FAF9F6] border-[#E6E4DD]'
                }`}
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setGroqKeyInput('');
                  setGroqKey('');
                  setActiveGroqKey('');
                  setVoiceModalOpen(false);
                }}
                className={`px-3 py-2 rounded-lg text-xs font-medium cursor-pointer ${muted}`}
              >
                Use Browser Speech
              </button>
              <button
                type="submit"
                className={`px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                  darkMode ? 'bg-zinc-100 text-zinc-900' : 'bg-zinc-900 text-white'
                }`}
              >
                Save Voice Engine
              </button>
            </div>
          </form>
        </div>
      )}

    </div>
  );
}
