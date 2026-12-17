import React from 'react';
import {
  AlertTriangle,
  AudioWaveform,
  Droplets,
  Fuel,
  Gauge,
  PhoneCall,
  Radar,
  Rocket,
  Zap,
} from 'lucide-react';
import {
  VOICE_ACTION_MODULES,
  VoiceActionModule,
  VoiceActionModuleId,
} from '../models/kittModels';

interface VoiceActionModulesGridProps {
  activeModule: VoiceActionModule | null;
  echoLevel: number;
  onEchoLevelChange: (level: number) => void;
  onActivateModule: (mod: VoiceActionModule) => void;
}

function getModuleVisuals(id: VoiceActionModuleId) {
  switch (id) {
    case VoiceActionModuleId.RASTREADOR:
      return { accent: '#FF1E27', Icon: Radar };
    case VoiceActionModuleId.POSTO:
      return { accent: '#22E65A', Icon: Fuel };
    case VoiceActionModuleId.PEDEBREQUE:
      return { accent: '#FF7A1A', Icon: AlertTriangle };
    case VoiceActionModuleId.ME_AJUDA_AI:
      return { accent: '#E6FF2B', Icon: Gauge };
    case VoiceActionModuleId.ELETRICO:
      return { accent: '#00E5FF', Icon: Zap };
    case VoiceActionModuleId.EJETAR:
      return { accent: '#FF4D55', Icon: Rocket };
    case VoiceActionModuleId.CHUVA:
      return { accent: '#38BDF8', Icon: Droplets };
    case VoiceActionModuleId.CHAMADA_POLICIA:
      return { accent: '#448AFF', Icon: PhoneCall };
  }
}

export const VoiceActionModulesGrid: React.FC<VoiceActionModulesGridProps> = ({
  activeModule,
  echoLevel,
  onEchoLevelChange,
  onActivateModule,
}) => {
  const echoPercent = Math.round(echoLevel * 100);

  return (
    <section
      aria-label="Módulos de Comando e Áudio"
      className="w-full rounded-[18px] bg-[#0C1017] border border-[#283244] p-3 flex flex-col gap-2.5"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-orbitron font-bold text-[11px] text-[#A7B3C7]">
          MÓDULOS DE COMANDO & ÁUDIO
        </span>
        <span
          className="font-mono-tech text-[10px]"
          style={{ color: activeModule ? '#E6FF2B' : '#00E5FF' }}
        >
          {activeModule ? `TOCANDO ${activeModule.code}` : 'TOQUE OU FALE'}
        </span>
      </div>

      {/* Echo Level Slider Control */}
      <div className="rounded-xl bg-[#131923] border border-[#283244] px-3 py-2 flex items-center gap-3">
        <div className="flex items-center gap-1.5 shrink-0">
          <AudioWaveform size={15} className="text-[#00E5FF]" />
          <label
            htmlFor="module-echo-slider"
            className="font-orbitron font-bold text-[10px] text-[#A7B3C7] whitespace-nowrap"
          >
            ECO DA VOZ
          </label>
        </div>

        <input
          id="module-echo-slider"
          type="range"
          min={0}
          max={100}
          step={1}
          value={echoPercent}
          onChange={(e) => onEchoLevelChange(Number(e.target.value) / 100)}
          aria-label="Nível de eco das vozes dos módulos"
          className="flex-1 h-1.5 rounded-lg appearance-none cursor-pointer accent-[#00E5FF] bg-[#283244]"
        />

        <span
          className="font-mono-tech text-[11px] w-10 text-right shrink-0"
          style={{ color: echoPercent > 0 ? '#00E5FF' : '#69768E' }}
        >
          {echoPercent}%
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2">
        {VOICE_ACTION_MODULES.map((mod) => {
          const isPlaying = activeModule?.id === mod.id;
          const { accent, Icon } = getModuleVisuals(mod.id);

          return (
            <button
              key={mod.id}
              type="button"
              onClick={() => onActivateModule(mod)}
              className="min-h-[58px] rounded-xl px-2.5 py-2 flex items-center gap-2 text-left transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#00E5FF]"
              style={{
                backgroundColor: isPlaying ? accent : '#131923',
                border: `${isPlaying ? '1.5px' : '1px'} solid ${
                  isPlaying ? accent : `${accent}73`
                }`,
                boxShadow: isPlaying ? `0 0 18px ${accent}66` : undefined,
              }}
            >
              <div
                className="w-[30px] h-[30px] rounded-lg flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: isPlaying
                    ? 'rgba(6, 8, 12, 0.14)'
                    : `${accent}24`,
                }}
              >
                <Icon
                  size={18}
                  style={{ color: isPlaying ? '#06080C' : accent }}
                />
              </div>

              <div className="min-w-0 flex-1">
                <div
                  className="font-orbitron font-bold text-[10px] leading-tight truncate"
                  style={{ color: isPlaying ? '#06080C' : '#F2F6FF' }}
                >
                  {mod.code} • {mod.title}
                </div>
                <div
                  className="font-mono-tech text-[9.5px] truncate mt-0.5"
                  style={{
                    color: isPlaying ? 'rgba(6, 8, 12, 0.85)' : '#69768E',
                  }}
                >
                  {isPlaying ? 'TOCANDO ÁUDIO...' : mod.subtitle}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};
