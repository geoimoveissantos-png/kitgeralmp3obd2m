import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CRUISE_MODE_CONFIG,
  CameraVoiceAction,
  ChatMessage,
  CruiseMode,
  DEFAULT_VOICE_CATALOG,
  INITIAL_TELEMETRY,
  Mp3VoiceAction,
  VEHICLE_SUBSYSTEMS,
  VehicleSubsystemId,
  VehicleTelemetry,
  VoiceActionModule,
  VoiceActionModuleId,
  VoiceProfile,
  findMatchingCameraCommand,
  findMatchingMp3Command,
  findMatchingVoiceModule,
  getLiveSubsystemMetric,
} from '../models/kittModels';
import {
  KittVoiceController,
  SystemVoiceOption,
} from '../services/kittVoiceController';
import {
  StoredVoiceSettings,
  loadVoiceSettings,
  saveVoiceSettings,
} from '../services/voicePreferences';

export interface KittCockpitState {
  cruiseMode: CruiseMode;
  activeSubsystems: Set<VehicleSubsystemId>;
  focusedSubsystem: VehicleSubsystemId | null;
  activeAudioModule: VoiceActionModule | null;
  telemetry: VehicleTelemetry;
  messages: ChatMessage[];
  isThinking: boolean;
  isSpeaking: boolean;
  isSynthesizingAudio: boolean;
  isListening: boolean;
  partialTranscript: string;
  modulatorLevels: [number, number, number];
  selectedVoiceProfile: VoiceProfile;
  customFishReferenceId: string;
  fishAudioModel: string;
  selectedSystemVoiceName: string | null;
  availableSystemVoices: SystemVoiceOption[];
  isMuted: boolean;
  echoLevel: number;
  isThemeMusicPlaying: boolean;
  isFishAudioKeyConfigured: boolean;
  isGeminiKeyConfigured: boolean;
  voiceNotice: string | null;
  speechError: string | null;
  isVoiceSheetOpen: boolean;
  isDiagnosticsExpanded: boolean;
}

const INITIAL_SUBSYSTEMS = new Set<VehicleSubsystemId>([
  VehicleSubsystemId.AIR,
  VehicleSubsystemId.OIL,
  VehicleSubsystemId.S1,
  VehicleSubsystemId.ALT,
  VehicleSubsystemId.OIL_PRESS,
  VehicleSubsystemId.FUEL,
  VehicleSubsystemId.SAT_COMM,
  VehicleSubsystemId.RADAR,
  VehicleSubsystemId.MPI,
]);

export function useKittCockpit(
  onCameraVoiceAction?: (action: CameraVoiceAction) => void,
  onMp3VoiceAction?: (action: Mp3VoiceAction) => void,
  authToken?: string,
  driverName?: string
) {
  const onCameraVoiceActionRef = useRef(onCameraVoiceAction);
  onCameraVoiceActionRef.current = onCameraVoiceAction;
  const onMp3VoiceActionRef = useRef(onMp3VoiceAction);
  onMp3VoiceActionRef.current = onMp3VoiceAction;
  const authTokenRef = useRef(authToken);
  authTokenRef.current = authToken;

  const initialStored = useRef<StoredVoiceSettings>(loadVoiceSettings());
  const initialProfile =
    DEFAULT_VOICE_CATALOG.find(
      (p) => p.id === initialStored.current.selectedProfileId
    ) ?? DEFAULT_VOICE_CATALOG[0];

  const [state, setState] = useState<KittCockpitState>(() => ({
    cruiseMode: CruiseMode.NORMAL_CRUISE,
    activeSubsystems: new Set(INITIAL_SUBSYSTEMS),
    focusedSubsystem: null,
    activeAudioModule: null,
    telemetry: INITIAL_TELEMETRY,
    messages: [
      {
        id: 1,
        isDriver: false,
        text: driverName
          ? `Bem-vindo ao cockpit, ${driverName}. Sistemas K.I.T.T. e galeria privada sincronizados. Diga um comando ou toque em qualquer módulo.`
          : 'Sistemas K.I.T.T. inicializados. Painel Tesla-Knight sincronizado. Diga um comando ou toque em qualquer módulo para iluminar e consultar.',
        isDemoPlaceholder: false,
        actionTag: 'SYSTEM ONLINE',
      },
    ],
    isThinking: false,
    isSpeaking: false,
    isSynthesizingAudio: false,
    isListening: false,
    partialTranscript: '',
    modulatorLevels: [0.08, 0.14, 0.08],
    selectedVoiceProfile: initialProfile,
    customFishReferenceId: initialStored.current.customFishReferenceId,
    fishAudioModel: initialStored.current.fishAudioModel,
    selectedSystemVoiceName: initialStored.current.selectedSystemVoiceName,
    availableSystemVoices: [],
    isMuted: initialStored.current.isMuted,
    echoLevel: initialStored.current.echoLevel,
    isThemeMusicPlaying: false,
    isFishAudioKeyConfigured: false,
    isGeminiKeyConfigured: true,
    voiceNotice: null,
    speechError: null,
    isVoiceSheetOpen: false,
    isDiagnosticsExpanded: true,
  }));

  const stateRef = useRef(state);
  stateRef.current = state;

  const messageCounterRef = useRef(2);
  const voiceControllerRef = useRef<KittVoiceController | null>(null);

  useEffect(() => {
    const controller = new KittVoiceController(
      {
        onSpeakingChange: (isSpeaking) =>
          setState((prev) => ({ ...prev, isSpeaking })),
        onSynthesizingChange: (isSynthesizingAudio) =>
          setState((prev) => ({ ...prev, isSynthesizingAudio })),
        onListeningChange: (isListening) =>
          setState((prev) => ({ ...prev, isListening })),
        onThemeMusicChange: (isThemeMusicPlaying) =>
          setState((prev) => ({ ...prev, isThemeMusicPlaying })),
        onPartialTranscript: (partialTranscript) =>
          setState((prev) => ({ ...prev, partialTranscript })),
        onModulatorLevels: (modulatorLevels) =>
          setState((prev) => ({ ...prev, modulatorLevels })),
        onNotice: (voiceNotice) => setState((prev) => ({ ...prev, voiceNotice })),
        onSystemVoicesLoaded: (availableSystemVoices) =>
          setState((prev) => ({ ...prev, availableSystemVoices })),
      },
      initialStored.current.echoLevel
    );
    voiceControllerRef.current = controller;

    fetch('/api/config/status')
      .then((r) => r.json())
      .then((data: { fishAudioConfigured?: boolean; geminiConfigured?: boolean }) => {
        const fishAudioConfigured = Boolean(data.fishAudioConfigured);
        const geminiConfigured = Boolean(data.geminiConfigured);
        controller.setServerCapabilities({
          fishAudioConfigured,
          geminiConfigured,
        });
        setState((prev) => ({
          ...prev,
          isFishAudioKeyConfigured: fishAudioConfigured,
          isGeminiKeyConfigured: geminiConfigured,
        }));
      })
      .catch(() => {
        // Ignore config check error if offline
      });

    return () => {
      controller.release();
    };
  }, []);

  useEffect(() => {
    voiceControllerRef.current?.setAuthToken(authToken || '');
    if (!authToken) return;
    let active = true;
    fetch('/api/user/voice-settings', {
      headers: { Authorization: `Bearer ${authToken}` },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { settings?: Partial<StoredVoiceSettings> | null } | null) => {
        if (!active || !data?.settings) return;
        const s = data.settings;
        const profile =
          DEFAULT_VOICE_CATALOG.find((p) => p.id === s.selectedProfileId) ??
          DEFAULT_VOICE_CATALOG[0];
        const nextEcho =
          typeof s.echoLevel === 'number' && Number.isFinite(s.echoLevel)
            ? Math.min(1, Math.max(0, s.echoLevel))
            : 0.25;
        voiceControllerRef.current?.setEchoLevel(nextEcho);
        setState((prev) => ({
          ...prev,
          selectedVoiceProfile: profile,
          customFishReferenceId: s.customFishReferenceId ?? '',
          fishAudioModel: s.fishAudioModel || 's3-pro',
          selectedSystemVoiceName: s.selectedSystemVoiceName ?? null,
          isMuted: Boolean(s.isMuted),
          echoLevel: nextEcho,
        }));
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [authToken]);

  // Telemetry simulation loop (280ms cadence)
  useEffect(() => {
    let tick = 0;
    const interval = window.setInterval(() => {
      tick++;
      setState((prev) => {
        const current = prev.telemetry;
        const turboActive = current.turboBoostTimerSec > 0;
        const nextTurboTimer = Math.max(0, current.turboBoostTimerSec - 1);
        const targetSpeed = turboActive
          ? 312
          : CRUISE_MODE_CONFIG[prev.cruiseMode].targetSpeedKmh;

        const speedDelta = targetSpeed - current.speedKmh;
        let nextSpeed: number;
        if (speedDelta > 8) nextSpeed = current.speedKmh + 8;
        else if (speedDelta < -8) nextSpeed = current.speedKmh - 8;
        else nextSpeed = targetSpeed + (tick % 3 === 0 ? 1 : -1);
        nextSpeed = Math.max(0, nextSpeed);

        const rawRpm =
          prev.cruiseMode === CruiseMode.NORMAL_CRUISE
            ? 2100 + nextSpeed * 18
            : prev.cruiseMode === CruiseMode.AUTO_CRUISE
              ? 2600 + nextSpeed * 21
              : 4800 + nextSpeed * 24;
        const nextRpm = Math.min(8900, rawRpm);

        const nextBoost = turboActive
          ? 2.15
          : prev.cruiseMode === CruiseMode.PURSUIT
            ? 1.45
            : prev.cruiseMode === CruiseMode.AUTO_CRUISE
              ? 0.55
              : 0.25;

        const nextEgt = turboActive
          ? 790
          : prev.cruiseMode === CruiseMode.PURSUIT
            ? 695
            : prev.cruiseMode === CruiseMode.AUTO_CRUISE
              ? 580
              : 535;

        const nextOilTemp =
          prev.cruiseMode === CruiseMode.PURSUIT
            ? 104
            : prev.cruiseMode === CruiseMode.AUTO_CRUISE
              ? 96
              : 91;

        const step = prev.cruiseMode === CruiseMode.PURSUIT ? 0.065 : 0.032;
        const nextBlips = current.radarBlips.map((blip) => {
          let updatedY = blip.distanceProgress + step;
          if (updatedY > 1.05) updatedY = 0.05;
          return {
            ...blip,
            distanceProgress: updatedY,
            isThreat:
              prev.cruiseMode === CruiseMode.PURSUIT && updatedY > 0.65,
          };
        });

        const skiTilt = prev.activeSubsystems.has(
          VehicleSubsystemId.P2_SKI_MODE
        )
          ? 26
          : 0;

        const updatedActive = new Set(prev.activeSubsystems);
        if (turboActive) {
          updatedActive.add(VehicleSubsystemId.P1_TURBO_BOOST);
        } else if (current.turboBoostTimerSec === 1 && nextTurboTimer === 0) {
          updatedActive.delete(VehicleSubsystemId.P1_TURBO_BOOST);
        }

        return {
          ...prev,
          activeSubsystems: updatedActive,
          telemetry: {
            ...current,
            speedKmh: nextSpeed,
            rpm: nextRpm,
            boostBar: nextBoost,
            egtTempC: nextEgt,
            oilTempC: nextOilTemp,
            turboBoostTimerSec: nextTurboTimer,
            skiModeTiltDeg: skiTilt,
            radarBlips: nextBlips,
          },
        };
      });
    }, 280);

    return () => window.clearInterval(interval);
  }, []);

  const persistSettings = useCallback((next: Partial<StoredVoiceSettings>) => {
    const cur = stateRef.current;
    const payload: StoredVoiceSettings = {
      selectedProfileId: next.selectedProfileId ?? cur.selectedVoiceProfile.id,
      customFishReferenceId:
        next.customFishReferenceId ?? cur.customFishReferenceId,
      fishAudioModel: next.fishAudioModel ?? cur.fishAudioModel,
      selectedSystemVoiceName:
        next.selectedSystemVoiceName !== undefined
          ? next.selectedSystemVoiceName
          : cur.selectedSystemVoiceName,
      isMuted: next.isMuted ?? cur.isMuted,
      echoLevel: next.echoLevel ?? cur.echoLevel,
    };
    saveVoiceSettings(payload);

    const token = authTokenRef.current;
    if (token) {
      fetch('/api/user/voice-settings', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      }).catch(() => {});
    }
  }, []);

  const appendKittMessage = useCallback(
    (text: string, actionTag: string | null, isDemoPlaceholder = false) => {
      const id = messageCounterRef.current++;
      setState((prev) => ({
        ...prev,
        messages: [
          ...prev.messages,
          { id, isDriver: false, text, isDemoPlaceholder, actionTag },
        ].slice(-20),
      }));
    },
    []
  );

  const speakText = useCallback((text: string) => {
    const cur = stateRef.current;
    voiceControllerRef.current?.speak({
      rawText: text,
      profile: cur.selectedVoiceProfile,
      customFishReferenceId: cur.customFishReferenceId,
      fishAudioModel: cur.fishAudioModel,
      selectedSystemVoiceName: cur.selectedSystemVoiceName,
      isMuted: cur.isMuted,
    });
  }, []);

  const selectCruiseMode = useCallback(
    (mode: CruiseMode, announceByVoice = true) => {
      setState((prev) => {
        const updated = new Set(prev.activeSubsystems);
        if (mode === CruiseMode.AUTO_CRUISE) {
          updated.add(VehicleSubsystemId.S2);
          updated.add(VehicleSubsystemId.RADAR);
          updated.delete(VehicleSubsystemId.P4_SUPER_PURSUIT);
        } else if (mode === CruiseMode.PURSUIT) {
          updated.add(VehicleSubsystemId.P4_SUPER_PURSUIT);
          updated.add(VehicleSubsystemId.RADAR);
          updated.add(VehicleSubsystemId.S1);
        } else {
          updated.delete(VehicleSubsystemId.P4_SUPER_PURSUIT);
        }
        return {
          ...prev,
          cruiseMode: mode,
          activeSubsystems: updated,
        };
      });

      if (announceByVoice) {
        const reply =
          mode === CruiseMode.NORMAL_CRUISE
            ? 'Modo Normal Cruise ativado. Controle manual assistido pronto.'
            : mode === CruiseMode.AUTO_CRUISE
              ? 'Auto Cruise engajado. Assumindo leitura autônoma da rodovia.'
              : 'Modo Pursuit ativado! Propulsão de alta performance pronta.';
        appendKittMessage(reply, CRUISE_MODE_CONFIG[mode].displayTitle);
        speakText(reply);
      }
    },
    [appendKittMessage, speakText]
  );

  const triggerTurboBoost = useCallback(() => {
    setState((prev) => {
      const updated = new Set(prev.activeSubsystems);
      updated.add(VehicleSubsystemId.P1_TURBO_BOOST);
      return {
        ...prev,
        activeSubsystems: updated,
        focusedSubsystem: VehicleSubsystemId.P1_TURBO_BOOST,
        telemetry: { ...prev.telemetry, turboBoostTimerSec: 10 },
      };
    });
    const text =
      'Turbo Boost P1 ativado! Pressão máxima de descarga por 3 segundos.';
    appendKittMessage(text, 'P1 TURBO BOOST');
    speakText(text);
  }, [appendKittMessage, speakText]);

  const toggleSubsystem = useCallback(
    (id: VehicleSubsystemId) => {
      if (id === VehicleSubsystemId.P1_TURBO_BOOST) {
        triggerTurboBoost();
        return;
      }

      const wasActive = stateRef.current.activeSubsystems.has(id);
      const turnedOn = !wasActive;
      const meta = VEHICLE_SUBSYSTEMS[id];
      const metric = getLiveSubsystemMetric(id, stateRef.current.telemetry);

      setState((prev) => {
        const updated = new Set(prev.activeSubsystems);
        if (wasActive) updated.delete(id);
        else updated.add(id);
        return {
          ...prev,
          activeSubsystems: updated,
          focusedSubsystem: id,
        };
      });

      const stateWord = turnedOn ? 'iluminado e ativo' : 'em modo espera';
      const message = `${meta.codeLabel} — ${meta.title} ${stateWord} (${metric}).`;
      appendKittMessage(
        message,
        `${meta.codeLabel} ${turnedOn ? 'ON' : 'OFF'}`
      );
      speakText(message);
    },
    [appendKittMessage, speakText, triggerTurboBoost]
  );

  const activateVoiceActionModule = useCallback(
    (mod: VoiceActionModule) => {
      const cur = stateRef.current;
      if (cur.activeAudioModule?.id === mod.id && cur.isSpeaking) {
        voiceControllerRef.current?.stopSpeaking();
        setState((prev) => ({ ...prev, activeAudioModule: null }));
        return;
      }

      setState((prev) => {
        const updated = new Set(prev.activeSubsystems);
        if (mod.id === VoiceActionModuleId.RASTREADOR) {
          updated.add(VehicleSubsystemId.SAT_COMM);
          updated.add(VehicleSubsystemId.S2);
          updated.add(VehicleSubsystemId.RADAR);
        } else if (mod.id === VoiceActionModuleId.CHAMADA_POLICIA) {
          updated.add(VehicleSubsystemId.SAT_COMM);
          updated.add(VehicleSubsystemId.RADAR);
        } else if (mod.id === VoiceActionModuleId.CHUVA) {
          updated.add(VehicleSubsystemId.S1);
        } else if (
          mod.id === VoiceActionModuleId.ME_AJUDA_AI ||
          mod.id === VoiceActionModuleId.POSTO
        ) {
          updated.add(VehicleSubsystemId.FUEL);
        } else if (mod.id === VoiceActionModuleId.ELETRICO) {
          updated.add(VehicleSubsystemId.ALT);
          updated.add(VehicleSubsystemId.AUX);
        }
        return {
          ...prev,
          activeAudioModule: mod,
          activeSubsystems: updated,
        };
      });

      appendKittMessage(
        mod.transcript,
        `${mod.code} • ${mod.title.toUpperCase()}`
      );

      voiceControllerRef.current?.playModuleAudio(
        mod.audioUrl,
        cur.isMuted,
        () => {
          setState((prev) =>
            prev.activeAudioModule?.id === mod.id
              ? { ...prev, activeAudioModule: null }
              : prev
          );
        }
      );
    },
    [appendKittMessage]
  );

  const submitDriverCommand = useCallback(
    async (rawCommand: string) => {
      const trimmed = rawCommand.trim();
      if (!trimmed) return;

      const driverMsgId = messageCounterRef.current++;
      setState((prev) => ({
        ...prev,
        messages: [
          ...prev.messages,
          { id: driverMsgId, isDriver: true, text: trimmed },
        ].slice(-20),
        isThinking: true,
        speechError: null,
      }));

      const matchedCameraAction = findMatchingCameraCommand(trimmed);
      if (matchedCameraAction && onCameraVoiceActionRef.current) {
        setState((prev) => ({ ...prev, isThinking: false }));
        onCameraVoiceActionRef.current(matchedCameraAction);
        return;
      }

      const matchedMp3Action = findMatchingMp3Command(trimmed);
      if (matchedMp3Action && onMp3VoiceActionRef.current) {
        setState((prev) => ({ ...prev, isThinking: false }));
        onMp3VoiceActionRef.current(matchedMp3Action);
        return;
      }

      const matchedModule = findMatchingVoiceModule(trimmed);
      if (matchedModule) {
        setState((prev) => ({ ...prev, isThinking: false }));
        activateVoiceActionModule(matchedModule);
        return;
      }

      const snapshot = stateRef.current;
      try {
        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
        };
        if (authTokenRef.current) {
          headers.Authorization = `Bearer ${authTokenRef.current}`;
        }
        const resp = await fetch('/api/kitt/ask', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            prompt: trimmed,
            currentMode: snapshot.cruiseMode,
            telemetry: snapshot.telemetry,
            activeSubsystems: Array.from(snapshot.activeSubsystems),
          }),
        });

        const data = (await resp.json()) as {
          replyText?: string;
          requestedMode?: CruiseMode | null;
          toggleSubsystem?: VehicleSubsystemId | null;
          activateTurboBoost?: boolean;
          cameraAction?: CameraVoiceAction | null;
          error?: string;
        };

        if (!resp.ok || data.error) {
          throw new Error(data.error || `Erro HTTP ${resp.status}`);
        }

        if (data.requestedMode) {
          selectCruiseMode(data.requestedMode, false);
        }

        if (data.activateTurboBoost) {
          setState((prev) => {
            const updated = new Set(prev.activeSubsystems);
            updated.add(VehicleSubsystemId.P1_TURBO_BOOST);
            return {
              ...prev,
              activeSubsystems: updated,
              focusedSubsystem: VehicleSubsystemId.P1_TURBO_BOOST,
              telemetry: { ...prev.telemetry, turboBoostTimerSec: 10 },
            };
          });
        } else if (data.toggleSubsystem) {
          const subId = data.toggleSubsystem;
          setState((prev) => {
            const updated = new Set(prev.activeSubsystems);
            if (
              subId === VehicleSubsystemId.P2_SKI_MODE &&
              updated.has(subId)
            ) {
              updated.delete(subId);
            } else {
              updated.add(subId);
            }
            return {
              ...prev,
              activeSubsystems: updated,
              focusedSubsystem: subId,
            };
          });
        }

        if (data.cameraAction && onCameraVoiceActionRef.current) {
          onCameraVoiceActionRef.current(data.cameraAction);
        }

        const tagParts: string[] = [];
        if (data.requestedMode) {
          tagParts.push(CRUISE_MODE_CONFIG[data.requestedMode].shortTitle);
        }
        if (data.toggleSubsystem && VEHICLE_SUBSYSTEMS[data.toggleSubsystem]) {
          tagParts.push(VEHICLE_SUBSYSTEMS[data.toggleSubsystem].codeLabel);
        }
        const tag = tagParts.join(' • ') || 'K.I.T.T. GEMINI';

        const replyText =
          data.replyText || 'Comando processado, motorista.';
        setState((prev) => ({ ...prev, isThinking: false }));
        appendKittMessage(replyText, tag);
        speakText(replyText);
      } catch (err: unknown) {
        const errMessage =
          err instanceof Error
            ? err.message
            : 'Falha ao consultar o núcleo Gemini.';
        setState((prev) => ({
          ...prev,
          isThinking: false,
          speechError: errMessage,
        }));
        appendKittMessage(
          `Não foi possível processar via Gemini: ${errMessage}`,
          'ERRO GEMINI'
        );
      }
    },
    [activateVoiceActionModule, appendKittMessage, selectCruiseMode, speakText]
  );

  const startVoiceInput = useCallback(() => {
    setState((prev) => ({ ...prev, speechError: null }));
    voiceControllerRef.current?.startVoiceRecognition(
      (recognizedText) => submitDriverCommand(recognizedText),
      (err) => setState((prev) => ({ ...prev, speechError: err }))
    );
  }, [submitDriverCommand]);

  const stopVoiceInput = useCallback(() => {
    voiceControllerRef.current?.stopListening();
  }, []);

  const openVoiceSheet = useCallback(() => {
    setState((prev) => ({ ...prev, isVoiceSheetOpen: true }));
  }, []);

  const closeVoiceSheet = useCallback(() => {
    setState((prev) => ({ ...prev, isVoiceSheetOpen: false }));
  }, []);

  const toggleDiagnosticsExpanded = useCallback(() => {
    setState((prev) => ({
      ...prev,
      isDiagnosticsExpanded: !prev.isDiagnosticsExpanded,
    }));
  }, []);

  const selectVoiceProfile = useCallback(
    (profile: VoiceProfile) => {
      setState((prev) => ({ ...prev, selectedVoiceProfile: profile }));
      persistSettings({ selectedProfileId: profile.id });
    },
    [persistSettings]
  );

  const updateCustomFishReferenceId = useCallback(
    (referenceId: string) => {
      setState((prev) => ({ ...prev, customFishReferenceId: referenceId }));
      persistSettings({ customFishReferenceId: referenceId.trim() });
    },
    [persistSettings]
  );

  const updateFishAudioModel = useCallback(
    (model: string) => {
      setState((prev) => ({ ...prev, fishAudioModel: model }));
      persistSettings({ fishAudioModel: model });
    },
    [persistSettings]
  );

  const restoreDefaultFishVoice = useCallback(() => {
    const defProfile = DEFAULT_VOICE_CATALOG[0];
    setState((prev) => ({
      ...prev,
      selectedVoiceProfile: defProfile,
      customFishReferenceId: '',
      fishAudioModel: 's3-pro',
    }));
    persistSettings({
      selectedProfileId: defProfile.id,
      customFishReferenceId: '',
      fishAudioModel: 's3-pro',
    });
  }, [persistSettings]);

  const selectSystemVoice = useCallback(
    (voiceName: string | null) => {
      setState((prev) => ({ ...prev, selectedSystemVoiceName: voiceName }));
      persistSettings({ selectedSystemVoiceName: voiceName });
    },
    [persistSettings]
  );

  const toggleMute = useCallback(() => {
    const nextMuted = !stateRef.current.isMuted;
    if (nextMuted) {
      voiceControllerRef.current?.stopSpeaking();
    }
    setState((prev) => ({ ...prev, isMuted: nextMuted }));
    persistSettings({ isMuted: nextMuted });
  }, [persistSettings]);

  const setEchoLevel = useCallback(
    (level: number) => {
      const clamped = Math.min(1, Math.max(0, level));
      voiceControllerRef.current?.setEchoLevel(clamped);
      setState((prev) => ({ ...prev, echoLevel: clamped }));
      persistSettings({ echoLevel: clamped });
    },
    [persistSettings]
  );

  const toggleThemeMusic = useCallback(() => {
    voiceControllerRef.current?.toggleThemeMusic();
  }, []);

  const auditionSelectedVoice = useCallback(() => {
    const sample =
      'Olá motorista. Aqui é K.I.T.T., sistema de bordo da Knight Industries pronto para operar.';
    speakText(sample);
  }, [speakText]);

  const clearErrorOrNotice = useCallback(() => {
    setState((prev) => ({
      ...prev,
      speechError: null,
      voiceNotice: null,
    }));
  }, []);

  const announceKittAction = useCallback(
    (text: string, actionTag: string, alsoSpeak = true) => {
      appendKittMessage(text, actionTag);
      if (alsoSpeak) {
        speakText(text);
      }
    },
    [appendKittMessage, speakText]
  );

  return {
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
    clearErrorOrNotice,
    announceKittAction,
  };
}
