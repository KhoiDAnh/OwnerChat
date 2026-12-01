import {
  Bind,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
  UploadedFile,
  UseInterceptors,
  Dependencies,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { SupabaseService } from '../config/supabase.service';
import { ChatService } from './chat.service';
import { ChatGateway } from './chat.gateway';

@Controller('api')
@Dependencies(ChatService, ChatGateway, SupabaseService)
export class ChatController {
  constructor(chatService, chatGateway, supabaseService) {
    this.chatService = chatService;
    this.chatGateway = chatGateway;
    this.supabaseService = supabaseService;
  }

  @Get('health')
  getHealth() {
    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
      storage: this.supabaseService.getStatus(),
    };
  }

  @Post('owner/auth')
  @Bind(Body())
  authenticateOwner(body) {
    return this.chatService.verifyOwnerPasscode(body?.passcode);
  }

  @Post('chat/enter')
  @Bind(Body())
  async enterChat(body) {
    const bundle = await this.chatService.enterChat(body || {});
    if (this.chatGateway.server) {
      this.chatGateway.server.to('owner:inbox').emit('owner_inbox_update', {
        conversationId: bundle.conversation.id,
        conversation: bundle.conversation,
      });
    }
    return bundle;
  }

  @Get('owner/conversations')
  async listOwnerConversations() {
    return this.chatService.listOwnerConversations();
  }

  @Get('conversations/:id')
  @Bind(Param('id'))
  async getConversation(id) {
    return this.chatService.getConversationBundle(id);
  }

  @Get('conversations/:id/messages/search')
  @Bind(Param('id'), Query('q'))
  async searchMessages(id, q) {
    return this.chatService.searchMessages({ conversationId: id, query: q });
  }

  @Post('conversations/:id/messages')
  @Bind(Param('id'), Body())
  async sendMessage(id, body) {
    const msg = await this.chatService.sendMessage({
      conversationId: id,
      senderRole: body?.senderRole,
      content: body?.content,
    });
    this.chatGateway.broadcastMessage(id, msg);
    return msg;
  }

  @Patch('conversations/:id/messages/:messageId/pin')
  @Bind(Param('id'), Param('messageId'), Body())
  async togglePin(id, messageId, body) {
    const updated = await this.chatService.togglePinMessage({
      conversationId: id,
      messageId,
      role: body?.role || 'visitor',
    });
    this.chatGateway.broadcastPin(id, updated);
    return updated;
  }

  @Patch('conversations/:id/nickname')
  @Bind(Param('id'), Body())
  async updateNickname(id, body) {
    const result = await this.chatService.updateNickname({
      conversationId: id,
      role: body?.role,
      nickname: body?.nickname,
    });
    this.chatGateway.broadcastNickname(id, result);
    if (result.systemMessage) {
      this.chatGateway.broadcastMessage(id, result.systemMessage);
    }
    return result;
  }

  @Put('conversations/:id/notes')
  @Bind(Param('id'), Body())
  async shareNote(id, body) {
    const result = await this.chatService.shareNote({
      conversationId: id,
      role: body?.role,
      content: body?.content,
    });
    this.chatGateway.broadcastNote(id, { conversationId: id, note: result });
    return result;
  }

  @Delete('conversations/:id/notes/:role')
  @Bind(Param('id'), Param('role'))
  async clearNote(id, role) {
    const result = await this.chatService.clearNote({ conversationId: id, role });
    this.chatGateway.broadcastNote(id, { conversationId: id, clearedRole: role });
    return result;
  }

  @Post('conversations/:id/avatar')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: 5 * 1024 * 1024 },
    }),
  )
  @Bind(Param('id'), UploadedFile(), Body())
  async uploadAvatar(id, file, body) {
    const result = await this.chatService.updateAvatar({
      conversationId: id,
      role: body?.role || 'visitor',
      file,
    });
    this.chatGateway.broadcastAvatar(id, result);
    return result;
  }

  @Patch('conversations/:id/settings')
  @Bind(Param('id'), Body())
  async updateSettings(id, body) {
    const conversation = await this.chatService.updateSettings({
      conversationId: id,
      fontSize: body?.fontSize,
      fontFamily: body?.fontFamily,
    });
    this.chatGateway.broadcastSettings(id, conversation);
    return conversation;
  }
}
