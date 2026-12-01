import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import {
  ArrowDown,
  Bell,
  ChevronDown,
  ChevronUp,
  LogOut,
  MessageSquare,
  Pin,
  PinOff,
  Search,
  Send,
  Settings,
  Smile,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { api } from '../utils/api';
import {
  playNotificationChime,
  requestBrowserNotificationPermission,
  showBrowserNotification,
} from '../utils/notifications';
import {
  DEFAULT_FONT_FAMILY,
  DEFAULT_FONT_SIZE,
  QUICK_REACTIONS,
  resolveFontCss,
} from '../constants/fontsAndEmojis';
import { Avatar } from './Avatar';
import { EmojiPicker } from './EmojiPicker';
import { NotesBar } from './NotesBar';
import { ProfileModal } from './ProfileModal';
import { SettingsModal } from './SettingsModal';

function formatTime(iso) {
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

function HighlightText({ text, query }) {
  if (!query?.trim()) return text;
  const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const parts = String(text).split(new RegExp(`(${escaped})`, 'gi'));
  return parts.map((part, idx) =>
    part.toLowerCase() === query.toLowerCase() ? (
      <mark
        key={idx}
        className="rounded bg-amber-300/80 px-0.5 text-slate-900 dark:bg-amber-400/80"
      >
        {part}
      </mark>
    ) : (
      <React.Fragment key={idx}>{part}</React.Fragment>
    ),
  );
}

export function ChatWorkspace({
  initialBundle,
  activeRole,
  onLeave,
  darkMode,
  onToggleDarkMode,
  storageStatus,
}) {
  const [conversationsList, setConversationsList] = useState([]);
  const [unreadByConv, setUnreadByConv] = useState({});
  const [bundle, setBundle] = useState(initialBundle);

  const [composer, setComposer] = useState('');
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showPinnedDrawer, setShowPinnedDrawer] = useState(false);

  // Lookup messages state
  const [lookupOpen, setLookupOpen] = useState(false);
  const [lookupQuery, setLookupQuery] = useState('');
  const [lookupResults, setLookupResults] = useState([]);
  const [lookupIndex, setLookupIndex] = useState(0);
  const [highlightedMessageId, setHighlightedMessageId] = useState(null);

  // Presence & typing
  const [presence, setPresence] = useState({ visitorOnline: false, ownerOnline: false });
  const [otherTyping, setOtherTyping] = useState(false);

  // Notifications
  const [soundEnabled, setSoundEnabled] = useState(() => localStorage.getItem('chat_sound') !== 'false');
  const [desktopNotifEnabled, setDesktopNotifEnabled] = useState(
    () => localStorage.getItem('chat_desktop_notif') !== 'false',
  );
  const [notifPermission, setNotifPermission] = useState(
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported',
  );
  const [toast, setToast] = useState(null);
  const [unreadCount, setUnreadCount] = useState(0);

  // Local typography overrides synced with backend conversation settings
  const conversation = bundle?.conversation;
  const messages = bundle?.messages || [];
  const notes = bundle?.notes || [];
  const pinnedMessages = useMemo(() => messages.filter((m) => m.is_pinned), [messages]);

  const fontSize = conversation?.font_size || DEFAULT_FONT_SIZE;
  const fontFamily = conversation?.font_family || DEFAULT_FONT_FAMILY;

  const socketRef = useRef(null);
  const messageRefs = useRef(new Map());
  const messagesEndRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const activeConversationIdRef = useRef(conversation?.id);
  const soundEnabledRef = useRef(soundEnabled);
  const desktopNotifRef = useRef(desktopNotifEnabled);

  useEffect(() => {
    activeConversationIdRef.current = conversation?.id;
  }, [conversation?.id]);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
    localStorage.setItem('chat_sound', String(soundEnabled));
  }, [soundEnabled]);

  useEffect(() => {
    desktopNotifRef.current = desktopNotifEnabled;
    localStorage.setItem('chat_desktop_notif', String(desktopNotifEnabled));
  }, [desktopNotifEnabled]);

  // Apply font settings dynamically to root CSS variables
  useEffect(() => {
    document.documentElement.style.setProperty('--chat-font-size', `${fontSize}px`);
    document.documentElement.style.setProperty('--chat-font-family', resolveFontCss(fontFamily));
  }, [fontSize, fontFamily]);

  // Tab title notification & clear on focus
  useEffect(() => {
    if (unreadCount > 0) {
      document.title = `(${unreadCount}) New message — OwnerChat`;
    } else {
      document.title = 'OwnerChat — Direct Line to the Website Owner';
    }
  }, [unreadCount]);

  useEffect(() => {
    const onFocus = () => setUnreadCount(0);
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, []);

  // Keyboard shortcut Ctrl+K / Cmd+K for Lookup Messages
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setLookupOpen((prev) => !prev);
      }
      if (e.key === 'Escape' && lookupOpen) {
        setLookupOpen(false);
        setLookupQuery('');
        setLookupResults([]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lookupOpen]);

  const scrollToBottom = useCallback((smooth = true) => {
    messagesEndRef.current?.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto' });
  }, []);

  const jumpToMessage = useCallback((messageId) => {
    const el = messageRefs.current.get(messageId);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setHighlightedMessageId(messageId);
    setTimeout(() => {
      setHighlightedMessageId((curr) => (curr === messageId ? null : curr));
    }, 2200);
  }, []);

  // Load owner inbox conversations if in owner mode
  const refreshOwnerInbox = useCallback(async () => {
    if (activeRole !== 'owner') return;
    try {
      const list = await api.listOwnerConversations();
      setConversationsList(list);
      if (!activeConversationIdRef.current && list.length > 0) {
        const first = await api.getConversation(list[0].id);
        setBundle(first);
      }
    } catch {
      // ignore transient errors
    }
  }, [activeRole]);

  useEffect(() => {
    refreshOwnerInbox();
  }, [refreshOwnerInbox]);

  const triggerIncomingNotification = useCallback(
    (msg, convObj) => {
      if (msg.sender_role === activeRole || msg.sender_role === 'system') return;

      if (soundEnabledRef.current) {
        playNotificationChime();
      }

      if (document.hidden) {
        setUnreadCount((c) => c + 1);
      }

      const senderLabel = msg.sender_name || (msg.sender_role === 'owner' ? 'Website Owner' : 'Visitor');
      const avatarUrl =
        msg.sender_role === 'owner' ? convObj?.owner_avatar_url : convObj?.visitor_avatar_url;

      setToast({
        id: msg.id,
        sender: senderLabel,
        content: msg.content,
        avatarUrl,
      });
      setTimeout(() => {
        setToast((curr) => (curr?.id === msg.id ? null : curr));
      }, 4500);

      if (desktopNotifRef.current) {
        showBrowserNotification({
          title: `New message from ${senderLabel}`,
          body: msg.content,
          icon: avatarUrl,
          onClick: () => scrollToBottom(true),
        });
      }
    },
    [activeRole, scrollToBottom],
  );

  // Socket.IO connection
  useEffect(() => {
    // Socket.IO on Vercel Functions requires direct websocket transport (no HTTP long-polling)
    const socket = io('/', { transports: ['websocket'] });
    socketRef.current = socket;

    socket.on('connect', () => {
      if (activeRole === 'owner') {
        socket.emit('join_owner_room');
      }
      if (activeConversationIdRef.current) {
        socket.emit('join_conversation', {
          conversationId: activeConversationIdRef.current,
          role: activeRole,
        });
      }
    });

    socket.on('new_message', (msg) => {
      if (msg.conversation_id !== activeConversationIdRef.current) return;
      setBundle((prev) => {
        if (!prev) return prev;
        if (prev.messages.some((m) => m.id === msg.id)) return prev;
        triggerIncomingNotification(msg, prev.conversation);
        return { ...prev, messages: [...prev.messages, msg] };
      });
      setTimeout(() => scrollToBottom(true), 60);
    });

    socket.on('message_pinned', (updatedMsg) => {
      if (updatedMsg.conversation_id !== activeConversationIdRef.current) return;
      setBundle((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          messages: prev.messages.map((m) => (m.id === updatedMsg.id ? updatedMsg : m)),
        };
      });
    });

    socket.on('nickname_updated', ({ conversation: updatedConv }) => {
      if (!updatedConv || updatedConv.id !== activeConversationIdRef.current) return;
      setBundle((prev) => (prev ? { ...prev, conversation: updatedConv } : prev));
    });

    socket.on('avatar_updated', ({ conversation: updatedConv }) => {
      if (!updatedConv || updatedConv.id !== activeConversationIdRef.current) return;
      setBundle((prev) => (prev ? { ...prev, conversation: updatedConv } : prev));
    });

    socket.on('settings_updated', (updatedConv) => {
      if (!updatedConv || updatedConv.id !== activeConversationIdRef.current) return;
      setBundle((prev) => (prev ? { ...prev, conversation: updatedConv } : prev));
    });

    socket.on('note_updated', ({ conversationId, note, clearedRole }) => {
      if (conversationId !== activeConversationIdRef.current) return;
      setBundle((prev) => {
        if (!prev) return prev;
        let nextNotes = [...prev.notes];
        if (clearedRole) {
          nextNotes = nextNotes.filter((n) => n.author_role !== clearedRole);
        } else if (note) {
          const exists = nextNotes.some((n) => n.author_role === note.author_role);
          nextNotes = exists
            ? nextNotes.map((n) => (n.author_role === note.author_role ? note : n))
            : [...nextNotes, note];
        }
        return { ...prev, notes: nextNotes };
      });
    });

    socket.on('presence_update', (p) => {
      if (p.conversationId === activeConversationIdRef.current) {
        setPresence({ visitorOnline: p.visitorOnline, ownerOnline: p.ownerOnline });
      }
    });

    socket.on('typing_indicator', ({ conversationId, role, isTyping }) => {
      if (conversationId === activeConversationIdRef.current && role !== activeRole) {
        setOtherTyping(Boolean(isTyping));
      }
    });

    socket.on('owner_inbox_update', (payload) => {
      if (activeRole !== 'owner') return;
      refreshOwnerInbox();
      if (
        payload?.lastMessage &&
        payload.lastMessage.sender_role === 'visitor' &&
        payload.conversationId !== activeConversationIdRef.current
      ) {
        setUnreadByConv((prev) => ({
          ...prev,
          [payload.conversationId]: (prev[payload.conversationId] || 0) + 1,
        }));
        triggerIncomingNotification(payload.lastMessage, null);
      }
    });

    return () => {
      socket.disconnect();
    };
  }, [activeRole, refreshOwnerInbox, scrollToBottom, triggerIncomingNotification]);

  // Join active conversation room whenever conversation changes
  useEffect(() => {
    if (!conversation?.id || !socketRef.current) return;
    socketRef.current.emit('join_conversation', {
      conversationId: conversation.id,
      role: activeRole,
    });
    setOtherTyping(false);
    setTimeout(() => scrollToBottom(false), 60);
  }, [conversation?.id, activeRole, scrollToBottom]);

  // Lookup Messages execution (debounced API + fallback local match)
  useEffect(() => {
    if (!lookupOpen || !conversation?.id) return;
    const q = lookupQuery.trim();
    if (!q) {
      setLookupResults([]);
      setLookupIndex(0);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const results = await api.searchMessages(conversation.id, q);
        setLookupResults(results);
        setLookupIndex(0);
        if (results.length > 0) {
          jumpToMessage(results[0].id);
        }
      } catch {
        // ignore
      }
    }, 180);
    return () => clearTimeout(timer);
  }, [lookupQuery, lookupOpen, conversation?.id, jumpToMessage]);

  const handleSwitchConversation = async (convId) => {
    const next = await api.getConversation(convId);
    setBundle(next);
    setUnreadByConv((prev) => ({ ...prev, [convId]: 0 }));
    setLookupOpen(false);
    setLookupQuery('');
    setShowPinnedDrawer(false);
  };

  const handleSend = async (e) => {
    e?.preventDefault();
    const trimmed = composer.trim();
    if (!trimmed || !conversation?.id) return;

    setComposer('');
    setShowEmojiPicker(false);
    socketRef.current?.emit('typing', {
      conversationId: conversation.id,
      role: activeRole,
      isTyping: false,
    });

    try {
      const created = await api.sendMessage(conversation.id, {
        senderRole: activeRole,
        content: trimmed,
      });
      setBundle((prev) => {
        if (!prev || prev.messages.some((m) => m.id === created.id)) return prev;
        return { ...prev, messages: [...prev.messages, created] };
      });
      setTimeout(() => scrollToBottom(true), 40);
    } catch (err) {
      setComposer(trimmed);
      alert(err.message);
    }
  };

  const handleQuickEmojiSend = async (emoji) => {
    if (!conversation?.id) return;
    const created = await api.sendMessage(conversation.id, {
      senderRole: activeRole,
      content: emoji,
    });
    setBundle((prev) => {
      if (!prev || prev.messages.some((m) => m.id === created.id)) return prev;
      return { ...prev, messages: [...prev.messages, created] };
    });
    setTimeout(() => scrollToBottom(true), 40);
  };

  const handleTypingChange = (val) => {
    setComposer(val);
    if (!conversation?.id || !socketRef.current) return;

    socketRef.current.emit('typing', {
      conversationId: conversation.id,
      role: activeRole,
      isTyping: val.trim().length > 0,
    });

    clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      socketRef.current?.emit('typing', {
        conversationId: conversation.id,
        role: activeRole,
        isTyping: false,
      });
    }, 1500);
  };

  const handleTogglePin = async (messageId) => {
    if (!conversation?.id) return;
    const updated = await api.togglePinMessage(conversation.id, messageId, activeRole);
    setBundle((prev) =>
      prev
        ? { ...prev, messages: prev.messages.map((m) => (m.id === updated.id ? updated : m)) }
        : prev,
    );
  };

  const handleToggleDesktopNotif = async () => {
    if (notifPermission !== 'granted') {
      const perm = await requestBrowserNotificationPermission();
      setNotifPermission(perm);
      if (perm === 'granted') {
        setDesktopNotifEnabled(true);
      }
      return;
    }
    setDesktopNotifEnabled((prev) => !prev);
  };

  if (!conversation) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-6 text-center dark:bg-slate-950 dark:text-slate-100">
        <Users className="mb-3 h-12 w-12 text-indigo-500" />
        <h2 className="text-lg font-bold">Owner Desk Ready</h2>
        <p className="mt-1 max-w-sm text-sm text-slate-500">
          No visitors have started a conversation yet. As soon as a visitor types their name, their chat will appear here automatically.
        </p>
        <button
          type="button"
          onClick={onLeave}
          className="mt-5 rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold hover:bg-slate-100 dark:border-slate-800 dark:hover:bg-slate-800"
        >
          Back to Welcome Screen
        </button>
      </div>
    );
  }

  const otherRole = activeRole === 'owner' ? 'visitor' : 'owner';
  const otherName =
    otherRole === 'owner' ? conversation.owner_nickname : conversation.visitor_nickname;
  const otherAvatar =
    otherRole === 'owner' ? conversation.owner_avatar_url : conversation.visitor_avatar_url;
  const otherOnline = otherRole === 'owner' ? presence.ownerOnline : presence.visitorOnline;

  const myName =
    activeRole === 'owner' ? conversation.owner_nickname : conversation.visitor_nickname;
  const myAvatar =
    activeRole === 'owner' ? conversation.owner_avatar_url : conversation.visitor_avatar_url;

  return (
    <div className="flex h-screen overflow-hidden bg-slate-100 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Owner Inbox Sidebar */}
      {activeRole === 'owner' && (
        <aside className="hidden w-72 shrink-0 flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 md:flex">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3.5 dark:border-slate-800">
            <div>
              <h2 className="text-sm font-bold">Visitor Inbox</h2>
              <p className="text-[11px] text-slate-500">{conversationsList.length} active chats</p>
            </div>
            <button
              type="button"
              onClick={onLeave}
              title="Exit Owner Desk"
              className="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-rose-500 dark:hover:bg-slate-800"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-2 space-y-1 custom-scrollbar">
            {conversationsList.map((conv) => {
              const isSelected = conv.id === conversation.id;
              const unread = unreadByConv[conv.id] || 0;
              const visitorNote = conv.notes?.find((n) => n.author_role === 'visitor');
              return (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => handleSwitchConversation(conv.id)}
                  className={`flex w-full items-center gap-3 rounded-2xl p-2.5 text-left transition ${
                    isSelected
                      ? 'bg-indigo-50 ring-1 ring-indigo-200 dark:bg-indigo-500/15 dark:ring-indigo-500/30'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/70'
                  }`}
                >
                  <Avatar src={conv.visitor_avatar_url} name={conv.visitor_nickname} size="md" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="truncate text-xs font-bold text-slate-800 dark:text-slate-100">
                        {conv.visitor_nickname}
                      </span>
                      {unread > 0 && (
                        <span className="rounded-full bg-indigo-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                          {unread}
                        </span>
                      )}
                    </div>
                    {visitorNote ? (
                      <p className="truncate text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                        Note: {visitorNote.content}
                      </p>
                    ) : (
                      <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                        {conv.lastMessage?.content || 'No messages yet'}
                      </p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </aside>
      )}

      {/* Main Chat Container */}
      <main className="relative flex flex-1 flex-col overflow-hidden bg-white dark:bg-slate-900/95">
        {/* Top Header */}
        <header className="flex items-center justify-between gap-3 border-b border-slate-200/80 bg-white/90 px-4 py-3 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-900/90">
          <div className="flex min-w-0 items-center gap-3">
            <Avatar src={otherAvatar} name={otherName} size="md" online={otherOnline} />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="truncate text-sm font-bold text-slate-900 dark:text-slate-100">
                  {otherName}
                </h1>
                {otherRole === 'visitor' && conversation.visitor_name !== conversation.visitor_nickname && (
                  <span className="hidden rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500 dark:bg-slate-800 sm:inline">
                    ({conversation.visitor_name})
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {otherTyping ? (
                  <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                    typing...
                  </span>
                ) : otherOnline ? (
                  <span className="text-emerald-600 dark:text-emerald-400">Online now</span>
                ) : (
                  'Offline • Messages will notify on arrival'
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {/* Notification Permission Pill if not yet granted */}
            {notifPermission === 'default' && (
              <button
                type="button"
                onClick={handleToggleDesktopNotif}
                className="hidden items-center gap-1 rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] font-semibold text-amber-700 transition hover:bg-amber-100 dark:border-amber-500/30 dark:bg-amber-950/40 dark:text-amber-300 lg:inline-flex"
              >
                <Bell className="h-3.5 w-3.5" /> Enable Alerts
              </button>
            )}

            {/* Lookup Messages Button */}
            <button
              type="button"
              onClick={() => setLookupOpen((prev) => !prev)}
              title="Lookup messages (Ctrl+K)"
              className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-semibold transition ${
                lookupOpen
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              <Search className="h-4 w-4" />
              <span className="hidden sm:inline">Lookup</span>
            </button>

            {/* Pinned Messages Button */}
            <button
              type="button"
              onClick={() => setShowPinnedDrawer((prev) => !prev)}
              title="Pinned messages"
              className={`relative inline-flex items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-semibold transition ${
                showPinnedDrawer
                  ? 'bg-amber-500 text-white'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              <Pin className="h-4 w-4" />
              <span className="hidden sm:inline">Pinned</span>
              {pinnedMessages.length > 0 && (
                <span
                  className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold ${
                    showPinnedDrawer
                      ? 'bg-white text-amber-600'
                      : 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300'
                  }`}
                >
                  {pinnedMessages.length}
                </span>
              )}
            </button>

            {/* My Profile (Nickname + Self-upload Avatar) */}
            <button
              type="button"
              onClick={() => setShowProfileModal(true)}
              title="Change nickname & profile picture"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200/80 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50/50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <Avatar src={myAvatar} name={myName} size="xs" />
              <span className="hidden max-w-[90px] truncate md:inline">{myName}</span>
              <UserCog className="h-3.5 w-3.5 text-slate-400" />
            </button>

            {/* Settings */}
            <button
              type="button"
              onClick={() => setShowSettingsModal(true)}
              title="Font & notification settings"
              className="rounded-xl p-2 text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Settings className="h-4 w-4" />
            </button>

            {activeRole === 'visitor' && (
              <button
                type="button"
                onClick={onLeave}
                title="Switch user / Exit"
                className="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-rose-500 dark:hover:bg-slate-800"
              >
                <LogOut className="h-4 w-4" />
              </button>
            )}
          </div>
        </header>

        {/* Expandable Lookup Messages Bar */}
        {lookupOpen && (
          <div className="flex items-center gap-2 border-b border-indigo-200/70 bg-indigo-50/70 px-4 py-2 dark:border-indigo-500/20 dark:bg-indigo-950/30 animate-fade-up">
            <Search className="h-4 w-4 shrink-0 text-indigo-500" />
            <input
              type="text"
              autoFocus
              value={lookupQuery}
              onChange={(e) => setLookupQuery(e.target.value)}
              placeholder="Lookup messages in this conversation..."
              className="flex-1 bg-transparent text-sm text-slate-800 outline-none placeholder:text-slate-400 dark:text-slate-100"
            />
            {lookupQuery.trim() && (
              <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                {lookupResults.length === 0
                  ? '0 matches'
                  : `${lookupIndex + 1} / ${lookupResults.length}`}
              </span>
            )}
            <button
              type="button"
              disabled={lookupResults.length === 0}
              onClick={() => {
                const next = (lookupIndex - 1 + lookupResults.length) % lookupResults.length;
                setLookupIndex(next);
                jumpToMessage(lookupResults[next].id);
              }}
              className="rounded-lg p-1 text-slate-600 hover:bg-white disabled:opacity-40 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <ChevronUp className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={lookupResults.length === 0}
              onClick={() => {
                const next = (lookupIndex + 1) % lookupResults.length;
                setLookupIndex(next);
                jumpToMessage(lookupResults[next].id);
              }}
              className="rounded-lg p-1 text-slate-600 hover:bg-white disabled:opacity-40 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <ChevronDown className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setLookupOpen(false);
                setLookupQuery('');
                setLookupResults([]);
              }}
              className="rounded-lg p-1 text-slate-500 hover:bg-white dark:hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Shared Notes Bar (60 chars max) */}
        <NotesBar
          conversation={conversation}
          notes={notes}
          activeRole={activeRole}
          onSaveNote={async (content) => {
            const note = await api.shareNote(conversation.id, { role: activeRole, content });
            setBundle((prev) => {
              if (!prev) return prev;
              const exists = prev.notes.some((n) => n.author_role === note.author_role);
              const nextNotes = exists
                ? prev.notes.map((n) => (n.author_role === note.author_role ? note : n))
                : [...prev.notes, note];
              return { ...prev, notes: nextNotes };
            });
          }}
          onClearNote={async () => {
            await api.clearNote(conversation.id, activeRole);
            setBundle((prev) =>
              prev
                ? { ...prev, notes: prev.notes.filter((n) => n.author_role !== activeRole) }
                : prev,
            );
          }}
        />

        {/* Collapsible Pinned Messages Drawer */}
        {showPinnedDrawer && (
          <div className="border-b border-amber-200/80 bg-amber-50/70 px-4 py-2.5 dark:border-amber-500/20 dark:bg-amber-950/20 animate-fade-up">
            <div className="mb-1.5 flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-bold text-amber-800 dark:text-amber-300">
                <Pin className="h-3.5 w-3.5" /> Pinned Messages ({pinnedMessages.length})
              </span>
              <button
                type="button"
                onClick={() => setShowPinnedDrawer(false)}
                className="text-xs text-amber-700 hover:underline dark:text-amber-300"
              >
                Hide
              </button>
            </div>
            {pinnedMessages.length === 0 ? (
              <p className="text-xs text-amber-700/80 dark:text-amber-300/70">
                No pinned messages yet. Hover any message and click the pin icon to highlight important texts here.
              </p>
            ) : (
              <div className="max-h-36 space-y-1.5 overflow-y-auto custom-scrollbar">
                {pinnedMessages.map((pm) => (
                  <div
                    key={`pin-${pm.id}`}
                    className="flex items-center justify-between gap-2 rounded-xl bg-white/90 px-3 py-1.5 text-xs shadow-sm dark:bg-slate-900/90"
                  >
                    <button
                      type="button"
                      onClick={() => jumpToMessage(pm.id)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <span className="mr-1.5 font-semibold text-indigo-600 dark:text-indigo-400">
                        {pm.sender_name}:
                      </span>
                      <span className="truncate text-slate-700 dark:text-slate-200">
                        {pm.content}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleTogglePin(pm.id)}
                      title="Unpin message"
                      className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-500 dark:hover:bg-rose-950/40"
                    >
                      <PinOff className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Messages Feed */}
        <div
          className="chat-typography flex-1 space-y-3 overflow-y-auto bg-gradient-to-b from-slate-50/70 to-white px-4 py-5 custom-scrollbar dark:from-slate-950/40 dark:to-slate-900"
          style={{ fontSize: `${fontSize}px`, fontFamily: resolveFontCss(fontFamily) }}
        >
          {messages.length === 0 && (
            <div className="flex h-full flex-col items-center justify-center text-center text-slate-400">
              <MessageSquare className="mb-2 h-10 w-10 opacity-40" />
              <p className="text-sm font-medium">Start your conversation with {otherName}</p>
            </div>
          )}

          {messages.map((msg) => {
            if (msg.sender_role === 'system') {
              return (
                <div key={msg.id} className="flex justify-center py-1">
                  <span className="rounded-full bg-slate-200/70 px-3 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                    {msg.content}
                  </span>
                </div>
              );
            }

            const isMine = msg.sender_role === activeRole;
            const senderAvatar =
              msg.sender_role === 'owner'
                ? conversation.owner_avatar_url
                : conversation.visitor_avatar_url;
            const senderDisplayName =
              msg.sender_role === 'owner'
                ? conversation.owner_nickname
                : conversation.visitor_nickname;
            const isHighlighted = highlightedMessageId === msg.id;
            const isLargeEmoji = msg.message_type === 'emoji' && [...msg.content.trim()].length <= 4;

            return (
              <div
                key={msg.id}
                ref={(el) => {
                  if (el) messageRefs.current.set(msg.id, el);
                  else messageRefs.current.delete(msg.id);
                }}
                className={`group flex items-end gap-2.5 animate-fade-up ${
                  isMine ? 'flex-row-reverse' : 'flex-row'
                }`}
              >
                <Avatar src={senderAvatar} name={senderDisplayName} size="sm" />

                <div className={`flex max-w-[75%] flex-col ${isMine ? 'items-end' : 'items-start'}`}>
                  <div className="mb-1 flex items-center gap-2 px-1 text-[11px] text-slate-400">
                    <span className="font-semibold text-slate-600 dark:text-slate-300">
                      {senderDisplayName}
                    </span>
                    <span>{formatTime(msg.created_at)}</span>
                    {msg.is_pinned && (
                      <span className="inline-flex items-center gap-0.5 font-semibold text-amber-600 dark:text-amber-400">
                        <Pin className="h-2.5 w-2.5" /> Pinned
                      </span>
                    )}
                  </div>

                  <div className="relative flex items-center gap-1.5">
                    {isMine && (
                      <button
                        type="button"
                        onClick={() => handleTogglePin(msg.id)}
                        title={msg.is_pinned ? 'Unpin message' : 'Pin message'}
                        className="rounded-lg p-1.5 text-slate-400 opacity-0 transition hover:bg-slate-200/70 hover:text-amber-600 group-hover:opacity-100 dark:hover:bg-slate-800"
                      >
                        {msg.is_pinned ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
                      </button>
                    )}

                    <div
                      className={`rounded-2xl px-4 py-2.5 leading-relaxed shadow-sm transition ${
                        isLargeEmoji
                          ? 'bg-transparent px-1 py-0 text-4xl shadow-none'
                          : isMine
                            ? 'rounded-br-md bg-gradient-to-br from-indigo-600 to-violet-600 text-white'
                            : 'rounded-bl-md border border-slate-200/80 bg-white text-slate-800 dark:border-slate-800 dark:bg-slate-800 dark:text-slate-100'
                      } ${isHighlighted ? 'ring-4 ring-amber-400 animate-pulse-ring' : ''}`}
                    >
                      <p className="whitespace-pre-wrap break-words">
                        <HighlightText text={msg.content} query={lookupOpen ? lookupQuery : ''} />
                      </p>
                    </div>

                    {!isMine && (
                      <button
                        type="button"
                        onClick={() => handleTogglePin(msg.id)}
                        title={msg.is_pinned ? 'Unpin message' : 'Pin message'}
                        className="rounded-lg p-1.5 text-slate-400 opacity-0 transition hover:bg-slate-200/70 hover:text-amber-600 group-hover:opacity-100 dark:hover:bg-slate-800"
                      >
                        {msg.is_pinned ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
          <div ref={messagesEndRef} />
        </div>

        {/* Floating In-App Notification Toast */}
        {toast && (
          <button
            type="button"
            onClick={() => {
              setToast(null);
              scrollToBottom(true);
            }}
            className="absolute right-4 top-20 z-30 flex max-w-xs items-center gap-3 rounded-2xl border border-indigo-200 bg-white/95 p-3 text-left shadow-xl backdrop-blur-md transition hover:scale-[1.02] dark:border-indigo-500/30 dark:bg-slate-900/95 animate-fade-up"
          >
            <Avatar src={toast.avatarUrl} name={toast.sender} size="sm" online />
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
                {toast.sender}
              </div>
              <div className="truncate text-xs text-slate-700 dark:text-slate-200">
                {toast.content}
              </div>
            </div>
            <ArrowDown className="h-4 w-4 shrink-0 text-slate-400" />
          </button>
        )}

        {/* Composer */}
        <footer className="relative border-t border-slate-200/80 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
          {/* Quick Emoji Reaction Bar */}
          <div className="mb-2 flex items-center gap-1.5 overflow-x-auto pb-0.5">
            <span className="text-[11px] font-medium text-slate-400">Quick emoji:</span>
            {QUICK_REACTIONS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => handleQuickEmojiSend(emoji)}
                className="rounded-full bg-slate-100 px-2 py-0.5 text-sm transition hover:scale-110 hover:bg-indigo-50 dark:bg-slate-800 dark:hover:bg-indigo-500/20"
                title={`Send ${emoji}`}
              >
                {emoji}
              </button>
            ))}
          </div>

          <form onSubmit={handleSend} className="relative flex items-end gap-2">
            {showEmojiPicker && (
              <EmojiPicker
                onSelect={(emoji) => setComposer((prev) => `${prev}${emoji}`)}
                onClose={() => setShowEmojiPicker(false)}
              />
            )}

            <button
              type="button"
              onClick={() => setShowEmojiPicker((prev) => !prev)}
              title="Insert emoji"
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border transition ${
                showEmojiPicker
                  ? 'border-indigo-500 bg-indigo-50 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300'
                  : 'border-slate-200 bg-slate-50 text-slate-500 hover:text-indigo-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              <Smile className="h-5 w-5" />
            </button>

            <textarea
              rows={1}
              value={composer}
              onChange={(e) => handleTypingChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              style={{ fontSize: `${fontSize}px`, fontFamily: resolveFontCss(fontFamily) }}
              placeholder={`Message ${otherName}... (Enter to send)`}
              className="max-h-32 min-h-[44px] flex-1 resize-none rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/10 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-800"
            />

            <button
              type="submit"
              disabled={!composer.trim()}
              className="flex h-11 shrink-0 items-center gap-1.5 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 text-xs font-semibold text-white shadow-md shadow-indigo-500/20 transition hover:from-indigo-500 hover:to-violet-500 disabled:opacity-40"
            >
              <Send className="h-4 w-4" />
              <span className="hidden sm:inline">Send</span>
            </button>
          </form>
        </footer>
      </main>

      {/* Modals */}
      <ProfileModal
        key={`${conversation.id}-${activeRole}-${showProfileModal}`}
        open={showProfileModal}
        onClose={() => setShowProfileModal(false)}
        conversation={conversation}
        activeRole={activeRole}
        onSaveNickname={async (nickname) => {
          const res = await api.updateNickname(conversation.id, { role: activeRole, nickname });
          setBundle((prev) => {
            if (!prev) return prev;
            const nextMsgs =
              res.systemMessage && !prev.messages.some((m) => m.id === res.systemMessage.id)
                ? [...prev.messages, res.systemMessage]
                : prev.messages;
            return { ...prev, conversation: res.conversation, messages: nextMsgs };
          });
        }}
        onUploadAvatar={async (file) => {
          const res = await api.uploadAvatar(conversation.id, activeRole, file);
          setBundle((prev) => (prev ? { ...prev, conversation: res.conversation } : prev));
        }}
      />

      <SettingsModal
        open={showSettingsModal}
        onClose={() => setShowSettingsModal(false)}
        fontSize={fontSize}
        fontFamily={fontFamily}
        onChangeTypography={async (nextSize, nextFamily) => {
          setBundle((prev) =>
            prev
              ? {
                  ...prev,
                  conversation: {
                    ...prev.conversation,
                    font_size: nextSize,
                    font_family: nextFamily,
                  },
                }
              : prev,
          );
          await api.updateSettings(conversation.id, {
            fontSize: nextSize,
            fontFamily: nextFamily,
          });
        }}
        soundEnabled={soundEnabled}
        onToggleSound={() => setSoundEnabled((s) => !s)}
        desktopNotifEnabled={desktopNotifEnabled}
        notifPermission={notifPermission}
        onToggleDesktopNotif={handleToggleDesktopNotif}
        darkMode={darkMode}
        onToggleDarkMode={onToggleDarkMode}
        storageStatus={storageStatus}
      />
    </div>
  );
}
