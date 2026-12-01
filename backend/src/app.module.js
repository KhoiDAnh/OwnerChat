import fs from 'fs';
import path from 'path';
import { Module } from '@nestjs/common';
import { ServeStaticModule } from '@nestjs/serve-static';
import { SupabaseService } from './config/supabase.service';
import { ChatService } from './chat/chat.service';
import { ChatGateway } from './chat/chat.gateway';
import { ChatController } from './chat/chat.controller';

const frontendDistPath = path.resolve(process.cwd(), '..', 'frontend', 'dist');
const imports = [];

if (fs.existsSync(frontendDistPath)) {
  imports.push(
    ServeStaticModule.forRoot({
      rootPath: frontendDistPath,
      exclude: ['/api/(.*)', '/uploads/(.*)', '/socket.io/(.*)'],
    }),
  );
}

@Module({
  imports,
  controllers: [ChatController],
  providers: [SupabaseService, ChatService, ChatGateway],
})
export class AppModule {}
