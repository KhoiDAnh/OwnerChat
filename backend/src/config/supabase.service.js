import fs from 'fs';
import path from 'path';
import { Injectable, Logger } from '@nestjs/common';
import { createClient } from '@supabase/supabase-js';

@Injectable()
export class SupabaseService {
  constructor() {
    this.logger = new Logger(SupabaseService.name);
    this.client = null;
    this.supabaseReady = false;
    this.bucketName = process.env.SUPABASE_AVATAR_BUCKET || 'avatars';
    this.dataDir = path.resolve(process.cwd(), 'data');
    this.storePath = path.join(this.dataDir, 'store.json');
    this.uploadsDir = path.resolve(process.cwd(), 'uploads', 'avatars');
    this.initLocalStorage();
  }

  initLocalStorage() {
    if (!fs.existsSync(this.dataDir)) {
      fs.mkdirSync(this.dataDir, { recursive: true });
    }
    if (!fs.existsSync(this.uploadsDir)) {
      fs.mkdirSync(this.uploadsDir, { recursive: true });
    }
    if (!fs.existsSync(this.storePath)) {
      const initial = { conversations: [], messages: [], notes: [] };
      fs.writeFileSync(this.storePath, JSON.stringify(initial, null, 2), 'utf8');
    }
  }

  async onModuleInit() {
    const url = (process.env.SUPABASE_URL || '').trim();
    const apiKey = (process.env.SUPABASE_API_KEY || '').trim();

    if (!url || !apiKey || !/^https?:\/\//i.test(url)) {
      this.logger.warn(
        'SUPABASE_URL is not configured yet. Running with persistent local JSON store fallback (backend/data/store.json). Add SUPABASE_URL to backend/.env to connect to Supabase.',
      );
      return;
    }

    try {
      this.client = createClient(url, apiKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const timeoutPromise = new Promise((resolve) =>
        setTimeout(() => resolve({ error: { message: 'Connection check timed out' } }), 2500),
      );
      const { error } = await Promise.race([
        this.client.from('conversations').select('id').limit(1),
        timeoutPromise,
      ]);
      if (error) {
        this.logger.warn(
          `Supabase connected at ${url} but query failed (${error.message}). Falling back to local JSON store until schema/key are verified.`,
        );
        this.supabaseReady = false;
      } else {
        this.supabaseReady = true;
        this.logger.log(`Connected to Supabase Postgres at ${url}`);
      }
    } catch (err) {
      this.logger.warn(`Supabase initialization failed (${err.message}). Using local JSON store fallback.`);
      this.supabaseReady = false;
    }
  }

  isSupabaseActive() {
    return Boolean(this.client && this.supabaseReady);
  }

  getStatus() {
    return {
      mode: this.isSupabaseActive() ? 'supabase' : 'local-fallback',
      supabaseConfigured: Boolean((process.env.SUPABASE_URL || '').trim()),
      apiKeyPresent: Boolean((process.env.SUPABASE_API_KEY || '').trim()),
    };
  }

  readLocalStore() {
    try {
      const raw = fs.readFileSync(this.storePath, 'utf8');
      const parsed = JSON.parse(raw);
      return {
        conversations: Array.isArray(parsed.conversations) ? parsed.conversations : [],
        messages: Array.isArray(parsed.messages) ? parsed.messages : [],
        notes: Array.isArray(parsed.notes) ? parsed.notes : [],
      };
    } catch {
      return { conversations: [], messages: [], notes: [] };
    }
  }

  writeLocalStore(store) {
    fs.writeFileSync(this.storePath, JSON.stringify(store, null, 2), 'utf8');
  }

  async uploadAvatarFile({ conversationId, role, buffer, originalName, mimeType }) {
    const extMap = {
      'image/png': 'png',
      'image/jpeg': 'jpg',
      'image/jpg': 'jpg',
      'image/webp': 'webp',
      'image/gif': 'gif',
    };
    const ext = extMap[mimeType] || path.extname(originalName || '').replace('.', '') || 'png';
    const fileName = `${conversationId}-${role}-${Date.now()}.${ext}`;

    if (this.isSupabaseActive()) {
      const storagePath = `profiles/${fileName}`;
      const { error } = await this.client.storage
        .from(this.bucketName)
        .upload(storagePath, buffer, {
          contentType: mimeType,
          cacheControl: '3600',
          upsert: true,
        });

      if (!error) {
        const { data: publicData } = this.client.storage
          .from(this.bucketName)
          .getPublicUrl(storagePath);
        if (publicData?.publicUrl) {
          return publicData.publicUrl;
        }
      } else {
        this.logger.warn(`Supabase Storage upload failed (${error.message}), saving locally.`);
      }
    }

    const diskPath = path.join(this.uploadsDir, fileName);
    fs.writeFileSync(diskPath, buffer);
    return `/uploads/avatars/${fileName}`;
  }
}
