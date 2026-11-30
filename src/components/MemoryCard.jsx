import React from 'react';
import { Pencil, Trash2, Check } from 'lucide-react';
import { CATEGORY_DOT, formatReadableDate, formatTimestamp } from '../utils/parser.js';

export default function MemoryCard({
  mem,
  darkMode,
  cardSurface,
  muted,
  divider,
  onToggleTask,
  onEdit,
  onDelete
}) {
  const dot = CATEGORY_DOT[mem.category] || 'bg-zinc-400';

  return (
    <article
      className={`group rounded-2xl border p-4 flex flex-col justify-between gap-3 transition-colors ${cardSurface}`}
    >
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className={`w-2 h-2 rounded-full shrink-0 ${dot}`} />
            <span className={`text-[11px] font-medium truncate ${muted}`}>
              {mem.category}
              {mem.mealType ? ` · ${mem.mealType}` : ''}
            </span>
            {mem.needsReview && (
              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-600">
                Check category
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 opacity-80 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
            <button
              type="button"
              onClick={() => onEdit(mem)}
              aria-label="Edit memory"
              className={`p-1 rounded-md transition-colors cursor-pointer ${
                darkMode ? 'hover:bg-zinc-800 text-zinc-400' : 'hover:bg-zinc-100 text-zinc-500'
              }`}
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onDelete(mem.id)}
              aria-label="Delete memory"
              className={`p-1 rounded-md transition-colors cursor-pointer ${
                darkMode
                  ? 'hover:bg-rose-950/50 text-zinc-400 hover:text-rose-400'
                  : 'hover:bg-rose-50 text-zinc-500 hover:text-rose-600'
              }`}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="flex items-start gap-2.5">
          {mem.category === 'Tasks & Reminders' && (
            <button
              type="button"
              onClick={() => onToggleTask(mem.id)}
              aria-label={mem.completed ? 'Mark task incomplete' : 'Mark task complete'}
              className={`mt-0.5 w-4 h-4 rounded-sm border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                mem.completed
                  ? 'bg-blue-600 border-blue-600 text-white'
                  : darkMode
                  ? 'border-zinc-600'
                  : 'border-zinc-300'
              }`}
            >
              {mem.completed && <Check className="w-3 h-3 stroke-[3]" />}
            </button>
          )}
          <div className="min-w-0 flex-1">
            <p
              className={`text-[15px] font-medium leading-snug ${
                mem.completed ? 'line-through opacity-50' : ''
              }`}
            >
              {mem.description}
            </p>
            {typeof mem.amount === 'number' && (
              <p className="font-mono-custom text-sm font-medium text-emerald-600 dark:text-emerald-400 mt-1">
                ₹{mem.amount.toLocaleString()}
              </p>
            )}
          </div>
        </div>
      </div>

      <div
        className={`pt-2.5 border-t text-[11px] flex items-center justify-between gap-2 ${divider} ${muted}`}
      >
        <span>
          {formatReadableDate(mem.eventDate)} · {mem.eventTime || 'time not stated'}
        </span>
        <span className="font-mono-custom opacity-75">{formatTimestamp(mem.recordedAt)}</span>
      </div>
    </article>
  );
}
