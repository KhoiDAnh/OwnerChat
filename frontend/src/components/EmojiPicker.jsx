import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import { EMOJI_CATEGORIES } from '../constants/fontsAndEmojis';

export function EmojiPicker({ onSelect, onClose }) {
  const [activeTab, setActiveTab] = useState('smileys');
  const [search, setSearch] = useState('');
  const [recent, setRecent] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('chat_recent_emojis') || '[]');
    } catch {
      return [];
    }
  });
  const containerRef = useRef(null);

  useEffect(() => {
    function handleOutside(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        onClose();
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [onClose]);

  const currentCategory = useMemo(() => {
    if (search.trim()) {
      // Allow filtering by category name or show all emojis when searching
      const q = search.trim().toLowerCase();
      const matchedCats = EMOJI_CATEGORIES.filter((c) => c.label.toLowerCase().includes(q));
      const pool = matchedCats.length > 0 ? matchedCats : EMOJI_CATEGORIES;
      return pool.flatMap((c) => c.emojis);
    }
    return EMOJI_CATEGORIES.find((c) => c.id === activeTab)?.emojis || [];
  }, [activeTab, search]);

  const pickEmoji = (emoji) => {
    const next = [emoji, ...recent.filter((e) => e !== emoji)].slice(0, 8);
    setRecent(next);
    try {
      localStorage.setItem('chat_recent_emojis', JSON.stringify(next));
    } catch {
      // ignore
    }
    onSelect(emoji);
  };

  return (
    <div
      ref={containerRef}
      className="absolute bottom-14 left-0 z-40 w-72 rounded-2xl border border-slate-200/80 bg-white/95 p-3 shadow-2xl backdrop-blur-xl dark:border-slate-700/80 dark:bg-slate-900/95 animate-fade-up"
    >
      <div className="relative mb-2">
        <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter category (smileys, vibes...)"
          className="w-full rounded-xl border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-700 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
        />
      </div>

      {recent.length > 0 && !search.trim() && (
        <div className="mb-2 border-b border-slate-100 pb-2 dark:border-slate-800">
          <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Recent
          </div>
          <div className="grid grid-cols-8 gap-1">
            {recent.map((emoji) => (
              <button
                key={`recent-${emoji}`}
                type="button"
                onClick={() => pickEmoji(emoji)}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-base transition hover:scale-110 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                {emoji}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="mb-2 flex items-center justify-between gap-1 border-b border-slate-100 pb-1.5 dark:border-slate-800">
        {EMOJI_CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => {
              setActiveTab(cat.id);
              setSearch('');
            }}
            className={`flex-1 rounded-lg py-1 text-center text-sm transition ${
              activeTab === cat.id && !search.trim()
                ? 'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300'
                : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
            title={cat.label}
          >
            {cat.icon}
          </button>
        ))}
      </div>

      <div className="grid max-h-44 grid-cols-7 gap-1 overflow-y-auto custom-scrollbar pr-0.5">
        {currentCategory.map((emoji, idx) => (
          <button
            key={`${emoji}-${idx}`}
            type="button"
            onClick={() => pickEmoji(emoji)}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-lg transition hover:scale-110 hover:bg-indigo-50 dark:hover:bg-slate-800"
          >
            {emoji}
          </button>
        ))}
      </div>
    </div>
  );
}
