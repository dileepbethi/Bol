import React from 'react';
import {
  Pencil,
  Trash2,
  Check,
  Pin,
  AlertTriangle,
  Share2,
  Users,
  Archive,
  ArchiveRestore,
  RotateCcw
} from 'lucide-react';
import {
  CATEGORY_DOT,
  formatReadableDate,
  formatTimestamp
} from '../utils/parser.js';

export const CARD_TINTS = {
  default: {
    light: 'bg-white border-[#E6E4DD]',
    dark: 'bg-[#18181B] border-[#27272A]',
    swatch: 'bg-zinc-200 dark:bg-zinc-700'
  },
  amber: {
    light: 'bg-[#FFFBEB] border-[#FDE68A]',
    dark: 'bg-[#2A2212] border-[#5C4818]',
    swatch: 'bg-amber-300'
  },
  emerald: {
    light: 'bg-[#ECFDF5] border-[#A7F3D0]',
    dark: 'bg-[#11261E] border-[#1F513E]',
    swatch: 'bg-emerald-300'
  },
  sky: {
    light: 'bg-[#F0F9FF] border-[#BAE6FD]',
    dark: 'bg-[#11212E] border-[#1E4463]',
    swatch: 'bg-sky-300'
  },
  violet: {
    light: 'bg-[#F5F3FF] border-[#DDD6FE]',
    dark: 'bg-[#1F182E] border-[#43316B]',
    swatch: 'bg-violet-300'
  },
  rose: {
    light: 'bg-[#FFF1F2] border-[#FECDD3]',
    dark: 'bg-[#2B151B] border-[#612737]',
    swatch: 'bg-rose-300'
  }
};

export default function MemoryCard({
  mem,
  allCategories,
  darkMode,
  muted,
  divider,
  onToggleTask,
  onTogglePin,
  onChangeCategory,
  onShare,
  onArchive,
  onRestore,
  onEdit,
  onDelete
}) {
  const dot = CATEGORY_DOT[mem.category] || 'bg-indigo-400';
  const tint = CARD_TINTS[mem.color || 'default'] || CARD_TINTS.default;
  const surface = darkMode ? tint.dark : tint.light;

  return (
    <article
      onClick={(e) => { if (!e.target.closest("button,select,input,textarea")) onEdit(mem); }}
      className={`group rounded-2xl border p-4 flex flex-col justify-between gap-3 transition-all cursor-pointer hover:shadow-sm ${surface}`}
    >
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className={`w-2 h-2 rounded-full shrink-0 ${dot}`} />
            <select
              aria-label="Change category"
              value={mem.category}
              onChange={(e) => onChangeCategory(mem.id, e.target.value)}
              className={`text-[11px] font-medium bg-transparent focus:outline-none cursor-pointer truncate ${muted}`}
            >
              {allCategories.map((c) => (
                <option
                  key={c}
                  value={c}
                  className={darkMode ? 'bg-zinc-900 text-zinc-100' : 'bg-white text-zinc-900'}
                >
                  {c}
                </option>
              ))}
            </select>
            {mem.mealType ? (
              <span className={`text-[11px] shrink-0 ${muted}`}>· {mem.mealType}</span>
            ) : null}
          </div>

          <div className="flex items-center gap-0.5 shrink-0">
            {mem.trashed ? (
              <>
                <button
                  type="button"
                  onClick={() => onRestore(mem.id)}
                  aria-label="Restore note"
                  title="Restore"
                  className={`p-1 rounded-md transition-colors cursor-pointer ${
                    darkMode ? 'hover:bg-zinc-800 text-emerald-400' : 'hover:bg-black/5 text-emerald-600'
                  }`}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(mem.id)}
                  aria-label="Delete permanently"
                  title="Delete permanently"
                  className={`p-1 rounded-md transition-colors cursor-pointer ${
                    darkMode
                      ? 'hover:bg-rose-950/50 text-rose-400'
                      : 'hover:bg-rose-50 text-rose-600'
                  }`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onTogglePin(mem.id)}
                  aria-label={mem.pinned ? 'Unpin memory' : 'Pin memory'}
                  title={mem.pinned ? 'Unpin' : 'Pin to top'}
                  className={`p-1 rounded-md transition-colors cursor-pointer ${
                    mem.pinned
                      ? 'text-amber-500'
                      : darkMode
                      ? 'hover:bg-zinc-800 text-zinc-400'
                      : 'hover:bg-black/5 text-zinc-500'
                  }`}
                >
                  <Pin className={`w-3.5 h-3.5 ${mem.pinned ? 'fill-current' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={() => onShare(mem)}
                  aria-label="Collaborate or share"
                  title="Share / Collaborate"
                  className={`p-1 rounded-md transition-colors cursor-pointer ${
                    darkMode ? 'hover:bg-zinc-800 text-zinc-400' : 'hover:bg-black/5 text-zinc-500'
                  }`}
                >
                  <Share2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onArchive(mem.id)}
                  aria-label={mem.archived ? 'Unarchive note' : 'Archive note'}
                  title={mem.archived ? 'Unarchive' : 'Archive'}
                  className={`p-1 rounded-md transition-colors cursor-pointer ${
                    darkMode ? 'hover:bg-zinc-800 text-zinc-400' : 'hover:bg-black/5 text-zinc-500'
                  }`}
                >
                  {mem.archived ? (
                    <ArchiveRestore className="w-3.5 h-3.5" />
                  ) : (
                    <Archive className="w-3.5 h-3.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => onEdit(mem)}
                  aria-label="Edit memory"
                  className={`p-1 rounded-md transition-colors cursor-pointer ${
                    darkMode ? 'hover:bg-zinc-800 text-zinc-400' : 'hover:bg-black/5 text-zinc-500'
                  }`}
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(mem.id)}
                  aria-label="Move to bin"
                  title="Move to Bin"
                  className={`p-1 rounded-md transition-colors cursor-pointer ${
                    darkMode
                      ? 'hover:bg-rose-950/50 text-zinc-400 hover:text-rose-400'
                      : 'hover:bg-rose-50 text-zinc-500 hover:text-rose-600'
                  }`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </>
            )}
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
          <div className="min-w-0 flex-1 space-y-1">
            {mem.title && (
              <h3 className="text-sm font-semibold leading-snug">{mem.title}</h3>
            )}
            <p
              className={`text-[15px] font-medium leading-snug whitespace-pre-line ${
                mem.completed ? 'line-through opacity-50' : ''
              }`}
            >
              {mem.description}
            </p>
            {typeof mem.amount === 'number' && (
              <p className="font-mono-custom text-sm font-medium text-emerald-600 dark:text-emerald-400">
                ₹{mem.amount.toLocaleString()}
              </p>
            )}
          </div>
        </div>

        {mem.category === 'Tasks & Reminders' && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-wide ${
                mem.priority === 'high'
                  ? 'bg-rose-500/15 text-rose-500'
                  : mem.priority === 'low'
                  ? darkMode
                    ? 'bg-zinc-800 text-zinc-400'
                    : 'bg-zinc-100 text-zinc-600'
                  : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
              }`}
            >
              {mem.priority || 'medium'}
            </span>
            <span className={`text-[11px] ${muted}`}>
              {mem.completed ? 'Done' : 'Pending'}
            </span>
          </div>
        )}

        {mem.needsReview && (
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-amber-500/15 text-amber-600 dark:text-amber-400">
              <AlertTriangle className="w-3 h-3" />
              Check category
            </span>
            <button
              type="button"
              onClick={() => onChangeCategory(mem.id, mem.category)}
              className="text-[11px] font-medium underline hover:opacity-80 cursor-pointer"
            >
              Looks right
            </button>
          </div>
        )}

        {Array.isArray(mem.collaborators) && mem.collaborators.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            {mem.collaborators.map((person) => (
              <span
                key={person}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium ${
                  darkMode ? 'bg-zinc-800 text-zinc-300' : 'bg-black/5 text-zinc-700'
                }`}
              >
                <Users className="w-2.5 h-2.5" />
                {person}
              </span>
            ))}
          </div>
        )}
      </div>

      <div
        className={`pt-2.5 border-t text-[11px] flex items-center justify-between gap-2 ${divider} ${muted}`}
      >
        <span>
          {formatReadableDate(mem.eventDate)}
          {mem.eventTime ? ` · ${mem.eventTime}` : ''}
        </span>
        <span className="font-mono-custom opacity-75">{formatTimestamp(mem.recordedAt)}</span>
      </div>
    </article>
  );
}
