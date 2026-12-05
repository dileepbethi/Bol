import React, { useEffect, useState } from 'react';
import { PhoneOff, Mic, MicOff, AlertCircle } from 'lucide-react';

export default function CallModal({
  isOpen,
  liveTranscript,
  isMuted,
  hearing,
  errorText,
  usingWhisper,
  onToggleMute,
  onHangUp
}) {
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    if (!isOpen) {
      setSeconds(0);
      return;
    }
    const timer = setInterval(() => {
      setSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [isOpen]);

  if (!isOpen) return null;

  const mins = String(Math.floor(seconds / 60)).padStart(2, '0');
  const secs = String(seconds % 60).padStart(2, '0');
  const barsActive = !isMuted && hearing;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Bol Call Mode"
      className="fixed inset-0 z-50 bg-[#0D0D0F]/95 backdrop-blur-sm text-white flex flex-col items-center justify-between px-6 py-12"
    >
      <div className="text-center space-y-2 mt-4">
        <p className="text-xs uppercase tracking-[0.2em] text-emerald-400 font-medium">
          Bol Call Mode {usingWhisper ? '· Whisper AI' : ''}
        </p>
        <h2 className="text-2xl font-bold tracking-tight">Bol Assistant</h2>
        <p className="font-mono-custom text-sm text-zinc-400">
          {mins}:{secs}
        </p>
      </div>

      <div className="w-full max-w-md space-y-5 text-center">
        <div className="flex items-center justify-center gap-1.5 h-10" aria-hidden="true">
          {[0, 0.12, 0.24, 0.08, 0.2, 0.32, 0.16].map((delay, i) => (
            <span
              key={i}
              style={{ animationDelay: `${delay}s` }}
              className={`w-1.5 rounded-full transition-all duration-150 ${
                barsActive ? 'eq-bar h-8 bg-emerald-400' : 'h-2 bg-zinc-700'
              }`}
            />
          ))}
        </div>

        <div className="rounded-2xl bg-zinc-900/90 border border-zinc-800 p-5 min-h-[115px] flex flex-col justify-center">
          <p className="text-xs text-zinc-400 mb-2">
            {isMuted
              ? 'Microphone paused'
              : usingWhisper
              ? 'Recording audio — tap End and save to transcribe in English, Telugu, or Tenglish.'
              : 'Talk naturally as if calling a friend — mention meals, expenses, or tasks.'}
          </p>
          <p className="text-base text-zinc-100 leading-relaxed">
            {liveTranscript
              ? `“${liveTranscript}”`
              : isMuted
              ? 'Muted'
              : barsActive
              ? 'Hearing you…'
              : 'Listening…'}
          </p>
        </div>

        {errorText && (
          <div className="rounded-xl bg-rose-950/60 border border-rose-800/60 px-4 py-2.5 text-xs text-rose-200 flex items-start gap-2 text-left">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
            <span>{errorText}</span>
          </div>
        )}
      </div>

      <div className="flex items-center gap-6 mb-4">
        <button
          type="button"
          onClick={onToggleMute}
          aria-label={isMuted ? 'Resume microphone' : 'Pause microphone'}
          className={`w-14 h-14 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
            isMuted
              ? 'bg-zinc-700 text-white'
              : 'bg-zinc-800 hover:bg-zinc-700 text-zinc-200'
          }`}
        >
          {isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
        </button>

        <button
          type="button"
          onClick={onHangUp}
          aria-label="End and save"
          className="px-6 h-14 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold inline-flex items-center gap-2 shadow-lg transition-transform active:scale-95 cursor-pointer"
        >
          <PhoneOff className="w-5 h-5" />
          <span>End &amp; save</span>
        </button>
      </div>
    </div>
  );
}
