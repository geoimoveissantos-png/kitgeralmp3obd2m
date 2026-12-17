import { VoiceEngineType, VoiceProfile } from '../models/kittModels';

export interface SystemVoiceOption {
  name: string;
  label: string;
  localeTag: string;
}

export interface VoiceControllerCallbacks {
  onSpeakingChange: (speaking: boolean) => void;
  onSynthesizingChange: (synthesizing: boolean) => void;
  onListeningChange: (listening: boolean) => void;
  onThemeMusicChange: (playing: boolean) => void;
  onPartialTranscript: (text: string) => void;
  onModulatorLevels: (levels: [number, number, number]) => void;
  onNotice: (notice: string | null) => void;
  onSystemVoicesLoaded: (voices: SystemVoiceOption[]) => void;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

const MAX_CACHED_CLIPS = 16;

export class KittVoiceController {
  private callbacks: VoiceControllerCallbacks;
  private activeAudio: HTMLAudioElement | null = null;
  private activeObjectUrl: string | null = null;
  private themeMusicAudio: HTMLAudioElement | null = null;
  private recognition: SpeechRecognitionInstance | null = null;
  private modulatorIntervalId: number | null = null;
  private simSpeakingTimeoutId: number | null = null;
  private abortController: AbortController | null = null;

  private isSpeakingNow = false;
  private isListeningNow = false;
  private fishAudioConfigured = false;
  private geminiConfigured = false;
  private echoLevel = 0.25;
  private authToken = '';

  private audioCtx: AudioContext | null = null;
  private dryGainNode: GainNode | null = null;
  private wetGainNode: GainNode | null = null;
  private feedbackGainNode: GainNode | null = null;
  private delayNode: DelayNode | null = null;

  private audioCache = new Map<string, Blob>();

  constructor(callbacks: VoiceControllerCallbacks, initialEchoLevel = 0.25) {
    this.callbacks = callbacks;
    this.echoLevel = Math.min(1, Math.max(0, initialEchoLevel));
    this.initSystemVoices();
  }

  public setEchoLevel(level: number) {
    const clamped = Math.min(1, Math.max(0, level));
    this.echoLevel = clamped;
    this.applyEchoParameters();
  }

  private ensureAudioGraph(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.audioCtx) {
      const ctx = new AudioCtx();
      const dryGain = ctx.createGain();
      const wetGain = ctx.createGain();
      const delay = ctx.createDelay(1.0);
      const feedback = ctx.createGain();
      const lowpass = ctx.createBiquadFilter();

      delay.delayTime.value = 0.22;
      lowpass.type = 'lowpass';
      lowpass.frequency.value = 3400;

      // Dry path -> speakers
      dryGain.connect(ctx.destination);

      // Wet echo loop: delay -> lowpass -> feedback -> delay, and delay -> wetGain -> speakers
      delay.connect(lowpass);
      lowpass.connect(feedback);
      feedback.connect(delay);
      lowpass.connect(wetGain);
      wetGain.connect(ctx.destination);

      this.audioCtx = ctx;
      this.dryGainNode = dryGain;
      this.wetGainNode = wetGain;
      this.delayNode = delay;
      this.feedbackGainNode = feedback;
      this.applyEchoParameters();
    }

    if (this.audioCtx.state === 'suspended') {
      this.audioCtx.resume().catch(() => {});
    }

    return this.audioCtx;
  }

  private applyEchoParameters() {
    if (!this.audioCtx || !this.dryGainNode || !this.wetGainNode || !this.feedbackGainNode) {
      return;
    }
    const now = this.audioCtx.currentTime;
    const lvl = this.echoLevel;
    // Slight dry attenuation at high echo levels keeps output headroom clean
    this.dryGainNode.gain.setTargetAtTime(1.0 - lvl * 0.15, now, 0.02);
    this.wetGainNode.gain.setTargetAtTime(lvl * 0.68, now, 0.02);
    this.feedbackGainNode.gain.setTargetAtTime(lvl * 0.46, now, 0.02);
  }

  public setServerCapabilities(status: {
    fishAudioConfigured: boolean;
    geminiConfigured: boolean;
  }) {
    this.fishAudioConfigured = status.fishAudioConfigured;
    this.geminiConfigured = status.geminiConfigured;
  }

  public setAuthToken(token: string) {
    this.authToken = token;
  }

  private initSystemVoices() {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

    const refresh = () => {
      const voices = window.speechSynthesis.getVoices();
      const filtered = voices
        .filter((v) => {
          const lang = v.lang.toLowerCase();
          return lang.startsWith('pt') || lang.startsWith('en') || lang.startsWith('es');
        })
        .sort((a, b) => {
          const aPt = a.lang.toLowerCase().startsWith('pt') ? 0 : 1;
          const bPt = b.lang.toLowerCase().startsWith('pt') ? 0 : 1;
          if (aPt !== bPt) return aPt - bPt;
          return a.name.localeCompare(b.name);
        })
        .slice(0, 12)
        .map((v) => ({
          name: v.voiceURI,
          label: `${v.lang} • ${v.name.slice(0, 24)}`,
          localeTag: v.lang,
        }));

      this.callbacks.onSystemVoicesLoaded(filtered);
    };

    refresh();
    window.speechSynthesis.onvoiceschanged = refresh;
  }

  public async speak(params: {
    rawText: string;
    profile: VoiceProfile;
    customFishReferenceId: string;
    fishAudioModel: string;
    selectedSystemVoiceName: string | null;
    isMuted: boolean;
  }) {
    if (params.isMuted) return;

    const spokenText =
      params.rawText.replace(/^\[Exemplo Demo\]\s*/i, '').trim() || params.rawText;

    this.stopSpeaking();
    this.callbacks.onNotice(null);

    if (params.profile.engine === VoiceEngineType.FISH_AUDIO) {
      if (!this.fishAudioConfigured) {
        this.callbacks.onNotice(
          'FISHAUDIO_API_KEY não configurada no painel Secrets do AI Studio. Reproduzindo com voz neural local.'
        );
        this.speakWithLocalTts(
          spokenText,
          { ...params.profile, pitch: 0.82, speechRate: 0.98 },
          params.selectedSystemVoiceName
        );
        return;
      }
      await this.speakWithFishAudio(
        spokenText,
        params.profile,
        params.customFishReferenceId,
        params.fishAudioModel,
        params.selectedSystemVoiceName
      );
      return;
    }

    if (params.profile.engine === VoiceEngineType.GEMINI_TTS) {
      if (!this.geminiConfigured) {
        this.callbacks.onNotice(
          'GEMINI_API_KEY não configurada para Gemini TTS. Reproduzindo via motor local.'
        );
        this.speakWithLocalTts(
          spokenText,
          { ...params.profile, pitch: 0.85, speechRate: 1.0 },
          params.selectedSystemVoiceName
        );
        return;
      }
      await this.speakWithGeminiTts(
        spokenText,
        params.profile,
        params.selectedSystemVoiceName
      );
      return;
    }

    this.speakWithLocalTts(spokenText, params.profile, params.selectedSystemVoiceName);
  }

  private speakWithLocalTts(
    text: string,
    profile: VoiceProfile,
    selectedSystemVoiceName: string | null
  ) {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      const duration = Math.min(4200, Math.max(1200, text.length * 45));
      this.simulateModulation(duration);
      return;
    }

    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'pt-BR';
      utterance.pitch = Math.min(1.5, Math.max(0.5, profile.pitch));
      utterance.rate = Math.min(1.5, Math.max(0.6, profile.speechRate));

      const voices = window.speechSynthesis.getVoices();
      if (selectedSystemVoiceName) {
        const chosen = voices.find((v) => v.voiceURI === selectedSystemVoiceName);
        if (chosen) utterance.voice = chosen;
      } else {
        const ptBrVoice = voices.find((v) =>
          v.lang.toLowerCase().startsWith('pt-br')
        );
        if (ptBrVoice) utterance.voice = ptBrVoice;
      }

      utterance.onstart = () => {
        this.setSpeaking(true);
        this.startModulatorAnimation(false);
      };
      utterance.onend = () => {
        this.setSpeaking(false);
        this.stopModulatorAnimation();
      };
      utterance.onerror = () => {
        this.setSpeaking(false);
        this.stopModulatorAnimation();
      };

      window.speechSynthesis.speak(utterance);

      // Safari/headless fallback: if speechSynthesis doesn't fire onstart within 250ms, run modulator visually
      window.setTimeout(() => {
        if (!this.isSpeakingNow && window.speechSynthesis.speaking) {
          this.setSpeaking(true);
          this.startModulatorAnimation(false);
        }
      }, 250);
    } catch {
      this.simulateModulation(2000);
    }
  }

  private async speakWithFishAudio(
    text: string,
    profile: VoiceProfile,
    customFishReferenceId: string,
    fishAudioModel: string,
    selectedSystemVoiceName: string | null
  ) {
    const refId = customFishReferenceId.trim() || profile.fishReferenceId || '';
    const cacheKey = `fish|${fishAudioModel}|${refId}|${text}`;

    const cached = this.audioCache.get(cacheKey);
    if (cached) {
      this.playAudioBlob(cached);
      return;
    }

    this.abortController?.abort();
    const controller = new AbortController();
    this.abortController = controller;
    this.callbacks.onSynthesizingChange(true);

    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (this.authToken) {
        headers.Authorization = `Bearer ${this.authToken}`;
      }
      const resp = await fetch('/api/tts/fishaudio', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          text,
          referenceId: refId || undefined,
          model: fishAudioModel,
        }),
        signal: controller.signal,
      });

      if (!resp.ok) {
        const errData = (await resp.json().catch(() => ({}))) as { error?: string };
        this.callbacks.onSynthesizingChange(false);
        this.callbacks.onNotice(
          errData.error
            ? `FishAudio HTTP ${resp.status}: ${errData.error}. Usando voz local.`
            : `FishAudio retornou HTTP ${resp.status}. Usando voz neural local.`
        );
        this.speakWithLocalTts(
          text,
          { ...profile, pitch: 0.82, speechRate: 0.98 },
          selectedSystemVoiceName
        );
        return;
      }

      const blob = await resp.blob();
      if (blob.size > 0) {
        this.cacheBlob(cacheKey, blob);
        this.callbacks.onSynthesizingChange(false);
        this.playAudioBlob(blob);
      } else {
        throw new Error('Áudio vazio');
      }
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        this.callbacks.onSynthesizingChange(false);
        return;
      }
      this.callbacks.onSynthesizingChange(false);
      this.callbacks.onNotice(
        'Falha ao conectar ao FishAudio. Reproduzindo com voz neural local.'
      );
      this.speakWithLocalTts(
        text,
        { ...profile, pitch: 0.82, speechRate: 0.98 },
        selectedSystemVoiceName
      );
    }
  }

  private async speakWithGeminiTts(
    text: string,
    profile: VoiceProfile,
    selectedSystemVoiceName: string | null
  ) {
    const cacheKey = `gemini|${profile.geminiVoiceName}|${text}`;
    const cached = this.audioCache.get(cacheKey);
    if (cached) {
      this.playAudioBlob(cached);
      return;
    }

    this.abortController?.abort();
    const controller = new AbortController();
    this.abortController = controller;
    this.callbacks.onSynthesizingChange(true);

    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (this.authToken) {
        headers.Authorization = `Bearer ${this.authToken}`;
      }
      const resp = await fetch('/api/tts/gemini', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          text,
          voiceName: profile.geminiVoiceName || 'Charon',
        }),
        signal: controller.signal,
      });

      if (!resp.ok) {
        const errData = (await resp.json().catch(() => ({}))) as { error?: string };
        this.callbacks.onSynthesizingChange(false);
        this.callbacks.onNotice(
          errData.error
            ? `Gemini TTS: ${errData.error}. Usando voz local.`
            : `Gemini TTS HTTP ${resp.status}. Usando voz local.`
        );
        this.speakWithLocalTts(
          text,
          { ...profile, pitch: 0.85, speechRate: 1.0 },
          selectedSystemVoiceName
        );
        return;
      }

      const blob = await resp.blob();
      this.cacheBlob(cacheKey, blob);
      this.callbacks.onSynthesizingChange(false);
      this.playAudioBlob(blob);
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        this.callbacks.onSynthesizingChange(false);
        return;
      }
      this.callbacks.onSynthesizingChange(false);
      this.callbacks.onNotice(
        'Falha ao sintetizar voz Gemini. Reproduzindo via motor local.'
      );
      this.speakWithLocalTts(
        text,
        { ...profile, pitch: 0.85, speechRate: 1.0 },
        selectedSystemVoiceName
      );
    }
  }

  private cacheBlob(key: string, blob: Blob) {
    if (this.audioCache.size >= MAX_CACHED_CLIPS) {
      const firstKey = this.audioCache.keys().next().value;
      if (firstKey) this.audioCache.delete(firstKey);
    }
    this.audioCache.set(key, blob);
  }

  private playAudioBlob(blob: Blob, onCompleted?: () => void) {
    const url = URL.createObjectURL(blob);
    this.activeObjectUrl = url;
    this.playAudioUrl(url, () => {
      if (this.activeObjectUrl === url) {
        URL.revokeObjectURL(url);
        this.activeObjectUrl = null;
      }
      onCompleted?.();
    });
  }

  public playModuleAudio(
    audioUrl: string,
    isMuted: boolean,
    onCompleted: () => void
  ) {
    this.stopSpeaking();
    this.callbacks.onNotice(null);
    if (isMuted) {
      onCompleted();
      return;
    }
    this.playAudioUrl(audioUrl, onCompleted);
  }

  private playAudioUrl(url: string, onCompleted?: () => void) {
    const audio = new Audio(url);
    this.activeAudio = audio;

    // Route through Web Audio API Echo DSP when available
    try {
      const ctx = this.ensureAudioGraph();
      if (ctx && this.dryGainNode && this.delayNode) {
        const source = ctx.createMediaElementSource(audio);
        source.connect(this.dryGainNode);
        source.connect(this.delayNode);
      }
    } catch {
      // Fallback to direct HTMLAudioElement output if MediaElementSource cannot attach
    }

    audio.onplay = () => {
      this.setSpeaking(true);
      this.startModulatorAnimation(false);
    };
    audio.onended = () => {
      this.setSpeaking(false);
      this.stopModulatorAnimation();
      if (this.activeAudio === audio) this.activeAudio = null;
      onCompleted?.();
    };
    audio.onerror = () => {
      this.setSpeaking(false);
      this.stopModulatorAnimation();
      if (this.activeAudio === audio) this.activeAudio = null;
      this.callbacks.onNotice('Não foi possível reproduzir o áudio.');
      onCompleted?.();
    };

    audio.play().catch(() => {
      this.setSpeaking(false);
      this.stopModulatorAnimation();
      this.callbacks.onNotice(
        'Reprodução bloqueada pelo navegador. Interaja com o painel e tente novamente.'
      );
      onCompleted?.();
    });
  }

  public startVoiceRecognition(
    onResult: (text: string) => void,
    onError: (err: string) => void
  ) {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRec) {
      onError(
        'Reconhecimento de voz não disponível neste navegador. Digite um comando abaixo.'
      );
      return;
    }

    this.stopSpeaking();
    this.callbacks.onPartialTranscript('');
    this.setListening(true);
    this.startModulatorAnimation(true);

    try {
      this.recognition?.abort();
    } catch {
      // ignore
    }

    const rec = new SpeechRec();
    rec.lang = 'pt-BR';
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    rec.continuous = false;

    let finalTranscript = '';

    rec.onresult = (event) => {
      let interim = '';
      for (let i = 0; i < event.results.length; i++) {
        const res = event.results[i];
        const text = res[0]?.transcript ?? '';
        if (res.isFinal) {
          finalTranscript += text;
        } else {
          interim += text;
        }
      }
      if (interim.trim()) {
        this.callbacks.onPartialTranscript(interim.trim());
      }
      if (finalTranscript.trim()) {
        const cmd = finalTranscript.trim();
        this.callbacks.onPartialTranscript('');
        this.setListening(false);
        this.stopModulatorAnimation();
        onResult(cmd);
      }
    };

    rec.onerror = (event) => {
      this.setListening(false);
      this.stopModulatorAnimation();
      this.callbacks.onPartialTranscript('');
      const reason =
        event.error === 'no-speech'
          ? 'Não captei um comando claro. Tente novamente.'
          : event.error === 'not-allowed' || event.error === 'service-not-allowed'
            ? 'Permita o acesso ao microfone para conversar por voz com o K.I.T.T.'
            : event.error === 'audio-capture'
              ? 'Erro ao capturar áudio do microfone.'
              : `Falha no reconhecimento de voz (${event.error}).`;
      onError(reason);
    };

    rec.onend = () => {
      this.setListening(false);
      this.stopModulatorAnimation();
    };

    this.recognition = rec;
    try {
      rec.start();
    } catch {
      this.setListening(false);
      this.stopModulatorAnimation();
      onError('Não foi possível iniciar o microfone.');
    }
  }

  public stopListening() {
    this.setListening(false);
    try {
      this.recognition?.stop();
    } catch {
      // ignore
    }
    this.stopModulatorAnimation();
  }

  public stopSpeaking() {
    this.abortController?.abort();
    this.callbacks.onSynthesizingChange(false);

    if (this.simSpeakingTimeoutId !== null) {
      window.clearTimeout(this.simSpeakingTimeoutId);
      this.simSpeakingTimeoutId = null;
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }

    if (this.activeAudio) {
      try {
        this.activeAudio.pause();
        this.activeAudio.src = '';
      } catch {
        // ignore
      }
      this.activeAudio = null;
    }

    if (this.activeObjectUrl) {
      URL.revokeObjectURL(this.activeObjectUrl);
      this.activeObjectUrl = null;
    }

    this.setSpeaking(false);
    this.stopModulatorAnimation();
  }

  public toggleThemeMusic() {
    if (this.themeMusicAudio) {
      if (!this.themeMusicAudio.paused) {
        this.themeMusicAudio.pause();
        this.callbacks.onThemeMusicChange(false);
      } else {
        this.updateThemeMusicDucking();
        this.themeMusicAudio
          .play()
          .then(() => this.callbacks.onThemeMusicChange(true))
          .catch(() =>
            this.callbacks.onNotice('Não foi possível retomar o áudio tema do K.I.T.T.')
          );
      }
      return;
    }

    const audio = new Audio('/audio/kitt_theme.m4a');
    audio.loop = true;
    this.themeMusicAudio = audio;
    this.updateThemeMusicDucking();
    audio
      .play()
      .then(() => this.callbacks.onThemeMusicChange(true))
      .catch(() => {
        this.callbacks.onThemeMusicChange(false);
        this.callbacks.onNotice('Não foi possível reproduzir o áudio tema do K.I.T.T.');
      });
  }

  private updateThemeMusicDucking() {
    if (!this.themeMusicAudio) return;
    this.themeMusicAudio.volume =
      this.isSpeakingNow || this.isListeningNow ? 0.18 : 0.65;
  }

  private setSpeaking(val: boolean) {
    this.isSpeakingNow = val;
    this.callbacks.onSpeakingChange(val);
    this.updateThemeMusicDucking();
  }

  private setListening(val: boolean) {
    this.isListeningNow = val;
    this.callbacks.onListeningChange(val);
    this.updateThemeMusicDucking();
  }

  private simulateModulation(durationMs: number) {
    this.setSpeaking(true);
    this.startModulatorAnimation(false);
    this.simSpeakingTimeoutId = window.setTimeout(() => {
      this.setSpeaking(false);
      this.stopModulatorAnimation();
    }, durationMs);
  }

  private startModulatorAnimation(isDriverListening: boolean) {
    this.updateThemeMusicDucking();
    if (this.modulatorIntervalId !== null) {
      window.clearInterval(this.modulatorIntervalId);
    }
    let phase = 0;
    this.modulatorIntervalId = window.setInterval(() => {
      phase += 0.45;
      if (isDriverListening) {
        const pulse = Math.min(0.85, Math.max(0.15, 0.35 + 0.35 * Math.sin(phase)));
        this.callbacks.onModulatorLevels([pulse * 0.7, pulse, pulse * 0.7]);
      } else {
        const center = Math.min(
          1.0,
          Math.max(0.18, 0.48 + 0.45 * Math.sin(phase) + Math.random() * 0.18)
        );
        const side = Math.min(
          0.92,
          Math.max(0.12, center * 0.74 + Math.random() * 0.14)
        );
        this.callbacks.onModulatorLevels([side, center, side * 0.95]);
      }
    }, 65);
  }

  private stopModulatorAnimation() {
    if (this.modulatorIntervalId !== null) {
      window.clearInterval(this.modulatorIntervalId);
      this.modulatorIntervalId = null;
    }
    this.callbacks.onModulatorLevels([0.08, 0.14, 0.08]);
    this.updateThemeMusicDucking();
  }

  public release() {
    this.stopSpeaking();
    this.stopListening();
    if (this.themeMusicAudio) {
      this.themeMusicAudio.pause();
      this.themeMusicAudio.src = '';
      this.themeMusicAudio = null;
    }
  }
}
