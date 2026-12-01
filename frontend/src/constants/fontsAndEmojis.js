export const DEFAULT_FONT_SIZE = 14;
export const DEFAULT_FONT_FAMILY = 'Open-Sans';

export const FONT_OPTIONS = [
  {
    id: 'Open-Sans',
    label: 'Open Sans (Default)',
    css: "'Open Sans', system-ui, -apple-system, sans-serif",
    sample: 'Clean, friendly & balanced',
  },
  {
    id: 'Inter',
    label: 'Inter',
    css: "'Inter', system-ui, -apple-system, sans-serif",
    sample: 'Crisp modern interface',
  },
  {
    id: 'Roboto',
    label: 'Roboto',
    css: "'Roboto', system-ui, -apple-system, sans-serif",
    sample: 'Classic geometric clarity',
  },
  {
    id: 'Poppins',
    label: 'Poppins',
    css: "'Poppins', system-ui, -apple-system, sans-serif",
    sample: 'Warm & rounded aesthetic',
  },
  {
    id: 'Nunito',
    label: 'Nunito',
    css: "'Nunito', system-ui, -apple-system, sans-serif",
    sample: 'Soft conversational feel',
  },
  {
    id: 'JetBrains-Mono',
    label: 'JetBrains Mono',
    css: "'JetBrains Mono', monospace",
    sample: 'Developer monospace',
  },
  {
    id: 'Merriweather',
    label: 'Merriweather',
    css: "'Merriweather', Georgia, serif",
    sample: 'Editorial serif',
  },
];

export const FONT_SIZE_PRESETS = [12, 13, 14, 15, 16, 18, 20];

export function resolveFontCss(fontId) {
  return FONT_OPTIONS.find((f) => f.id === fontId)?.css || FONT_OPTIONS[0].css;
}

export const QUICK_REACTIONS = ['👍', '❤️', '😂', '🎉', '🔥', '🙏'];

export const EMOJI_CATEGORIES = [
  {
    id: 'smileys',
    label: 'Smileys',
    icon: '😊',
    emojis: [
      '😀', '😄', '😁', '😆', '😅', '😂', '🤣', '😊', '😇', '🙂',
      '😉', '😍', '🥰', '😘', '😋', '😎', '🤩', '🥳', '🤔', '🤨',
      '😐', '😏', '😌', '😴', '🤯', '😮', '😢', '😭', '😤', '🙏',
    ],
  },
  {
    id: 'gestures',
    label: 'Gestures',
    icon: '👋',
    emojis: [
      '👋', '🤚', '✋', '👌', '🤌', '✌️', '🤞', '🤟', '🤘', '🤙',
      '👍', '👎', '👏', '🙌', '🫶', '🤝', '💪', '✍️', '👀', '🧠',
    ],
  },
  {
    id: 'hearts',
    label: 'Vibes',
    icon: '✨',
    emojis: [
      '❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '🤍', '💖', '✨',
      '🔥', '⚡', '🌟', '💫', '🎉', '🎊', '🎈', '🏆', '🥇', '💯',
    ],
  },
  {
    id: 'work',
    label: 'Objects',
    icon: '💻',
    emojis: [
      '💬', '📌', '📝', '💻', '🖥️', '📱', '☕', '🍵', '🍕', '🎧',
      '🚀', '🛠️', '⚙️', '🔔', '🔒', '🔑', '📦', '📊', '✅', '❌',
    ],
  },
];

export const NOTE_VIBE_SUGGESTIONS = [
  '☕ Grabbing coffee',
  '🚀 Building something cool',
  '💬 Open to chat!',
  '🎧 Listening to music',
  '⚡ Quick reply mode',
];
