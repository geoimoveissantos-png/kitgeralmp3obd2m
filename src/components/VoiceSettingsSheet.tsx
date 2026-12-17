import React, { useEffect, useState } from 'react';
import {
  AudioWaveform,
  CheckCircle2,
  Play,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  DEFAULT_VOICE_CATALOG,
  VOICE_ENGINE_META,
  VoiceEngineType,
  VoiceProfile,
} from '../models/kittModels';
import { SystemVoiceOption } from '../services/kittVoiceController';

interface VoiceSettingsSheetProps {
  isOpen: boolean;
  selectedProfile: VoiceProfile;
  customFishReferenceId: string;
  fishAudioModel: string;
  selectedSystemVoiceName: string | null;
  availableSystemVoices: SystemVoiceOption[];
  isMuted: boolean;
  isFishAudioKeyConfigured: boolean;
  isGeminiKeyConfigured: boolean;
  onSelectProfile: (profile: VoiceProfile) => void;
  onUpdateCustomFishRefId: (refId: string) => void;
  onUpdateFishAudioModel: (model: string) => void;
  onRestoreDefaultFishVoice: () => void;
  onSelectSystemVoice: (voiceName: string | null) => void;
  onToggleMute: () => void;
  onAuditionVoice: () => void;
  onDismiss: () => void;
}

const EngineHeader: React.FC<{
  title: string;
  badge: string;
  badgeColor: string;
}> = ({ title, badge, badgeColor }) => (
  <div className="flex items-center justify-between gap-2 pt-2">
    <span className="font-orbitron font-bold text-xs text-[#A7B3C7] uppercase">
      {title}
    </span>
    <span
      className="font-mono-tech text-[10px] px-2 py-0.5 rounded-md"
      style={{
        color: badgeColor,
        backgroundColor: `${badgeColor}28`,
        border: `1px solid ${badgeColor}8C`,
      }}
    >
      {badge}
    </span>
  </div>
);

const VoiceProfileCard: React.FC<{
  profile: VoiceProfile;
  isSelected: boolean;
  onClick: () => void;
}> = ({ profile, isSelected, onClick }) => {
  const Icon =
    profile.engine === VoiceEngineType.FISH_AUDIO
      ? AudioWaveform
      : profile.engine === VoiceEngineType.GEMINI_TTS
        ? Sparkles
        : Volume2;

  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full min-h-[54px] rounded-xl px-3 py-2.5 flex items-center gap-3 text-left transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#00E5FF]"
      style={{
        backgroundColor: isSelected ? '#1A2230' : '#131923',
        border: `${isSelected ? '1.5px' : '1px'} solid ${
          isSelected ? '#00E5FF' : '#283244'
        }`,
      }}
    >
      <Icon
        size={18}
        style={{ color: isSelected ? '#00E5FF' : '#A7B3C7' }}
        className="shrink-0"
      />
      <div className="min-w-0 flex-1">
        <div className="font-rajdhani font-bold text-sm text-[#F2F6FF] truncate">
          {profile.displayName}
        </div>
        <div className="text-xs text-[#69768E] truncate">
          {profile.subtitle}
        </div>
      </div>
      {isSelected && <CheckCircle2 size={18} className="text-[#00E5FF] shrink-0" />}
    </button>
  );
};

export const VoiceSettingsSheet: React.FC<VoiceSettingsSheetProps> = ({
  isOpen,
  selectedProfile,
  customFishReferenceId,
  fishAudioModel,
  selectedSystemVoiceName,
  availableSystemVoices,
  isMuted,
  isFishAudioKeyConfigured,
  isGeminiKeyConfigured,
  onSelectProfile,
  onUpdateCustomFishRefId,
  onUpdateFishAudioModel,
  onRestoreDefaultFishVoice,
  onSelectSystemVoice,
  onToggleMute,
  onAuditionVoice,
  onDismiss,
}) => {
  const [fishRefDraft, setFishRefDraft] = useState(customFishReferenceId);

  useEffect(() => {
    setFishRefDraft(customFishReferenceId);
  }, [customFishReferenceId]);

  if (!isOpen) return null;

  const fishProfiles = DEFAULT_VOICE_CATALOG.filter(
    (p) => p.engine === VoiceEngineType.FISH_AUDIO
  );
  const localProfiles = DEFAULT_VOICE_CATALOG.filter(
    (p) => p.engine === VoiceEngineType.LOCAL_NEURAL
  );
  const geminiProfiles = DEFAULT_VOICE_CATALOG.filter(
    (p) => p.engine === VoiceEngineType.GEMINI_TTS
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Estúdio de Voz K.I.T.T."
      onClick={(e) => {
        if (e.target === e.currentTarget) onDismiss();
      }}
    >
      <div className="w-full max-w-xl max-h-[88vh] bg-[#0C1017] border border-[#283244] rounded-t-2xl sm:rounded-2xl flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#283244]">
          <div className="min-w-0">
            <h2 className="font-orbitron font-bold text-base text-[#F2F6FF]">
              ESTÚDIO DE VOZ • K.I.T.T.
            </h2>
            <p className="text-sm text-[#A7B3C7]">
              Escolha entre Voz Neural Local, FishAudio Cloud e Gemini TTS
            </p>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Fechar seletor de voz"
            className="w-10 h-10 rounded-lg flex items-center justify-center text-[#A7B3C7] hover:bg-[#1A2230] cursor-pointer"
          >
            <X size={20} />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="overflow-y-auto px-5 py-4 flex flex-col gap-3">
          {/* Mute toggle row */}
          <div className="rounded-xl bg-[#131923] border border-[#283244] px-3.5 py-2.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              {isMuted ? (
                <VolumeX size={20} className="text-[#FF1E27] shrink-0" />
              ) : (
                <Volume2 size={20} className="text-[#00E5FF] shrink-0" />
              )}
              <div className="min-w-0">
                <div className="font-rajdhani font-bold text-sm text-[#F2F6FF]">
                  {isMuted ? 'Áudio Silenciado' : 'Saída de Voz Ativa'}
                </div>
                <div className="font-mono-tech text-[11px] text-[#69768E] truncate">
                  {selectedProfile.displayName}
                </div>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={!isMuted}
              onClick={onToggleMute}
              className="w-12 h-7 rounded-full p-1 transition-colors cursor-pointer shrink-0"
              style={{
                backgroundColor: !isMuted ? '#00E5FF' : '#283244',
              }}
            >
              <div
                className="w-5 h-5 rounded-full transition-transform"
                style={{
                  backgroundColor: !isMuted ? '#06080C' : '#A7B3C7',
                  transform: !isMuted ? 'translateX(20px)' : 'translateX(0)',
                }}
              />
            </button>
          </div>

          {/* Audition Button */}
          <button
            type="button"
            disabled={isMuted}
            onClick={onAuditionVoice}
            className="w-full min-h-[48px] rounded-xl bg-[#FF1E27] hover:bg-[#ff363f] disabled:opacity-45 text-[#F2F6FF] flex items-center justify-center gap-2 font-orbitron font-bold text-xs cursor-pointer transition-colors"
          >
            <Play size={18} />
            <span>TESTAR VOZ DE K.I.T.T.</span>
          </button>

          {/* Group 1: FishAudio */}
          <EngineHeader
            title={VOICE_ENGINE_META[VoiceEngineType.FISH_AUDIO].label}
            badge={
              isFishAudioKeyConfigured
                ? 'CHAVE ATIVA'
                : 'REQUER FISHAUDIO_API_KEY'
            }
            badgeColor={isFishAudioKeyConfigured ? '#00E5FF' : '#E6FF2B'}
          />
          {fishProfiles.map((profile) => (
            <VoiceProfileCard
              key={profile.id}
              profile={profile}
              isSelected={profile.id === selectedProfile.id}
              onClick={() => onSelectProfile(profile)}
            />
          ))}

          <div className="rounded-xl bg-[#131923] border border-[#283244] p-3 flex flex-col gap-2">
            <p
              className="text-xs leading-relaxed"
              style={{
                color: isFishAudioKeyConfigured ? '#A7B3C7' : '#E6FF2B',
              }}
            >
              {isFishAudioKeyConfigured
                ? 'FishAudio API conectada via Secrets. Opcional: informe um Reference ID personalizado:'
                : 'Para ativar FishAudio em tempo real, adicione FISHAUDIO_API_KEY no painel Secrets do AI Studio. Sem a chave, o app usa voz neural local.'}
            </p>
            <label className="text-[11px] font-mono-tech text-[#69768E]">
              FishAudio Reference ID (opcional)
            </label>
            <input
              type="text"
              value={fishRefDraft}
              onChange={(e) => {
                setFishRefDraft(e.target.value);
                onUpdateCustomFishRefId(e.target.value);
              }}
              placeholder="Padrão: 901b47fa732440ada8237fabbe25b3f7"
              className="w-full rounded-lg bg-[#0C1017] border border-[#283244] focus:border-[#00E5FF] outline-none px-3 py-2 text-sm text-[#F2F6FF] font-mono-tech"
            />
            <span className="font-mono-tech text-[10px] text-[#69768E] mt-1">
              MOTOR DE SÍNTESE FISHAUDIO
            </span>
            <div className="flex flex-wrap gap-2">
              {[
                { id: 's3-pro', label: 's3-pro (Padrão)' },
                { id: 's2.1-pro', label: 's2.1-pro' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onUpdateFishAudioModel(m.id)}
                  className="px-3 py-1.5 rounded-lg text-xs font-mono-tech border transition-colors cursor-pointer"
                  style={{
                    backgroundColor:
                      fishAudioModel === m.id ? '#0B3542' : '#0C1017',
                    borderColor:
                      fishAudioModel === m.id ? '#00E5FF' : '#283244',
                    color: fishAudioModel === m.id ? '#00E5FF' : '#A7B3C7',
                  }}
                >
                  {m.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setFishRefDraft('');
                  onRestoreDefaultFishVoice();
                }}
                className="px-3 py-1.5 rounded-lg text-xs font-mono-tech border border-[#FF1E27]/60 bg-[#3E0E13]/45 text-[#F2F6FF] cursor-pointer hover:bg-[#3E0E13]/75"
              >
                Usar Padrão 901b47fa
              </button>
            </div>
          </div>

          {/* Group 2: Local Neural */}
          <EngineHeader
            title={VOICE_ENGINE_META[VoiceEngineType.LOCAL_NEURAL].label}
            badge={VOICE_ENGINE_META[VoiceEngineType.LOCAL_NEURAL].badge}
            badgeColor="#22E65A"
          />
          {localProfiles.map((profile) => (
            <VoiceProfileCard
              key={profile.id}
              profile={profile}
              isSelected={profile.id === selectedProfile.id}
              onClick={() => onSelectProfile(profile)}
            />
          ))}

          {availableSystemVoices.length > 0 &&
            selectedProfile.engine === VoiceEngineType.LOCAL_NEURAL && (
              <div className="flex flex-col gap-1.5 pt-1">
                <span className="font-mono-tech text-[11px] text-[#69768E]">
                  TIMBRE INSTALADO NO DISPOSITIVO
                </span>
                <div className="flex gap-2 overflow-x-auto pb-1">
                  <button
                    type="button"
                    onClick={() => onSelectSystemVoice(null)}
                    className="px-3 py-1.5 rounded-lg text-xs font-mono-tech whitespace-nowrap shrink-0 border cursor-pointer"
                    style={{
                      backgroundColor:
                        selectedSystemVoiceName === null
                          ? '#0B3542'
                          : '#131923',
                      borderColor:
                        selectedSystemVoiceName === null
                          ? '#00E5FF'
                          : '#283244',
                      color:
                        selectedSystemVoiceName === null
                          ? '#00E5FF'
                          : '#A7B3C7',
                    }}
                  >
                    Padrão PT-BR
                  </button>
                  {availableSystemVoices.map((sysVoice) => (
                    <button
                      key={sysVoice.name}
                      type="button"
                      onClick={() => onSelectSystemVoice(sysVoice.name)}
                      className="px-3 py-1.5 rounded-lg text-xs font-mono-tech whitespace-nowrap shrink-0 border cursor-pointer"
                      style={{
                        backgroundColor:
                          selectedSystemVoiceName === sysVoice.name
                            ? '#0B3542'
                            : '#131923',
                        borderColor:
                          selectedSystemVoiceName === sysVoice.name
                            ? '#00E5FF'
                            : '#283244',
                        color:
                          selectedSystemVoiceName === sysVoice.name
                            ? '#00E5FF'
                            : '#A7B3C7',
                      }}
                    >
                      {sysVoice.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

          {/* Group 3: Gemini TTS */}
          <EngineHeader
            title={VOICE_ENGINE_META[VoiceEngineType.GEMINI_TTS].label}
            badge={isGeminiKeyConfigured ? 'GEMINI ATIVO' : 'REQUER GEMINI_API_KEY'}
            badgeColor={isGeminiKeyConfigured ? '#00E5FF' : '#FF7A1A'}
          />
          {geminiProfiles.map((profile) => (
            <VoiceProfileCard
              key={profile.id}
              profile={profile}
              isSelected={profile.id === selectedProfile.id}
              onClick={() => onSelectProfile(profile)}
            />
          ))}

          <div className="rounded-xl bg-[#3E0E13]/40 border border-[#FF1E27]/50 p-3 text-xs text-[#A7B3C7]">
            Vozes generativas Gemini (gemini-3.8-flash-lite-tts) e comandos
            inteligentes operam via servidor Gemini API integrado ao projeto.
          </div>
        </div>
      </div>
    </div>
  );
};
