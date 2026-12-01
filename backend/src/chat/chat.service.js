import {
  BadRequestException,
  Dependencies,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';
import { SupabaseService } from '../config/supabase.service';

const ALLOWED_FONT_FAMILIES = new Set([
  'Open-Sans',
  'Inter',
  'Roboto',
  'Poppins',
  'Nunito',
  'JetBrains-Mono',
  'Merriweather',
]);

function isPureEmoji(text) {
  const stripped = text.replace(/\s+/g, '');
  if (!stripped) return false;
  // Matches sequences of Extended_Pictographic emojis (with ZWJ / variation selectors / skin tones)
  const emojiOnlyRegex = /^(?:\p{Extended_Pictographic}|\uFE0F|\u200D|\p{Emoji_Modifier})+$/u;
  return emojiOnlyRegex.test(stripped);
}

@Injectable()
@Dependencies(SupabaseService)
export class ChatService {
  constructor(supabaseService) {
    this.db = supabaseService;
  }

  verifyOwnerPasscode(passcode) {
    const expected = process.env.OWNER_PASSCODE || 'owner123';
    if (!passcode || passcode !== expected) {
      throw new UnauthorizedException('Invalid owner passcode');
    }
    return { authenticated: true };
  }

  async enterChat({ name, sessionId, avatarUrl }) {
    const cleanName = String(name || '').trim();
    if (!cleanName || cleanName.length > 40) {
      throw new BadRequestException('Please enter a valid name (1 to 40 characters).');
    }

    const resolvedSessionId = sessionId && /^[0-9a-f-]{36}$/i.test(sessionId) ? sessionId : uuidv4();

    if (this.db.isSupabaseActive()) {
      const { data: existing } = await this.db.client
        .from('conversations')
        .select('*')
        .eq('visitor_session_id', resolvedSessionId)
        .maybeSingle();

      if (existing) {
        if (existing.visitor_name !== cleanName) {
          await this.db.client
            .from('conversations')
            .update({
              visitor_name: cleanName,
              visitor_nickname: cleanName,
              updated_at: new Date().toISOString(),
            })
            .eq('id', existing.id);
        }
        return this.getConversationBundle(existing.id);
      }

      const { data: created, error } = await this.db.client
        .from('conversations')
        .insert({
          visitor_session_id: resolvedSessionId,
          visitor_name: cleanName,
          visitor_nickname: cleanName,
          visitor_avatar_url: avatarUrl || null,
          owner_nickname: 'Website Owner',
          font_size: 14,
          font_family: 'Open-Sans',
        })
        .select('*')
        .single();

      if (error) {
        throw new BadRequestException(error.message);
      }

      // Friendly welcome message from the Website Owner
      await this.db.client.from('messages').insert({
        conversation_id: created.id,
        sender_role: 'owner',
        sender_name: created.owner_nickname,
        content: `Hi ${cleanName}! Welcome — feel free to message me anytime.`,
        message_type: 'text',
      });

      return this.getConversationBundle(created.id);
    }

    // Local fallback
    const store = this.db.readLocalStore();
    let conversation = store.conversations.find((c) => c.visitor_session_id === resolvedSessionId);

    if (!conversation) {
      const now = new Date().toISOString();
      conversation = {
        id: uuidv4(),
        visitor_session_id: resolvedSessionId,
        visitor_name: cleanName,
        visitor_nickname: cleanName,
        visitor_avatar_url: avatarUrl || null,
        owner_nickname: 'Website Owner',
        owner_avatar_url: null,
        font_size: 14,
        font_family: 'Open-Sans',
        created_at: now,
        updated_at: now,
      };
      store.conversations.push(conversation);
      store.messages.push({
        id: uuidv4(),
        conversation_id: conversation.id,
        sender_role: 'owner',
        sender_name: conversation.owner_nickname,
        content: `Hi ${cleanName}! Welcome — feel free to message me anytime.`,
        message_type: 'text',
        is_pinned: false,
        pinned_at: null,
        pinned_by: null,
        created_at: now,
      });
      this.db.writeLocalStore(store);
    } else if (conversation.visitor_name !== cleanName) {
      conversation.visitor_name = cleanName;
      conversation.visitor_nickname = cleanName;
      conversation.updated_at = new Date().toISOString();
      this.db.writeLocalStore(store);
    }

    return this.getConversationBundle(conversation.id);
  }

  async getConversationBundle(conversationId) {
    if (this.db.isSupabaseActive()) {
      const { data: conversation, error } = await this.db.client
        .from('conversations')
        .select('*')
        .eq('id', conversationId)
        .single();

      if (error || !conversation) {
        throw new NotFoundException('Conversation not found');
      }

      const [messagesRes, notesRes] = await Promise.all([
        this.db.client
          .from('messages')
          .select('*')
          .eq('conversation_id', conversationId)
          .order('created_at', { ascending: true }),
        this.db.client
          .from('notes')
          .select('*')
          .eq('conversation_id', conversationId),
      ]);

      const messages = messagesRes.data || [];
      const pinnedMessages = messages.filter((m) => m.is_pinned);
      const notes = notesRes.data || [];

      return { conversation, messages, pinnedMessages, notes };
    }

    const store = this.db.readLocalStore();
    const conversation = store.conversations.find((c) => c.id === conversationId);
    if (!conversation) {
      throw new NotFoundException('Conversation not found');
    }

    const messages = store.messages
      .filter((m) => m.conversation_id === conversationId)
      .sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
    const pinnedMessages = messages.filter((m) => m.is_pinned);
    const notes = store.notes.filter((n) => n.conversation_id === conversationId);

    return { conversation, messages, pinnedMessages, notes };
  }

  async listOwnerConversations() {
    if (this.db.isSupabaseActive()) {
      const { data: conversations, error } = await this.db.client
        .from('conversations')
        .select('*')
        .order('updated_at', { ascending: false });

      if (error) {
        throw new BadRequestException(error.message);
      }

      const ids = (conversations || []).map((c) => c.id);
      if (ids.length === 0) return [];

      const [messagesRes, notesRes] = await Promise.all([
        this.db.client
          .from('messages')
          .select('*')
          .in('conversation_id', ids)
          .order('created_at', { ascending: false }),
        this.db.client.from('notes').select('*').in('conversation_id', ids),
      ]);

      const latestByConv = new Map();
      for (const msg of messagesRes.data || []) {
        if (!latestByConv.has(msg.conversation_id)) {
          latestByConv.set(msg.conversation_id, msg);
        }
      }

      const notesByConv = new Map();
      for (const note of notesRes.data || []) {
        const list = notesByConv.get(note.conversation_id) || [];
        list.push(note);
        notesByConv.set(note.conversation_id, list);
      }

      return conversations.map((c) => ({
        ...c,
        lastMessage: latestByConv.get(c.id) || null,
        notes: notesByConv.get(c.id) || [],
      }));
    }

    const store = this.db.readLocalStore();
    return [...store.conversations]
      .sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at))
      .map((c) => {
        const msgs = store.messages
          .filter((m) => m.conversation_id === c.id)
          .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
        const notes = store.notes.filter((n) => n.conversation_id === c.id);
        return {
          ...c,
          lastMessage: msgs[0] || null,
          notes,
        };
      });
  }

  async sendMessage({ conversationId, senderRole, content }) {
    if (!['visitor', 'owner'].includes(senderRole)) {
      throw new BadRequestException('Invalid sender role');
    }
    const cleanContent = String(content || '').trim();
    if (!cleanContent) {
      throw new BadRequestException('Message cannot be empty');
    }
    if (cleanContent.length > 2000) {
      throw new BadRequestException('Message exceeds 2000 characters');
    }

    const messageType = isPureEmoji(cleanContent) ? 'emoji' : 'text';
    const bundle = await this.getConversationBundle(conversationId);
    const senderName =
      senderRole === 'owner'
        ? bundle.conversation.owner_nickname
        : bundle.conversation.visitor_nickname;

    if (this.db.isSupabaseActive()) {
      const { data: msg, error } = await this.db.client
        .from('messages')
        .insert({
          conversation_id: conversationId,
          sender_role: senderRole,
          sender_name: senderName,
          content: cleanContent,
          message_type: messageType,
        })
        .select('*')
        .single();

      if (error) {
        throw new BadRequestException(error.message);
      }
      return msg;
    }

    const store = this.db.readLocalStore();
    const conv = store.conversations.find((c) => c.id === conversationId);
    if (!conv) throw new NotFoundException('Conversation not found');

    const now = new Date().toISOString();
    const msg = {
      id: uuidv4(),
      conversation_id: conversationId,
      sender_role: senderRole,
      sender_name: senderName,
      content: cleanContent,
      message_type: messageType,
      is_pinned: false,
      pinned_at: null,
      pinned_by: null,
      created_at: now,
    };
    store.messages.push(msg);
    conv.updated_at = now;
    this.db.writeLocalStore(store);
    return msg;
  }

  async togglePinMessage({ conversationId, messageId, role }) {
    const bundle = await this.getConversationBundle(conversationId);
    const actorName =
      role === 'owner' ? bundle.conversation.owner_nickname : bundle.conversation.visitor_nickname;

    if (this.db.isSupabaseActive()) {
      const { data: existing, error: fetchErr } = await this.db.client
        .from('messages')
        .select('*')
        .eq('id', messageId)
        .eq('conversation_id', conversationId)
        .single();

      if (fetchErr || !existing) {
        throw new NotFoundException('Message not found');
      }

      const nextPinned = !existing.is_pinned;
      const { data: updated, error } = await this.db.client
        .from('messages')
        .update({
          is_pinned: nextPinned,
          pinned_at: nextPinned ? new Date().toISOString() : null,
          pinned_by: nextPinned ? actorName : null,
        })
        .eq('id', messageId)
        .select('*')
        .single();

      if (error) throw new BadRequestException(error.message);
      return updated;
    }

    const store = this.db.readLocalStore();
    const msg = store.messages.find(
      (m) => m.id === messageId && m.conversation_id === conversationId,
    );
    if (!msg) throw new NotFoundException('Message not found');

    msg.is_pinned = !msg.is_pinned;
    msg.pinned_at = msg.is_pinned ? new Date().toISOString() : null;
    msg.pinned_by = msg.is_pinned ? actorName : null;
    this.db.writeLocalStore(store);
    return msg;
  }

  async searchMessages({ conversationId, query }) {
    const cleanQuery = String(query || '').trim();
    if (!cleanQuery) return [];

    if (this.db.isSupabaseActive()) {
      const { data, error } = await this.db.client
        .from('messages')
        .select('*')
        .eq('conversation_id', conversationId)
        .ilike('content', `%${cleanQuery}%`)
        .order('created_at', { ascending: true });

      if (error) throw new BadRequestException(error.message);
      return data || [];
    }

    const store = this.db.readLocalStore();
    const lower = cleanQuery.toLowerCase();
    return store.messages
      .filter(
        (m) =>
          m.conversation_id === conversationId &&
          m.content.toLowerCase().includes(lower),
      )
      .sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
  }

  async updateNickname({ conversationId, role, nickname }) {
    if (!['visitor', 'owner'].includes(role)) {
      throw new BadRequestException('Invalid role');
    }
    const cleanNickname = String(nickname || '').trim();
    if (!cleanNickname || cleanNickname.length > 32) {
      throw new BadRequestException('Nickname must be 1 to 32 characters.');
    }

    const bundle = await this.getConversationBundle(conversationId);
    const oldNickname =
      role === 'owner' ? bundle.conversation.owner_nickname : bundle.conversation.visitor_nickname;
    const field = role === 'owner' ? 'owner_nickname' : 'visitor_nickname';

    if (this.db.isSupabaseActive()) {
      const { data: conversation, error } = await this.db.client
        .from('conversations')
        .update({ [field]: cleanNickname, updated_at: new Date().toISOString() })
        .eq('id', conversationId)
        .select('*')
        .single();

      if (error) throw new BadRequestException(error.message);

      let systemMessage = null;
      if (oldNickname !== cleanNickname) {
        const { data: sysMsg } = await this.db.client
          .from('messages')
          .insert({
            conversation_id: conversationId,
            sender_role: 'system',
            sender_name: 'System',
            content: `${oldNickname} changed their nickname to ${cleanNickname}`,
            message_type: 'system',
          })
          .select('*')
          .single();
        systemMessage = sysMsg;
      }

      return { conversation, systemMessage };
    }

    const store = this.db.readLocalStore();
    const conv = store.conversations.find((c) => c.id === conversationId);
    if (!conv) throw new NotFoundException('Conversation not found');

    conv[field] = cleanNickname;
    conv.updated_at = new Date().toISOString();

    let systemMessage = null;
    if (oldNickname !== cleanNickname) {
      systemMessage = {
        id: uuidv4(),
        conversation_id: conversationId,
        sender_role: 'system',
        sender_name: 'System',
        content: `${oldNickname} changed their nickname to ${cleanNickname}`,
        message_type: 'system',
        is_pinned: false,
        pinned_at: null,
        pinned_by: null,
        created_at: new Date().toISOString(),
      };
      store.messages.push(systemMessage);
    }
    this.db.writeLocalStore(store);

    return { conversation: conv, systemMessage };
  }

  async shareNote({ conversationId, role, content }) {
    if (!['visitor', 'owner'].includes(role)) {
      throw new BadRequestException('Invalid role');
    }
    const cleanNote = String(content || '').trim();
    if (!cleanNote) {
      return this.clearNote({ conversationId, role });
    }
    if (cleanNote.length > 60) {
      throw new BadRequestException('Shared note cannot exceed 60 characters.');
    }

    const bundle = await this.getConversationBundle(conversationId);
    const authorName =
      role === 'owner' ? bundle.conversation.owner_nickname : bundle.conversation.visitor_nickname;
    const now = new Date().toISOString();

    if (this.db.isSupabaseActive()) {
      const { data: note, error } = await this.db.client
        .from('notes')
        .upsert(
          {
            conversation_id: conversationId,
            author_role: role,
            author_name: authorName,
            content: cleanNote,
            updated_at: now,
          },
          { onConflict: 'conversation_id,author_role' },
        )
        .select('*')
        .single();

      if (error) throw new BadRequestException(error.message);
      return note;
    }

    const store = this.db.readLocalStore();
    const conv = store.conversations.find((c) => c.id === conversationId);
    if (!conv) throw new NotFoundException('Conversation not found');

    const idx = store.notes.findIndex(
      (n) => n.conversation_id === conversationId && n.author_role === role,
    );
    const note = {
      id: idx >= 0 ? store.notes[idx].id : uuidv4(),
      conversation_id: conversationId,
      author_role: role,
      author_name: authorName,
      content: cleanNote,
      updated_at: now,
    };

    if (idx >= 0) {
      store.notes[idx] = note;
    } else {
      store.notes.push(note);
    }
    conv.updated_at = now;
    this.db.writeLocalStore(store);
    return note;
  }

  async clearNote({ conversationId, role }) {
    if (this.db.isSupabaseActive()) {
      const { error } = await this.db.client
        .from('notes')
        .delete()
        .eq('conversation_id', conversationId)
        .eq('author_role', role);
      if (error) throw new BadRequestException(error.message);
      return { cleared: true, author_role: role };
    }

    const store = this.db.readLocalStore();
    store.notes = store.notes.filter(
      (n) => !(n.conversation_id === conversationId && n.author_role === role),
    );
    this.db.writeLocalStore(store);
    return { cleared: true, author_role: role };
  }

  async updateAvatar({ conversationId, role, file }) {
    if (!['visitor', 'owner'].includes(role)) {
      throw new BadRequestException('Invalid role');
    }
    if (!file) {
      throw new BadRequestException('Please select an image file to upload.');
    }
    const allowedMimes = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif']);
    if (!allowedMimes.has(file.mimetype)) {
      throw new BadRequestException('Supported avatar formats: PNG, JPG, WEBP, GIF.');
    }

    await this.getConversationBundle(conversationId);
    const avatarUrl = await this.db.uploadAvatarFile({
      conversationId,
      role,
      buffer: file.buffer,
      originalName: file.originalname,
      mimeType: file.mimetype,
    });

    const field = role === 'owner' ? 'owner_avatar_url' : 'visitor_avatar_url';

    if (this.db.isSupabaseActive()) {
      const { data: conversation, error } = await this.db.client
        .from('conversations')
        .update({ [field]: avatarUrl, updated_at: new Date().toISOString() })
        .eq('id', conversationId)
        .select('*')
        .single();
      if (error) throw new BadRequestException(error.message);
      return { conversation, avatarUrl };
    }

    const store = this.db.readLocalStore();
    const conv = store.conversations.find((c) => c.id === conversationId);
    if (!conv) throw new NotFoundException('Conversation not found');
    conv[field] = avatarUrl;
    conv.updated_at = new Date().toISOString();
    this.db.writeLocalStore(store);
    return { conversation: conv, avatarUrl };
  }

  async updateSettings({ conversationId, fontSize, fontFamily }) {
    const updates = {};

    if (fontSize !== undefined) {
      const parsed = Number(fontSize);
      if (!Number.isInteger(parsed) || parsed < 11 || parsed > 24) {
        throw new BadRequestException('Font size must be an integer between 11 and 24px.');
      }
      updates.font_size = parsed;
    }

    if (fontFamily !== undefined) {
      if (!ALLOWED_FONT_FAMILIES.has(fontFamily)) {
        throw new BadRequestException('Unsupported font family.');
      }
      updates.font_family = fontFamily;
    }

    if (Object.keys(updates).length === 0) {
      return this.getConversationBundle(conversationId).then((b) => b.conversation);
    }

    updates.updated_at = new Date().toISOString();

    if (this.db.isSupabaseActive()) {
      const { data: conversation, error } = await this.db.client
        .from('conversations')
        .update(updates)
        .eq('id', conversationId)
        .select('*')
        .single();
      if (error) throw new BadRequestException(error.message);
      return conversation;
    }

    const store = this.db.readLocalStore();
    const conv = store.conversations.find((c) => c.id === conversationId);
    if (!conv) throw new NotFoundException('Conversation not found');
    Object.assign(conv, updates);
    this.db.writeLocalStore(store);
    return conv;
  }
}
