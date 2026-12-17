export type CapturedMediaType = 'photo' | 'video';

export interface CapturedMediaItem {
  id: string;
  type: CapturedMediaType;
  blob?: Blob;
  mimeType: string;
  createdAt: number;
  formattedDateTime: string;
  cameraLabel: string;
  durationSec?: number;
  fileSizeBytes?: number;
}

const DB_NAME = 'knight_ai_media_archive';
const DB_VERSION = 1;
const STORE_NAME = 'captured_media';

let memoryFallbackStore: CapturedMediaItem[] = [];

export function formatMediaDateTime(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const day = pad(date.getDate());
  const month = pad(date.getMonth() + 1);
  const year = date.getFullYear();
  const hours = pad(date.getHours());
  const minutes = pad(date.getMinutes());
  const seconds = pad(date.getSeconds());
  return `${day}/${month}/${year} ${hours}:${minutes}:${seconds}`;
}

// --- Multi-user Server Gallery API ---

export async function listServerMediaItems(
  authToken: string
): Promise<CapturedMediaItem[]> {
  const resp = await fetch('/api/media', {
    headers: { Authorization: `Bearer ${authToken}` },
  });
  if (!resp.ok) {
    throw new Error('Falha ao carregar galeria do usuário.');
  }
  const data = (await resp.json()) as { items?: CapturedMediaItem[] };
  return (data.items ?? []).sort((a, b) => b.createdAt - a.createdAt);
}

export async function uploadServerMediaItem(
  authToken: string,
  item: Omit<CapturedMediaItem, 'blob'>,
  blob: Blob
): Promise<CapturedMediaItem> {
  const resp = await fetch('/api/media', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${authToken}`,
      'Content-Type': item.mimeType || (item.type === 'photo' ? 'image/jpeg' : 'video/webm'),
      'x-media-id': item.id,
      'x-media-type': item.type,
      'x-formatted-datetime': encodeURIComponent(item.formattedDateTime),
      'x-camera-label': encodeURIComponent(item.cameraLabel),
      ...(item.durationSec !== undefined
        ? { 'x-duration-sec': String(item.durationSec) }
        : {}),
    },
    body: blob,
  });
  if (!resp.ok) {
    const err = (await resp.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'Falha ao salvar mídia no servidor.');
  }
  const data = (await resp.json()) as { item: CapturedMediaItem };
  return { ...data.item, blob };
}

export async function fetchServerMediaBlob(
  authToken: string,
  mediaId: string
): Promise<Blob> {
  const resp = await fetch(`/api/media/${encodeURIComponent(mediaId)}/file`, {
    headers: { Authorization: `Bearer ${authToken}` },
  });
  if (!resp.ok) {
    throw new Error('Falha ao carregar arquivo de mídia.');
  }
  return await resp.blob();
}

export async function deleteServerMediaItem(
  authToken: string,
  mediaId: string
): Promise<void> {
  const resp = await fetch(`/api/media/${encodeURIComponent(mediaId)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${authToken}` },
  });
  if (!resp.ok) {
    throw new Error('Falha ao excluir mídia.');
  }
}

export async function clearServerMediaItems(authToken: string): Promise<void> {
  const resp = await fetch('/api/media', {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${authToken}` },
  });
  if (!resp.ok) {
    throw new Error('Falha ao limpar galeria.');
  }
}

// --- Local IndexedDB Fallback (used only when offline/unauthenticated) ---

function openMediaDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('createdAt', 'createdAt', { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error('Failed to open media archive DB'));
  });
}

export async function listMediaItems(): Promise<CapturedMediaItem[]> {
  try {
    const db = await openMediaDb();
    return await new Promise<CapturedMediaItem[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const items = (req.result as CapturedMediaItem[]) || [];
        items.sort((a, b) => b.createdAt - a.createdAt);
        resolve(items);
      };
      req.onerror = () => reject(req.error);
      tx.oncomplete = () => db.close();
    });
  } catch {
    return [...memoryFallbackStore].sort((a, b) => b.createdAt - a.createdAt);
  }
}

export async function saveMediaItem(item: CapturedMediaItem): Promise<void> {
  try {
    const db = await openMediaDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(item);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
      tx.oncomplete = () => db.close();
    });
  } catch {
    memoryFallbackStore = [
      item,
      ...memoryFallbackStore.filter((m) => m.id !== item.id),
    ];
  }
}

export async function deleteMediaItem(id: string): Promise<void> {
  try {
    const db = await openMediaDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.delete(id);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
      tx.oncomplete = () => db.close();
    });
  } catch {
    memoryFallbackStore = memoryFallbackStore.filter((m) => m.id !== id);
  }
}

export async function clearAllMediaItems(): Promise<void> {
  try {
    const db = await openMediaDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.clear();
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
      tx.oncomplete = () => db.close();
    });
  } catch {
    memoryFallbackStore = [];
  }
}
