import React, { useRef, useState } from 'react';
import { Camera, Check, Upload, X } from 'lucide-react';
import { Avatar } from './Avatar';

export function ProfileModal({
  open,
  onClose,
  conversation,
  activeRole,
  onSaveNickname,
  onUploadAvatar,
}) {
  const isOwner = activeRole === 'owner';
  const currentNickname = isOwner ? conversation.owner_nickname : conversation.visitor_nickname;
  const currentAvatar = isOwner ? conversation.owner_avatar_url : conversation.visitor_avatar_url;

  const [nickname, setNickname] = useState(currentNickname || '');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef(null);

  if (!open) return null;

  const handleFile = async (file) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Please upload a PNG, JPG, WEBP, or GIF image.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('Image must be 5 MB or smaller.');
      return;
    }
    setError('');
    setUploading(true);
    try {
      await onUploadAvatar(file);
    } catch (err) {
      setError(err.message || 'Avatar upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const clean = nickname.trim();
    if (!clean) {
      setError('Nickname cannot be empty.');
      return;
    }
    setError('');
    setSaving(true);
    try {
      if (clean !== currentNickname) {
        await onSaveNickname(clean);
      }
      onClose();
    } catch (err) {
      setError(err.message || 'Could not update nickname');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900 animate-fade-up">
        <div className="mb-5 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Your Profile &amp; Nickname
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isOwner ? 'Website Owner appearance' : `Signed in as ${conversation.visitor_name}`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Self-upload avatar dropzone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            const file = e.dataTransfer.files?.[0];
            handleFile(file);
          }}
          className={`mb-5 flex flex-col items-center rounded-2xl border-2 border-dashed p-4 transition ${
            dragOver
              ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-500/10'
              : 'border-slate-200 bg-slate-50/70 dark:border-slate-700 dark:bg-slate-800/50'
          }`}
        >
          <div className="relative">
            <Avatar src={currentAvatar} name={currentNickname} size="xl" />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
              className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-indigo-600 text-white shadow transition hover:bg-indigo-500 dark:border-slate-900"
              title="Upload new picture"
            >
              <Camera className="h-3.5 w-3.5" />
            </button>
          </div>

          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            onChange={(e) => handleFile(e.target.files?.[0])}
            className="hidden"
          />

          <button
            type="button"
            disabled={uploading}
            onClick={() => fileRef.current?.click()}
            className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <Upload className="h-3.5 w-3.5 text-indigo-500" />
            {uploading ? 'Uploading...' : 'Upload Profile Picture'}
          </button>
          <span className="mt-1 text-[11px] text-slate-400">
            Drag &amp; drop or select PNG, JPG, WEBP, GIF (max 5 MB)
          </span>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Display Nickname
            </label>
            <input
              type="text"
              maxLength={32}
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              placeholder="Enter nickname..."
              className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-600 dark:border-rose-500/30 dark:bg-rose-950/40 dark:text-rose-300">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-60"
            >
              <Check className="h-3.5 w-3.5" />
              {saving ? 'Saving...' : 'Save Nickname'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
