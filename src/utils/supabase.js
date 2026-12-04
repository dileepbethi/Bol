import { createClient } from '@supabase/supabase-js';

const rawUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim().replace(/\/rest\/v1\/?$/, '');
const rawKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

export const isSupabaseConfigured = Boolean(rawUrl && rawKey);

export const supabase = isSupabaseConfigured ? createClient(rawUrl, rawKey) : null;

export function rowToMemory(row) {
  return {
    id: row.id,
    title: row.title || '',
    transcript: row.transcript || '',
    description: row.description || '',
    category: row.category || 'General Notes',
    mealType: row.meal_type || '',
    amount: row.amount !== null && row.amount !== undefined ? Number(row.amount) : null,
    eventDate: row.event_date || '',
    eventTime: row.event_time || '',
    recordedAt: row.recorded_at || new Date().toISOString(),
    language: row.language || 'en-IN',
    completed: Boolean(row.completed),
    priority: row.priority || 'medium',
    needsReview: Boolean(row.needs_review),
    pinned: Boolean(row.pinned),
    archived: Boolean(row.archived),
    trashed: Boolean(row.trashed),
    color: row.color || 'default',
    collaborators: Array.isArray(row.collaborators) ? row.collaborators : []
  };
}

export function memoryToRow(mem, userId) {
  return {
    id: mem.id,
    user_id: userId,
    title: mem.title || '',
    transcript: mem.transcript || mem.description || '',
    description: mem.description || '',
    category: mem.category || 'General Notes',
    meal_type: mem.mealType || '',
    amount: mem.amount ?? null,
    event_date: mem.eventDate || '',
    event_time: mem.eventTime || '',
    recorded_at: mem.recordedAt || new Date().toISOString(),
    language: mem.language || 'en-IN',
    completed: Boolean(mem.completed),
    priority: mem.priority || 'medium',
    needs_review: Boolean(mem.needsReview),
    pinned: Boolean(mem.pinned),
    archived: Boolean(mem.archived),
    trashed: Boolean(mem.trashed),
    color: mem.color || 'default',
    collaborators: Array.isArray(mem.collaborators) ? mem.collaborators : []
  };
}
