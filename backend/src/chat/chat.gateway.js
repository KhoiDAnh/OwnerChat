import { Bind, Dependencies } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  SubscribeMessage,
  WebSocketGateway,
} from '@nestjs/websockets';
import { ChatService } from './chat.service';

@WebSocketGateway({
  cors: {
    origin: '*',
  },
})
@Dependencies(ChatService)
export class ChatGateway {
  constructor(chatService) {
    this.chatService = chatService;
    this.server = null;
    // Map<conversationId, { visitor: Set<socketId>, owner: Set<socketId> }>
    this.presence = new Map();
    // Map<socketId, { conversationId, role }>
    this.socketMeta = new Map();
  }

  afterInit(server) {
    this.server = server;
  }

  handleDisconnect(client) {
    const meta = this.socketMeta.get(client.id);
    if (!meta) return;
    this.socketMeta.delete(client.id);

    const entry = this.presence.get(meta.conversationId);
    if (entry && entry[meta.role]) {
      entry[meta.role].delete(client.id);
      this.emitPresence(meta.conversationId);
    }
  }

  emitPresence(conversationId) {
    if (!this.server) return;
    const entry = this.presence.get(conversationId) || {
      visitor: new Set(),
      owner: new Set(),
    };
    const payload = {
      conversationId,
      visitorOnline: entry.visitor.size > 0,
      ownerOnline: entry.owner.size > 0,
    };
    this.server.to(`conv:${conversationId}`).emit('presence_update', payload);
    this.server.to('owner:inbox').emit('presence_update', payload);
  }

  broadcastMessage(conversationId, message) {
    if (!this.server) return;
    this.server.to(`conv:${conversationId}`).emit('new_message', message);
    this.server.to('owner:inbox').emit('owner_inbox_update', {
      conversationId,
      lastMessage: message,
    });
  }

  broadcastPin(conversationId, message) {
    if (!this.server) return;
    this.server.to(`conv:${conversationId}`).emit('message_pinned', message);
  }

  broadcastNickname(conversationId, payload) {
    if (!this.server) return;
    this.server.to(`conv:${conversationId}`).emit('nickname_updated', payload);
    this.server.to('owner:inbox').emit('owner_inbox_update', {
      conversationId,
      conversation: payload.conversation,
    });
  }

  broadcastNote(conversationId, payload) {
    if (!this.server) return;
    this.server.to(`conv:${conversationId}`).emit('note_updated', payload);
    this.server.to('owner:inbox').emit('owner_inbox_update', {
      conversationId,
      note: payload,
    });
  }

  broadcastAvatar(conversationId, payload) {
    if (!this.server) return;
    this.server.to(`conv:${conversationId}`).emit('avatar_updated', payload);
    this.server.to('owner:inbox').emit('owner_inbox_update', {
      conversationId,
      conversation: payload.conversation,
    });
  }

  broadcastSettings(conversationId, conversation) {
    if (!this.server) return;
    this.server.to(`conv:${conversationId}`).emit('settings_updated', conversation);
  }

  @SubscribeMessage('join_conversation')
  @Bind(MessageBody(), ConnectedSocket())
  handleJoinConversation(data, client) {
    const { conversationId, role } = data || {};
    if (!conversationId) return { ok: false };

    const prevMeta = this.socketMeta.get(client.id);
    if (prevMeta && prevMeta.conversationId !== conversationId) {
      client.leave(`conv:${prevMeta.conversationId}`);
      const prevPresence = this.presence.get(prevMeta.conversationId);
      if (prevPresence && prevPresence[prevMeta.role]) {
        prevPresence[prevMeta.role].delete(client.id);
        this.emitPresence(prevMeta.conversationId);
      }
    }

    client.join(`conv:${conversationId}`);

    if (role === 'visitor' || role === 'owner') {
      if (!this.presence.has(conversationId)) {
        this.presence.set(conversationId, { visitor: new Set(), owner: new Set() });
      }
      this.presence.get(conversationId)[role].add(client.id);
      this.socketMeta.set(client.id, { conversationId, role });
      this.emitPresence(conversationId);
    }

    return { ok: true };
  }

  @SubscribeMessage('join_owner_room')
  @Bind(ConnectedSocket())
  handleJoinOwnerRoom(client) {
    client.join('owner:inbox');
    return { ok: true };
  }

  @SubscribeMessage('send_message')
  @Bind(MessageBody())
  async handleSendMessage(data) {
    const { conversationId, senderRole, content } = data || {};
    const msg = await this.chatService.sendMessage({ conversationId, senderRole, content });
    this.broadcastMessage(conversationId, msg);
    return { ok: true, message: msg };
  }

  @SubscribeMessage('typing')
  @Bind(MessageBody(), ConnectedSocket())
  handleTyping(data, client) {
    const { conversationId, role, isTyping } = data || {};
    if (!conversationId) return;
    client.to(`conv:${conversationId}`).emit('typing_indicator', {
      conversationId,
      role,
      isTyping: Boolean(isTyping),
    });
  }
}
