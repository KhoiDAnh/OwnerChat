import React, { useState } from 'react';
import { Pencil, Sparkles, Trash2, X, Check } from 'lucide-react';
import { Avatar } from './Avatar';
import { NOTE_VIBE_SUGGESTIONS } from '../constants/fontsAndEmojis';

const MAX_NOTE_LEN = 60;

export function NotesBar({ conversation, notes, activeRole, onSaveNote, onClearNote }) {
  const [editing, setEditing] = useState(false);
  const myNoteObj = notes.find((n) => n.author_role === activeRole);
  const otherRole = activeRole === 'owner' ? 'visitor' : 'owner';
  const otherNoteObj = notes.find((n) => n.author_role === otherRole);

  const [draft, setDraft] = useState(myNoteObj?.content || '');
  const [saving, setSaving] = useState(false);

  const openEditor = () => {
    setDraft(myNoteObj?.content || '');
    setEditing(true);
  };

  const handleSave = async (e) => {
    e?.preventDefault();
    const trimmed = draft.trim().slice(0, MAX_NOTE_LEN);
    setSaving(true);
    try {
      if (!trimmed) {
        await onClearNote();
      } else {
        await onSaveNote(trimmed);
      }
      setEditing(false);
    } finally {
      setSaving(false);
    }
  };

  const myName =
    activeRole === 'owner' ? conversation.owner_nickname : conversation.visitor_nickname;
  const myAvatar =
    activeRole === 'owner' ? conversation.owner_avatar_url : conversation.visitor_avatar_url;
  const otherName =
    otherRole === 'owner' ? conversation.owner_nickname : conversation.visitor_nickname;
  const otherAvatar =
    otherRole === 'owner' ? conversation.owner_avatar_url : conversation.visitor_avatar_url;

  const remaining = MAX_NOTE_LEN - draft.length;

  return (
    <div className="relative border-b border-slate-200/70 bg-slate-50/70 px-4 py-2.5 backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-900/60">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          <Sparkles className="h-3.5 w-3.5 text-indigo-500" />
          <span>Notes (60 chars)</span>
        </div>

        {/* My Live Note */}
        <button
          type="button"
          onClick={openEditor}
          className="group flex max-w-xs items-center gap-2 rounded-full border border-indigo-200/80 bg-white px-2.5 py-1 text-left shadow-sm transition hover:border-indigo-400 hover:shadow dark:border-indigo-500/30 dark:bg-slate-800/90 dark:hover:border-indigo-400"
        >
          <Avatar src={myAvatar} name={myName} size="xs" />
          <div className="min-w-0">
            <span className="mr-1.5 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
              You:
            </span>
            <span className="truncate text-xs text-slate-700 dark:text-slate-200">
              {myNoteObj?.content ? myNoteObj.content : 'Share a note...'}
            </span>
          </div>
          <Pencil className="h-3 w-3 shrink-0 text-slate-400 transition group-hover:text-indigo-500" />
        </button>

        {/* Other User's Live Note */}
        {otherNoteObj?.content ? (
          <div className="flex max-w-xs items-center gap-2 rounded-full border border-emerald-200/80 bg-emerald-50/70 px-2.5 py-1 dark:border-emerald-500/30 dark:bg-emerald-950/30">
            <Avatar src={otherAvatar} name={otherName} size="xs" />
            <div className="min-w-0">
              <span className="mr-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                {otherName}:
              </span>
              <span className="truncate text-xs text-slate-700 dark:text-slate-200">
                {otherNoteObj.content}
              </span>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 text-xs text-slate-400">
            <Avatar src={otherAvatar} name={otherName} size="xs" />
            <span>{otherName} hasn&apos;t shared a note yet</span>
          </div>
        )}
      </div>

      {/* Inline Popover Editor */}
      {editing && (
        <form
          onSubmit={handleSave}
          className="mt-2.5 rounded-2xl border border-indigo-200 bg-white p-3 shadow-lg dark:border-indigo-500/40 dark:bg-slate-900 animate-fade-up"
        >
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Share a live note (max 60 characters)
            </span>
            <span
              className={`text-xs font-mono font-semibold ${
                remaining === 0
                  ? 'text-rose-500'
                  : remaining <= 10
                    ? 'text-amber-500'
                    : 'text-slate-400'
              }`}
            >
              {draft.length}/{MAX_NOTE_LEN}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              autoFocus
              maxLength={MAX_NOTE_LEN}
              value={draft}
              onChange={(e) => setDraft(e.target.value.slice(0, MAX_NOTE_LEN))}
              placeholder="What's on your mind? (up to 60 chars)"
              className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm text-slate-800 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
            {myNoteObj && (
              <button
                type="button"
                disabled={saving}
                onClick={async () => {
                  setSaving(true);
                  try {
                    await onClearNote();
                    setEditing(false);
                  } finally {
                    setSaving(false);
                  }
                }}
                title="Clear note"
                className="rounded-xl border border-rose-200 p-2 text-rose-500 transition hover:bg-rose-50 dark:border-rose-500/30 dark:hover:bg-rose-950/40"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="rounded-xl border border-slate-200 p-2 text-slate-500 transition hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-60"
            >
              <Check className="h-3.5 w-3.5" />
              Save
            </button>
          </div>

          <div className="mt-2 flex flex-wrap gap-1.5">
            {NOTE_VIBE_SUGGESTIONS.map((vibe) => (
              <button
                key={vibe}
                type="button"
                onClick={() => setDraft(vibe.slice(0, MAX_NOTE_LEN))}
                className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] text-slate-600 transition hover:bg-indigo-50 hover:text-indigo-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-indigo-500/20"
              >
                {vibe}
              </button>
            ))}
          </div>
        </form>
      )}
    </div>
  );
}
