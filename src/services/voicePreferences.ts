import { DEFAULT_VOICE_CATALOG } from '../models/kittModels';

export interface StoredVoiceSettings {
  selectedProfileId: string;
  customFishReferenceId: string;
  fishAudioModel: string;
  selectedSystemVoiceName: string | null;
  isMuted: boolean;
  echoLevel: number;
}

const STORAGE_KEY = 'kitt_voice_settings_v1';

export function getDefaultVoiceSettings(): StoredVoiceSettings {
  return {
    selectedProfileId: DEFAULT_VOICE_CATALOG[0].id,
    customFishReferenceId: '',
    fishAudioModel: 's3-pro',
    selectedSystemVoiceName: null,
    isMuted: false,
    echoLevel: 0.25,
  };
}

export function loadVoiceSettings(): StoredVoiceSettings {
  const defaults = getDefaultVoiceSettings();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<StoredVoiceSettings>;
    return {
      selectedProfileId:
        typeof parsed.selectedProfileId === 'string' && parsed.selectedProfileId
          ? parsed.selectedProfileId
          : defaults.selectedProfileId,
      customFishReferenceId:
        typeof parsed.customFishReferenceId === 'string'
          ? parsed.customFishReferenceId
          : '',
      fishAudioModel:
        typeof parsed.fishAudioModel === 'string' && parsed.fishAudioModel
          ? parsed.fishAudioModel
          : 's3-pro',
      selectedSystemVoiceName:
        typeof parsed.selectedSystemVoiceName === 'string' &&
        parsed.selectedSystemVoiceName
          ? parsed.selectedSystemVoiceName
          : null,
      isMuted: Boolean(parsed.isMuted),
      echoLevel:
        typeof parsed.echoLevel === 'number' &&
        Number.isFinite(parsed.echoLevel)
          ? Math.min(1, Math.max(0, parsed.echoLevel))
          : defaults.echoLevel,
    };
  } catch {
    return defaults;
  }
}

export function saveVoiceSettings(settings: StoredVoiceSettings): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors in restricted iframe modes
  }
}
