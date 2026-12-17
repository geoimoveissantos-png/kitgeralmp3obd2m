import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CapturedMediaItem,
  clearAllMediaItems,
  clearServerMediaItems,
  deleteMediaItem,
  deleteServerMediaItem,
  formatMediaDateTime,
  listMediaItems,
  listServerMediaItems,
  saveMediaItem,
  uploadServerMediaItem,
} from '../services/mediaArchiveDb';
import {
  NIGHT_VISION_PRESETS,
  NightVisionLevel,
  NightVisionProcessor,
  applyHardwareLowLightConstraints,
} from '../services/nightVisionIsp';

export type CameraSourceMode = 'user' | 'environment' | 'device';

export interface CameraDeviceOption {
  deviceId: string;
  label: string;
  isUsbLike: boolean;
}

export const MAX_SHORT_VIDEO_SECONDS = 120;

function isUsbCameraLabel(label: string): boolean {
  const lower = label.toLowerCase();
  return (
    lower.includes('usb') ||
    lower.includes('uvc') ||
    lower.includes('webcam') ||
    lower.includes('external') ||
    lower.includes('externa') ||
    lower.includes('capture') ||
    lower.includes('hdmi') ||
    lower.includes('logitech') ||
    lower.includes('elgato')
  );
}

function pickSupportedVideoMimeType(hasAudio: boolean): string | undefined {
  if (typeof MediaRecorder === 'undefined') return undefined;
  const candidates = hasAudio
    ? [
        'video/webm;codecs=vp9,opus',
        'video/webm;codecs=vp8,opus',
        'video/webm;codecs=h264,opus',
        'video/webm',
        'video/mp4',
      ]
    : [
        'video/webm;codecs=vp9',
        'video/webm;codecs=vp8',
        'video/webm',
        'video/mp4',
      ];
  for (const mime of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(mime)) {
        return mime;
      }
    } catch {
      // ignore unsupported check
    }
  }
  return undefined;
}

function drawFooterTimestampOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  cameraLabel: string,
  timestampText: string
) {
  const footerHeight = Math.max(32, Math.round(height * 0.075));
  const yStart = height - footerHeight;

  ctx.save();
  ctx.fillStyle = 'rgba(6, 8, 12, 0.84)';
  ctx.fillRect(0, yStart, width, footerHeight);

  ctx.fillStyle = 'rgba(0, 229, 255, 0.55)';
  ctx.fillRect(0, yStart, width, 1.5);

  const fontSize = Math.max(12, Math.round(footerHeight * 0.46));
  ctx.font = `600 ${fontSize}px "JetBrains Mono", monospace`;
  ctx.textBaseline = 'middle';
  const centerY = yStart + footerHeight / 2;
  const padX = Math.max(12, Math.round(width * 0.02));

  // Left: Camera source label
  ctx.fillStyle = '#00E5FF';
  ctx.textAlign = 'left';
  ctx.fillText(`K.I.T.T. CAM · ${cameraLabel}`, padX, centerY, width * 0.52);

  // Right: Date & Time
  ctx.fillStyle = '#F2F6FF';
  ctx.textAlign = 'right';
  ctx.fillText(timestampText, width - padX, centerY);
  ctx.restore();
}

export function useKittCamera(
  onStatusAnnouncement?: (text: string, tag: string) => void,
  authToken?: string,
  userId?: number
) {
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraSourceMode, setCameraSourceMode] =
    useState<CameraSourceMode>('environment');
  const [selectedDeviceId, setSelectedDeviceId] = useState<string | null>(null);
  const [activeDeviceId, setActiveDeviceId] = useState<string | null>(null);
  const [activeCameraLabel, setActiveCameraLabel] =
    useState<string>('Câmera Traseira');
  const [videoDevices, setVideoDevices] = useState<CameraDeviceOption[]>([]);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [shutterFlash, setShutterFlash] = useState(false);
  const [lastCaptureNotice, setLastCaptureNotice] = useState<string | null>(
    null
  );
  const [archiveItems, setArchiveItems] = useState<CapturedMediaItem[]>([]);
  const [isArchiveOpen, setIsArchiveOpen] = useState(false);
  const [streamVersion, setStreamVersion] = useState(0);
  const [isNightVisionEnabled, setIsNightVisionEnabled] = useState(false);
  const [nightVisionLevel, setNightVisionLevel] =
    useState<NightVisionLevel>('colorhunter');
  const [isHardwareLowLightActive, setIsHardwareLowLightActive] =
    useState(false);

  const videoElRef = useRef<HTMLVideoElement | null>(null);
  const nightVisionCanvasElRef = useRef<HTMLCanvasElement | null>(null);
  const nightVisionProcessorRef = useRef<NightVisionProcessor | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const streamRequestIdRef = useRef(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const isStartingRecordingRef = useRef(false);
  const recordedChunksRef = useRef<BlobPart[]>([]);
  const recordRafRef = useRef<number | null>(null);
  const recordTimerRef = useRef<number | null>(null);
  const recordStartMsRef = useRef<number>(0);
  const activeCameraLabelRef = useRef(activeCameraLabel);
  activeCameraLabelRef.current = activeCameraLabel;
  const cameraSourceModeRef = useRef(cameraSourceMode);
  cameraSourceModeRef.current = cameraSourceMode;
  const activeDeviceIdRef = useRef(activeDeviceId);
  activeDeviceIdRef.current = activeDeviceId;
  const videoDevicesRef = useRef(videoDevices);
  videoDevicesRef.current = videoDevices;
  const isNightVisionEnabledRef = useRef(isNightVisionEnabled);
  isNightVisionEnabledRef.current = isNightVisionEnabled;
  const nightVisionLevelRef = useRef(nightVisionLevel);
  nightVisionLevelRef.current = nightVisionLevel;

  const authTokenRef = useRef(authToken);
  authTokenRef.current = authToken;

  // Load persisted archive items scoped to the authenticated user
  useEffect(() => {
    let active = true;
    setArchiveItems([]);
    if (authToken) {
      listServerMediaItems(authToken)
        .then((items) => {
          if (active) setArchiveItems(items);
        })
        .catch(() => {});
    } else {
      listMediaItems()
        .then((items) => {
          if (active) setArchiveItems(items);
        })
        .catch(() => {});
    }
    return () => {
      active = false;
    };
  }, [authToken, userId]);

  const refreshDevices = useCallback(async (): Promise<CameraDeviceOption[]> => {
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.enumerateDevices
    ) {
      return [];
    }
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const videoInputs = devices.filter((d) => d.kind === 'videoinput');
      const mapped: CameraDeviceOption[] = videoInputs.map((d, idx) => {
        const cleanLabel = d.label?.trim() || `Câmera USB / Vídeo ${idx + 1}`;
        return {
          deviceId: d.deviceId,
          label: cleanLabel,
          isUsbLike: isUsbCameraLabel(cleanLabel) || idx > 1,
        };
      });
      setVideoDevices(mapped);
      return mapped;
    } catch {
      return [];
    }
  }, []);

  useEffect(() => {
    refreshDevices();
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.addEventListener
    ) {
      return;
    }
    const handleDeviceChange = () => {
      refreshDevices();
    };
    navigator.mediaDevices.addEventListener('devicechange', handleDeviceChange);
    return () => {
      navigator.mediaDevices.removeEventListener(
        'devicechange',
        handleDeviceChange
      );
    };
  }, [refreshDevices]);

  const stopRecordingInternal = useCallback(() => {
    if (recordRafRef.current !== null) {
      window.cancelAnimationFrame(recordRafRef.current);
      recordRafRef.current = null;
    }
    if (recordTimerRef.current !== null) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    const rec = mediaRecorderRef.current;
    if (rec && rec.state !== 'inactive') {
      try {
        rec.stop();
      } catch {
        // ignore
      }
    }
  }, []);

  const attachStreamToVideo = useCallback((el: HTMLVideoElement | null) => {
    const stream = streamRef.current;
    if (!el || !stream) return;
    el.muted = true;
    el.playsInline = true;
    el.autoplay = true;
    if (el.srcObject !== stream) {
      el.srcObject = stream;
    }
    el.play().catch(() => {});
  }, []);

  const videoRef = useCallback(
    (el: HTMLVideoElement | null) => {
      videoElRef.current = el;
      if (el) {
        attachStreamToVideo(el);
      }
    },
    [attachStreamToVideo]
  );

  const nightVisionCanvasRef = useCallback(
    (el: HTMLCanvasElement | null) => {
      if (nightVisionCanvasElRef.current !== el) {
        nightVisionProcessorRef.current?.dispose();
        nightVisionProcessorRef.current = el ? new NightVisionProcessor(el) : null;
        nightVisionCanvasElRef.current = el;
      }
    },
    []
  );

  const stopCurrentStream = useCallback(() => {
    streamRequestIdRef.current += 1;
    stopRecordingInternal();
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        try {
          track.stop();
        } catch {
          // ignore
        }
      }
      streamRef.current = null;
    }
    if (videoElRef.current) {
      videoElRef.current.srcObject = null;
    }
    setIsHardwareLowLightActive(false);
  }, [stopRecordingInternal]);

  // Attach active MediaStream whenever video element mounts or stream updates
  useEffect(() => {
    if (!isCameraOpen) return;
    attachStreamToVideo(videoElRef.current);
  }, [attachStreamToVideo, isCameraOpen, streamVersion]);

  // Apply UVC low-light hardware sensor boost (for Logitech Brio & compatible cams)
  useEffect(() => {
    if (!isCameraOpen || !streamRef.current) {
      setIsHardwareLowLightActive(false);
      return;
    }
    let active = true;
    applyHardwareLowLightConstraints(
      streamRef.current,
      isNightVisionEnabled,
      nightVisionLevel
    ).then((applied) => {
      if (active) setIsHardwareLowLightActive(applied && isNightVisionEnabled);
    });
    return () => {
      active = false;
    };
  }, [isCameraOpen, isNightVisionEnabled, nightVisionLevel, streamVersion]);

  // Real-time WiseISP / ColorHunter render loop onto night-vision preview canvas
  useEffect(() => {
    if (!isCameraOpen || !isNightVisionEnabled) return;
    let rafId = 0;
    const renderLoop = () => {
      rafId = window.requestAnimationFrame(renderLoop);
      const videoEl = videoElRef.current;
      const processor = nightVisionProcessorRef.current;
      if (!videoEl || !processor || videoEl.readyState < 2) return;
      // When recording is active, recording loop drives processFrame once per frame
      if (mediaRecorderRef.current?.state === 'recording') return;
      processor.processFrame(videoEl, nightVisionLevelRef.current);
    };
    nightVisionProcessorRef.current?.resetTemporalHistory();
    rafId = window.requestAnimationFrame(renderLoop);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [isCameraOpen, isNightVisionEnabled, streamVersion]);

  const startStream = useCallback(
    async (mode: CameraSourceMode, deviceId?: string | null) => {
      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices?.getUserMedia
      ) {
        setCameraError(
          typeof window !== 'undefined' && !window.isSecureContext
            ? 'A câmera requer conexão segura (HTTPS) para abrir no navegador.'
            : 'Acesso à câmera indisponível neste navegador.'
        );
        return false;
      }

      stopCurrentStream();
      const requestId = streamRequestIdRef.current;
      setIsStarting(true);
      setCameraError(null);

      const primaryConstraints: MediaTrackConstraints =
        mode === 'device' && deviceId
          ? {
              deviceId: { exact: deviceId },
              width: { ideal: 1280 },
              height: { ideal: 720 },
            }
          : {
              facingMode: { ideal: mode === 'user' ? 'user' : 'environment' },
              width: { ideal: 1280 },
              height: { ideal: 720 },
            };

      const simpleConstraints: MediaTrackConstraints =
        mode === 'device' && deviceId
          ? { deviceId: { exact: deviceId } }
          : { facingMode: { ideal: mode === 'user' ? 'user' : 'environment' } };

      try {
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: primaryConstraints,
            audio: false,
          });
        } catch {
          try {
            stream = await navigator.mediaDevices.getUserMedia({
              video: simpleConstraints,
              audio: false,
            });
          } catch (fallbackErr) {
            if (mode !== 'device' || deviceId) {
              stream = await navigator.mediaDevices.getUserMedia({
                video: true,
                audio: false,
              });
            } else {
              throw fallbackErr;
            }
          }
        }

        // If camera was closed or another switch started while waiting, discard this stream
        if (streamRequestIdRef.current !== requestId) {
          for (const track of stream.getTracks()) {
            try {
              track.stop();
            } catch {
              // ignore
            }
          }
          return false;
        }

        streamRef.current = stream;
        attachStreamToVideo(videoElRef.current);

        const track = stream.getVideoTracks()[0];
        const settings = track?.getSettings?.();
        const detectedId = settings?.deviceId ?? deviceId ?? null;
        const label =
          track?.label?.trim() ||
          (mode === 'user'
            ? 'Câmera Frontal'
            : mode === 'environment'
              ? 'Câmera Traseira'
              : 'Câmera USB');

        setCameraSourceMode(mode);
        setSelectedDeviceId(mode === 'device' ? detectedId : null);
        setActiveDeviceId(detectedId);
        setActiveCameraLabel(label);
        setStreamVersion((v) => v + 1);
        setIsStarting(false);

        // Re-enumerate devices after permission grant so USB camera labels appear
        await refreshDevices();
        return true;
      } catch (err: unknown) {
        if (streamRequestIdRef.current !== requestId) {
          return false;
        }
        setIsStarting(false);
        const name = err instanceof DOMException ? err.name : '';
        const msg =
          name === 'NotAllowedError' || name === 'PermissionDeniedError'
            ? 'Permissão da câmera negada. Autorize o acesso no navegador para visualizar.'
            : name === 'NotFoundError' || name === 'DevicesNotFoundError'
              ? 'Nenhuma câmera interna ou USB foi detectada neste dispositivo.'
              : name === 'NotReadableError'
                ? 'A câmera está em uso por outro aplicativo.'
                : 'Não foi possível inicializar o vídeo da câmera.';
        setCameraError(msg);
        return false;
      }
    },
    [attachStreamToVideo, refreshDevices, stopCurrentStream]
  );

  const openCamera = useCallback(
    async (preset: 'default' | 'user' | 'environment' | 'usb' = 'default') => {
      setIsCameraOpen(true);
      setLastCaptureNotice(null);

      if (preset === 'usb') {
        const list = await refreshDevices();
        const usbCam =
          list.find((d) => d.isUsbLike) ??
          (list.length > 1 ? list[list.length - 1] : list[0]);
        if (usbCam) {
          await startStream('device', usbCam.deviceId);
          onStatusAnnouncement?.(
            `Câmera externa conectada: ${usbCam.label}.`,
            'CÂMERA USB'
          );
          return;
        }
      }

      const mode: CameraSourceMode =
        preset === 'user'
          ? 'user'
          : preset === 'environment'
            ? 'environment'
            : cameraSourceModeRef.current === 'device' && selectedDeviceId
              ? 'device'
              : cameraSourceModeRef.current;

      const ok = await startStream(
        mode,
        mode === 'device' ? selectedDeviceId : null
      );
      if (ok) {
        onStatusAnnouncement?.(
          'Câmera do dispositivo ativada no painel tático.',
          'CÂMERA ON'
        );
      }
    },
    [onStatusAnnouncement, refreshDevices, selectedDeviceId, startStream]
  );

  const closeCamera = useCallback(() => {
    stopCurrentStream();
    setIsCameraOpen(false);
    setCameraError(null);
    setIsRecording(false);
    setRecordingSeconds(0);
    onStatusAnnouncement?.('Câmera desativada, motorista.', 'CÂMERA OFF');
  }, [onStatusAnnouncement, stopCurrentStream]);

  const selectCameraMode = useCallback(
    async (mode: 'user' | 'environment') => {
      if (!isCameraOpen) setIsCameraOpen(true);
      await startStream(mode, null);
    },
    [isCameraOpen, startStream]
  );

  const selectUsbDevice = useCallback(
    async (deviceId: string) => {
      if (!isCameraOpen) setIsCameraOpen(true);
      await startStream('device', deviceId);
    },
    [isCameraOpen, startStream]
  );

  const rotateCamera = useCallback(async () => {
    if (!isCameraOpen) {
      await openCamera('environment');
      return;
    }

    const devices = videoDevicesRef.current;
    const currentId = activeDeviceIdRef.current;

    // If multiple devices are enumerated (e.g., front + rear + USB), cycling or flipping works reliably
    if (cameraSourceModeRef.current === 'device' && devices.length > 1) {
      const idx = devices.findIndex((d) => d.deviceId === currentId);
      const next = devices[(idx + 1) % devices.length];
      await startStream('device', next.deviceId);
      onStatusAnnouncement?.(
        `Alternando para ${next.label}.`,
        'ROTAÇÃO CÂMERA'
      );
      return;
    }

    const nextMode: 'user' | 'environment' =
      cameraSourceModeRef.current === 'environment' ? 'user' : 'environment';
    await startStream(nextMode, null);

    // On desktops where facingMode maps to the same webcam, fall back to cycling enumerated USB/video devices
    if (
      devices.length > 1 &&
      activeDeviceIdRef.current === currentId &&
      currentId !== null
    ) {
      const idx = devices.findIndex((d) => d.deviceId === currentId);
      const next = devices[(idx + 1) % devices.length];
      await startStream('device', next.deviceId);
      onStatusAnnouncement?.(
        `Alternando para ${next.label}.`,
        'ROTAÇÃO CÂMERA'
      );
      return;
    }

    onStatusAnnouncement?.(
      nextMode === 'environment'
        ? 'Câmera traseira selecionada.'
        : 'Câmera frontal selecionada.',
      'ROTAÇÃO CÂMERA'
    );
  }, [isCameraOpen, onStatusAnnouncement, openCamera, startStream]);

  const capturePhoto = useCallback(async () => {
    const videoEl = videoElRef.current;
    if (!videoEl || !streamRef.current || videoEl.readyState < 2) {
      setCameraError('Aguarde o vídeo da câmera carregar para capturar foto.');
      return;
    }

    const width = videoEl.videoWidth || 1280;
    const height = videoEl.videoHeight || 720;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let frameSource: HTMLVideoElement | HTMLCanvasElement = videoEl;
    if (isNightVisionEnabledRef.current) {
      if (!nightVisionProcessorRef.current) {
        nightVisionProcessorRef.current = new NightVisionProcessor(
          nightVisionCanvasElRef.current ?? undefined
        );
      }
      frameSource = nightVisionProcessorRef.current.processFrame(
        videoEl,
        nightVisionLevelRef.current
      );
    }

    ctx.save();
    if (cameraSourceModeRef.current === 'user') {
      ctx.translate(width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(frameSource, 0, 0, width, height);
    ctx.restore();

    const now = new Date();
    const formattedDateTime = formatMediaDateTime(now);
    drawFooterTimestampOverlay(
      ctx,
      width,
      height,
      activeCameraLabelRef.current,
      formattedDateTime
    );

    setShutterFlash(true);
    window.setTimeout(() => setShutterFlash(false), 180);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.92)
    );
    if (!blob) return;

    const baseItem = {
      id: `photo_${now.getTime()}_${Math.random().toString(36).slice(2, 7)}`,
      type: 'photo' as const,
      mimeType: 'image/jpeg',
      createdAt: now.getTime(),
      formattedDateTime,
      cameraLabel: activeCameraLabelRef.current,
    };

    const token = authTokenRef.current;
    let storedItem: CapturedMediaItem = { ...baseItem, blob };
    if (token) {
      storedItem = await uploadServerMediaItem(token, baseItem, blob);
    } else {
      await saveMediaItem(storedItem);
    }
    setArchiveItems((prev) => [storedItem, ...prev]);
    setLastCaptureNotice(`Foto salva em Arquivo (${formattedDateTime})`);
    onStatusAnnouncement?.(
      `Foto capturada e salva na sua galeria (${formattedDateTime}).`,
      'FOTO SALVA'
    );
  }, [onStatusAnnouncement]);

  const startRecording = useCallback(async () => {
    if (isRecording || isStartingRecordingRef.current) return;
    const videoEl = videoElRef.current;
    if (!videoEl || !streamRef.current || videoEl.readyState < 2) {
      setCameraError('Aguarde a imagem da câmera carregar para gravar vídeo.');
      return;
    }
    if (typeof MediaRecorder === 'undefined') {
      setCameraError('Gravação de vídeo não suportada neste navegador.');
      return;
    }

    isStartingRecordingRef.current = true;
    const requestIdAtStart = streamRequestIdRef.current;

    let micStream: MediaStream | null = null;
    if (navigator.mediaDevices?.getUserMedia) {
      try {
        micStream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
          video: false,
        });
      } catch {
        // Fallback to video-only if mic is unavailable or denied
        micStream = null;
      }
    }

    isStartingRecordingRef.current = false;

    if (
      !streamRef.current ||
      streamRequestIdRef.current !== requestIdAtStart ||
      !videoElRef.current
    ) {
      if (micStream) {
        for (const t of micStream.getTracks()) {
          try {
            t.stop();
          } catch {
            // ignore
          }
        }
      }
      return;
    }

    const activeVideoEl = videoElRef.current;
    const rawW = activeVideoEl.videoWidth || 1280;
    const rawH = activeVideoEl.videoHeight || 720;
    const scale = rawW > 1280 ? 1280 / rawW : 1;
    const width = Math.round(rawW * scale);
    const height = Math.round(rawH * scale);

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      if (micStream) {
        for (const t of micStream.getTracks()) {
          try {
            t.stop();
          } catch {
            // ignore
          }
        }
      }
      return;
    }

    const renderFrame = () => {
      if (activeVideoEl.readyState >= 2) {
        let frameSource: HTMLVideoElement | HTMLCanvasElement = activeVideoEl;
        if (isNightVisionEnabledRef.current) {
          if (!nightVisionProcessorRef.current) {
            nightVisionProcessorRef.current = new NightVisionProcessor(
              nightVisionCanvasElRef.current ?? undefined
            );
          }
          frameSource = nightVisionProcessorRef.current.processFrame(
            activeVideoEl,
            nightVisionLevelRef.current
          );
        }
        ctx.save();
        if (cameraSourceModeRef.current === 'user') {
          ctx.translate(width, 0);
          ctx.scale(-1, 1);
        }
        ctx.drawImage(frameSource, 0, 0, width, height);
        ctx.restore();
      }
      drawFooterTimestampOverlay(
        ctx,
        width,
        height,
        activeCameraLabelRef.current,
        formatMediaDateTime(new Date())
      );
      recordRafRef.current = window.requestAnimationFrame(renderFrame);
    };
    renderFrame();

    const canvasStream = canvas.captureStream(30);
    const audioTracks = micStream
      ? micStream.getAudioTracks().filter((t) => t.readyState === 'live')
      : [];
    const combinedStream = new MediaStream([
      ...canvasStream.getVideoTracks(),
      ...audioTracks,
    ]);
    const preferredMime = pickSupportedVideoMimeType(audioTracks.length > 0);

    let recorder: MediaRecorder;
    try {
      const options: MediaRecorderOptions = {
        ...(preferredMime ? { mimeType: preferredMime } : {}),
        videoBitsPerSecond: 1_500_000,
      };
      recorder = new MediaRecorder(combinedStream, options);
    } catch {
      try {
        recorder = preferredMime
          ? new MediaRecorder(combinedStream, { mimeType: preferredMime })
          : new MediaRecorder(combinedStream);
      } catch {
        recorder = new MediaRecorder(combinedStream);
      }
    }

    recordedChunksRef.current = [];
    recordStartMsRef.current = Date.now();
    const startDate = new Date();

    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) {
        recordedChunksRef.current.push(ev.data);
      }
    };

    recorder.onstop = async () => {
      if (recordRafRef.current !== null) {
        window.cancelAnimationFrame(recordRafRef.current);
        recordRafRef.current = null;
      }
      if (recordTimerRef.current !== null) {
        window.clearInterval(recordTimerRef.current);
        recordTimerRef.current = null;
      }
      for (const t of canvasStream.getTracks()) {
        try {
          t.stop();
        } catch {
          // ignore
        }
      }
      if (micStream) {
        for (const t of micStream.getTracks()) {
          try {
            t.stop();
          } catch {
            // ignore
          }
        }
      }

      const elapsedSec = Math.min(
        MAX_SHORT_VIDEO_SECONDS,
        Math.max(1, Math.round((Date.now() - recordStartMsRef.current) / 1000))
      );
      setIsRecording(false);
      setRecordingSeconds(0);

      const finalMime = recorder.mimeType || preferredMime || 'video/webm';
      const blob = new Blob(recordedChunksRef.current, { type: finalMime });
      recordedChunksRef.current = [];

      if (blob.size === 0) return;

      const endNow = new Date();
      const formattedDateTime = formatMediaDateTime(endNow);
      const baseItem = {
        id: `video_${startDate.getTime()}_${Math.random().toString(36).slice(2, 7)}`,
        type: 'video' as const,
        mimeType: finalMime,
        createdAt: endNow.getTime(),
        formattedDateTime,
        cameraLabel: activeCameraLabelRef.current,
        durationSec: elapsedSec,
      };

      const token = authTokenRef.current;
      let storedItem: CapturedMediaItem = { ...baseItem, blob };
      if (token) {
        storedItem = await uploadServerMediaItem(token, baseItem, blob);
      } else {
        await saveMediaItem(storedItem);
      }
      setArchiveItems((prev) => [storedItem, ...prev]);
      const mins = Math.floor(elapsedSec / 60);
      const secs = elapsedSec % 60;
      const durationLabel =
        mins > 0
          ? `${mins}min${secs > 0 ? ` ${secs}s` : ''}`
          : `${elapsedSec}s`;
      setLastCaptureNotice(
        `Vídeo (${durationLabel}) salvo em Arquivo (${formattedDateTime})`
      );
      onStatusAnnouncement?.(
        elapsedSec >= MAX_SHORT_VIDEO_SECONDS
          ? 'Vídeo de 2 minutos concluído no limite máximo e salvo na sua galeria.'
          : `Vídeo de ${durationLabel} gravado e salvo na sua galeria.`,
        'VÍDEO SALVO'
      );
    };

    mediaRecorderRef.current = recorder;
    recorder.start(250);
    setIsRecording(true);
    setRecordingSeconds(0);
    setLastCaptureNotice(null);

    recordTimerRef.current = window.setInterval(() => {
      const elapsed = Math.min(
        MAX_SHORT_VIDEO_SECONDS,
        Math.floor((Date.now() - recordStartMsRef.current) / 1000)
      );
      setRecordingSeconds(elapsed);
      if (elapsed >= MAX_SHORT_VIDEO_SECONDS) {
        stopRecordingInternal();
      }
    }, 250);
  }, [isRecording, onStatusAnnouncement, stopRecordingInternal]);

  const stopRecording = useCallback(() => {
    stopRecordingInternal();
  }, [stopRecordingInternal]);

  const toggleRecording = useCallback(() => {
    if (isRecording) stopRecording();
    else startRecording();
  }, [isRecording, startRecording, stopRecording]);

  const openArchive = useCallback(() => setIsArchiveOpen(true), []);
  const closeArchive = useCallback(() => setIsArchiveOpen(false), []);

  const removeArchiveItem = useCallback(async (id: string) => {
    const token = authTokenRef.current;
    if (token) {
      await deleteServerMediaItem(token, id);
    } else {
      await deleteMediaItem(id);
    }
    setArchiveItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const clearArchive = useCallback(async () => {
    const token = authTokenRef.current;
    if (token) {
      await clearServerMediaItems(token);
    } else {
      await clearAllMediaItems();
    }
    setArchiveItems([]);
  }, []);

  const toggleNightVision = useCallback(() => {
    setIsNightVisionEnabled((prev) => {
      const next = !prev;
      const presetLabel = NIGHT_VISION_PRESETS[nightVisionLevelRef.current].label;
      onStatusAnnouncement?.(
        next
          ? `Visão noturna eletrônica WiseISP ${presetLabel} ativada.`
          : 'Visão noturna eletrônica desativada.',
        next ? 'VISÃO NOTURNA ON' : 'VISÃO NOTURNA OFF'
      );
      return next;
    });
  }, [onStatusAnnouncement]);

  useEffect(() => {
    return () => {
      stopCurrentStream();
      nightVisionProcessorRef.current?.dispose();
    };
  }, [stopCurrentStream]);

  return {
    isCameraOpen,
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
    archiveItems,
    isArchiveOpen,
    isNightVisionEnabled,
    nightVisionLevel,
    isHardwareLowLightActive,
    videoRef,
    nightVisionCanvasRef,
    openCamera,
    closeCamera,
    rotateCamera,
    selectCameraMode,
    selectUsbDevice,
    refreshDevices,
    capturePhoto,
    startRecording,
    stopRecording,
    toggleRecording,
    toggleNightVision,
    setIsNightVisionEnabled,
    setNightVisionLevel,
    openArchive,
    closeArchive,
    removeArchiveItem,
    clearArchive,
  };
}
