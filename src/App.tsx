import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AudioWaveform,
  ChevronDown,
  ChevronUp,
  Info,
  LogOut,
  Mic,
  Music,
  Music2,
  Send,
  Square,
  UserCheck,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { AdminDashboard } from './components/AdminDashboard';
import { AuthLandingPage } from './components/AuthLandingPage';
import { KittCameraPanel } from './components/KittCameraPanel';
import { KittMp3Equalizer } from './components/KittMp3Equalizer';
import { KittMp3PlayerBar } from './components/KittMp3PlayerBar';
import { KittTopScannerBar } from './components/KittTopScannerBar';
import { KittCenterConsole } from './components/KittVoiceModulator';
import { MediaArchiveModal } from './components/MediaArchiveModal';
import { Obd2DiagnosticsPanel } from './components/Obd2DiagnosticsPanel';
import { PWAInstallButton } from './components/PWAInstallButton';
import { TelemetryPodsBank } from './components/TelemetryPodsBank';
import { TeslaVehicleCanvas } from './components/TeslaVehicleCanvas';
import { VoiceActionModulesGrid } from './components/VoiceActionModulesGrid';
import { VoiceSettingsSheet } from './components/VoiceSettingsSheet';
import { useKittCamera } from './hooks/useKittCamera';
import { useKittCockpit } from './hooks/useKittCockpit';
import { useObd2Diagnostics } from './hooks/useObd2Diagnostics';
import { useUsbMp3Player } from './hooks/useUsbMp3Player';
import {
  AuthSession,
  UserAccount,
  formatPtBrDate,
} from './models/authModels';
import {
  CRUISE_MODE_CONFIG,
  CameraVoiceAction,
  Mp3VoiceAction,
  QUICK_VOICE_COMMANDS,
  VEHICLE_SUBSYSTEMS,
  VehicleSubsystemId,
  getLiveSubsystemMetric,
} from './models/kittModels';

interface KittCockpitViewProps {
  token: string;
  user: UserAccount;
  onUserUpdated: (updated: UserAccount) => void;
  onLogout: () => void;
}

const KittCockpitView: React.FC<KittCockpitViewProps> = ({
  token,
  user,
  onUserUpdated,
  onLogout,
}) => {
  const announceRef = useRef<
    ((text: string, tag: string, alsoSpeak?: boolean) => void) | null
  >(null);
  const cameraActionRef = useRef<((action: CameraVoiceAction) => void) | null>(
    null
  );
  const mp3ActionRef = useRef<((action: Mp3VoiceAction) => void) | null>(null);

  const camera = useKittCamera(
    (text, tag) => {
      announceRef.current?.(text, tag, true);
    },
    token,
    user.id
  );

  const mp3 = useUsbMp3Player(
    (text, tag) => {
      announceRef.current?.(text, tag, true);
    },
    token,
    Boolean(user.canUploadMp3)
  );

  const obd2 = useObd2Diagnostics((text, tag) => {
    announceRef.current?.(text, tag, true);
  });

  const [isRefreshingObd2Perm, setIsRefreshingObd2Perm] = useState(false);

  const handleRefreshUserPermissions = useCallback(async () => {
    setIsRefreshingObd2Perm(true);
    try {
      const resp = await fetch('/api/auth/me', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (resp.ok) {
        const data = (await resp.json()) as { user?: UserAccount };
        if (data.user) {
          onUserUpdated(data.user);
        }
      }
    } catch {
      // ignore network error
    } finally {
      setIsRefreshingObd2Perm(false);
    }
  }, [onUserUpdated, token]);

  useEffect(() => {
    if (!user.canUseObd2 && obd2.connectionMode !== 'disconnected') {
      obd2.disconnect(true);
    }
  }, [obd2, user.canUseObd2]);

  const {
    state,
    selectCruiseMode,
    toggleSubsystem,
    triggerTurboBoost,
    activateVoiceActionModule,
    submitDriverCommand,
    startVoiceInput,
    stopVoiceInput,
    openVoiceSheet,
    closeVoiceSheet,
    toggleDiagnosticsExpanded,
    selectVoiceProfile,
    updateCustomFishReferenceId,
    updateFishAudioModel,
    restoreDefaultFishVoice,
    selectSystemVoice,
    toggleMute,
    setEchoLevel,
    toggleThemeMusic,
    auditionSelectedVoice,
    announceKittAction,
  } = useKittCockpit(
    (action) => {
      cameraActionRef.current?.(action);
    },
    (action) => {
      mp3ActionRef.current?.(action);
    },
    token,
    user.name
  );

  announceRef.current = announceKittAction;

  mp3ActionRef.current = (action: Mp3VoiceAction) => {
    switch (action) {
      case Mp3VoiceAction.PLAY_MP3:
        mp3.setIsPlayerVisible(true);
        if (mp3.tracks.length > 0) {
          if (!mp3.isPlaying) {
            mp3.togglePlayPause();
          }
          announceKittAction(
            `Tocando MP3: ${mp3.currentTrack?.name ?? 'faixa selecionada'}.`,
            'TOCAR MP3'
          );
        } else if (mp3.cloudTracks.length > 0) {
          mp3.playCloudTracks(mp3.cloudTracks, 0);
          announceKittAction(
            `Tocando seus arquivos MP3: ${mp3.cloudTracks[0].title}.`,
            'MEUS MP3'
          );
        } else if (mp3.canUploadMp3) {
          mp3.handleTocarMp3Press();
          announceKittAction(
            'Painel MP3 aberto. Faça upload das suas músicas ou selecione do Pen Drive.',
            'MEUS MP3'
          );
        } else {
          mp3.openFilePicker();
          announceKittAction(
            'Modo MP3 do Pen Drive ativado. Selecione as músicas MP3 para iniciar a reprodução.',
            'PEN DRIVE MP3'
          );
        }
        break;
      case Mp3VoiceAction.SELECT_MP3:
        mp3.openFilePicker();
        announceKittAction(
          'Selecione os arquivos MP3 do Pen Drive.',
          'PEN DRIVE MP3'
        );
        break;
      case Mp3VoiceAction.PAUSE_MP3:
        mp3.pausePlayback();
        announceKittAction('Reprodução de MP3 pausada.', 'MP3 PAUSADO');
        break;
      case Mp3VoiceAction.NEXT_MP3:
        if (mp3.tracks.length > 0) {
          mp3.nextTrack();
          announceKittAction('Avançando para a próxima música MP3.', 'PRÓXIMA MP3');
        } else {
          mp3.openFilePicker();
          announceKittAction(
            'Nenhuma música carregada. Selecione os arquivos MP3 do Pen Drive.',
            'PEN DRIVE MP3'
          );
        }
        break;
      case Mp3VoiceAction.PREV_MP3:
        if (mp3.tracks.length > 0) {
          mp3.prevTrack();
          announceKittAction('Voltando para a música MP3 anterior.', 'MP3 ANTERIOR');
        }
        break;
    }
  };

  cameraActionRef.current = (action: CameraVoiceAction) => {
    switch (action) {
      case CameraVoiceAction.OPEN_CAMERA:
        camera.openCamera('default');
        break;
      case CameraVoiceAction.OPEN_REAR_CAMERA:
        camera.openCamera('environment');
        break;
      case CameraVoiceAction.OPEN_USB_CAMERA:
        camera.openCamera('usb');
        break;
      case CameraVoiceAction.CLOSE_CAMERA:
        camera.closeCamera();
        break;
      case CameraVoiceAction.SWITCH_CAMERA:
        camera.rotateCamera();
        break;
      case CameraVoiceAction.TAKE_PHOTO:
        if (!camera.isCameraOpen) {
          camera.openCamera('default').then(() => {
            window.setTimeout(() => {
              camera.capturePhoto();
            }, 650);
          });
        } else {
          camera.capturePhoto();
        }
        break;
      case CameraVoiceAction.START_RECORDING:
        if (!camera.isCameraOpen) {
          camera.openCamera('default').then(() => {
            window.setTimeout(() => {
              camera.startRecording();
            }, 650);
          });
        } else {
          camera.startRecording();
        }
        break;
      case CameraVoiceAction.STOP_RECORDING:
        camera.stopRecording();
        break;
      case CameraVoiceAction.OPEN_ARCHIVE:
        camera.openArchive();
        announceKittAction(
          'Abrindo arquivo de fotos e vídeos capturados.',
          'ARQUIVO'
        );
        break;
      case CameraVoiceAction.CLOSE_ARCHIVE:
        camera.closeArchive();
        break;
      case CameraVoiceAction.NIGHT_VISION_ON:
        if (!camera.isCameraOpen) {
          camera.openCamera('default');
        }
        camera.setIsNightVisionEnabled(true);
        announceKittAction(
          'Visão noturna eletrônica WiseISP ColorHunter ativada no painel.',
          'VISÃO NOTURNA ON'
        );
        break;
      case CameraVoiceAction.NIGHT_VISION_OFF:
        camera.setIsNightVisionEnabled(false);
        announceKittAction(
          'Visão noturna eletrônica desativada.',
          'VISÃO NOTURNA OFF'
        );
        break;
    }
  };

  const handleToggleCamera = () => {
    if (camera.isCameraOpen) camera.closeCamera();
    else camera.openCamera('default');
  };

  const [commandDraft, setCommandDraft] = useState('');
  const commsEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    commsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [state.messages.length]);

  const handleSend = (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = commandDraft.trim();
    if (!trimmed) return;
    setCommandDraft('');
    submitDriverCommand(trimmed);
  };

  const handleMicTap = () => {
    if (state.isListening) stopVoiceInput();
    else startVoiceInput();
  };

  const focusedMeta = state.focusedSubsystem
    ? VEHICLE_SUBSYSTEMS[state.focusedSubsystem]
    : null;
  const focusedMetric = state.focusedSubsystem
    ? getLiveSubsystemMetric(state.focusedSubsystem, state.telemetry)
    : null;

  const isErrorOrWarning = Boolean(
    state.voiceNotice || state.speechError || !state.isGeminiKeyConfigured
  );

  const bannerText =
    state.voiceNotice ||
    state.speechError ||
    (!state.isGeminiKeyConfigured
      ? 'GEMINI_API_KEY não configurada no painel Secrets. Os 10 módulos de áudio funcionam localmente.'
      : 'Núcleo Gemini ativo em tempo real. Fale ou toque em qualquer módulo para consultar K.I.T.T.');

  const channelStatus = state.isListening
    ? { text: 'ESCUTANDO...', color: '#00E5FF' }
    : state.isSynthesizingAudio
      ? { text: 'SINTETIZANDO ÁUDIO...', color: '#E6FF2B' }
      : state.isThinking
        ? { text: 'PROCESSANDO...', color: '#E6FF2B' }
        : { text: 'CANAL ABERTO', color: '#FF4D55' };

  const isPaid = user.status === 'pago';

  return (
    <div
      className="min-h-screen flex flex-col text-[#F2F6FF]"
      style={{
        background:
          'linear-gradient(180deg, #06080C 0%, #090C12 50%, #06080C 100%)',
      }}
    >
      {/* Top Tesla Status Strip + Animated 8-Cell Halogen Scanner */}
      <header className="w-full bg-[#0C1017] border-b border-[#283244]/70 shrink-0">
        <div className="max-w-[1440px] mx-auto">
          <div className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="font-orbitron font-bold text-sm sm:text-base text-[#F2F6FF] truncate">
                  K.I.T.T. • TESLA COCKPIT
                </h1>
                <span
                  className="px-2 py-0.5 rounded-md font-orbitron font-bold text-[9.5px] border"
                  style={{
                    backgroundColor: isPaid
                      ? 'rgba(34, 230, 90, 0.14)'
                      : 'rgba(230, 255, 43, 0.12)',
                    borderColor: isPaid
                      ? 'rgba(34, 230, 90, 0.5)'
                      : 'rgba(230, 255, 43, 0.5)',
                    color: isPaid ? '#22E65A' : '#E6FF2B',
                  }}
                >
                  {user.name.toUpperCase()} · {isPaid ? 'PAGO' : 'PENDENTE'}
                </span>
                <span className="hidden sm:inline font-mono-tech text-[10px] text-[#69768E]">
                  Cód: {user.accessCode} · Válido até {formatPtBrDate(user.expiresAt)}
                </span>
              </div>
              <p className="font-mono-tech text-[11px] text-[#00E5FF] truncate">
                {focusedMeta && focusedMetric
                  ? `${focusedMeta.codeLabel}: ${focusedMeta.title} (${focusedMetric})`
                  : `MODO ATIVO: ${CRUISE_MODE_CONFIG[state.cruiseMode].displayTitle}`}
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <PWAInstallButton />
              <button
                type="button"
                onClick={openVoiceSheet}
                className="min-h-[44px] rounded-xl bg-[#1A2230] border border-[#283244] hover:border-[#00E5FF]/60 px-3 py-1.5 flex items-center gap-2 shrink-0 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-[#00E5FF]"
              >
                <UserCheck size={17} className="text-[#FF4D55]" />
                <span className="font-orbitron font-bold text-[11px] text-[#F2F6FF]">
                  VOZES
                </span>
              </button>
              <button
                type="button"
                onClick={onLogout}
                title="Sair da conta"
                aria-label="Sair da conta"
                className="min-h-[44px] rounded-xl bg-[#131923] border border-[#283244] hover:border-[#FF1E27] px-3 py-1.5 flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
              >
                <LogOut size={16} className="text-[#FF4D55]" />
                <span className="hidden sm:inline font-orbitron font-bold text-[10px] text-[#FF4D55]">
                  SAIR
                </span>
              </button>
            </div>
          </div>

          <KittTopScannerBar
            cruiseMode={state.cruiseMode}
            isScannerActive={state.activeSubsystems.has(VehicleSubsystemId.S1)}
            isSurveillanceLock={state.activeSubsystems.has(
              VehicleSubsystemId.S2
            )}
            isTurboActive={state.telemetry.turboBoostTimerSec > 0}
            isSpeaking={state.isSpeaking}
            isListening={state.isListening}
            onToggleScanner={() => toggleSubsystem(VehicleSubsystemId.S1)}
          />
        </div>
      </header>

      {/* System Notice Banner */}
      <div className="max-w-[1440px] w-full mx-auto px-3.5 pt-2 shrink-0">
        <div
          className="w-full rounded-[10px] px-3 py-2 flex items-center gap-2 text-xs"
          style={{
            backgroundColor: isErrorOrWarning
              ? 'rgba(230, 255, 43, 0.10)'
              : 'rgba(0, 229, 255, 0.10)',
            border: `1px solid ${
              isErrorOrWarning
                ? 'rgba(230, 255, 43, 0.42)'
                : 'rgba(0, 229, 255, 0.42)'
            }`,
          }}
        >
          <Info
            size={16}
            style={{ color: isErrorOrWarning ? '#E6FF2B' : '#00E5FF' }}
            className="shrink-0"
          />
          <span className="text-[#A7B3C7] leading-snug">{bannerText}</span>
        </div>
      </div>

      {/* Main Responsive Cockpit Body */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-3.5 py-2.5 grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-start">
        {/* Left Pane (Desktop: Tesla Driving Radar + Telemetry Bank) */}
        <div className="lg:col-span-5 flex flex-col gap-3 order-2 lg:order-1">
          <TeslaVehicleCanvas
            cruiseMode={state.cruiseMode}
            telemetry={state.telemetry}
            activeSubsystems={state.activeSubsystems}
            className="h-[235px] lg:h-[290px]"
          />

          {/* Collapsible header on mobile, always open on desktop */}
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={toggleDiagnosticsExpanded}
              className="lg:hidden w-full rounded-[10px] bg-[#131923] border border-[#283244] px-3 py-2.5 flex items-center justify-between cursor-pointer"
            >
              <span className="font-orbitron font-bold text-[11px] text-[#A7B3C7]">
                TELEMETRIA DE BORDO (ALT / EGT / RADAR / MPI)
              </span>
              {state.isDiagnosticsExpanded ? (
                <ChevronUp size={18} className="text-[#00E5FF]" />
              ) : (
                <ChevronDown size={18} className="text-[#00E5FF]" />
              )}
            </button>

            <div
              className={
                state.isDiagnosticsExpanded ? 'block' : 'hidden lg:block'
              }
            >
              <TelemetryPodsBank
                cruiseMode={state.cruiseMode}
                activeSubsystems={state.activeSubsystems}
                telemetry={state.telemetry}
                onToggleSubsystem={toggleSubsystem}
              />
            </div>
          </div>

          <Obd2DiagnosticsPanel
            canUseObd2={Boolean(user.canUseObd2)}
            isRefreshingPermission={isRefreshingObd2Perm}
            onRefreshPermission={handleRefreshUserPermissions}
            connectionMode={obd2.connectionMode}
            deviceLabel={obd2.deviceLabel}
            isConnecting={obd2.isConnecting}
            connectionError={obd2.connectionError}
            telemetry={obd2.telemetry}
            thresholds={obd2.thresholds}
            activeAlerts={obd2.activeAlerts}
            alertLog={obd2.alertLog}
            voiceAlertsEnabled={obd2.voiceAlertsEnabled}
            simulationScenario={obd2.simulationScenario}
            isDtcBusy={obd2.isDtcBusy}
            dtcStatusNotice={obd2.dtcStatusNotice}
            supportsWebBluetooth={obd2.capabilities.supportsWebBluetooth}
            supportsWebSerial={obd2.capabilities.supportsWebSerial}
            onToggleVoiceAlerts={() =>
              obd2.setVoiceAlertsEnabled((prev) => !prev)
            }
            onConnectBle={obd2.connectBle}
            onConnectSerial={obd2.connectSerial}
            onStartSimulation={obd2.startSimulation}
            onChangeSimulationScenario={obd2.changeSimulationScenario}
            onDisconnect={() => obd2.disconnect(false)}
            onReadDtcs={obd2.readDtcs}
            onClearDtcs={obd2.clearDtcs}
            onUpdateThreshold={obd2.updateThreshold}
            onResetThresholds={obd2.resetThresholds}
          />
        </div>

        {/* Right Pane (Voice Box Console, Action Modules, Quick Commands, Comms Feed) */}
        <div className="lg:col-span-7 flex flex-col gap-2.5 order-1 lg:order-2">
          <KittCenterConsole
            cruiseMode={state.cruiseMode}
            activeSubsystems={state.activeSubsystems}
            modulatorLevels={state.modulatorLevels}
            isSpeaking={state.isSpeaking}
            isListening={state.isListening}
            isCameraOpen={camera.isCameraOpen}
            isMp3Playing={mp3.isPlaying}
            isMp3Active={mp3.isPlayerVisible}
            archiveCount={camera.archiveItems.length}
            onSelectCruiseMode={(mode) => selectCruiseMode(mode, true)}
            onToggleSubsystem={toggleSubsystem}
            onToggleCamera={handleToggleCamera}
            onTocarMp3={mp3.handleTocarMp3Press}
            onOpenArchive={camera.openArchive}
          />

          <KittMp3PlayerBar
            isVisible={mp3.isPlayerVisible}
            tracks={mp3.tracks}
            currentIndex={mp3.currentIndex}
            currentTrack={mp3.currentTrack}
            isPlaying={mp3.isPlaying}
            mp3Error={mp3.mp3Error}
            currentTimeSec={mp3.currentTimeSec}
            durationSec={mp3.durationSec}
            isEqualizerOpen={mp3.isEqualizerOpen}
            isLibraryOpen={mp3.isLibraryOpen}
            canUploadMp3={mp3.canUploadMp3}
            cloudFolders={mp3.cloudFolders}
            cloudTracks={mp3.cloudTracks}
            selectedFolderFilter={mp3.selectedFolderFilter}
            isUploadingMp3={mp3.isUploadingMp3}
            onToggleEqualizer={mp3.toggleEqualizer}
            onToggleLibrary={mp3.toggleLibrary}
            onTogglePlayPause={mp3.togglePlayPause}
            onPrevTrack={mp3.prevTrack}
            onNextTrack={mp3.nextTrack}
            onSelectFiles={mp3.openFilePicker}
            onSelectFolder={mp3.openFolderPicker}
            onOpenCloudUpload={mp3.openCloudUploadPicker}
            onCreateFolder={mp3.createCloudFolder}
            onDeleteFolder={mp3.deleteCloudFolder}
            onSelectFolderFilter={mp3.setSelectedFolderFilter}
            onMoveTrackToFolder={mp3.moveCloudTrackToFolder}
            onDeleteCloudTrack={mp3.deleteCloudTrack}
            onPlayCloudTracks={mp3.playCloudTracks}
            onClose={mp3.closePlayer}
          />

          {mp3.isPlayerVisible && (
            <KittMp3Equalizer
              isOpen={mp3.isEqualizerOpen}
              isPlaying={mp3.isPlaying}
              eqValues={mp3.eqValues}
              activePresetId={mp3.activePresetId}
              analyserNodeRef={mp3.analyserNodeRef}
              onChangeChannel={mp3.setEqChannelValue}
              onApplyPreset={mp3.applyEqPreset}
              onClose={mp3.closeEqualizer}
            />
          )}

          {camera.isCameraOpen && (
            <KittCameraPanel
              videoRef={camera.videoRef}
              nightVisionCanvasRef={camera.nightVisionCanvasRef}
              isStarting={camera.isStarting}
              cameraError={camera.cameraError}
              cameraSourceMode={camera.cameraSourceMode}
              selectedDeviceId={camera.selectedDeviceId}
              activeCameraLabel={camera.activeCameraLabel}
              videoDevices={camera.videoDevices}
              isRecording={camera.isRecording}
              recordingSeconds={camera.recordingSeconds}
              shutterFlash={camera.shutterFlash}
              lastCaptureNotice={camera.lastCaptureNotice}
              archiveCount={camera.archiveItems.length}
              isNightVisionEnabled={camera.isNightVisionEnabled}
              nightVisionLevel={camera.nightVisionLevel}
              isHardwareLowLightActive={camera.isHardwareLowLightActive}
              onClose={camera.closeCamera}
              onRotateCamera={camera.rotateCamera}
              onSelectCameraMode={camera.selectCameraMode}
              onSelectUsbDevice={camera.selectUsbDevice}
              onRefreshDevices={camera.refreshDevices}
              onCapturePhoto={camera.capturePhoto}
              onToggleRecording={camera.toggleRecording}
              onToggleNightVision={camera.toggleNightVision}
              onSelectNightVisionLevel={camera.setNightVisionLevel}
              onOpenArchive={camera.openArchive}
            />
          )}

          <VoiceActionModulesGrid
            activeModule={state.activeAudioModule}
            echoLevel={state.echoLevel}
            onEchoLevelChange={setEchoLevel}
            onActivateModule={activateVoiceActionModule}
          />

          {/* Quick Command Chips */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {QUICK_VOICE_COMMANDS.map((cmd) => (
              <button
                key={cmd}
                type="button"
                onClick={() => submitDriverCommand(cmd)}
                className="px-3 py-1.5 rounded-lg bg-[#131923] hover:bg-[#1A2230] border border-[#283244] hover:border-[#00E5FF]/50 font-mono-tech text-[11px] text-[#A7B3C7] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                {cmd}
              </button>
            ))}
          </div>

          {/* KITT Comms Feed */}
          <section
            aria-label="Comunicação de Voz e IA"
            className="w-full rounded-[18px] bg-[#0C1017] border border-[#283244] p-3 flex flex-col gap-2 min-h-[210px] max-h-[300px] lg:max-h-[340px]"
          >
            <div className="flex items-center justify-between shrink-0">
              <span className="font-orbitron font-bold text-[11px] text-[#A7B3C7]">
                COMUNICAÇÃO DE VOZ & IA
              </span>
              <span
                className="font-mono-tech text-[10px]"
                style={{ color: channelStatus.color }}
              >
                {channelStatus.text}
              </span>
            </div>

            {state.isListening && state.partialTranscript && (
              <div className="text-sm text-[#00E5FF] italic shrink-0">
                &ldquo;{state.partialTranscript}&rdquo;
              </div>
            )}

            <div className="flex-1 overflow-y-auto flex flex-col gap-2 pr-1">
              {state.messages.map((msg) => (
                <div
                  key={msg.id}
                  className="w-full rounded-xl px-3 py-2 flex flex-col gap-1"
                  style={{
                    backgroundColor: msg.isDriver
                      ? 'rgba(11, 53, 66, 0.45)'
                      : '#131923',
                    border: `1px solid ${
                      msg.isDriver
                        ? 'rgba(0, 229, 255, 0.5)'
                        : 'rgba(255, 30, 39, 0.4)'
                    }`,
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="font-orbitron font-bold text-[10px]"
                      style={{
                        color: msg.isDriver ? '#00E5FF' : '#FF4D55',
                      }}
                    >
                      {msg.isDriver ? user.name.toUpperCase() : 'K.I.T.T.'}
                    </span>
                    {msg.actionTag && (
                      <span className="font-mono-tech text-[9.5px] text-[#E6FF2B]">
                        {msg.actionTag}
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-[#F2F6FF] leading-snug">
                    {msg.text}
                  </p>
                </div>
              ))}
              <div ref={commsEndRef} />
            </div>
          </section>
        </div>
      </main>

      {/* Bottom Input Dock */}
      <footer className="sticky bottom-0 z-30 w-full bg-[#0C1017]/95 backdrop-blur-md border-t border-[#283244] shrink-0">
        <div className="max-w-[1440px] mx-auto px-3.5 py-2.5 flex flex-col gap-2">
          <form
            onSubmit={handleSend}
            className="flex items-center gap-2 w-full"
          >
            <button
              type="button"
              onClick={handleMicTap}
              aria-label={
                state.isListening
                  ? 'Parar escuta de voz'
                  : 'Falar com K.I.T.T.'
              }
              className="w-12 h-12 rounded-full flex items-center justify-center shrink-0 cursor-pointer transition-colors"
              style={{
                backgroundColor: state.isListening ? '#00E5FF' : '#FF1E27',
                color: state.isListening ? '#06080C' : '#F2F6FF',
              }}
            >
              {state.isListening ? <Square size={18} /> : <Mic size={20} />}
            </button>

            <input
              type="text"
              value={commandDraft}
              onChange={(e) => setCommandDraft(e.target.value)}
              placeholder="Fale ou digite um comando para K.I.T.T..."
              className="flex-1 min-w-0 h-12 rounded-[14px] bg-[#131923] border border-[#283244] focus:border-[#00E5FF] outline-none px-4 text-sm text-[#F2F6FF] placeholder:text-[#69768E]"
            />

            <button
              type="submit"
              disabled={!commandDraft.trim() || state.isThinking}
              aria-label="Enviar comando"
              className="w-12 h-12 rounded-full flex items-center justify-center shrink-0 cursor-pointer disabled:cursor-not-allowed transition-colors"
              style={{
                backgroundColor:
                  commandDraft.trim() && !state.isThinking
                    ? '#00E5FF'
                    : '#1A2230',
                color:
                  commandDraft.trim() && !state.isThinking
                    ? '#06080C'
                    : '#69768E',
              }}
            >
              <Send size={18} />
            </button>
          </form>

          {/* Quick Dock Controls */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={openVoiceSheet}
              className="flex-1 min-w-0 min-h-[44px] rounded-[10px] bg-[#131923] border border-[#283244] hover:border-[#00E5FF]/60 px-3 py-1.5 flex items-center gap-2 cursor-pointer"
            >
              <AudioWaveform size={16} className="text-[#00E5FF] shrink-0" />
              <span className="font-mono-tech text-[11px] text-[#A7B3C7] truncate">
                {state.selectedVoiceProfile.displayName}
              </span>
            </button>

            <button
              type="button"
              onClick={toggleThemeMusic}
              className="min-h-[44px] rounded-[10px] px-3 py-1.5 flex items-center gap-1.5 shrink-0 cursor-pointer border transition-colors"
              style={{
                backgroundColor: state.isThemeMusicPlaying
                  ? 'rgba(230, 255, 43, 0.2)'
                  : '#131923',
                borderColor: state.isThemeMusicPlaying ? '#E6FF2B' : '#283244',
                color: state.isThemeMusicPlaying ? '#E6FF2B' : '#A7B3C7',
              }}
            >
              {state.isThemeMusicPlaying ? (
                <Music size={16} />
              ) : (
                <Music2 size={16} />
              )}
              <span className="font-orbitron font-bold text-[10px]">
                {state.isThemeMusicPlaying ? 'TEMA ON' : 'TEMA'}
              </span>
            </button>

            <button
              type="button"
              onClick={triggerTurboBoost}
              className="min-h-[44px] rounded-[10px] px-3 py-1.5 flex items-center gap-1.5 shrink-0 cursor-pointer border border-[#FF1E27] bg-[#3E0E13]/70 hover:bg-[#3E0E13]"
            >
              <Zap size={16} className="text-[#E6FF2B]" />
              <span className="font-orbitron font-bold text-[10px] text-[#F2F6FF]">
                BOOST
              </span>
            </button>

            <button
              type="button"
              onClick={toggleMute}
              aria-label={state.isMuted ? 'Ativar som' : 'Silenciar K.I.T.T.'}
              className="w-11 h-11 rounded-[10px] bg-[#131923] border border-[#283244] flex items-center justify-center shrink-0 cursor-pointer"
            >
              {state.isMuted ? (
                <VolumeX size={18} className="text-[#FF1E27]" />
              ) : (
                <Volume2 size={18} className="text-[#A7B3C7]" />
              )}
            </button>
          </div>
        </div>
      </footer>

      <VoiceSettingsSheet
        isOpen={state.isVoiceSheetOpen}
        selectedProfile={state.selectedVoiceProfile}
        customFishReferenceId={state.customFishReferenceId}
        fishAudioModel={state.fishAudioModel}
        selectedSystemVoiceName={state.selectedSystemVoiceName}
        availableSystemVoices={state.availableSystemVoices}
        isMuted={state.isMuted}
        isFishAudioKeyConfigured={state.isFishAudioKeyConfigured}
        isGeminiKeyConfigured={state.isGeminiKeyConfigured}
        onSelectProfile={selectVoiceProfile}
        onUpdateCustomFishRefId={updateCustomFishReferenceId}
        onUpdateFishAudioModel={updateFishAudioModel}
        onRestoreDefaultFishVoice={restoreDefaultFishVoice}
        onSelectSystemVoice={selectSystemVoice}
        onToggleMute={toggleMute}
        onAuditionVoice={auditionSelectedVoice}
        onDismiss={closeVoiceSheet}
      />

      <MediaArchiveModal
        isOpen={camera.isArchiveOpen}
        items={camera.archiveItems}
        authToken={token}
        ownerName={user.name}
        onClose={camera.closeArchive}
        onDeleteItem={camera.removeArchiveItem}
        onClearAll={camera.clearArchive}
      />

      {/* Hidden inputs for USB Pen Drive MP3 files or folder selection */}
      <input
        ref={mp3.fileInputRef}
        type="file"
        accept=".mp3,audio/mpeg,audio/*"
        multiple
        className="hidden"
        onChange={(e) => {
          mp3.handleFilesSelected(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={mp3.folderInputRef}
        type="file"
        accept=".mp3,audio/mpeg,audio/*"
        multiple
        className="hidden"
        {...({
          webkitdirectory: '',
          directory: '',
        } as React.InputHTMLAttributes<HTMLInputElement>)}
        onChange={(e) => {
          mp3.handleFilesSelected(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={mp3.uploadInputRef}
        type="file"
        accept=".mp3,audio/mpeg,audio/mp3"
        multiple
        className="hidden"
        onChange={(e) => {
          mp3.uploadCloudMp3Files(e.target.files);
          e.target.value = '';
        }}
      />
    </div>
  );
};

export function App() {
  // Keep bearer auth session exclusively in React memory (never localStorage/sessionStorage)
  const [authSession, setAuthSession] = useState<AuthSession | null>(null);

  const handleLogout = useCallback(() => {
    const token = authSession?.token;
    setAuthSession(null);
    if (token) {
      fetch('/api/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => {});
    }
  }, [authSession]);

  if (!authSession) {
    return <AuthLandingPage onAuthenticated={setAuthSession} />;
  }

  if (authSession.role === 'admin') {
    return (
      <AdminDashboard
        admin={authSession.admin}
        token={authSession.token}
        onLogout={handleLogout}
      />
    );
  }

  return (
    <KittCockpitView
      key={authSession.user.id}
      token={authSession.token}
      user={authSession.user}
      onUserUpdated={(updatedUser) =>
        setAuthSession((prev) =>
          prev && prev.role === 'user' ? { ...prev, user: updatedUser } : prev
        )
      }
      onLogout={handleLogout}
    />
  );
}

export default App;
