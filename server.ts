import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { NextFunction, Request, Response } from 'express';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  DbMp3FolderRow,
  DbMp3TrackRow,
  DbUserRow,
  MediaKind,
  UserPaymentStatus,
  addTwelveMonthsIso,
  clearUserMediaRecords,
  countAdmins,
  createInitialAdmin,
  createSession,
  createUserMp3Folder,
  createUserRecord,
  deleteSession,
  deleteUserMediaRecord,
  deleteUserMp3Folder,
  deleteUserMp3Track,
  deleteUserRecord,
  generateUniqueAccessCode,
  getMediaById,
  getMp3FolderById,
  getMp3TrackById,
  getUserByAccessCode,
  getUserByEmail,
  getUserById,
  getUserByPhone,
  getUserVoiceSettings,
  getValidSession,
  listAllUsersWithCounts,
  listUserMediaRows,
  listUserMp3Folders,
  listUserMp3Tracks,
  moveUserMp3Track,
  renameUserMp3Folder,
  resolveSafeMediaPath,
  resolveSafeMp3Path,
  saveUserMediaRecord,
  saveUserMp3Track,
  updateUserRecord,
  upsertUserVoiceSettings,
  verifyDbAdminCredentials,
} from './src/db/kitDatabase';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const isProduction = process.env.NODE_ENV === 'production';

const geminiApiKey = process.env.GEMINI_API_KEY?.trim() || '';
const fishAudioApiKey = process.env.FISHAUDIO_API_KEY?.trim() || '';

const envAdminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase() || '';
const envAdminPassword = process.env.ADMIN_PASSWORD?.trim() || '';
const envAdminConfigured = Boolean(envAdminEmail && envAdminPassword);

const ai = geminiApiKey
  ? new GoogleGenAI({
      apiKey: geminiApiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

// speechMetadata and speechConfig require v1beta on @google/genai >= 3.0.0
const ttsAi = geminiApiKey
  ? new GoogleGenAI({
      apiKey: geminiApiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

const VALID_CRUISE_MODES = ['NORMAL_CRUISE', 'AUTO_CRUISE', 'PURSUIT'] as const;
const VALID_SUBSYSTEMS = [
  'AIR',
  'OIL',
  'S1',
  'S2',
  'P1_TURBO_BOOST',
  'P2_SKI_MODE',
  'P3_MICRO_JAM',
  'P4_SUPER_PURSUIT',
  'ALT',
  'OIL_PRESS',
  'OIL_TEMP',
  'EGT',
  'FUEL',
  'AUX',
  'SAT_COMM',
  'ACC',
  'RADAR',
  'MPI',
] as const;

const VALID_CAMERA_ACTIONS = [
  'OPEN_CAMERA',
  'OPEN_REAR_CAMERA',
  'OPEN_USB_CAMERA',
  'CLOSE_CAMERA',
  'SWITCH_CAMERA',
  'TAKE_PHOTO',
  'START_RECORDING',
  'STOP_RECORDING',
  'OPEN_ARCHIVE',
  'CLOSE_ARCHIVE',
  'NIGHT_VISION_ON',
  'NIGHT_VISION_OFF',
] as const;

const VALID_GEMINI_VOICES = ['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr'] as const;

const fishAudioCache = new Map<string, Buffer>();
const MAX_SERVER_AUDIO_CACHE = 24;

function cacheFishAudio(key: string, buf: Buffer) {
  if (fishAudioCache.size >= MAX_SERVER_AUDIO_CACHE) {
    const oldest = fishAudioCache.keys().next().value;
    if (oldest) fishAudioCache.delete(oldest);
  }
  fishAudioCache.set(key, buf);
}

function safeTimingEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function serializeUser(row: DbUserRow) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    accessCode: row.access_code,
    status: row.status,
    canUploadMp3: Boolean(row.can_upload_mp3),
    canUseObd2: Boolean(row.can_use_obd2),
    createdAt: row.created_at,
    expiresAt: row.expires_at,
    updatedAt: row.updated_at,
  };
}

function serializeMp3Folder(row: DbMp3FolderRow) {
  return {
    id: row.id,
    name: row.name,
    createdAt: row.created_at,
  };
}

function serializeMp3Track(row: DbMp3TrackRow) {
  return {
    id: row.id,
    folderId: row.folder_id,
    title: row.title,
    originalFilename: row.original_filename,
    mimeType: row.mime_type,
    fileSizeBytes: row.file_size_bytes,
    createdAt: row.created_at,
  };
}

function looksLikeValidMp3Buffer(buf: Buffer): boolean {
  if (buf.length < 4) return false;
  // ID3v2 tag header ("ID3")
  if (buf[0] === 0x49 && buf[1] === 0x44 && buf[2] === 0x33) return true;
  // MPEG audio frame sync (11 set bits: 0xFF followed by 0xE0 mask)
  for (let i = 0; i < Math.min(buf.length - 1, 2048); i++) {
    if (buf[i] === 0xff && (buf[i + 1] & 0xe0) === 0xe0) {
      return true;
    }
  }
  return false;
}

function extractBearerToken(req: Request): string {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return '';
  return header.slice(7).trim();
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function isValidPhone(phone: string): boolean {
  const digits = phone.replace(/\D/g, '');
  return digits.length >= 8 && digits.length <= 20;
}

function isValidAccessCode(code: string): boolean {
  return /^\d{6}$/.test(code.trim());
}

function decodeHeaderValue(raw: string | string[] | undefined, fallback: string): string {
  const str = Array.isArray(raw) ? raw[0] : raw;
  if (!str) return fallback;
  try {
    return decodeURIComponent(str).slice(0, 140);
  } catch {
    return str.slice(0, 140);
  }
}

interface AuthedRequest extends Request {
  authUser?: DbUserRow;
  authRole?: 'user' | 'admin';
  authToken?: string;
}

function requireUserAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const token = extractBearerToken(req);
  const session = getValidSession(token);
  if (!session || session.role !== 'user') {
    res.status(401).json({ error: 'Sessão de usuário inválida ou expirada.' });
    return;
  }
  const user = getUserById(session.subject_id);
  if (!user) {
    deleteSession(token);
    res.status(401).json({ error: 'Usuário não encontrado.' });
    return;
  }
  req.authUser = user;
  req.authRole = 'user';
  req.authToken = token;
  next();
}

function requireAdminAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const token = extractBearerToken(req);
  const session = getValidSession(token);
  if (!session || session.role !== 'admin') {
    res.status(401).json({ error: 'Acesso restrito ao administrador.' });
    return;
  }
  req.authRole = 'admin';
  req.authToken = token;
  next();
}

function requireAnyAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const token = extractBearerToken(req);
  const session = getValidSession(token);
  if (!session) {
    res.status(401).json({ error: 'Autenticação necessária para acessar este recurso.' });
    return;
  }
  if (session.role === 'user') {
    const user = getUserById(session.subject_id);
    if (!user) {
      deleteSession(token);
      res.status(401).json({ error: 'Usuário não encontrado.' });
      return;
    }
    req.authUser = user;
  }
  req.authRole = session.role;
  req.authToken = token;
  next();
}

async function startServer() {
  const app = express();

  // Raw binary media upload route MUST run before express.json for image/video bodies
  app.post(
    '/api/media',
    requireUserAuth,
    express.raw({
      type: ['image/*', 'video/*', 'application/octet-stream'],
      limit: '65mb',
    }),
    (req: AuthedRequest, res) => {
      const user = req.authUser;
      if (!user) {
        res.status(401).json({ error: 'Não autorizado.' });
        return;
      }

      if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
        res.status(400).json({ error: 'Arquivo de mídia vazio ou inválido.' });
        return;
      }

      const rawType = String(req.headers['x-media-type'] ?? '').toLowerCase();
      const mediaType: MediaKind = rawType === 'video' ? 'video' : 'photo';

      const contentTypeHeader = String(
        req.headers['content-type'] ??
          (mediaType === 'photo' ? 'image/jpeg' : 'video/webm')
      ).trim();
      const baseMime = contentTypeHeader.split(';')[0].trim().toLowerCase();
      const allowedPhotoMimes = ['image/jpeg', 'image/png', 'image/webp'];
      const allowedVideoMimes = ['video/webm', 'video/mp4'];
      const isAllowed =
        mediaType === 'photo'
          ? allowedPhotoMimes.includes(baseMime)
          : allowedVideoMimes.includes(baseMime);

      if (!isAllowed) {
        res.status(400).json({ error: 'Formato de mídia não suportado.' });
        return;
      }

      const rawId = decodeHeaderValue(req.headers['x-media-id'], '');
      const cleanId =
        rawId.replace(/[^a-zA-Z0-9_-]/g, '') ||
        `${mediaType}_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
      const formattedDateTime = decodeHeaderValue(
        req.headers['x-formatted-datetime'],
        new Date().toLocaleString('pt-BR')
      );
      const cameraLabel = decodeHeaderValue(
        req.headers['x-camera-label'],
        'Câmera K.I.T.T.'
      );
      const durationRaw = req.headers['x-duration-sec'];
      const parsedDuration =
        durationRaw !== undefined ? Number(durationRaw) : NaN;
      const durationSec =
        mediaType === 'video' && Number.isFinite(parsedDuration) && parsedDuration > 0
          ? Math.round(parsedDuration)
          : null;

      try {
        const saved = saveUserMediaRecord({
          id: cleanId,
          userId: user.id,
          mediaType,
          mimeType: contentTypeHeader,
          buffer: req.body,
          formattedDateTime,
          cameraLabel,
          durationSec,
        });
        res.status(201).json({
          item: {
            id: saved.id,
            type: saved.media_type,
            mimeType: saved.mime_type,
            formattedDateTime: saved.formatted_date_time,
            cameraLabel: saved.camera_label,
            durationSec: saved.duration_sec ?? undefined,
            fileSizeBytes: saved.file_size_bytes,
            createdAt: new Date(saved.created_at).getTime(),
          },
        });
      } catch (err: unknown) {
        console.error('[Media Save Error]', err);
        res.status(500).json({ error: 'Falha ao gravar mídia do usuário.' });
      }
    }
  );

  // Raw binary MP3 upload route MUST run before express.json
  app.post(
    '/api/mp3/tracks',
    requireUserAuth,
    express.raw({
      type: ['audio/*', 'application/octet-stream'],
      limit: '25mb',
    }),
    (req: AuthedRequest, res) => {
      const user = req.authUser;
      if (!user) {
        res.status(401).json({ error: 'Não autorizado.' });
        return;
      }
      if (!user.can_upload_mp3) {
        res.status(403).json({
          error:
            'Upload de MP3 não liberado para sua conta. Solicite liberação ao Administrador.',
        });
        return;
      }
      if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
        res.status(400).json({ error: 'Arquivo MP3 vazio ou inválido.' });
        return;
      }

      const contentTypeHeader = String(
        req.headers['content-type'] ?? 'audio/mpeg'
      )
        .split(';')[0]
        .trim()
        .toLowerCase();
      const allowedAudioMimes = [
        'audio/mpeg',
        'audio/mp3',
        'application/octet-stream',
      ];
      if (!allowedAudioMimes.includes(contentTypeHeader)) {
        res.status(400).json({
          error: 'Envie apenas arquivos de áudio no formato MP3.',
        });
        return;
      }

      if (!looksLikeValidMp3Buffer(req.body)) {
        res.status(400).json({
          error: 'O arquivo enviado não corresponde a um áudio MP3 válido.',
        });
        return;
      }

      const rawFilename = decodeHeaderValue(
        req.headers['x-mp3-filename'],
        'musica.mp3'
      );
      const safeFilename =
        path.basename(rawFilename).slice(0, 180) || 'musica.mp3';
      const rawTitle = decodeHeaderValue(
        req.headers['x-mp3-title'],
        safeFilename.replace(/\.mp3$/i, '')
      );
      const title = rawTitle.trim().slice(0, 140) || 'Faixa MP3';

      const rawFolderId = decodeHeaderValue(req.headers['x-folder-id'], '').trim();
      let folderId: string | null = null;
      if (rawFolderId) {
        const folder = getMp3FolderById(rawFolderId);
        if (!folder || folder.user_id !== user.id) {
          res.status(404).json({ error: 'Pasta de categoria não encontrada.' });
          return;
        }
        folderId = folder.id;
      }

      try {
        const trackId = `mp3_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
        const saved = saveUserMp3Track({
          id: trackId,
          userId: user.id,
          folderId,
          title,
          originalFilename: safeFilename,
          mimeType: 'audio/mpeg',
          buffer: req.body,
        });
        res.status(201).json({ track: serializeMp3Track(saved) });
      } catch (err: unknown) {
        console.error('[MP3 Upload Error]', err);
        res.status(500).json({ error: 'Falha ao salvar arquivo MP3.' });
      }
    }
  );

  app.use(express.json({ limit: '1mb' }));

  app.get('/api/config/status', (_req, res) => {
    res.json({
      geminiConfigured: Boolean(geminiApiKey),
      fishAudioConfigured: Boolean(
        fishAudioApiKey && fishAudioApiKey !== 'MY_FISHAUDIO_API_KEY'
      ),
    });
  });

  // --- User Auth (Cadastro + Login com Código de Acesso de 6 dígitos) ---

  app.post('/api/auth/register', (req, res) => {
    const { name, email, phone } = req.body ?? {};
    if (typeof name !== 'string' || name.trim().length < 2) {
      res.status(400).json({ error: 'Informe seu nome completo.' });
      return;
    }
    if (typeof email !== 'string' || !isValidEmail(email)) {
      res.status(400).json({ error: 'Informe um e-mail válido.' });
      return;
    }
    if (typeof phone !== 'string' || !isValidPhone(phone)) {
      res.status(400).json({ error: 'Informe um telefone válido com DDD.' });
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    if (getUserByEmail(normalizedEmail)) {
      res.status(409).json({
        error:
          'Este e-mail já está cadastrado. Use a aba Entrar com seu código de 6 dígitos.',
      });
      return;
    }

    try {
      const user = createUserRecord({
        name: name.trim(),
        email: normalizedEmail,
        phone: phone.trim(),
        status: 'pendente',
      });
      const token = createSession('user', user.id, 24);
      res.status(201).json({
        token,
        user: serializeUser(user),
      });
    } catch (err: unknown) {
      console.error('[Register Error]', err);
      res.status(500).json({ error: 'Erro ao concluir cadastro.' });
    }
  });

  app.post('/api/auth/login', (req, res) => {
    const { identifier, accessCode } = req.body ?? {};
    if (typeof identifier !== 'string' || !identifier.trim()) {
      res.status(400).json({ error: 'Informe seu e-mail ou telefone.' });
      return;
    }
    if (typeof accessCode !== 'string' || !isValidAccessCode(accessCode)) {
      res
        .status(400)
        .json({ error: 'Informe o código de acesso de 6 dígitos.' });
      return;
    }

    const cleanId = identifier.trim();
    const user = cleanId.includes('@')
      ? getUserByEmail(cleanId)
      : getUserByPhone(cleanId);

    if (!user || !safeTimingEqual(user.access_code, accessCode.trim())) {
      res
        .status(401)
        .json({ error: 'E-mail/telefone ou código de acesso inválidos.' });
      return;
    }

    if (new Date(user.expires_at).getTime() <= Date.now()) {
      res.status(403).json({
        error:
          'Seu código de acesso de 12 meses expirou. Solicite renovação ao administrador.',
      });
      return;
    }

    const token = createSession('user', user.id, 24);
    res.json({
      token,
      user: serializeUser(user),
    });
  });

  app.post('/api/auth/logout', (req, res) => {
    const token = extractBearerToken(req);
    if (token) deleteSession(token);
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireUserAuth, (req: AuthedRequest, res) => {
    if (!req.authUser) {
      res.status(401).json({ error: 'Não autenticado.' });
      return;
    }
    res.json({ user: serializeUser(req.authUser) });
  });

  // --- Per-User Private Gallery Routes ---

  app.get('/api/media', requireUserAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const rows = listUserMediaRows(user.id);
    res.json({
      items: rows.map((r) => ({
        id: r.id,
        type: r.media_type,
        mimeType: r.mime_type,
        formattedDateTime: r.formatted_date_time,
        cameraLabel: r.camera_label,
        durationSec: r.duration_sec ?? undefined,
        fileSizeBytes: r.file_size_bytes,
        createdAt: new Date(r.created_at).getTime(),
      })),
    });
  });

  app.get('/api/media/:id/file', requireUserAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const mediaId = String(req.params.id ?? '').trim();
    const row = getMediaById(mediaId);
    if (!row || row.user_id !== user.id) {
      res.status(404).json({ error: 'Mídia não encontrada na sua galeria.' });
      return;
    }
    try {
      const fullPath = resolveSafeMediaPath(row.file_path);
      if (!fs.existsSync(fullPath)) {
        res.status(404).json({ error: 'Arquivo de mídia indisponível.' });
        return;
      }
      res.setHeader('Content-Type', row.mime_type);
      res.setHeader('Cache-Control', 'private, no-store');
      res.sendFile(fullPath);
    } catch {
      res.status(403).json({ error: 'Caminho de arquivo inválido.' });
    }
  });

  app.delete('/api/media/:id', requireUserAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const mediaId = String(req.params.id ?? '').trim();
    const removed = deleteUserMediaRecord(mediaId, user.id);
    if (!removed) {
      res.status(404).json({ error: 'Mídia não encontrada.' });
      return;
    }
    res.json({ ok: true });
  });

  app.delete('/api/media', requireUserAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    clearUserMediaRecords(user.id);
    res.json({ ok: true });
  });

  // --- Per-User MP3 Library, Category Folders & Playback Routes ---

  app.get('/api/mp3/library', requireUserAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const folders = listUserMp3Folders(user.id).map(serializeMp3Folder);
    const tracks = listUserMp3Tracks(user.id).map(serializeMp3Track);
    res.json({
      canUploadMp3: Boolean(user.can_upload_mp3),
      folders,
      tracks,
    });
  });

  app.post('/api/mp3/folders', requireUserAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    if (!user.can_upload_mp3) {
      res.status(403).json({
        error:
          'Permissão para criar pastas e enviar MP3 não liberada pelo Administrador.',
      });
      return;
    }
    const { name } = req.body ?? {};
    if (typeof name !== 'string' || !name.trim()) {
      res.status(400).json({ error: 'Informe o nome da pasta/categoria.' });
      return;
    }
    const cleanName = name.trim().slice(0, 60);
    const existing = listUserMp3Folders(user.id).find(
      (f) => f.name.toLowerCase() === cleanName.toLowerCase()
    );
    if (existing) {
      res.status(409).json({ error: 'Já existe uma pasta com esse nome.' });
      return;
    }
    try {
      const folder = createUserMp3Folder(user.id, cleanName);
      res.status(201).json({ folder: serializeMp3Folder(folder) });
    } catch {
      res.status(500).json({ error: 'Erro ao criar pasta MP3.' });
    }
  });

  app.patch('/api/mp3/folders/:id', requireUserAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    if (!user.can_upload_mp3) {
      res.status(403).json({ error: 'Permissão de MP3 não liberada.' });
      return;
    }
    const folderId = String(req.params.id ?? '').trim();
    const { name } = req.body ?? {};
    if (typeof name !== 'string' || !name.trim()) {
      res.status(400).json({ error: 'Informe o novo nome da pasta.' });
      return;
    }
    const cleanName = name.trim().slice(0, 60);
    const duplicate = listUserMp3Folders(user.id).find(
      (f) =>
        f.id !== folderId && f.name.toLowerCase() === cleanName.toLowerCase()
    );
    if (duplicate) {
      res.status(409).json({ error: 'Já existe uma pasta com esse nome.' });
      return;
    }
    const updated = renameUserMp3Folder(folderId, user.id, cleanName);
    if (!updated) {
      res.status(404).json({ error: 'Pasta não encontrada.' });
      return;
    }
    res.json({ folder: serializeMp3Folder(updated) });
  });

  app.delete('/api/mp3/folders/:id', requireUserAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const folderId = String(req.params.id ?? '').trim();
    const removed = deleteUserMp3Folder(folderId, user.id);
    if (!removed) {
      res.status(404).json({ error: 'Pasta não encontrada.' });
      return;
    }
    res.json({ ok: true });
  });

  app.get(
    '/api/mp3/tracks/:id/file',
    requireUserAuth,
    (req: AuthedRequest, res) => {
      const user = req.authUser!;
      const trackId = String(req.params.id ?? '').trim();
      const row = getMp3TrackById(trackId);
      if (!row || row.user_id !== user.id) {
        res.status(404).json({ error: 'Música MP3 não encontrada.' });
        return;
      }
      try {
        const fullPath = resolveSafeMp3Path(row.file_path);
        if (!fs.existsSync(fullPath)) {
          res.status(404).json({ error: 'Arquivo MP3 indisponível.' });
          return;
        }
        res.setHeader('Content-Type', row.mime_type || 'audio/mpeg');
        res.setHeader('Cache-Control', 'private, no-store');
        res.sendFile(fullPath);
      } catch {
        res.status(403).json({ error: 'Caminho de arquivo inválido.' });
      }
    }
  );

  app.patch('/api/mp3/tracks/:id', requireUserAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const trackId = String(req.params.id ?? '').trim();
    const { folderId } = req.body ?? {};
    let nextFolderId: string | null = null;
    if (typeof folderId === 'string' && folderId.trim()) {
      const folder = getMp3FolderById(folderId.trim());
      if (!folder || folder.user_id !== user.id) {
        res.status(404).json({ error: 'Pasta de destino não encontrada.' });
        return;
      }
      nextFolderId = folder.id;
    }
    const updated = moveUserMp3Track(trackId, user.id, nextFolderId);
    if (!updated) {
      res.status(404).json({ error: 'Música MP3 não encontrada.' });
      return;
    }
    res.json({ track: serializeMp3Track(updated) });
  });

  app.delete('/api/mp3/tracks/:id', requireUserAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const trackId = String(req.params.id ?? '').trim();
    const removed = deleteUserMp3Track(trackId, user.id);
    if (!removed) {
      res.status(404).json({ error: 'Música MP3 não encontrada.' });
      return;
    }
    res.json({ ok: true });
  });

  // --- Per-User Voice Settings ---

  app.get(
    '/api/user/voice-settings',
    requireUserAuth,
    (req: AuthedRequest, res) => {
      const row = getUserVoiceSettings(req.authUser!.id);
      if (!row) {
        res.json({ settings: null });
        return;
      }
      res.json({
        settings: {
          selectedProfileId: row.selected_profile_id,
          customFishReferenceId: row.custom_fish_reference_id,
          fishAudioModel: row.fish_audio_model,
          selectedSystemVoiceName: row.selected_system_voice_name,
          isMuted: Boolean(row.is_muted),
          echoLevel: row.echo_level,
        },
      });
    }
  );

  app.put(
    '/api/user/voice-settings',
    requireUserAuth,
    (req: AuthedRequest, res) => {
      const {
        selectedProfileId,
        customFishReferenceId,
        fishAudioModel,
        selectedSystemVoiceName,
        isMuted,
        echoLevel,
      } = req.body ?? {};

      upsertUserVoiceSettings(req.authUser!.id, {
        selectedProfileId:
          typeof selectedProfileId === 'string' && selectedProfileId
            ? selectedProfileId
            : 'fish_kitt_default',
        customFishReferenceId:
          typeof customFishReferenceId === 'string'
            ? customFishReferenceId
            : '',
        fishAudioModel:
          typeof fishAudioModel === 'string' && fishAudioModel
            ? fishAudioModel
            : 's3-pro',
        selectedSystemVoiceName:
          typeof selectedSystemVoiceName === 'string' && selectedSystemVoiceName
            ? selectedSystemVoiceName
            : null,
        isMuted: Boolean(isMuted),
        echoLevel:
          typeof echoLevel === 'number' && Number.isFinite(echoLevel)
            ? Math.min(1, Math.max(0, echoLevel))
            : 0.25,
      });
      res.json({ ok: true });
    }
  );

  // --- Admin Auth & First-Run Setup ---

  app.get('/api/admin/bootstrap-status', (_req, res) => {
    res.json({
      needsSetup: !envAdminConfigured && countAdmins() === 0,
      envConfigured: envAdminConfigured,
    });
  });

  app.post('/api/admin/setup', (req, res) => {
    if (envAdminConfigured || countAdmins() > 0) {
      res.status(409).json({
        error: 'O administrador já foi configurado neste ambiente.',
      });
      return;
    }

    const { username, displayName, password } = req.body ?? {};
    if (typeof username !== 'string' || username.trim().length < 3) {
      res
        .status(400)
        .json({ error: 'Informe um login/e-mail de administrador válido.' });
      return;
    }
    if (typeof password !== 'string' || password.length < 8) {
      res
        .status(400)
        .json({ error: 'A senha do administrador deve ter ao menos 8 caracteres.' });
      return;
    }

    const cleanDisplayName =
      typeof displayName === 'string' && displayName.trim().length >= 2
        ? displayName.trim()
        : 'Administrador K.I.T.T.';

    try {
      const admin = createInitialAdmin(username, cleanDisplayName, password);
      const token = createSession('admin', admin.id, 12);
      res.status(201).json({
        token,
        admin,
      });
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Erro ao configurar administrador.';
      res.status(409).json({ error: msg });
    }
  });

  app.post('/api/admin/login', (req, res) => {
    const { username, password } = req.body ?? {};
    if (
      typeof username !== 'string' ||
      !username.trim() ||
      typeof password !== 'string' ||
      !password
    ) {
      res.status(400).json({ error: 'Informe login e senha do administrador.' });
      return;
    }

    const normalizedUser = username.trim().toLowerCase();

    if (envAdminConfigured) {
      if (
        safeTimingEqual(normalizedUser, envAdminEmail) &&
        safeTimingEqual(password, envAdminPassword)
      ) {
        const token = createSession('admin', 0, 12);
        res.json({
          token,
          admin: {
            id: 0,
            username: envAdminEmail,
            displayName: 'Administrador Principal',
          },
        });
        return;
      }
      res.status(401).json({ error: 'Login ou senha inválidos.' });
      return;
    }

    const admin = verifyDbAdminCredentials(normalizedUser, password);
    if (!admin) {
      res.status(401).json({ error: 'Login ou senha inválidos.' });
      return;
    }

    const token = createSession('admin', admin.id, 12);
    res.json({ token, admin });
  });

  // --- Admin Full CRUD Over Users ---

  app.get('/api/admin/users', requireAdminAuth, (_req, res) => {
    res.json({ users: listAllUsersWithCounts() });
  });

  app.post('/api/admin/users', requireAdminAuth, (req, res) => {
    const {
      name,
      email,
      phone,
      status,
      canUploadMp3,
      canUseObd2,
      accessCode,
      validityMonths,
    } = req.body ?? {};

    if (typeof name !== 'string' || name.trim().length < 2) {
      res.status(400).json({ error: 'Nome inválido.' });
      return;
    }
    if (typeof email !== 'string' || !isValidEmail(email)) {
      res.status(400).json({ error: 'E-mail inválido.' });
      return;
    }
    if (typeof phone !== 'string' || !isValidPhone(phone)) {
      res.status(400).json({ error: 'Telefone inválido.' });
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    if (getUserByEmail(cleanEmail)) {
      res.status(409).json({ error: 'E-mail já cadastrado.' });
      return;
    }

    let finalCode: string;
    if (typeof accessCode === 'string' && accessCode.trim()) {
      if (!isValidAccessCode(accessCode)) {
        res
          .status(400)
          .json({ error: 'O código de acesso deve ter exatamente 6 dígitos.' });
        return;
      }
      if (getUserByAccessCode(accessCode)) {
        res
          .status(409)
          .json({ error: 'Este código de 6 dígitos já está em uso.' });
        return;
      }
      finalCode = accessCode.trim();
    } else {
      finalCode = generateUniqueAccessCode();
    }

    const months =
      typeof validityMonths === 'number' && validityMonths > 0
        ? Math.min(60, Math.round(validityMonths))
        : 12;
    const expiresDate = new Date();
    expiresDate.setMonth(expiresDate.getMonth() + months);

    const paymentStatus: UserPaymentStatus =
      status === 'pago' ? 'pago' : 'pendente';

    try {
      const created = createUserRecord({
        name: name.trim(),
        email: cleanEmail,
        phone: phone.trim(),
        status: paymentStatus,
        canUploadMp3: Boolean(canUploadMp3),
        canUseObd2: Boolean(canUseObd2),
        accessCode: finalCode,
        expiresAt: expiresDate.toISOString(),
      });
      res.status(201).json({
        user: {
          ...serializeUser(created),
          mediaCount: 0,
          mp3Count: 0,
        },
      });
    } catch (err: unknown) {
      console.error('[Admin Create User Error]', err);
      res.status(500).json({ error: 'Erro ao cadastrar usuário.' });
    }
  });

  app.put('/api/admin/users/:id', requireAdminAuth, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'ID de usuário inválido.' });
      return;
    }

    const existing = getUserById(id);
    if (!existing) {
      res.status(404).json({ error: 'Usuário não encontrado.' });
      return;
    }

    const {
      name,
      email,
      phone,
      status,
      canUploadMp3,
      canUseObd2,
      accessCode,
      expiresAt,
      renewTwelveMonths,
    } = req.body ?? {};

    if (name !== undefined && (typeof name !== 'string' || name.trim().length < 2)) {
      res.status(400).json({ error: 'Nome inválido.' });
      return;
    }
    if (email !== undefined) {
      if (typeof email !== 'string' || !isValidEmail(email)) {
        res.status(400).json({ error: 'E-mail inválido.' });
        return;
      }
      const dupEmail = getUserByEmail(email);
      if (dupEmail && dupEmail.id !== id) {
        res.status(409).json({ error: 'Este e-mail já pertence a outro usuário.' });
        return;
      }
    }
    if (phone !== undefined && (typeof phone !== 'string' || !isValidPhone(phone))) {
      res.status(400).json({ error: 'Telefone inválido.' });
      return;
    }
    if (status !== undefined && status !== 'pago' && status !== 'pendente') {
      res.status(400).json({ error: 'Status deve ser pendente ou pago.' });
      return;
    }
    if (accessCode !== undefined) {
      if (typeof accessCode !== 'string' || !isValidAccessCode(accessCode)) {
        res
          .status(400)
          .json({ error: 'Código de acesso deve ter exatamente 6 dígitos.' });
        return;
      }
      const dupCode = getUserByAccessCode(accessCode);
      if (dupCode && dupCode.id !== id) {
        res
          .status(409)
          .json({ error: 'Este código de 6 dígitos já está em uso.' });
        return;
      }
    }

    let nextExpiresAt: string | undefined;
    if (renewTwelveMonths === true) {
      nextExpiresAt = addTwelveMonthsIso(new Date());
    } else if (typeof expiresAt === 'string' && expiresAt.trim()) {
      const parsed = new Date(expiresAt);
      if (Number.isNaN(parsed.getTime())) {
        res.status(400).json({ error: 'Data de validade inválida.' });
        return;
      }
      nextExpiresAt = parsed.toISOString();
    }

    const updated = updateUserRecord(id, {
      name,
      email,
      phone,
      status,
      canUploadMp3:
        canUploadMp3 !== undefined ? Boolean(canUploadMp3) : undefined,
      canUseObd2:
        canUseObd2 !== undefined ? Boolean(canUseObd2) : undefined,
      accessCode,
      expiresAt: nextExpiresAt,
    });

    if (!updated) {
      res.status(404).json({ error: 'Usuário não encontrado.' });
      return;
    }

    const allWithCounts = listAllUsersWithCounts();
    const enriched =
      allWithCounts.find((u) => u.id === updated.id) ?? {
        ...serializeUser(updated),
        mediaCount: 0,
        mp3Count: 0,
      };
    res.json({ user: enriched });
  });

  app.patch('/api/admin/users/:id/status', requireAdminAuth, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'ID inválido.' });
      return;
    }
    const { status } = req.body ?? {};
    if (status !== 'pago' && status !== 'pendente') {
      res.status(400).json({ error: 'Status deve ser pendente ou pago.' });
      return;
    }
    const updated = updateUserRecord(id, { status });
    if (!updated) {
      res.status(404).json({ error: 'Usuário não encontrado.' });
      return;
    }
    res.json({ user: serializeUser(updated) });
  });

  app.patch(
    '/api/admin/users/:id/mp3-permission',
    requireAdminAuth,
    (req, res) => {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'ID inválido.' });
        return;
      }
      const { canUploadMp3 } = req.body ?? {};
      if (typeof canUploadMp3 !== 'boolean') {
        res.status(400).json({ error: 'Informe canUploadMp3 booleano.' });
        return;
      }
      const updated = updateUserRecord(id, { canUploadMp3 });
      if (!updated) {
        res.status(404).json({ error: 'Usuário não encontrado.' });
        return;
      }
      res.json({ user: serializeUser(updated) });
    }
  );

  app.patch(
    '/api/admin/users/:id/obd2-permission',
    requireAdminAuth,
    (req, res) => {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'ID inválido.' });
        return;
      }
      const { canUseObd2 } = req.body ?? {};
      if (typeof canUseObd2 !== 'boolean') {
        res.status(400).json({ error: 'Informe canUseObd2 booleano.' });
        return;
      }
      const updated = updateUserRecord(id, { canUseObd2 });
      if (!updated) {
        res.status(404).json({ error: 'Usuário não encontrado.' });
        return;
      }
      res.json({ user: serializeUser(updated) });
    }
  );

  app.post(
    '/api/admin/users/:id/regenerate-code',
    requireAdminAuth,
    (req, res) => {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'ID inválido.' });
        return;
      }
      const renewValidity = req.body?.renewValidity !== false;
      const newCode = generateUniqueAccessCode();
      const updated = updateUserRecord(id, {
        accessCode: newCode,
        expiresAt: renewValidity ? addTwelveMonthsIso(new Date()) : undefined,
      });
      if (!updated) {
        res.status(404).json({ error: 'Usuário não encontrado.' });
        return;
      }
      res.json({ user: serializeUser(updated) });
    }
  );

  app.delete('/api/admin/users/:id', requireAdminAuth, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'ID inválido.' });
      return;
    }
    const deleted = deleteUserRecord(id);
    if (!deleted) {
      res.status(404).json({ error: 'Usuário não encontrado.' });
      return;
    }
    res.json({ ok: true });
  });

  app.get('/api/admin/sql-schema', requireAdminAuth, (_req, res) => {
    const schemaPath = path.resolve(__dirname, 'database', 'kit_database.sql');
    if (!fs.existsSync(schemaPath)) {
      res.status(404).json({ error: 'Arquivo SQL não encontrado.' });
      return;
    }
    const sql = fs.readFileSync(schemaPath, 'utf8');
    res.json({ sql });
  });

  // --- AI & TTS Routes (Protected by Bearer Session) ---

  app.post('/api/kitt/ask', requireAnyAuth, async (req: AuthedRequest, res) => {
    if (!ai) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY não configurada no ambiente do servidor. Configure a chave em Settings > Secrets.',
      });
      return;
    }

    const { prompt, currentMode, telemetry, activeSubsystems } = req.body ?? {};
    if (typeof prompt !== 'string' || !prompt.trim()) {
      res.status(400).json({ error: 'Comando vazio.' });
      return;
    }

    const driverDisplayName = req.authUser?.name || 'Motorista';

    const systemInstruction = `Você é K.I.T.T. (Knight Industries Two Thousand), a inteligência artificial avançada de bordo integrada a um cockpit estilo Tesla-Knight em português brasileiro.
Personalidade: cortês, preciso, leal ao motorista (${driverDisplayName}), levemente irônico e técnico.
Responda em 1 a 3 frases curtas, diretas e naturais para leitura por voz (sem markdown, sem asteriscos, sem emojis).
Com base no pedido do motorista e na telemetria atual, preencha os campos de controle do veículo quando aplicável:
- requestedMode: "NORMAL_CRUISE", "AUTO_CRUISE" ou "PURSUIT" (somente se o motorista pedir para trocar o modo de condução; caso contrário null).
- toggleSubsystem: um dos IDs válidos (${VALID_SUBSYSTEMS.join(', ')}) somente se o motorista pedir para ligar/desligar/consultar um subsistema específico; caso contrário null.
- activateTurboBoost: true apenas se o motorista pedir Turbo Boost, salto ou potência máxima imediata (P1).
- cameraAction: um dos valores (${VALID_CAMERA_ACTIONS.join(', ')}) somente se o motorista pedir para abrir/fechar/trocar câmera, câmera USB, tirar foto, gravar vídeo ou abrir arquivo; caso contrário null.`;

    const contextPrompt = `Estado atual do veículo:
- Modo de condução: ${currentMode ?? 'NORMAL_CRUISE'}
- Velocidade: ${telemetry?.speedKmh ?? 68} km/h, RPM: ${telemetry?.rpm ?? 2400}, Boost: ${telemetry?.boostBar ?? 0.25} BAR
- Bateria/Célula: ${telemetry?.batteryPercent ?? 94}%, Óleo: ${telemetry?.oilTempC ?? 92} °C / ${telemetry?.oilPressPsi ?? 64} PSI, EGT: ${telemetry?.egtTempC ?? 540} °C, Cabine: ${telemetry?.cabinTempC ?? 21.5} °C
- Subsistemas iluminados: ${Array.isArray(activeSubsystems) ? activeSubsystems.join(', ') : 'padrão'}

Comando do motorista: "${prompt.trim()}"`;

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: contextPrompt,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              replyText: {
                type: Type.STRING,
                description: 'Resposta falada de K.I.T.T. em português brasileiro.',
              },
              requestedMode: {
                type: Type.STRING,
                nullable: true,
                description: 'NORMAL_CRUISE, AUTO_CRUISE, PURSUIT ou null',
              },
              toggleSubsystem: {
                type: Type.STRING,
                nullable: true,
                description: 'ID do subsistema a alternar/focar ou null',
              },
              activateTurboBoost: {
                type: Type.BOOLEAN,
                description: 'true para acionar descarga P1 Turbo Boost',
              },
              cameraAction: {
                type: Type.STRING,
                nullable: true,
                description: 'Ação de câmera ou arquivo solicitada, ou null',
              },
            },
            required: ['replyText', 'activateTurboBoost'],
          },
        },
      });

      const rawJson = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawJson) as {
        replyText?: string;
        requestedMode?: string | null;
        toggleSubsystem?: string | null;
        activateTurboBoost?: boolean;
        cameraAction?: string | null;
      };

      const requestedMode = VALID_CRUISE_MODES.includes(
        parsed.requestedMode as (typeof VALID_CRUISE_MODES)[number]
      )
        ? parsed.requestedMode
        : null;

      const toggleSubsystem = VALID_SUBSYSTEMS.includes(
        parsed.toggleSubsystem as (typeof VALID_SUBSYSTEMS)[number]
      )
        ? parsed.toggleSubsystem
        : null;

      const cameraAction = VALID_CAMERA_ACTIONS.includes(
        parsed.cameraAction as (typeof VALID_CAMERA_ACTIONS)[number]
      )
        ? parsed.cameraAction
        : null;

      res.json({
        replyText:
          parsed.replyText?.trim() ||
          'Sistemas sincronizados, motorista. Estou pronto para suas instruções.',
        requestedMode,
        toggleSubsystem,
        activateTurboBoost: Boolean(parsed.activateTurboBoost),
        cameraAction,
      });
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Erro ao consultar Gemini API.';
      console.error('[KITT Gemini Error]', err);
      res.status(502).json({ error: message });
    }
  });

  app.post('/api/tts/fishaudio', requireAnyAuth, async (req, res) => {
    if (!fishAudioApiKey || fishAudioApiKey === 'MY_FISHAUDIO_API_KEY') {
      res.status(503).json({
        error: 'FISHAUDIO_API_KEY não configurada no painel Secrets do AI Studio.',
      });
      return;
    }

    const { text, referenceId, model } = req.body ?? {};
    if (typeof text !== 'string' || !text.trim()) {
      res.status(400).json({ error: 'Texto vazio para síntese.' });
      return;
    }

    const cleanModel =
      typeof model === 'string' && model.trim() ? model.trim() : 's3-pro';
    const cleanRef =
      typeof referenceId === 'string' && referenceId.trim()
        ? referenceId.trim()
        : undefined;
    const cacheKey = `${cleanModel}|${cleanRef ?? ''}|${text.trim()}`;

    const cached = fishAudioCache.get(cacheKey);
    if (cached) {
      res.setHeader('Content-Type', 'audio/mpeg');
      res.send(cached);
      return;
    }

    try {
      const upstream = await fetch('https://api.fish.audio/v1/tts', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${fishAudioApiKey}`,
          'Content-Type': 'application/json',
          model: cleanModel,
        },
        body: JSON.stringify({
          text: text.trim(),
          reference_id: cleanRef,
          format: 'mp3',
        }),
      });

      if (!upstream.ok) {
        const errText = await upstream.text().catch(() => '');
        res.status(upstream.status).json({
          error: errText.slice(0, 160) || `FishAudio HTTP ${upstream.status}`,
        });
        return;
      }

      const arrayBuf = await upstream.arrayBuffer();
      const buf = Buffer.from(arrayBuf);
      if (buf.length === 0) {
        res.status(502).json({ error: 'FishAudio retornou áudio vazio.' });
        return;
      }

      cacheFishAudio(cacheKey, buf);
      res.setHeader('Content-Type', 'audio/mpeg');
      res.send(buf);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Falha de rede ao conectar ao FishAudio.';
      console.error('[FishAudio Proxy Error]', err);
      res.status(502).json({ error: message });
    }
  });

  app.post('/api/tts/gemini', requireAnyAuth, async (req, res) => {
    if (!ttsAi) {
      res.status(503).json({
        error: 'GEMINI_API_KEY não configurada para Gemini TTS.',
      });
      return;
    }

    const { text, voiceName } = req.body ?? {};
    if (typeof text !== 'string' || !text.trim()) {
      res.status(400).json({ error: 'Texto vazio para síntese.' });
      return;
    }

    const chosenVoice = VALID_GEMINI_VOICES.includes(
      voiceName as (typeof VALID_GEMINI_VOICES)[number]
    )
      ? voiceName
      : 'Charon';

    try {
      const response = await ttsAi.models.generateContent({
        model: 'gemini-3.8-flash-lite-tts',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: text.trim(),
                speechMetadata: {
                  style:
                    'Calm, articulate, authoritative Knight Rider AI vehicle onboard computer in Brazilian Portuguese',
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: chosenVoice },
            },
          },
        },
      });

      const base64Audio =
        response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        res.status(502).json({ error: 'Gemini TTS não retornou dados de áudio.' });
        return;
      }

      const wavBuffer = Buffer.from(base64Audio, 'base64');
      res.setHeader('Content-Type', 'audio/wav');
      res.send(wavBuffer);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Erro ao sintetizar áudio com Gemini TTS.';
      console.error('[Gemini TTS Error]', err);
      res.status(502).json({ error: message });
    }
  });

  if (!isProduction) {
    // HMR is disabled in this environment; serve a no-WebSocket /@vite/client shim
    // so Vite 6 does not attempt a failing WS connection to port 24678.
    app.get('/@vite/client', (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache');
      res.send(`
const sheetsMap = new Map();
if (typeof document !== 'undefined') {
  document.querySelectorAll('style[data-vite-dev-id]').forEach((el) => {
    sheetsMap.set(el.getAttribute('data-vite-dev-id'), el);
  });
}
const cspNonce = typeof document !== 'undefined' ? document.querySelector('meta[property=csp-nonce]')?.nonce : undefined;
let lastInsertedStyle;
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    if (cspNonce) style.setAttribute('nonce', cspNonce);
    if (!lastInsertedStyle) {
      document.head.appendChild(style);
      setTimeout(() => { lastInsertedStyle = undefined; }, 0);
    } else {
      lastInsertedStyle.insertAdjacentElement('afterend', style);
    }
    lastInsertedStyle = style;
  } else {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function injectQuery(url, queryToInject) {
  if (url[0] !== '.' && url[0] !== '/') return url;
  const pathname = url.replace(/[?#].*$/, '');
  const { search, hash } = new URL(url, 'http://vite.dev');
  return \`\${pathname}?\${queryToInject}\${search ? '&' + search.slice(1) : ''}\${hash || ''}\`;
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export class ErrorOverlay extends HTMLElement {}
`);
    });

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Knight AI Cockpit listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
