export type UserPaymentStatus = 'pendente' | 'pago';

export interface UserAccount {
  id: number;
  name: string;
  email: string;
  phone: string;
  accessCode: string;
  status: UserPaymentStatus;
  canUploadMp3: boolean;
  canUseObd2: boolean;
  createdAt: string;
  expiresAt: string;
  updatedAt: string;
}

export interface AdminUserRecord extends UserAccount {
  mediaCount: number;
  mp3Count: number;
}

export interface Mp3FolderRecord {
  id: string;
  name: string;
  createdAt: string;
}

export interface Mp3TrackRecord {
  id: string;
  folderId: string | null;
  title: string;
  originalFilename: string;
  mimeType: string;
  fileSizeBytes: number;
  createdAt: string;
}

export interface AdminAccount {
  id: number;
  username: string;
  displayName: string;
}

export type AuthSession =
  | {
      role: 'user';
      token: string;
      user: UserAccount;
    }
  | {
      role: 'admin';
      token: string;
      admin: AdminAccount;
    };

export function formatPtBrDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatPtBrDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export function isValidityExpired(expiresAtIso: string): boolean {
  const ms = new Date(expiresAtIso).getTime();
  return !Number.isFinite(ms) || ms <= Date.now();
}
