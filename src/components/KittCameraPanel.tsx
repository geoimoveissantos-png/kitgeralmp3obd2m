import React, { useEffect, useState } from 'react';
import {
  Camera,
  FolderArchive,
  Moon,
  RefreshCw,
  RotateCw,
  Sparkles,
  Square,
  Usb,
  Video,
  X,
} from 'lucide-react';
import {
  CameraDeviceOption,
  CameraSourceMode,
  MAX_SHORT_VIDEO_SECONDS,
} from '../hooks/useKittCamera';
import { formatMediaDateTime } from '../services/mediaArchiveDb';
import {
  NIGHT_VISION_PRESETS,
  NightVisionLevel,
} from '../services/nightVisionIsp';

interface KittCameraPanelProps {
  videoRef: React.Ref<HTMLVideoElement>;
  nightVisionCanvasRef: React.Ref<HTMLCanvasElement>;
  isStarting: boolean;
  cameraError: string | null;
  cameraSourceMode: CameraSourceMode;
  selectedDeviceId: string | null;
  activeCameraLabel: string;
  videoDevices: CameraDeviceOption[];
  isRecording: boolean;
  recordingSeconds: number;
  shutterFlash: boolean;
  lastCaptureNotice: string | null;
  archiveCount: number;
  isNightVisionEnabled: boolean;
  nightVisionLevel: NightVisionLevel;
  isHardwareLowLightActive: boolean;
  onClose: () => void;
  onRotateCamera: () => void;
  onSelectCameraMode: (mode: 'user' | 'environment') => void;
  onSelectUsbDevice: (deviceId: string) => void;
  onRefreshDevices: () => void;
  onCapturePhoto: () => void;
  onToggleRecording: () => void;
  onToggleNightVision: () => void;
  onSelectNightVisionLevel: (level: NightVisionLevel) => void;
  onOpenArchive: () => void;
}

const NIGHT_VISION_LEVEL_ORDER: NightVisionLevel[] = [
  'standard',
  'colorhunter',
  'wise_max',
];

function formatTimer(sec: number): string {
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export const KittCameraPanel: React.FC<KittCameraPanelProps> = ({
  videoRef,
  nightVisionCanvasRef,
  isStarting,
  cameraError,
  cameraSourceMode,
  selectedDeviceId,
  activeCameraLabel,
  videoDevices,
  isRecording,
  recordingSeconds,
  shutterFlash,
  lastCaptureNotice,
  archiveCount,
  isNightVisionEnabled,
  nightVisionLevel,
  isHardwareLowLightActive,
  onClose,
  onRotateCamera,
  onSelectCameraMode,
  onSelectUsbDevice,
  onRefreshDevices,
  onCapturePhoto,
  onToggleRecording,
  onToggleNightVision,
  onSelectNightVisionLevel,
  onOpenArchive,
}) => {
  const [liveClock, setLiveClock] = useState(() => formatMediaDateTime());

  useEffect(() => {
    const id = window.setInterval(() => {
      setLiveClock(formatMediaDateTime());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const isMirrored = cameraSourceMode === 'user';
  const activePreset = NIGHT_VISION_PRESETS[nightVisionLevel];

  return (
    <section
      aria-label="Câmera Tática do Dispositivo"
      className="w-full rounded-[18px] bg-[#0C1017] border border-[#00E5FF]/55 p-3 flex flex-col gap-2.5"
    >
      {/* Top Bar: Title + Close Button */}
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0 flex items-center gap-2">
          <Camera size={16} className="text-[#00E5FF] shrink-0" />
          <div className="min-w-0">
            <h2 className="font-orbitron font-bold text-[11px] text-[#F2F6FF] truncate">
              CÂMERA DE BORDO
            </h2>
            <p className="font-mono-tech text-[10px] text-[#00E5FF] truncate">
              {activeCameraLabel}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar câmera"
          className="min-h-[40px] rounded-[10px] bg-[#3E0E13]/80 hover:bg-[#FF1E27] border border-[#FF1E27]/70 px-3 py-1.5 flex items-center gap-1.5 text-[#F2F6FF] cursor-pointer transition-colors shrink-0 whitespace-nowrap"
        >
          <X size={15} />
          <span className="font-orbitron font-bold text-[10px]">FECHAR</span>
        </button>
      </div>

      {/* Live Video Viewport */}
      <div className="relative w-full aspect-video rounded-[14px] bg-[#040508] border border-[#283244] overflow-hidden flex items-center justify-center">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          onLoadedMetadata={(e) => {
            e.currentTarget.play().catch(() => {});
          }}
          className={`w-full h-full object-cover ${isMirrored ? '-scale-x-100' : ''} ${
            isNightVisionEnabled ? 'opacity-0' : 'opacity-100'
          }`}
        />

        {isNightVisionEnabled && (
          <canvas
            ref={nightVisionCanvasRef}
            aria-label="Visualização com Visão Noturna WiseISP ColorHunter"
            className={`absolute inset-0 w-full h-full object-cover pointer-events-none ${
              isMirrored ? '-scale-x-100' : ''
            }`}
          />
        )}

        {/* Shutter Flash */}
        {shutterFlash && (
          <div className="absolute inset-0 bg-white/80 pointer-events-none transition-opacity duration-150" />
        )}

        {/* Live Recording HUD */}
        {isRecording && (
          <div className="absolute top-2.5 left-2.5 rounded-lg bg-[#06080C]/85 border border-[#FF1E27] px-2.5 py-1 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#FF1E27] animate-pulse" />
            <span className="font-mono-tech text-[11px] font-bold text-[#FF4D55]">
              REC {formatTimer(recordingSeconds)} /{' '}
              {formatTimer(MAX_SHORT_VIDEO_SECONDS)}
            </span>
          </div>
        )}

        {/* Active Night Vision HUD */}
        {isNightVisionEnabled && !cameraError && (
          <div className="absolute top-2.5 right-2.5 rounded-lg bg-[#06080C]/85 border border-[#22E65A]/70 px-2.5 py-1 flex items-center gap-1.5 pointer-events-none">
            <Sparkles size={12} className="text-[#22E65A] shrink-0" />
            <span className="font-mono-tech text-[10px] font-bold text-[#22E65A]">
              WISE-ISP · {activePreset.label}
              {isHardwareLowLightActive ? ' + UVC' : ''}
            </span>
          </div>
        )}

        {/* Loading Overlay */}
        {isStarting && !cameraError && (
          <div className="absolute inset-0 bg-[#040508]/80 flex flex-col items-center justify-center gap-2 p-4 text-center">
            <RefreshCw size={22} className="text-[#00E5FF] animate-spin" />
            <span className="font-mono-tech text-xs text-[#A7B3C7]">
              Inicializando sensor de vídeo...
            </span>
          </div>
        )}

        {/* Error Overlay */}
        {cameraError && (
          <div className="absolute inset-0 bg-[#06080C]/92 flex flex-col items-center justify-center gap-3 p-4 text-center">
            <p className="text-xs sm:text-sm text-[#E6FF2B] max-w-md leading-snug">
              {cameraError}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() =>
                  onSelectCameraMode(
                    cameraSourceMode === 'user' ? 'user' : 'environment'
                  )
                }
                className="min-h-[40px] rounded-lg bg-[#131923] hover:bg-[#1A2230] border border-[#00E5FF]/60 px-3 py-1.5 font-orbitron font-bold text-[10px] text-[#00E5FF] cursor-pointer whitespace-nowrap"
              >
                TENTAR NOVAMENTE
              </button>
              <button
                type="button"
                onClick={onRefreshDevices}
                className="min-h-[40px] rounded-lg bg-[#131923] hover:bg-[#1A2230] border border-[#283244] px-3 py-1.5 font-orbitron font-bold text-[10px] text-[#A7B3C7] cursor-pointer whitespace-nowrap"
              >
                DETECTAR USB
              </button>
            </div>
          </div>
        )}

        {/* Media Footer Timestamp Overlay (Matches Saved Photo/Video Footer) */}
        <div className="absolute bottom-0 inset-x-0 bg-[#06080C]/85 border-t border-[#00E5FF]/40 px-3 py-1.5 flex items-center justify-between gap-2 pointer-events-none">
          <span className="font-mono-tech text-[10px] text-[#00E5FF] truncate">
            K.I.T.T. CAM · {activeCameraLabel}
          </span>
          <span className="font-mono-tech text-[10.5px] text-[#F2F6FF] shrink-0">
            {liveClock}
          </span>
        </div>
      </div>

      {/* Capture Notice */}
      {lastCaptureNotice && (
        <div className="rounded-lg bg-[#0B3542]/45 border border-[#00E5FF]/45 px-3 py-1.5 flex items-center justify-between gap-2">
          <span className="font-mono-tech text-[11px] text-[#00E5FF] truncate">
            {lastCaptureNotice}
          </span>
          <button
            type="button"
            onClick={onOpenArchive}
            className="font-orbitron font-bold text-[10px] text-[#E6FF2B] hover:underline shrink-0 cursor-pointer whitespace-nowrap"
          >
            VER NO ARQUIVO
          </button>
        </div>
      )}

      {/* Primary Capture & Camera Controls: Foto, Gravar (REC), Rotacionar, Arquivo */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <button
          type="button"
          onClick={onCapturePhoto}
          disabled={Boolean(cameraError) || isStarting}
          className="min-h-[44px] rounded-[10px] bg-[#131923] hover:bg-[#1A2230] disabled:opacity-50 border border-[#00E5FF]/65 px-3 py-2 flex items-center justify-center gap-2 text-[#F2F6FF] cursor-pointer disabled:cursor-not-allowed transition-colors whitespace-nowrap"
        >
          <Camera size={16} className="text-[#00E5FF] shrink-0" />
          <span className="font-orbitron font-bold text-[10.5px]">FOTO</span>
        </button>

        <button
          type="button"
          onClick={onToggleRecording}
          disabled={Boolean(cameraError) || isStarting}
          className="min-h-[44px] rounded-[10px] disabled:opacity-50 border px-3 py-2 flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed transition-colors whitespace-nowrap"
          style={{
            backgroundColor: isRecording ? '#FF1E27' : '#3E0E13',
            borderColor: '#FF1E27',
            color: '#F2F6FF',
            boxShadow: isRecording ? '0 0 16px rgba(255,30,39,0.5)' : undefined,
          }}
        >
          {isRecording ? (
            <Square size={15} className="fill-current shrink-0" />
          ) : (
            <Video size={16} className="text-[#FF4D55] shrink-0" />
          )}
          <span className="font-orbitron font-bold text-[10.5px]">
            {isRecording ? 'PARAR REC' : 'GRAVAR'}
          </span>
        </button>

        <button
          type="button"
          onClick={onRotateCamera}
          disabled={isRecording}
          title="Rotacionar / Trocar entre câmera frontal, traseira e USB"
          className="min-h-[44px] rounded-[10px] bg-[#131923] hover:bg-[#1A2230] disabled:opacity-50 border border-[#E6FF2B]/55 px-3 py-2 flex items-center justify-center gap-2 text-[#F2F6FF] cursor-pointer disabled:cursor-not-allowed transition-colors whitespace-nowrap"
        >
          <RotateCw size={16} className="text-[#E6FF2B] shrink-0" />
          <span className="font-orbitron font-bold text-[10.5px]">
            ROTACIONAR
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenArchive}
          className="min-h-[44px] rounded-[10px] bg-[#131923] hover:bg-[#1A2230] border border-[#283244] hover:border-[#00E5FF]/60 px-3 py-2 flex items-center justify-center gap-2 text-[#F2F6FF] cursor-pointer transition-colors whitespace-nowrap"
        >
          <FolderArchive size={16} className="text-[#22E65A] shrink-0" />
          <span className="font-orbitron font-bold text-[10.5px]">
            ARQUIVO{archiveCount > 0 ? ` (${archiveCount})` : ''}
          </span>
        </button>
      </div>

      {/* Electronic Night Vision (WiseISP / ColorHunter) Control Bar */}
      <div
        className="rounded-xl border p-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 transition-colors"
        style={{
          backgroundColor: isNightVisionEnabled
            ? 'rgba(13, 38, 28, 0.72)'
            : '#131923',
          borderColor: isNightVisionEnabled
            ? 'rgba(34, 230, 90, 0.55)'
            : '#283244',
        }}
      >
        <button
          type="button"
          onClick={onToggleNightVision}
          disabled={Boolean(cameraError) || isStarting}
          aria-pressed={isNightVisionEnabled}
          className="min-h-[40px] rounded-lg px-3 py-1.5 border flex items-center justify-center sm:justify-start gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
          style={{
            backgroundColor: isNightVisionEnabled ? '#22E65A' : '#0C1017',
            borderColor: isNightVisionEnabled ? '#22E65A' : '#283244',
            color: isNightVisionEnabled ? '#06080C' : '#F2F6FF',
            boxShadow: isNightVisionEnabled
              ? '0 0 14px rgba(34,230,90,0.35)'
              : undefined,
          }}
        >
          <Moon size={15} className="shrink-0" />
          <span className="font-orbitron font-bold text-[10.5px]">
            VISÃO NOTURNA {isNightVisionEnabled ? 'ON' : 'OFF'}
          </span>
        </button>

        {isNightVisionEnabled ? (
          <div className="flex items-center flex-wrap gap-1.5">
            {NIGHT_VISION_LEVEL_ORDER.map((lvl) => {
              const preset = NIGHT_VISION_PRESETS[lvl];
              const isSelected = nightVisionLevel === lvl;
              return (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => onSelectNightVisionLevel(lvl)}
                  title={preset.description}
                  className="min-h-[36px] rounded-lg px-2.5 py-1 font-orbitron font-bold text-[9.5px] border cursor-pointer transition-colors whitespace-nowrap"
                  style={{
                    backgroundColor: isSelected ? '#00E5FF' : '#0C1017',
                    borderColor: isSelected ? '#00E5FF' : '#283244',
                    color: isSelected ? '#06080C' : '#A7B3C7',
                  }}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        ) : (
          <span className="font-mono-tech text-[10.5px] text-[#A7B3C7] leading-snug">
            Realce eletrônico colorido para baixa luminosidade (WiseISP / ColorHunter)
          </span>
        )}
      </div>

      {/* Camera Facing & USB Camera Selector Row */}
      <div className="rounded-xl bg-[#131923] border border-[#283244] p-2 flex flex-col sm:flex-row sm:items-center gap-2">
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            disabled={isRecording}
            onClick={() => onSelectCameraMode('user')}
            className="min-h-[38px] rounded-lg px-2.5 py-1 font-orbitron font-bold text-[10px] border transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
            style={{
              backgroundColor:
                cameraSourceMode === 'user' ? '#00E5FF' : '#0C1017',
              borderColor:
                cameraSourceMode === 'user' ? '#00E5FF' : '#283244',
              color: cameraSourceMode === 'user' ? '#06080C' : '#A7B3C7',
            }}
          >
            FRONTAL
          </button>

          <button
            type="button"
            disabled={isRecording}
            onClick={() => onSelectCameraMode('environment')}
            className="min-h-[38px] rounded-lg px-2.5 py-1 font-orbitron font-bold text-[10px] border transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
            style={{
              backgroundColor:
                cameraSourceMode === 'environment' ? '#00E5FF' : '#0C1017',
              borderColor:
                cameraSourceMode === 'environment' ? '#00E5FF' : '#283244',
              color:
                cameraSourceMode === 'environment' ? '#06080C' : '#A7B3C7',
            }}
          >
            TRASEIRA
          </button>
        </div>

        <div className="flex-1 min-w-0 flex items-center gap-1.5">
          <Usb size={15} className="text-[#00E5FF] shrink-0" />
          <select
            aria-label="Selecionar câmera USB ou dispositivo de vídeo"
            disabled={isRecording || videoDevices.length === 0}
            value={
              cameraSourceMode === 'device' && selectedDeviceId
                ? selectedDeviceId
                : ''
            }
            onChange={(e) => {
              if (e.target.value) {
                onSelectUsbDevice(e.target.value);
              }
            }}
            className="flex-1 min-w-0 min-h-[38px] rounded-lg bg-[#0C1017] border border-[#283244] focus:border-[#00E5FF] outline-none px-2.5 text-xs text-[#F2F6FF] truncate cursor-pointer"
          >
            <option value="">
              {videoDevices.length > 0
                ? `Câmeras USB / Dispositivos (${videoDevices.length})`
                : 'Nenhuma câmera USB listada'}
            </option>
            {videoDevices.map((dev, idx) => (
              <option key={dev.deviceId} value={dev.deviceId}>
                {dev.isUsbLike ? `[USB] ${dev.label}` : `Cam ${idx + 1}: ${dev.label}`}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={onRefreshDevices}
            title="Atualizar lista de câmeras USB conectadas"
            aria-label="Atualizar câmeras USB"
            className="w-[38px] h-[38px] rounded-lg bg-[#0C1017] border border-[#283244] hover:border-[#00E5FF]/60 flex items-center justify-center shrink-0 cursor-pointer text-[#A7B3C7] hover:text-[#00E5FF]"
          >
            <RefreshCw size={14} />
          </button>
        </div>
      </div>
    </section>
  );
};
