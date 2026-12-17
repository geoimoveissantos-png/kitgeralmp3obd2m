import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw, SlidersHorizontal, X } from 'lucide-react';
import {
  EqBandDefinition,
  EqValuesMap,
  MP3_EQ_PRESETS,
  MP3_EQUALIZER_CHANNELS,
} from '../hooks/useUsbMp3Player';

interface KittMp3EqualizerProps {
  isOpen: boolean;
  isPlaying: boolean;
  eqValues: EqValuesMap;
  activePresetId: string;
  analyserNodeRef: React.RefObject<AnalyserNode | null>;
  onChangeChannel: (channelId: string, value: number) => void;
  onApplyPreset: (presetId: string) => void;
  onClose: () => void;
}

const SPECTRUM_COLS = 24;
const SPECTRUM_ROWS = 13;

function getColumnSpectrumColor(colIndex: number): string {
  const hue = Math.round((colIndex / (SPECTRUM_COLS - 1)) * 320);
  return `hsl(${hue}, 94%, 56%)`;
}

function getColumnSpectrumGlow(colIndex: number): string {
  const hue = Math.round((colIndex / (SPECTRUM_COLS - 1)) * 320);
  return `hsla(${hue}, 96%, 58%, 0.72)`;
}

function normalizeChannelValue(ch: EqBandDefinition, value: number): number {
  return Math.min(1, Math.max(0, (value - ch.min) / (ch.max - ch.min)));
}

function formatChannelValue(ch: EqBandDefinition, value: number): string {
  if (ch.kind === 'filter') {
    const sign = value > 0 ? '+' : '';
    const num = Number.isInteger(value) ? String(value) : value.toFixed(1);
    return `${sign}${num}dB`;
  }
  return `${Math.round(value)}${ch.unit}`;
}

export const KittMp3Equalizer: React.FC<KittMp3EqualizerProps> = ({
  isOpen,
  isPlaying,
  eqValues,
  activePresetId,
  analyserNodeRef,
  onChangeChannel,
  onApplyPreset,
  onClose,
}) => {
  const [spectrumLevels, setSpectrumLevels] = useState<number[]>(() =>
    new Array(SPECTRUM_COLS).fill(0.12)
  );
  const [channelVuLevels, setChannelVuLevels] = useState<number[]>(() =>
    new Array(MP3_EQUALIZER_CHANNELS.length).fill(0.15)
  );

  const eqValuesRef = useRef(eqValues);
  eqValuesRef.current = eqValues;
  const isPlayingRef = useRef(isPlaying);
  isPlayingRef.current = isPlaying;
  const freqBufferRef = useRef<Uint8Array<ArrayBuffer> | null>(null);

  // Live FFT + slider-shaped spectrum & VU needle loop
  useEffect(() => {
    if (!isOpen) return;

    let rafId = 0;
    let lastUiUpdate = 0;

    const tick = (now: number) => {
      rafId = window.requestAnimationFrame(tick);
      if (now - lastUiUpdate < 45) return;
      lastUiUpdate = now;

      const values = eqValuesRef.current;
      const playing = isPlayingRef.current;
      const analyser = analyserNodeRef.current;

      let fftData: Uint8Array<ArrayBuffer> | null = null;
      if (analyser && playing) {
        if (
          !freqBufferRef.current ||
          freqBufferRef.current.length !== analyser.frequencyBinCount
        ) {
          freqBufferRef.current = new Uint8Array(
            new ArrayBuffer(analyser.frequencyBinCount)
          );
        }
        analyser.getByteFrequencyData(freqBufferRef.current);
        fftData = freqBufferRef.current;
      }

      const echoNorm = Math.min(1, Math.max(0, (values.echo ?? 0) / 100));
      const gainNorm = Math.min(1.5, Math.max(0, (values.gain ?? 100) / 100));

      // Compute 10 channel normalized slider values
      const sliderNorms = MP3_EQUALIZER_CHANNELS.map((ch) =>
        normalizeChannelValue(ch, values[ch.id] ?? ch.defaultValue)
      );

      // Build 24 spectrum columns mapped across the 8 frequency bands + echo/gain shimmer
      const nextSpectrum: number[] = [];
      for (let col = 0; col < SPECTRUM_COLS; col++) {
        const bandFloat = (col / (SPECTRUM_COLS - 1)) * 7;
        const b0 = Math.floor(bandFloat);
        const b1 = Math.min(7, b0 + 1);
        const frac = bandFloat - b0;
        const sliderShape = sliderNorms[b0] * (1 - frac) + sliderNorms[b1] * frac;

        if (fftData && playing) {
          // Logarithmic-like mapping of FFT bins so bass/mid/treble all look balanced and lively
          const binStart = Math.floor(
            Math.pow(col / SPECTRUM_COLS, 1.45) * (fftData.length * 0.72)
          );
          const binEnd = Math.max(
            binStart + 1,
            Math.floor(
              Math.pow((col + 1) / SPECTRUM_COLS, 1.45) * (fftData.length * 0.72)
            )
          );
          let sum = 0;
          for (let b = binStart; b < binEnd && b < fftData.length; b++) {
            sum += fftData[b];
          }
          const avg = sum / Math.max(1, binEnd - binStart) / 255;
          const shaped =
            avg * (0.55 + sliderShape * 0.55) * (0.55 + gainNorm * 0.45) +
            echoNorm * 0.1 * Math.sin(now * 0.008 + col * 0.5);
          nextSpectrum.push(Math.min(1, Math.max(0.06, shaped)));
        } else {
          // Idle/preview curve driven directly by current bass/treble/echo/gain sliders
          const previewBase =
            (0.14 + sliderShape * 0.52) * Math.max(0.25, gainNorm * 0.85) +
            echoNorm * 0.08 * (0.5 + 0.5 * Math.sin(now * 0.004 + col * 0.6));
          nextSpectrum.push(Math.min(0.92, Math.max(0.05, previewBase)));
        }
      }

      // Build 10 VU meter needle values (one per slider channel)
      const nextVu = MP3_EQUALIZER_CHANNELS.map((ch, idx) => {
        const sNorm = sliderNorms[idx];
        if (ch.kind === 'echo') {
          const audioAvg =
            nextSpectrum.reduce((a, b) => a + b, 0) / nextSpectrum.length;
          return playing
            ? Math.min(1, sNorm * 0.65 + audioAvg * 0.45 * sNorm)
            : sNorm * 0.78;
        }
        if (ch.kind === 'gain') {
          const peak = Math.max(...nextSpectrum);
          return playing ? Math.min(1, peak * (0.4 + gainNorm * 0.45)) : sNorm * 0.82;
        }
        const colIdx = Math.min(
          SPECTRUM_COLS - 1,
          Math.round((idx / 7) * (SPECTRUM_COLS - 1))
        );
        return playing
          ? Math.min(1, nextSpectrum[colIdx] * 0.72 + sNorm * 0.34)
          : sNorm * 0.75;
      });

      setSpectrumLevels(nextSpectrum);
      setChannelVuLevels(nextVu);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [analyserNodeRef, isOpen]);

  const curvePath = useMemo(() => {
    const pts = MP3_EQUALIZER_CHANNELS.map((ch, idx) => {
      const x = 5 + idx * 10; // 5..95 in 0..100 viewBox
      const norm = normalizeChannelValue(ch, eqValues[ch.id] ?? ch.defaultValue);
      const y = 88 - norm * 76; // 12..88 in 0..100 viewBox
      return { x, y };
    });
    if (pts.length === 0) return '';
    let d = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      const cx = (p0.x + p1.x) / 2;
      d += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
    }
    return d;
  }, [eqValues]);

  if (!isOpen) return null;

  return (
    <section
      aria-label="Equalizador de Som MP3"
      className="w-full rounded-[16px] bg-[#0C1017] border border-[#00E5FF]/55 overflow-hidden flex flex-col"
    >
      {/* Header & Presets */}
      <div className="px-3 py-2.5 border-b border-[#283244] flex flex-wrap items-center justify-between gap-2 bg-[#090C12]">
        <div className="flex items-center gap-2 min-w-0">
          <SlidersHorizontal size={16} className="text-[#00E5FF] shrink-0" />
          <span className="font-orbitron font-bold text-[11px] text-[#F2F6FF] whitespace-nowrap">
            EQUALIZADOR MP3
          </span>
          <span className="font-mono-tech text-[10px] text-[#69768E] hidden sm:inline">
            GRAVES · AGUDOS · ECO · GANHO
          </span>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {MP3_EQ_PRESETS.map((preset) => {
            const active = activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onApplyPreset(preset.id)}
                className="min-h-[30px] px-2.5 rounded-lg border font-orbitron font-bold text-[9.5px] cursor-pointer transition-colors whitespace-nowrap"
                style={{
                  backgroundColor: active ? '#00E5FF' : '#131923',
                  borderColor: active ? '#00E5FF' : '#283244',
                  color: active ? '#06080C' : '#A7B3C7',
                }}
              >
                {preset.label}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => onApplyPreset('flat')}
            title="Zerar equalizador"
            aria-label="Zerar equalizador"
            className="w-8 h-8 rounded-lg bg-[#131923] border border-[#283244] hover:border-[#E6FF2B] flex items-center justify-center text-[#E6FF2B] cursor-pointer"
          >
            <RotateCcw size={13} />
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar equalizador"
            className="w-8 h-8 rounded-lg bg-[#131923] border border-[#283244] hover:border-[#FF1E27] flex items-center justify-center text-[#A7B3C7] hover:text-[#F2F6FF] cursor-pointer"
          >
            <X size={14} />
          </button>
        </div>
      </div>

      {/* Top Display: Multi-Color Segmented Spectrum Analyzer (inspired by reference top) */}
      <div className="p-3 bg-[#04060A] border-b border-[#283244]">
        <div
          className="w-full h-[112px] sm:h-[132px] rounded-xl bg-[#030408] border border-[#1E2634] px-2 py-2 flex items-end gap-[3px] relative overflow-hidden"
          aria-hidden="true"
        >
          {spectrumLevels.map((lvl, colIdx) => {
            const litCount = Math.max(1, Math.round(lvl * SPECTRUM_ROWS));
            const color = getColumnSpectrumColor(colIdx);
            const glow = getColumnSpectrumGlow(colIdx);

            return (
              <div
                key={colIdx}
                className="flex-1 h-full flex flex-col-reverse justify-between gap-[2px]"
              >
                {Array.from({ length: SPECTRUM_ROWS }).map((_, rowIdx) => {
                  const isLit = rowIdx < litCount;
                  return (
                    <div
                      key={rowIdx}
                      className="w-full flex-1 rounded-[2px] transition-opacity duration-75"
                      style={{
                        backgroundColor: isLit ? color : 'rgba(255,255,255,0.04)',
                        opacity: isLit ? (rowIdx === litCount - 1 ? 1 : 0.88) : 0.35,
                        boxShadow: isLit ? `0 0 8px ${glow}` : 'none',
                      }}
                    />
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom Deck: 10 Tactile Vertical Sliders + Spline Curve + Analog VU Meters + Active Colored Lights */}
      <div className="p-3 bg-gradient-to-b from-[#171D28] via-[#11161F] to-[#0B0F16] overflow-x-auto">
        <div className="min-w-[560px] relative">
          {/* Connecting EQ Curve behind faders */}
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-x-0 top-[24px] h-[128px] w-full opacity-55"
            aria-hidden="true"
          >
            <path
              d={curvePath}
              fill="none"
              stroke="rgba(255, 255, 255, 0.35)"
              strokeWidth="1.4"
            />
          </svg>

          <div className="grid grid-cols-10 gap-1.5 relative z-10">
            {MP3_EQUALIZER_CHANNELS.map((ch, idx) => {
              const value = eqValues[ch.id] ?? ch.defaultValue;
              const norm = normalizeChannelValue(ch, value);
              const vuLevel = channelVuLevels[idx] ?? norm;
              const needleDeg = -40 + vuLevel * 80;
              const ledIntensity = isPlaying
                ? Math.min(1, 0.32 + vuLevel * 0.68)
                : Math.min(1, 0.22 + norm * 0.78);

              return (
                <ChannelStrip
                  key={ch.id}
                  channel={ch}
                  value={value}
                  norm={norm}
                  needleDeg={needleDeg}
                  ledIntensity={ledIntensity}
                  onChange={(nextVal) => onChangeChannel(ch.id, nextVal)}
                />
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};

interface ChannelStripProps {
  channel: EqBandDefinition;
  value: number;
  norm: number;
  needleDeg: number;
  ledIntensity: number;
  onChange: (val: number) => void;
}

const ChannelStrip: React.FC<ChannelStripProps> = ({
  channel,
  value,
  norm,
  needleDeg,
  ledIntensity,
  onChange,
}) => {
  const trackRef = useRef<HTMLDivElement | null>(null);

  const updateFromClientY = useCallback(
    (clientY: number) => {
      const track = trackRef.current;
      if (!track) return;
      const rect = track.getBoundingClientRect();
      if (rect.height <= 0) return;
      const ratio = 1 - (clientY - rect.top) / rect.height;
      const clampedRatio = Math.min(1, Math.max(0, ratio));
      const rawVal = channel.min + clampedRatio * (channel.max - channel.min);
      onChange(rawVal);
    },
    [channel.max, channel.min, onChange]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    updateFromClientY(e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    updateFromClientY(e.clientY);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const bigStep = channel.step * 4;
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
      e.preventDefault();
      onChange(value + channel.step);
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
      e.preventDefault();
      onChange(value - channel.step);
    } else if (e.key === 'PageUp') {
      e.preventDefault();
      onChange(value + bigStep);
    } else if (e.key === 'PageDown') {
      e.preventDefault();
      onChange(value - bigStep);
    } else if (e.key === 'Home') {
      e.preventDefault();
      onChange(channel.defaultValue);
    }
  };

  return (
    <div className="flex flex-col items-center gap-1.5 select-none">
      {/* Live Numeric Readout */}
      <span
        className="font-mono-tech text-[9.5px] tabular-nums whitespace-nowrap"
        style={{ color: channel.accentColor }}
      >
        {formatChannelValue(channel, value)}
      </span>

      {/* Interactive Vertical Fader */}
      <div
        ref={trackRef}
        role="slider"
        tabIndex={0}
        aria-label={channel.label}
        aria-valuemin={channel.min}
        aria-valuemax={channel.max}
        aria-valuenow={value}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onDoubleClick={() => onChange(channel.defaultValue)}
        onKeyDown={handleKeyDown}
        className="relative w-10 h-[128px] flex items-center justify-center cursor-ns-resize touch-none focus-visible:outline-2 focus-visible:outline-[#00E5FF] rounded-md"
      >
        {/* Tick marks */}
        <div className="absolute inset-y-2 left-1 flex flex-col justify-between pointer-events-none">
          {[0, 1, 2, 3, 4].map((t) => (
            <span key={t} className="w-1.5 h-[1px] bg-[#475569]" />
          ))}
        </div>
        <div className="absolute inset-y-2 right-1 flex flex-col justify-between pointer-events-none">
          {[0, 1, 2, 3, 4].map((t) => (
            <span key={t} className="w-1.5 h-[1px] bg-[#475569]" />
          ))}
        </div>

        {/* Recessed Track Slot */}
        <div className="relative w-2 h-full rounded-full bg-[#06080C] border border-[#2D384B] overflow-hidden shadow-inner">
          <div
            className="absolute bottom-0 inset-x-0 rounded-full transition-[height] duration-75"
            style={{
              height: `${Math.round(norm * 100)}%`,
              backgroundColor: channel.accentColor,
              boxShadow: `0 0 8px ${channel.accentColor}`,
            }}
          />
        </div>

        {/* Metallic Tactile Slider Cap (matching reference fader caps) */}
        <div
          className="pointer-events-none absolute left-1/2 -translate-x-1/2 w-7 h-5 rounded-[4px] border border-[#475569] shadow-md flex items-center justify-center"
          style={{
            bottom: `calc(${Math.round(norm * 100)}% - ${Math.round(norm * 20)}px)`,
            background:
              'linear-gradient(180deg, #F3E5C8 0%, #D9C39C 48%, #B59D74 100%)',
          }}
        >
          <span className="w-5 h-[2px] bg-[#2D323B] rounded-full" />
        </div>
      </div>

      {/* Band Frequency / Variable Label */}
      <span className="font-orbitron font-bold text-[9px] text-[#CBD5E1] whitespace-nowrap">
        {channel.shortLabel}
      </span>

      {/* Warm Backlit Analog VU Meter (matching reference bottom dials) */}
      <div
        className="w-11 h-7 rounded-[4px] border border-[#64748B] relative overflow-hidden shadow-inner"
        style={{
          background:
            'radial-gradient(circle at 50% 85%, #FFF2D1 0%, #F7D79C 70%, #DFB56E 100%)',
        }}
        aria-hidden="true"
      >
        <svg viewBox="0 0 44 28" className="w-full h-full">
          {/* Dial arc */}
          <path
            d="M 7 22 A 16 16 0 0 1 37 22"
            fill="none"
            stroke="#475569"
            strokeWidth="1"
          />
          <path
            d="M 29 10 A 16 16 0 0 1 37 22"
            fill="none"
            stroke="#DC2626"
            strokeWidth="1.4"
          />
          {/* Needle */}
          <g transform={`translate(22, 24) rotate(${needleDeg})`}>
            <line
              x1="0"
              y1="0"
              x2="0"
              y2="-17"
              stroke="#1E293B"
              strokeWidth="1.3"
              strokeLinecap="round"
            />
          </g>
          <circle cx="22" cy="24" r="2.2" fill="#334155" />
        </svg>
      </div>

      {/* Active Colored LED Indicator Light */}
      <div
        className="w-3.5 h-3.5 rounded-full border border-[#1E293B] transition-all duration-75"
        style={{
          backgroundColor: channel.accentColor,
          opacity: ledIntensity,
          boxShadow: `0 0 ${Math.round(6 + ledIntensity * 10)}px ${channel.accentColor}`,
        }}
        title={`${channel.label}: ${formatChannelValue(channel, value)}`}
      />
    </div>
  );
};
