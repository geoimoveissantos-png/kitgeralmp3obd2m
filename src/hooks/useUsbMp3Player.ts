import { useCallback, useEffect, useRef, useState } from 'react';
import { Mp3FolderRecord, Mp3TrackRecord } from '../models/authModels';

export type PlayableMp3Track =
  | {
      id: string;
      name: string;
      source: 'usb';
      file: File;
    }
  | {
      id: string;
      name: string;
      source: 'cloud';
      folderId: string | null;
    };

export interface EqBandDefinition {
  id: string;
  label: string;
  shortLabel: string;
  kind: 'filter' | 'echo' | 'gain';
  frequencyHz?: number;
  filterType?: BiquadFilterType;
  min: number;
  max: number;
  step: number;
  unit: string;
  defaultValue: number;
  accentColor: string;
}

export const MP3_EQUALIZER_CHANNELS: EqBandDefinition[] = [
  {
    id: 'hz60',
    label: '60 Hz · Sub-Grave',
    shortLabel: '60Hz',
    kind: 'filter',
    frequencyHz: 60,
    filterType: 'lowshelf',
    min: -12,
    max: 12,
    step: 0.5,
    unit: 'dB',
    defaultValue: 0,
    accentColor: '#FF2A36',
  },
  {
    id: 'hz170',
    label: '170 Hz · Graves',
    shortLabel: '170Hz',
    kind: 'filter',
    frequencyHz: 170,
    filterType: 'peaking',
    min: -12,
    max: 12,
    step: 0.5,
    unit: 'dB',
    defaultValue: 0,
    accentColor: '#FF7A18',
  },
  {
    id: 'hz310',
    label: '310 Hz · Médio-Grave',
    shortLabel: '310Hz',
    kind: 'filter',
    frequencyHz: 310,
    filterType: 'peaking',
    min: -12,
    max: 12,
    step: 0.5,
    unit: 'dB',
    defaultValue: 0,
    accentColor: '#FFC815',
  },
  {
    id: 'hz600',
    label: '600 Hz · Médios',
    shortLabel: '600Hz',
    kind: 'filter',
    frequencyHz: 600,
    filterType: 'peaking',
    min: -12,
    max: 12,
    step: 0.5,
    unit: 'dB',
    defaultValue: 0,
    accentColor: '#76F22E',
  },
  {
    id: 'hz1k',
    label: '1 kHz · Voz',
    shortLabel: '1kHz',
    kind: 'filter',
    frequencyHz: 1000,
    filterType: 'peaking',
    min: -12,
    max: 12,
    step: 0.5,
    unit: 'dB',
    defaultValue: 0,
    accentColor: '#12E882',
  },
  {
    id: 'hz3k',
    label: '3 kHz · Presença',
    shortLabel: '3kHz',
    kind: 'filter',
    frequencyHz: 3000,
    filterType: 'peaking',
    min: -12,
    max: 12,
    step: 0.5,
    unit: 'dB',
    defaultValue: 0,
    accentColor: '#00E5FF',
  },
  {
    id: 'hz6k',
    label: '6 kHz · Agudos',
    shortLabel: '6kHz',
    kind: 'filter',
    frequencyHz: 6000,
    filterType: 'peaking',
    min: -12,
    max: 12,
    step: 0.5,
    unit: 'dB',
    defaultValue: 0,
    accentColor: '#3B82F6',
  },
  {
    id: 'hz12k',
    label: '12 kHz · Brilho',
    shortLabel: '12kHz',
    kind: 'filter',
    frequencyHz: 12000,
    filterType: 'highshelf',
    min: -12,
    max: 12,
    step: 0.5,
    unit: 'dB',
    defaultValue: 0,
    accentColor: '#8B5CF6',
  },
  {
    id: 'echo',
    label: 'Eco Espacial',
    shortLabel: 'ECO',
    kind: 'echo',
    min: 0,
    max: 100,
    step: 1,
    unit: '%',
    defaultValue: 0,
    accentColor: '#D946EF',
  },
  {
    id: 'gain',
    label: 'Ganho Master',
    shortLabel: 'GANHO',
    kind: 'gain',
    min: 0,
    max: 150,
    step: 1,
    unit: '%',
    defaultValue: 100,
    accentColor: '#FF4D8D',
  },
];

export type EqValuesMap = Record<string, number>;

export const MP3_EQ_PRESETS: Array<{ id: string; label: string; values: EqValuesMap }> = [
  {
    id: 'flat',
    label: 'FLAT',
    values: {
      hz60: 0,
      hz170: 0,
      hz310: 0,
      hz600: 0,
      hz1k: 0,
      hz3k: 0,
      hz6k: 0,
      hz12k: 0,
      echo: 0,
      gain: 100,
    },
  },
  {
    id: 'bass',
    label: 'GRAVES+',
    values: {
      hz60: 8.5,
      hz170: 6.5,
      hz310: 3.5,
      hz600: 0,
      hz1k: -1,
      hz3k: 1.5,
      hz6k: 2.5,
      hz12k: 3,
      echo: 8,
      gain: 105,
    },
  },
  {
    id: 'knight',
    label: 'K.I.T.T.',
    values: {
      hz60: 6,
      hz170: 4,
      hz310: 1.5,
      hz600: -1.5,
      hz1k: 2,
      hz3k: 4.5,
      hz6k: 5.5,
      hz12k: 6,
      echo: 22,
      gain: 112,
    },
  },
  {
    id: 'rock',
    label: 'ROCK',
    values: {
      hz60: 5,
      hz170: 3.5,
      hz310: -1.5,
      hz600: -2,
      hz1k: 1,
      hz3k: 4,
      hz6k: 6,
      hz12k: 5.5,
      echo: 10,
      gain: 108,
    },
  },
  {
    id: 'live',
    label: 'PALCO / ECO',
    values: {
      hz60: 4,
      hz170: 2.5,
      hz310: 0.5,
      hz600: 1,
      hz1k: 2.5,
      hz3k: 3.5,
      hz6k: 4.5,
      hz12k: 5,
      echo: 42,
      gain: 105,
    },
  },
];

export function getDefaultEqValues(): EqValuesMap {
  return { ...MP3_EQ_PRESETS[0].values };
}

function isMp3OrAudioFile(file: File): boolean {
  const name = file.name.toLowerCase();
  return (
    name.endsWith('.mp3') ||
    file.type === 'audio/mpeg' ||
    file.type === 'audio/mp3' ||
    file.type.startsWith('audio/')
  );
}

export function useUsbMp3Player(
  onStatusAnnouncement?: (text: string, tag: string) => void,
  authToken?: string,
  initialCanUploadMp3 = false
) {
  const [tracks, setTracks] = useState<PlayableMp3Track[]>([]);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isPlayerVisible, setIsPlayerVisible] = useState<boolean>(false);
  const [isEqualizerOpen, setIsEqualizerOpen] = useState<boolean>(false);
  const [isLibraryOpen, setIsLibraryOpen] = useState<boolean>(false);
  const [eqValues, setEqValues] = useState<EqValuesMap>(getDefaultEqValues);
  const [activePresetId, setActivePresetId] = useState<string>('flat');
  const [mp3Error, setMp3Error] = useState<string | null>(null);
  const [currentTimeSec, setCurrentTimeSec] = useState<number>(0);
  const [durationSec, setDurationSec] = useState<number>(0);

  // Per-user server MP3 library & folders
  const [canUploadMp3, setCanUploadMp3] = useState<boolean>(
    initialCanUploadMp3
  );
  const [cloudFolders, setCloudFolders] = useState<Mp3FolderRecord[]>([]);
  const [cloudTracks, setCloudTracks] = useState<Mp3TrackRecord[]>([]);
  const [selectedFolderFilter, setSelectedFolderFilter] =
    useState<string>('ALL');
  const [isUploadingMp3, setIsUploadingMp3] = useState<boolean>(false);
  const [isLoadingLibrary, setIsLoadingLibrary] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const playSeqRef = useRef<number>(0);

  // Web Audio DSP Graph Refs
  const audioCtxRef = useRef<AudioContext | null>(null);
  const mediaSourceRef = useRef<MediaElementAudioSourceNode | null>(null);
  const filterNodesRef = useRef<Map<string, BiquadFilterNode>>(new Map());
  const dryGainRef = useRef<GainNode | null>(null);
  const wetGainRef = useRef<GainNode | null>(null);
  const feedbackGainRef = useRef<GainNode | null>(null);
  const masterGainRef = useRef<GainNode | null>(null);
  const analyserNodeRef = useRef<AnalyserNode | null>(null);

  const tracksRef = useRef(tracks);
  tracksRef.current = tracks;
  const currentIndexRef = useRef(currentIndex);
  currentIndexRef.current = currentIndex;
  const isPlayingRef = useRef(isPlaying);
  isPlayingRef.current = isPlaying;
  const eqValuesRef = useRef(eqValues);
  eqValuesRef.current = eqValues;
  const authTokenRef = useRef(authToken);
  authTokenRef.current = authToken;
  const cloudTracksRef = useRef(cloudTracks);
  cloudTracksRef.current = cloudTracks;
  const canUploadMp3Ref = useRef(canUploadMp3);
  canUploadMp3Ref.current = canUploadMp3;
  const selectedFolderFilterRef = useRef(selectedFolderFilter);
  selectedFolderFilterRef.current = selectedFolderFilter;

  const revokeActiveUrl = useCallback(() => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
  }, []);

  const ensureAudioElement = useCallback((): HTMLAudioElement => {
    if (!audioRef.current) {
      const audio = new Audio();
      audio.preload = 'metadata';
      audioRef.current = audio;
    }
    return audioRef.current;
  }, []);

  const applyDspValues = useCallback((values: EqValuesMap) => {
    const ctx = audioCtxRef.current;
    if (!ctx) return;
    const now = ctx.currentTime;

    for (const ch of MP3_EQUALIZER_CHANNELS) {
      const val = values[ch.id] ?? ch.defaultValue;
      if (ch.kind === 'filter') {
        const node = filterNodesRef.current.get(ch.id);
        if (node) {
          node.gain.setTargetAtTime(val, now, 0.02);
        }
      } else if (ch.kind === 'echo') {
        const norm = Math.min(1, Math.max(0, val / 100));
        dryGainRef.current?.gain.setTargetAtTime(1 - norm * 0.14, now, 0.02);
        wetGainRef.current?.gain.setTargetAtTime(norm * 0.68, now, 0.02);
        feedbackGainRef.current?.gain.setTargetAtTime(norm * 0.48, now, 0.02);
      } else if (ch.kind === 'gain') {
        const gainLinear = Math.min(1.5, Math.max(0, val / 100));
        masterGainRef.current?.gain.setTargetAtTime(gainLinear, now, 0.02);
      }
    }
  }, []);

  const ensureAudioDspGraph = useCallback(() => {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;

    const audio = ensureAudioElement();

    if (!audioCtxRef.current) {
      try {
        const ctx = new AudioCtx();
        const source = ctx.createMediaElementSource(audio);

        // 8-band parametric equalizer chain
        let tail: AudioNode = source;
        for (const ch of MP3_EQUALIZER_CHANNELS) {
          if (ch.kind === 'filter' && ch.frequencyHz && ch.filterType) {
            const biquad = ctx.createBiquadFilter();
            biquad.type = ch.filterType;
            biquad.frequency.value = ch.frequencyHz;
            if (ch.filterType === 'peaking') {
              biquad.Q.value = 1.2;
            }
            tail.connect(biquad);
            tail = biquad;
            filterNodesRef.current.set(ch.id, biquad);
          }
        }

        // Echo DSP loop + Master Gain + Live FFT Analyser
        const dryGain = ctx.createGain();
        const delay = ctx.createDelay(1.0);
        const lowpass = ctx.createBiquadFilter();
        const feedback = ctx.createGain();
        const wetGain = ctx.createGain();
        const masterGain = ctx.createGain();
        const analyser = ctx.createAnalyser();

        delay.delayTime.value = 0.24;
        lowpass.type = 'lowpass';
        lowpass.frequency.value = 3400;
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.78;

        // Dry path
        tail.connect(dryGain);
        dryGain.connect(masterGain);

        // Wet echo loop
        tail.connect(delay);
        delay.connect(lowpass);
        lowpass.connect(feedback);
        feedback.connect(delay);
        lowpass.connect(wetGain);
        wetGain.connect(masterGain);

        masterGain.connect(analyser);
        analyser.connect(ctx.destination);

        audioCtxRef.current = ctx;
        mediaSourceRef.current = source;
        dryGainRef.current = dryGain;
        wetGainRef.current = wetGain;
        feedbackGainRef.current = feedback;
        masterGainRef.current = masterGain;
        analyserNodeRef.current = analyser;

        applyDspValues(eqValuesRef.current);
      } catch {
        return null;
      }
    }

    if (audioCtxRef.current?.state === 'suspended') {
      audioCtxRef.current.resume().catch(() => {});
    }

    return analyserNodeRef.current;
  }, [applyDspValues, ensureAudioElement]);

  const setEqChannelValue = useCallback(
    (channelId: string, rawValue: number) => {
      const def = MP3_EQUALIZER_CHANNELS.find((c) => c.id === channelId);
      if (!def) return;
      const clamped = Math.min(def.max, Math.max(def.min, rawValue));
      const rounded = Math.round(clamped / def.step) * def.step;

      setActivePresetId('custom');
      setEqValues((prev) => {
        const next = { ...prev, [channelId]: rounded };
        applyDspValues(next);
        return next;
      });
    },
    [applyDspValues]
  );

  const applyEqPreset = useCallback(
    (presetId: string) => {
      const preset = MP3_EQ_PRESETS.find((p) => p.id === presetId);
      if (!preset) return;
      const next = { ...preset.values };
      setActivePresetId(preset.id);
      setEqValues(next);
      applyDspValues(next);
    },
    [applyDspValues]
  );

  const toggleEqualizer = useCallback(() => {
    setIsEqualizerOpen((prev) => !prev);
  }, []);

  const closeEqualizer = useCallback(() => {
    setIsEqualizerOpen(false);
  }, []);

  const refreshCloudLibrary = useCallback(async () => {
    const token = authTokenRef.current;
    if (!token) return;
    setIsLoadingLibrary(true);
    try {
      const resp = await fetch('/api/mp3/library', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!resp.ok) return;
      const data = (await resp.json()) as {
        canUploadMp3?: boolean;
        folders?: Mp3FolderRecord[];
        tracks?: Mp3TrackRecord[];
      };
      if (typeof data.canUploadMp3 === 'boolean') {
        setCanUploadMp3(data.canUploadMp3);
      }
      setCloudFolders(data.folders ?? []);
      setCloudTracks(data.tracks ?? []);
    } catch {
      // ignore transient network error
    } finally {
      setIsLoadingLibrary(false);
    }
  }, []);

  useEffect(() => {
    setCanUploadMp3(initialCanUploadMp3);
  }, [initialCanUploadMp3]);

  useEffect(() => {
    if (!authToken) {
      setCloudFolders([]);
      setCloudTracks([]);
      return;
    }
    refreshCloudLibrary();
  }, [authToken, refreshCloudLibrary]);

  const playTrackAt = useCallback(
    async (index: number, listOverride?: PlayableMp3Track[]) => {
      const list = listOverride ?? tracksRef.current;
      if (list.length === 0) return;
      const safeIndex = ((index % list.length) + list.length) % list.length;
      const item = list[safeIndex];
      const seq = ++playSeqRef.current;

      const audio = ensureAudioElement();
      ensureAudioDspGraph();
      audio.pause();
      revokeActiveUrl();

      setCurrentIndex(safeIndex);
      setCurrentTimeSec(0);
      setDurationSec(0);
      setMp3Error(null);
      setIsPlayerVisible(true);

      let url: string;
      if (item.source === 'usb') {
        url = URL.createObjectURL(item.file);
      } else {
        const token = authTokenRef.current;
        if (!token) {
          setMp3Error('Sessão expirada para reproduzir este arquivo MP3.');
          return;
        }
        try {
          const resp = await fetch(
            `/api/mp3/tracks/${encodeURIComponent(item.id)}/file`,
            {
              headers: { Authorization: `Bearer ${token}` },
            }
          );
          if (seq !== playSeqRef.current) return;
          if (!resp.ok) {
            setMp3Error('Não foi possível carregar o arquivo MP3 do servidor.');
            setIsPlaying(false);
            return;
          }
          const blob = await resp.blob();
          if (seq !== playSeqRef.current) return;
          url = URL.createObjectURL(blob);
        } catch {
          if (seq === playSeqRef.current) {
            setMp3Error('Erro de conexão ao carregar música MP3.');
            setIsPlaying(false);
          }
          return;
        }
      }

      if (seq !== playSeqRef.current) {
        URL.revokeObjectURL(url);
        return;
      }

      objectUrlRef.current = url;
      audio.src = url;
      audio.currentTime = 0;

      try {
        await audio.play();
        if (seq === playSeqRef.current) {
          setIsPlaying(true);
        }
      } catch {
        if (seq === playSeqRef.current) {
          setIsPlaying(false);
          setMp3Error(
            'Toque no botão Play para iniciar a reprodução da faixa MP3.'
          );
        }
      }
    },
    [ensureAudioDspGraph, ensureAudioElement, revokeActiveUrl]
  );

  // Wire audio element events
  useEffect(() => {
    const audio = ensureAudioElement();

    const handleEnded = () => {
      const list = tracksRef.current;
      if (list.length === 0) {
        setIsPlaying(false);
        return;
      }
      const nextIdx = (currentIndexRef.current + 1) % list.length;
      playTrackAt(nextIdx);
    };

    const handleTimeUpdate = () => {
      setCurrentTimeSec(Math.floor(audio.currentTime || 0));
    };

    const handleLoadedMetadata = () => {
      setDurationSec(
        Number.isFinite(audio.duration) ? Math.floor(audio.duration) : 0
      );
    };

    const handlePlay = () => setIsPlaying(true);
    const handlePause = () => setIsPlaying(false);
    const handleError = () => {
      setIsPlaying(false);
      setMp3Error('Não foi possível reproduzir este arquivo MP3.');
    };

    audio.addEventListener('ended', handleEnded);
    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('loadedmetadata', handleLoadedMetadata);
    audio.addEventListener('play', handlePlay);
    audio.addEventListener('pause', handlePause);
    audio.addEventListener('error', handleError);

    return () => {
      audio.removeEventListener('ended', handleEnded);
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata);
      audio.removeEventListener('play', handlePlay);
      audio.removeEventListener('pause', handlePause);
      audio.removeEventListener('error', handleError);
    };
  }, [ensureAudioElement, playTrackAt]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.src = '';
      }
      revokeActiveUrl();
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        audioCtxRef.current.close().catch(() => {});
      }
    };
  }, [revokeActiveUrl]);

  const openFilePicker = useCallback(() => {
    setIsPlayerVisible(true);
    setMp3Error(null);
    fileInputRef.current?.click();
  }, []);

  const openFolderPicker = useCallback(() => {
    setIsPlayerVisible(true);
    setMp3Error(null);
    folderInputRef.current?.click();
  }, []);

  const handleFilesSelected = useCallback(
    (fileList: FileList | null) => {
      if (!fileList || fileList.length === 0) return;

      const allAudio = Array.from(fileList).filter(isMp3OrAudioFile);
      const mp3Only = allAudio.filter(
        (f) =>
          f.name.toLowerCase().endsWith('.mp3') ||
          f.type === 'audio/mpeg' ||
          f.type === 'audio/mp3'
      );
      const chosen = (mp3Only.length > 0 ? mp3Only : allAudio).sort((a, b) =>
        a.name.localeCompare(b.name, 'pt-BR', { numeric: true })
      );

      if (chosen.length === 0) {
        setMp3Error('Nenhum arquivo MP3 encontrado no Pen Drive selecionado.');
        setIsPlayerVisible(true);
        return;
      }

      const queue: PlayableMp3Track[] = chosen.map((file, idx) => ({
        id: `usb_${idx}_${file.name}`,
        name: file.name,
        source: 'usb',
        file,
      }));

      setTracks(queue);
      setMp3Error(null);
      playTrackAt(0, queue);
      onStatusAnnouncement?.(
        `${chosen.length} ${chosen.length === 1 ? 'música MP3 carregada' : 'músicas MP3 carregadas'} do Pen Drive. Tocando agora: ${chosen[0].name}.`,
        'PEN DRIVE MP3'
      );
    },
    [onStatusAnnouncement, playTrackAt]
  );

  const openCloudUploadPicker = useCallback(() => {
    setIsPlayerVisible(true);
    setIsLibraryOpen(true);
    setMp3Error(null);
    uploadInputRef.current?.click();
  }, []);

  const createCloudFolder = useCallback(
    async (name: string): Promise<boolean> => {
      const token = authTokenRef.current;
      const cleanName = name.trim();
      if (!token || !cleanName) return false;
      setMp3Error(null);
      try {
        const resp = await fetch('/api/mp3/folders', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ name: cleanName }),
        });
        const data = (await resp.json()) as {
          folder?: Mp3FolderRecord;
          error?: string;
        };
        if (!resp.ok || !data.folder) {
          setMp3Error(data.error || 'Não foi possível criar a pasta.');
          return false;
        }
        setCloudFolders((prev) =>
          [...prev, data.folder!].sort((a, b) =>
            a.name.localeCompare(b.name, 'pt-BR')
          )
        );
        setSelectedFolderFilter(data.folder.id);
        return true;
      } catch {
        setMp3Error('Erro de conexão ao criar pasta.');
        return false;
      }
    },
    []
  );

  const deleteCloudFolder = useCallback(async (folderId: string) => {
    const token = authTokenRef.current;
    if (!token) return;
    try {
      const resp = await fetch(
        `/api/mp3/folders/${encodeURIComponent(folderId)}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      if (!resp.ok) return;
      setCloudFolders((prev) => prev.filter((f) => f.id !== folderId));
      setCloudTracks((prev) =>
        prev.map((t) =>
          t.folderId === folderId ? { ...t, folderId: null } : t
        )
      );
      if (selectedFolderFilterRef.current === folderId) {
        setSelectedFolderFilter('ALL');
      }
    } catch {
      // ignore
    }
  }, []);

  const uploadCloudMp3Files = useCallback(
    async (fileList: FileList | null) => {
      const token = authTokenRef.current;
      if (!token || !fileList || fileList.length === 0) return;
      const files = Array.from(fileList).filter(
        (f) =>
          f.name.toLowerCase().endsWith('.mp3') ||
          f.type === 'audio/mpeg' ||
          f.type === 'audio/mp3'
      );
      if (files.length === 0) {
        setMp3Error('Selecione apenas arquivos no formato .MP3 para enviar.');
        return;
      }

      const activeFilter = selectedFolderFilterRef.current;
      const targetFolderId =
        activeFilter !== 'ALL' && activeFilter !== 'UNCATEGORIZED'
          ? activeFilter
          : null;

      setIsUploadingMp3(true);
      setMp3Error(null);
      const uploaded: Mp3TrackRecord[] = [];

      try {
        for (const file of files) {
          const title = file.name.replace(/\.mp3$/i, '').trim() || file.name;
          const headers: Record<string, string> = {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'audio/mpeg',
            'x-mp3-filename': encodeURIComponent(file.name),
            'x-mp3-title': encodeURIComponent(title),
          };
          if (targetFolderId) {
            headers['x-folder-id'] = encodeURIComponent(targetFolderId);
          }
          const resp = await fetch('/api/mp3/tracks', {
            method: 'POST',
            headers,
            body: file,
          });
          const data = (await resp.json()) as {
            track?: Mp3TrackRecord;
            error?: string;
          };
          if (!resp.ok || !data.track) {
            setMp3Error(data.error || `Falha ao enviar ${file.name}.`);
            break;
          }
          uploaded.push(data.track);
        }

        if (uploaded.length > 0) {
          setCloudTracks((prev) => [...uploaded.reverse(), ...prev]);
          onStatusAnnouncement?.(
            `${uploaded.length} ${uploaded.length === 1 ? 'música MP3 enviada' : 'músicas MP3 enviadas'} para sua biblioteca.`,
            'UPLOAD MP3'
          );
        }
      } catch {
        setMp3Error('Erro de conexão durante o upload de MP3.');
      } finally {
        setIsUploadingMp3(false);
      }
    },
    [onStatusAnnouncement]
  );

  const moveCloudTrackToFolder = useCallback(
    async (trackId: string, folderId: string | null) => {
      const token = authTokenRef.current;
      if (!token) return;
      try {
        const resp = await fetch(
          `/api/mp3/tracks/${encodeURIComponent(trackId)}`,
          {
            method: 'PATCH',
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ folderId }),
          }
        );
        const data = (await resp.json()) as { track?: Mp3TrackRecord };
        if (!resp.ok || !data.track) return;
        setCloudTracks((prev) =>
          prev.map((t) => (t.id === trackId ? data.track! : t))
        );
      } catch {
        // ignore
      }
    },
    []
  );

  const deleteCloudTrack = useCallback(async (trackId: string) => {
    const token = authTokenRef.current;
    if (!token) return;
    try {
      const resp = await fetch(
        `/api/mp3/tracks/${encodeURIComponent(trackId)}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      if (!resp.ok) return;
      setCloudTracks((prev) => prev.filter((t) => t.id !== trackId));
      setTracks((prev) => {
        const filtered = prev.filter(
          (item) => !(item.source === 'cloud' && item.id === trackId)
        );
        if (filtered.length === 0 && prev.some((i) => i.id === trackId)) {
          audioRef.current?.pause();
          setIsPlaying(false);
        }
        return filtered;
      });
    } catch {
      // ignore
    }
  }, []);

  const playCloudTracks = useCallback(
    (list: Mp3TrackRecord[], startIndex = 0) => {
      if (list.length === 0) return;
      const queue: PlayableMp3Track[] = list.map((t) => ({
        id: t.id,
        name: t.title,
        source: 'cloud',
        folderId: t.folderId,
      }));
      setTracks(queue);
      setMp3Error(null);
      playTrackAt(startIndex, queue);
    },
    [playTrackAt]
  );

  const toggleLibrary = useCallback(() => {
    setIsLibraryOpen((prev) => !prev);
  }, []);

  const togglePlayPause = useCallback(async () => {
    const list = tracksRef.current;
    if (list.length === 0) {
      if (cloudTracksRef.current.length > 0) {
        playCloudTracks(cloudTracksRef.current, 0);
        return;
      }
      openFilePicker();
      return;
    }

    const audio = ensureAudioElement();
    ensureAudioDspGraph();
    if (isPlayingRef.current) {
      audio.pause();
      setIsPlaying(false);
    } else if (audio.src) {
      try {
        await audio.play();
        setIsPlaying(true);
        setMp3Error(null);
      } catch {
        setMp3Error('Toque em Play para retomar a faixa MP3.');
      }
    } else {
      playTrackAt(currentIndexRef.current);
    }
  }, [
    ensureAudioDspGraph,
    ensureAudioElement,
    openFilePicker,
    playCloudTracks,
    playTrackAt,
  ]);

  const handleTocarMp3Press = useCallback(() => {
    setIsPlayerVisible(true);
    if (tracksRef.current.length > 0) {
      togglePlayPause();
      return;
    }
    if (cloudTracksRef.current.length > 0) {
      setIsLibraryOpen(true);
      playCloudTracks(cloudTracksRef.current, 0);
      return;
    }
    if (canUploadMp3Ref.current) {
      setIsLibraryOpen(true);
      return;
    }
    openFilePicker();
  }, [openFilePicker, playCloudTracks, togglePlayPause]);

  const nextTrack = useCallback(() => {
    if (tracksRef.current.length === 0) return;
    playTrackAt(currentIndexRef.current + 1);
  }, [playTrackAt]);

  const prevTrack = useCallback(() => {
    if (tracksRef.current.length === 0) return;
    playTrackAt(currentIndexRef.current - 1);
  }, [playTrackAt]);

  const pausePlayback = useCallback(() => {
    audioRef.current?.pause();
    setIsPlaying(false);
  }, []);

  const closePlayer = useCallback(() => {
    audioRef.current?.pause();
    setIsPlaying(false);
    setIsPlayerVisible(false);
    setIsEqualizerOpen(false);
  }, []);

  const currentTrack =
    tracks.length > 0 ? tracks[currentIndex] ?? tracks[0] : null;

  return {
    tracks,
    currentIndex,
    currentTrack,
    isPlaying,
    isPlayerVisible,
    isEqualizerOpen,
    isLibraryOpen,
    canUploadMp3,
    cloudFolders,
    cloudTracks,
    selectedFolderFilter,
    isUploadingMp3,
    isLoadingLibrary,
    eqValues,
    activePresetId,
    analyserNodeRef,
    mp3Error,
    currentTimeSec,
    durationSec,
    fileInputRef,
    folderInputRef,
    uploadInputRef,
    openFilePicker,
    openFolderPicker,
    openCloudUploadPicker,
    handleFilesSelected,
    uploadCloudMp3Files,
    createCloudFolder,
    deleteCloudFolder,
    moveCloudTrackToFolder,
    deleteCloudTrack,
    playCloudTracks,
    setSelectedFolderFilter,
    toggleLibrary,
    refreshCloudLibrary,
    handleTocarMp3Press,
    togglePlayPause,
    toggleEqualizer,
    closeEqualizer,
    setEqChannelValue,
    applyEqPreset,
    nextTrack,
    prevTrack,
    playTrackAt,
    pausePlayback,
    closePlayer,
    setIsPlayerVisible,
  };
}
