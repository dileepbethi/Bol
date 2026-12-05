import React, { useEffect, useState } from 'react';
import { PhoneOff, Mic, MicOff } from 'lucide-react';

export default function CallModal({
  isOpen,
  liveTranscript,
  isMuted,
  hearing,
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

  return (
    <div className="fixed inset-0 z-50 bg-[#0D0D0F]/95 backdrop-blur-md text-white flex flex-col items-center justify-between px-6 py-12">
      <div className="text-center space-y-2 mt-4">
        <p className="text-xs uppercase tracking-[0.2em] text-emerald-400 font-medium">
          Bol Call Mode
        </p>
        <h2 className="text-2xl font-bold tracking-tight">Bol Assistant</h2>
        <p className="font-mono-custom text-sm text-zinc-400">
          {mins}:{secs}
        </p>
      </div>

      <div className="w-full max-w-md space-y-6 text-center">
        <div className="flex items-center justify-center gap-1.5 h-10" aria-hidden="true">
          {[0, 0.12, 0.24, 0.08, 0.2, 0.32, 0.16].map((delay, i) => (
            <span
              key={i}
              style={{ animationDelay: `${delay}s` }}
              className={`w-1.5 h-8 rounded-full ${
                isMuted || !hearing ? 'bg-zinc-700' : 'eq-bar bg-emerald-400'
              }`}
            />
          ))}
        </div>

        <div className="rounded-2xl bg-zinc-900/90 border border-zinc-800 p-5 min-h-[110px] flex flex-col justify-center">
          <p className="text-xs text-zinc-400 mb-2">
            {isMuted
              ? 'Microphone paused'
              : 'Talk naturally as if calling a friend — mention meals, expenses, or tasks.'}
          </p>
          <p className="text-sm text-zinc-100 leading-relaxed">
            {liveTranscript ? `“${liveTranscript}”` : 'Listening…'}
          </p>
        </div>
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
          aria-label="End call and save memories"
          className="w-16 h-16 rounded-full bg-rose-600 hover:bg-rose-700 text-white flex items-center justify-center shadow-lg transition-transform active:scale-95 cursor-pointer"
        >
          <PhoneOff className="w-6 h-6" />
        </button>
      </div>
    </div>
  );
}
