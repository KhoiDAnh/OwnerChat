import React, { useRef, useState } from 'react';
import {
  ArrowRight,
  Camera,
  Lock,
  MessageCircleHeart,
  ShieldCheck,
  Sparkles,
  UserRound,
} from 'lucide-react';
import { Avatar } from './Avatar';

export function NameGate({ onEnterVisitor, onEnterOwner, darkMode }) {
  const [name, setName] = useState('');
  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [ownerMode, setOwnerMode] = useState(false);
  const [passcode, setPasscode] = useState('');
  const fileInputRef = useRef(null);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Please choose a valid image file (PNG, JPG, WEBP, GIF).');
      return;
    }
    setError('');
    setAvatarFile(file);
    const reader = new FileReader();
    reader.onload = () => setAvatarPreview(String(reader.result || ''));
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (ownerMode) {
      if (!passcode.trim()) {
        setError('Please enter the owner passcode.');
        return;
      }
      setLoading(true);
      try {
        await onEnterOwner(passcode.trim());
      } catch (err) {
        setError(err.message || 'Owner authentication failed');
      } finally {
        setLoading(false);
      }
      return;
    }

    const trimmed = name.trim();
    if (!trimmed) {
      setError('Please type your name to start chatting with the owner.');
      return;
    }
    setLoading(true);
    try {
      await onEnterVisitor({ name: trimmed, avatarFile });
    } catch (err) {
      setError(err.message || 'Could not start chat');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className={`relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-10 ${
        darkMode
          ? 'bg-slate-950 text-slate-100'
          : 'bg-gradient-to-br from-slate-50 via-indigo-50/60 to-sky-50 text-slate-900'
      }`}
    >
      {/* Decorative soft gradient orbs */}
      <div className="pointer-events-none absolute -left-24 -top-24 h-96 w-96 rounded-full bg-indigo-500/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -right-24 h-96 w-96 rounded-full bg-emerald-400/20 blur-3xl" />

      <div className="relative z-10 w-full max-w-md rounded-3xl border border-slate-200/80 bg-white/85 p-7 shadow-2xl backdrop-blur-xl dark:border-slate-800 dark:bg-slate-900/85 animate-fade-up">
        <div className="mb-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-lg shadow-indigo-500/30">
              <MessageCircleHeart className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight">OwnerChat</h1>
              <p className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <span className="inline-block h-2 w-2 rounded-full bg-emerald-500" />
                Direct line to the Website Owner
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300">
            <Sparkles className="h-3 w-3" /> Live
          </span>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {!ownerMode ? (
            <>
              <div className="flex flex-col items-center gap-2 py-2">
                <div className="relative">
                  <Avatar
                    src={avatarPreview}
                    name={name || 'You'}
                    size="xl"
                    onClick={() => fileInputRef.current?.click()}
                    title="Upload your profile picture (optional)"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-indigo-600 text-white shadow-md transition hover:bg-indigo-500 dark:border-slate-900"
                    title="Upload profile picture"
                  >
                    <Camera className="h-3.5 w-3.5" />
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </div>
                <span className="text-[11px] text-slate-400">
                  Optional: tap avatar to upload a photo
                </span>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Your Name <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <UserRound className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    autoFocus
                    maxLength={40}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Type your name to start chatting..."
                    className="w-full rounded-2xl border border-slate-200 bg-slate-50/80 py-2.5 pl-10 pr-4 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/10 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100 dark:focus:bg-slate-800"
                  />
                </div>
              </div>
            </>
          ) : (
            <div className="space-y-3 pt-2">
              <div className="rounded-2xl border border-amber-200/80 bg-amber-50/70 p-3 text-xs text-amber-800 dark:border-amber-500/30 dark:bg-amber-950/30 dark:text-amber-200">
                <div className="flex items-center gap-1.5 font-semibold">
                  <ShieldCheck className="h-4 w-4" /> Website Owner Workspace
                </div>
                <p className="mt-1 opacity-90">
                  Enter your owner passcode (default: <code className="font-mono font-bold">owner123</code>) to view and reply to all visitor chats in real time.
                </p>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Owner Passcode
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <input
                    type="password"
                    autoFocus
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                    placeholder="Enter owner passcode..."
                    className="w-full rounded-2xl border border-slate-200 bg-slate-50/80 py-2.5 pl-10 pr-4 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/10 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100"
                  />
                </div>
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-600 dark:border-rose-500/30 dark:bg-rose-950/40 dark:text-rose-300">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 transition hover:from-indigo-500 hover:to-violet-500 active:scale-[0.99] disabled:opacity-60"
          >
            <span>{loading ? 'Connecting...' : ownerMode ? 'Open Owner Desk' : 'Start Chatting'}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
          <span>Emojis • Notes • Pins • Search</span>
          <button
            type="button"
            onClick={() => {
              setError('');
              setOwnerMode((prev) => !prev);
            }}
            className="font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
          >
            {ownerMode ? '← Visitor Chat' : 'Owner Desk →'}
          </button>
        </div>
      </div>
    </div>
  );
}
