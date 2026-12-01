import React, { useEffect, useState } from 'react';
import { api } from './utils/api';
import { NameGate } from './components/NameGate';
import { ChatWorkspace } from './components/ChatWorkspace';

export function App() {
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem('chat_dark_mode') === 'true');
  const [sessionState, setSessionState] = useState(null); // { role: 'visitor' | 'owner', bundle }
  const [storageStatus, setStorageStatus] = useState(null);
  const [restoring, setRestoring] = useState(true);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    localStorage.setItem('chat_dark_mode', String(darkMode));
  }, [darkMode]);

  useEffect(() => {
    api.getHealth().then((res) => setStorageStatus(res.storage)).catch(() => {});

    // Note: Visitors must type their name at least once on visit; if they already entered in this tab session, restore smoothly
    const savedConvId = sessionStorage.getItem('owner_chat_conv_id');
    const savedRole = sessionStorage.getItem('owner_chat_role');

    if (savedRole === 'owner') {
      api
        .listOwnerConversations()
        .then(async (list) => {
          if (list.length > 0) {
            const bundle = await api.getConversation(list[0].id);
            setSessionState({ role: 'owner', bundle });
          } else {
            setSessionState({ role: 'owner', bundle: null });
          }
        })
        .catch(() => sessionStorage.removeItem('owner_chat_role'))
        .finally(() => setRestoring(false));
      return;
    }

    if (savedConvId && savedRole === 'visitor') {
      api
        .getConversation(savedConvId)
        .then((bundle) => setSessionState({ role: 'visitor', bundle }))
        .catch(() => {
          sessionStorage.removeItem('owner_chat_conv_id');
          sessionStorage.removeItem('owner_chat_role');
        })
        .finally(() => setRestoring(false));
      return;
    }

    setRestoring(false);
  }, []);

  const handleEnterVisitor = async ({ name, avatarFile }) => {
    const existingSessionId = localStorage.getItem('owner_chat_visitor_session_id');
    let bundle = await api.enterChat({ name, sessionId: existingSessionId });

    if (avatarFile) {
      const uploadRes = await api.uploadAvatar(bundle.conversation.id, 'visitor', avatarFile);
      bundle = { ...bundle, conversation: uploadRes.conversation };
    }

    localStorage.setItem('owner_chat_visitor_session_id', bundle.conversation.visitor_session_id);
    sessionStorage.setItem('owner_chat_conv_id', bundle.conversation.id);
    sessionStorage.setItem('owner_chat_role', 'visitor');
    setSessionState({ role: 'visitor', bundle });
  };

  const handleEnterOwner = async (passcode) => {
    await api.authOwner(passcode);
    const list = await api.listOwnerConversations();
    const bundle = list.length > 0 ? await api.getConversation(list[0].id) : null;
    sessionStorage.setItem('owner_chat_role', 'owner');
    setSessionState({ role: 'owner', bundle });
  };

  const handleLeave = () => {
    sessionStorage.removeItem('owner_chat_conv_id');
    sessionStorage.removeItem('owner_chat_role');
    setSessionState(null);
  };

  if (restoring) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm font-medium text-slate-500 dark:bg-slate-950 dark:text-slate-400">
        Loading OwnerChat...
      </div>
    );
  }

  if (!sessionState) {
    return (
      <NameGate
        onEnterVisitor={handleEnterVisitor}
        onEnterOwner={handleEnterOwner}
        darkMode={darkMode}
      />
    );
  }

  return (
    <ChatWorkspace
      initialBundle={sessionState.bundle}
      activeRole={sessionState.role}
      onLeave={handleLeave}
      darkMode={darkMode}
      onToggleDarkMode={() => setDarkMode((d) => !d)}
      storageStatus={storageStatus}
    />
  );
}

export default App;
