import React from 'react';
import {
  Bell,
  Database,
  Moon,
  RotateCcw,
  Sun,
  Type,
  Volume2,
  X,
} from 'lucide-react';
import {
  DEFAULT_FONT_FAMILY,
  DEFAULT_FONT_SIZE,
  FONT_OPTIONS,
  FONT_SIZE_PRESETS,
  resolveFontCss,
} from '../constants/fontsAndEmojis';

export function SettingsModal({
  open,
  onClose,
  fontSize,
  fontFamily,
  onChangeTypography,
  soundEnabled,
  onToggleSound,
  desktopNotifEnabled,
  notifPermission,
  onToggleDesktopNotif,
  darkMode,
  onToggleDarkMode,
  storageStatus,
}) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl custom-scrollbar dark:border-slate-800 dark:bg-slate-900 animate-fade-up">
        <div className="mb-5 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Chat Settings
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Customize typography, notifications, and appearance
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

        <div className="space-y-6">
          {/* Font Size (Default 14px) */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <Type className="h-3.5 w-3.5 text-indigo-500" />
                Font Size
              </span>
              <div className="flex items-center gap-2">
                <span className="rounded-lg bg-indigo-50 px-2 py-0.5 font-mono text-xs font-semibold text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300">
                  {fontSize}px
                </span>
                {(fontSize !== DEFAULT_FONT_SIZE || fontFamily !== DEFAULT_FONT_FAMILY) && (
                  <button
                    type="button"
                    onClick={() => onChangeTypography(DEFAULT_FONT_SIZE, DEFAULT_FONT_FAMILY)}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-indigo-600 dark:text-slate-400"
                    title="Reset to 14px Open Sans"
                  >
                    <RotateCcw className="h-3 w-3" /> Reset defaults
                  </button>
                )}
              </div>
            </div>

            <input
              type="range"
              min={12}
              max={20}
              step={1}
              value={fontSize}
              onChange={(e) => onChangeTypography(Number(e.target.value), fontFamily)}
              className="w-full accent-indigo-600"
            />

            <div className="mt-2 flex flex-wrap gap-1.5">
              {FONT_SIZE_PRESETS.map((size) => (
                <button
                  key={size}
                  type="button"
                  onClick={() => onChangeTypography(size, fontFamily)}
                  className={`rounded-xl px-2.5 py-1 text-xs font-medium transition ${
                    fontSize === size
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                  }`}
                >
                  {size}px{size === DEFAULT_FONT_SIZE ? ' (Default)' : ''}
                </button>
              ))}
            </div>
          </div>

          {/* Font Type (Default Open-Sans) */}
          <div>
            <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Font Type
            </label>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {FONT_OPTIONS.map((font) => (
                <button
                  key={font.id}
                  type="button"
                  onClick={() => onChangeTypography(fontSize, font.id)}
                  style={{ fontFamily: font.css }}
                  className={`rounded-2xl border p-3 text-left transition ${
                    fontFamily === font.id
                      ? 'border-indigo-500 bg-indigo-50/70 ring-2 ring-indigo-500/20 dark:border-indigo-400 dark:bg-indigo-500/15'
                      : 'border-slate-200 hover:border-slate-300 dark:border-slate-800 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                    {font.label}
                  </div>
                  <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {font.sample}
                  </div>
                </button>
              ))}
            </div>

            {/* Live Typography Preview */}
            <div
              style={{
                fontFamily: resolveFontCss(fontFamily),
                fontSize: `${fontSize}px`,
              }}
              className="mt-3 rounded-2xl border border-slate-200 bg-slate-50 p-3 text-slate-700 dark:border-slate-800 dark:bg-slate-800/70 dark:text-slate-200"
            >
              Preview ({fontSize}px · {fontFamily}): &ldquo;Hey! Thanks for visiting my website 👋&rdquo;
            </div>
          </div>

          {/* Notifications & Theme */}
          <div className="space-y-2.5 border-t border-slate-100 pt-4 dark:border-slate-800">
            <div className="flex items-center justify-between rounded-2xl border border-slate-200 p-3 dark:border-slate-800">
              <div className="flex items-center gap-3">
                <Volume2 className="h-4 w-4 text-indigo-500" />
                <div>
                  <div className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                    Message Sound Chime
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Play a soft chime when the other user texts
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={onToggleSound}
                className={`h-6 w-11 rounded-full p-0.5 transition ${
                  soundEnabled ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <div
                  className={`h-5 w-5 rounded-full bg-white shadow transition-transform ${
                    soundEnabled ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <div className="flex items-center justify-between rounded-2xl border border-slate-200 p-3 dark:border-slate-800">
              <div className="flex items-center gap-3">
                <Bell className="h-4 w-4 text-emerald-500" />
                <div>
                  <div className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                    Desktop Browser Notifications
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Permission: <span className="font-semibold">{notifPermission}</span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={onToggleDesktopNotif}
                className={`h-6 w-11 rounded-full p-0.5 transition ${
                  desktopNotifEnabled && notifPermission === 'granted'
                    ? 'bg-emerald-500'
                    : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <div
                  className={`h-5 w-5 rounded-full bg-white shadow transition-transform ${
                    desktopNotifEnabled && notifPermission === 'granted'
                      ? 'translate-x-5'
                      : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <div className="flex items-center justify-between rounded-2xl border border-slate-200 p-3 dark:border-slate-800">
              <div className="flex items-center gap-3">
                {darkMode ? (
                  <Moon className="h-4 w-4 text-amber-400" />
                ) : (
                  <Sun className="h-4 w-4 text-amber-500" />
                )}
                <div>
                  <div className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                    Appearance Theme
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {darkMode ? 'Dark mode enabled' : 'Light mode enabled'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={onToggleDarkMode}
                className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Switch to {darkMode ? 'Light' : 'Dark'}
              </button>
            </div>
          </div>

          {/* Database Status */}
          {storageStatus && (
            <div className="flex items-center justify-between rounded-2xl bg-slate-50 px-3.5 py-2.5 text-[11px] text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
              <span className="flex items-center gap-1.5 font-medium">
                <Database className="h-3.5 w-3.5 text-indigo-500" />
                Database Mode:
              </span>
              <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">
                {storageStatus.mode === 'supabase' ? 'Supabase Connected' : 'Local Fallback (add SUPABASE_URL)'}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
