import 'dotenv/config';
import 'reflect-metadata';
import fs from 'fs';
import path from 'path';
import express from 'express';
import { NestFactory } from '@nestjs/core';
import { Logger } from '@nestjs/common';
import { AppModule } from './app.module';

async function bootstrap() {
  const logger = new Logger('Bootstrap');
  const app = await NestFactory.create(AppModule);

  app.enableCors({
    origin: process.env.FRONTEND_URL ? [process.env.FRONTEND_URL, 'http://localhost:5173', 'http://127.0.0.1:5173'] : true,
    credentials: true,
  });

  // Serve self-uploaded local avatar images when Supabase Storage is not active
  const uploadsRoot = path.resolve(process.cwd(), 'uploads');
  if (!fs.existsSync(path.join(uploadsRoot, 'avatars'))) {
    fs.mkdirSync(path.join(uploadsRoot, 'avatars'), { recursive: true });
  }
  app.use('/uploads', express.static(uploadsRoot));

  const port = Number(process.env.PORT) || 3001;
  await app.listen(port);
  logger.log(`NestJS Chat Backend listening on http://localhost:${port}`);
}

bootstrap();
