import React from 'react';
import { Camera, Disc3, FolderArchive } from 'lucide-react';
import {
  CRUISE_MODE_CONFIG,
  CruiseMode,
  PodGlowColor,
  VEHICLE_SUBSYSTEMS,
  VehicleSubsystemId,
} from '../models/kittModels';

interface KittVoiceModulatorProps {
  cruiseMode: CruiseMode;
  activeSubsystems: Set<VehicleSubsystemId>;
  modulatorLevels: [number, number, number];
  isSpeaking: boolean;
  isListening: boolean;
  isCameraOpen: boolean;
  isMp3Playing: boolean;
  isMp3Active: boolean;
  archiveCount: number;
  onSelectCruiseMode: (mode: CruiseMode) => void;
  onToggleSubsystem: (id: VehicleSubsystemId) => void;
  onToggleCamera: () => void;
  onTocarMp3: () => void;
  onOpenArchive: () => void;
}

function getPodColors(glowColor: PodGlowColor) {
  switch (glowColor) {
    case PodGlowColor.AMBER_YELLOW:
      return { active: '#E6FF2B', dim: 'rgba(46, 49, 15, 0.52)' };
    case PodGlowColor.CRIMSON_RED:
      return { active: '#FF1E27', dim: 'rgba(62, 14, 19, 0.52)' };
    case PodGlowColor.ELECTRIC_CYAN:
      return { active: '#00E5FF', dim: 'rgba(11, 53, 66, 0.52)' };
  }
}

const KittPillPod: React.FC<{
  subsystem: VehicleSubsystemId;
  isActive: boolean;
  onClick: () => void;
}> = ({ subsystem, isActive, onClick }) => {
  const meta = VEHICLE_SUBSYSTEMS[subsystem];
  const { active, dim } = getPodColors(meta.glowColor);

  return (
    <button
      type="button"
      onClick={onClick}
      title={`${meta.codeLabel} — ${meta.title}`}
      className="w-full min-h-[46px] rounded-full px-2 py-2 flex items-center justify-center transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#00E5FF]"
      style={{
        backgroundColor: isActive ? active : dim,
        border: `1px solid ${isActive ? active : 'rgba(40, 50, 68, 0.75)'}`,
        color: isActive ? '#06080C' : 'rgba(167, 179, 199, 0.75)',
        boxShadow: isActive ? `0 0 18px ${active}66` : undefined,
      }}
    >
      <span className="font-orbitron font-bold text-sm leading-none tracking-wide">
        {meta.codeLabel}
      </span>
    </button>
  );
};

const KittCruiseModeButton: React.FC<{
  mode: CruiseMode;
  isSelected: boolean;
  activeColor: string;
  dimColor: string;
  onClick: () => void;
}> = ({ mode, isSelected, activeColor, dimColor, onClick }) => {
  const cfg = CRUISE_MODE_CONFIG[mode];
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full min-h-[44px] rounded-[10px] px-2 py-2 flex items-center justify-center transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#00E5FF]"
      style={{
        backgroundColor: isSelected ? activeColor : dimColor,
        border: `${isSelected ? '1.5px' : '1px'} solid ${
          isSelected ? activeColor : '#283244'
        }`,
        color: isSelected ? '#06080C' : '#69768E',
        boxShadow: isSelected ? `0 0 20px ${activeColor}66` : undefined,
      }}
    >
      <span className="font-orbitron font-bold text-[11px] leading-tight text-center tracking-wide">
        {cfg.displayTitle}
      </span>
    </button>
  );
};

const KittVoiceBarsEqualizer: React.FC<{
  levels: [number, number, number];
  isSpeaking: boolean;
  isListening: boolean;
}> = ({ levels, isSpeaking, isListening }) => {
  const isCyan = isListening && !isSpeaking;
  const activeAccent = isCyan ? '#00E5FF' : '#FF1E27';
  const activeGlow = isCyan ? '#00E5FF' : '#FF4D55';
  const dimLed = isCyan ? 'rgba(11, 53, 66, 0.55)' : 'rgba(62, 14, 19, 0.55)';

  const columns = [
    { segCount: 9, level: levels[0] ?? 0.1, isCenter: false },
    { segCount: 15, level: levels[1] ?? 0.15, isCenter: true },
    { segCount: 9, level: levels[2] ?? 0.1, isCenter: false },
  ];

  return (
    <div
      className="relative w-full h-[142px] rounded-[14px] bg-[#040508] flex items-center justify-center px-4 py-2.5 overflow-hidden"
      style={{
        border: `1px solid ${
          isSpeaking || isListening ? `${activeAccent}A6` : '#283244'
        }`,
        boxShadow:
          isSpeaking || isListening
            ? `inset 0 0 36px ${activeGlow}33`
            : undefined,
      }}
    >
      <div className="flex items-center justify-center gap-2.5 h-full w-[60%] max-w-[140px]">
        {columns.map((col, colIdx) => {
          const centerSeg = (col.segCount - 1) / 2;
          const litHalfSpan = Math.max(
            col.isCenter ? 0.6 : 0.3,
            col.level * (col.segCount / 2)
          );

          return (
            <div
              key={colIdx}
              className="flex-1 flex flex-col justify-center gap-[2.5px] h-full"
            >
              {Array.from({ length: col.segCount }).map((_, segIdx) => {
                const distFromCenter = Math.abs(segIdx - centerSeg);
                const isLit = distFromCenter <= litHalfSpan;
                return (
                  <div
                    key={segIdx}
                    className="w-full rounded-[2px] transition-colors duration-75"
                    style={{
                      height: 'calc((100% - 35px) / 15)',
                      minHeight: '5px',
                      backgroundColor: isLit ? activeAccent : dimLed,
                      boxShadow: isLit
                        ? `0 0 8px ${activeGlow}99`
                        : undefined,
                    }}
                  />
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const KittCenterConsole: React.FC<KittVoiceModulatorProps> = ({
  cruiseMode,
  activeSubsystems,
  modulatorLevels,
  isSpeaking,
  isListening,
  isCameraOpen,
  isMp3Playing,
  isMp3Active,
  archiveCount,
  onSelectCruiseMode,
  onToggleSubsystem,
  onToggleCamera,
  onTocarMp3,
  onOpenArchive,
}) => {
  return (
    <section
      aria-label="Console Central K.I.T.T."
      className="w-full rounded-[22px] border border-[#283244] px-3.5 py-4 flex flex-col gap-3"
      style={{
        background:
          'linear-gradient(180deg, #0C1017 0%, rgba(19,25,35,0.92) 50%, #0C1017 100%)',
      }}
    >
      <div className="grid grid-cols-[1fr_1.45fr_1fr] gap-2.5 items-center">
        {/* Left Pod Column: AIR, OIL, P1, P2 */}
        <div className="flex flex-col gap-2.5 items-center">
          <KittPillPod
            subsystem={VehicleSubsystemId.AIR}
            isActive={activeSubsystems.has(VehicleSubsystemId.AIR)}
            onClick={() => onToggleSubsystem(VehicleSubsystemId.AIR)}
          />
          <KittPillPod
            subsystem={VehicleSubsystemId.OIL}
            isActive={activeSubsystems.has(VehicleSubsystemId.OIL)}
            onClick={() => onToggleSubsystem(VehicleSubsystemId.OIL)}
          />
          <div className="h-1" />
          <KittPillPod
            subsystem={VehicleSubsystemId.P1_TURBO_BOOST}
            isActive={activeSubsystems.has(VehicleSubsystemId.P1_TURBO_BOOST)}
            onClick={() => onToggleSubsystem(VehicleSubsystemId.P1_TURBO_BOOST)}
          />
          <KittPillPod
            subsystem={VehicleSubsystemId.P2_SKI_MODE}
            isActive={activeSubsystems.has(VehicleSubsystemId.P2_SKI_MODE)}
            onClick={() => onToggleSubsystem(VehicleSubsystemId.P2_SKI_MODE)}
          />
        </div>

        {/* Center Stack: 3-Column LED Modulator + Cruise Mode Buttons + Camera Trigger below PURSUIT */}
        <div className="flex flex-col gap-2.5 items-center">
          <KittVoiceBarsEqualizer
            levels={modulatorLevels}
            isSpeaking={isSpeaking}
            isListening={isListening}
          />
          <KittCruiseModeButton
            mode={CruiseMode.AUTO_CRUISE}
            isSelected={cruiseMode === CruiseMode.AUTO_CRUISE}
            activeColor="#FF7A1A"
            dimColor="rgba(58, 28, 9, 0.55)"
            onClick={() => onSelectCruiseMode(CruiseMode.AUTO_CRUISE)}
          />
          <KittCruiseModeButton
            mode={CruiseMode.NORMAL_CRUISE}
            isSelected={cruiseMode === CruiseMode.NORMAL_CRUISE}
            activeColor="#C8FF1E"
            dimColor="rgba(23, 51, 20, 0.55)"
            onClick={() => onSelectCruiseMode(CruiseMode.NORMAL_CRUISE)}
          />
          <KittCruiseModeButton
            mode={CruiseMode.PURSUIT}
            isSelected={cruiseMode === CruiseMode.PURSUIT}
            activeColor="#448AFF"
            dimColor="rgba(14, 29, 68, 0.55)"
            onClick={() => onSelectCruiseMode(CruiseMode.PURSUIT)}
          />
        </div>

        {/* Right Pod Column: S1, S2, P3, P4 */}
        <div className="flex flex-col gap-2.5 items-center">
          <KittPillPod
            subsystem={VehicleSubsystemId.S1}
            isActive={activeSubsystems.has(VehicleSubsystemId.S1)}
            onClick={() => onToggleSubsystem(VehicleSubsystemId.S1)}
          />
          <KittPillPod
            subsystem={VehicleSubsystemId.S2}
            isActive={activeSubsystems.has(VehicleSubsystemId.S2)}
            onClick={() => onToggleSubsystem(VehicleSubsystemId.S2)}
          />
          <div className="h-1" />
          <KittPillPod
            subsystem={VehicleSubsystemId.P3_MICRO_JAM}
            isActive={activeSubsystems.has(VehicleSubsystemId.P3_MICRO_JAM)}
            onClick={() => onToggleSubsystem(VehicleSubsystemId.P3_MICRO_JAM)}
          />
          <KittPillPod
            subsystem={VehicleSubsystemId.P4_SUPER_PURSUIT}
            isActive={activeSubsystems.has(VehicleSubsystemId.P4_SUPER_PURSUIT)}
            onClick={() =>
              onToggleSubsystem(VehicleSubsystemId.P4_SUPER_PURSUIT)
            }
          />
        </div>
      </div>

      {/* Camera & TOCAR MP3 Row directly below PURSUIT */}
      <div className="grid grid-cols-2 gap-2.5 w-full">
        <button
          type="button"
          onClick={onToggleCamera}
          aria-pressed={isCameraOpen}
          className="w-full min-h-[44px] rounded-[10px] px-2 py-2 flex items-center justify-center gap-1.5 transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#00E5FF] whitespace-nowrap"
          style={{
            backgroundColor: isCameraOpen ? '#00E5FF' : 'rgba(11, 53, 66, 0.55)',
            border: `${isCameraOpen ? '1.5px' : '1px'} solid ${
              isCameraOpen ? '#00E5FF' : 'rgba(0, 229, 255, 0.5)'
            }`,
            color: isCameraOpen ? '#06080C' : '#00E5FF',
            boxShadow: isCameraOpen ? '0 0 20px rgba(0, 229, 255, 0.45)' : undefined,
          }}
        >
          <Camera size={15} className="shrink-0" />
          <span className="font-orbitron font-bold text-[11px] leading-tight text-center tracking-wide">
            {isCameraOpen ? 'FECHAR CÂMERA' : 'CÂMERA'}
          </span>
        </button>

        <button
          type="button"
          onClick={onTocarMp3}
          aria-pressed={isMp3Active}
          className="w-full min-h-[44px] rounded-[10px] px-2 py-2 flex items-center justify-center gap-1.5 transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#E6FF2B] whitespace-nowrap"
          style={{
            backgroundColor: isMp3Playing
              ? '#E6FF2B'
              : isMp3Active
                ? 'rgba(230, 255, 43, 0.22)'
                : 'rgba(46, 49, 15, 0.55)',
            border: `${isMp3Playing || isMp3Active ? '1.5px' : '1px'} solid ${
              isMp3Playing || isMp3Active
                ? '#E6FF2B'
                : 'rgba(230, 255, 43, 0.5)'
            }`,
            color: isMp3Playing ? '#06080C' : '#E6FF2B',
            boxShadow: isMp3Playing
              ? '0 0 20px rgba(230, 255, 43, 0.45)'
              : undefined,
          }}
        >
          <Disc3
            size={15}
            className={`shrink-0 ${isMp3Playing ? 'animate-spin' : ''}`}
          />
          <span className="font-orbitron font-bold text-[11px] leading-tight text-center tracking-wide">
            TOCAR MP3
          </span>
        </button>
      </div>

      {/* Panel Footer Bar: Direct ARQUIVO access button */}
      <div className="pt-2 border-t border-[#283244]/70 flex items-center justify-between gap-2">
        <span className="font-mono-tech text-[10px] text-[#69768E] truncate">
          VISÃO TÁTICA & REGISTRO DE MÍDIA
        </span>
        <button
          type="button"
          onClick={onOpenArchive}
          className="min-h-[40px] rounded-[10px] bg-[#131923] hover:bg-[#1A2230] border border-[#283244] hover:border-[#22E65A]/70 px-3.5 py-1.5 flex items-center gap-2 cursor-pointer transition-colors shrink-0 whitespace-nowrap"
        >
          <FolderArchive size={15} className="text-[#22E65A] shrink-0" />
          <span className="font-orbitron font-bold text-[10.5px] text-[#F2F6FF]">
            ARQUIVO{archiveCount > 0 ? ` (${archiveCount})` : ''}
          </span>
        </button>
      </div>
    </section>
  );
};
