import React, { useEffect, useRef, useState } from 'react';
import { CruiseMode } from '../models/kittModels';

const SCANNER_CELL_COUNT = 8;

interface KittTopScannerBarProps {
  cruiseMode: CruiseMode;
  isScannerActive: boolean;
  isSurveillanceLock: boolean;
  isTurboActive: boolean;
  isSpeaking: boolean;
  isListening: boolean;
  onToggleScanner: () => void;
}

export const KittTopScannerBar: React.FC<KittTopScannerBarProps> = ({
  cruiseMode,
  isScannerActive,
  isSurveillanceLock,
  isTurboActive,
  isSpeaking,
  isListening,
  onToggleScanner,
}) => {
  const [sweepState, setSweepState] = useState({
    normalizedPos: 0,
    movingRight: true,
    cellIndex: 1,
  });

  const configRef = useRef({
    cruiseMode,
    isScannerActive,
    isSurveillanceLock,
    isTurboActive,
    isSpeaking,
    isListening,
  });
  configRef.current = {
    cruiseMode,
    isScannerActive,
    isSurveillanceLock,
    isTurboActive,
    isSpeaking,
    isListening,
  };

  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let cycle = 0; // 0..2

    const tick = (now: number) => {
      const dt = Math.min(100, now - lastTime);
      lastTime = now;

      const c = configRef.current;
      const halfCycleMs = c.isTurboActive
        ? 440
        : c.cruiseMode === CruiseMode.PURSUIT
          ? 560
          : c.isSurveillanceLock || c.isSpeaking
            ? 760
            : c.cruiseMode === CruiseMode.AUTO_CRUISE
              ? 920
              : 1120;

      cycle = (cycle + dt / halfCycleMs) % 2;
      const movingRight = cycle <= 1;
      const normalizedPos = movingRight ? cycle : 2 - cycle;
      const cellIndex = Math.min(
        SCANNER_CELL_COUNT,
        Math.floor(normalizedPos * (SCANNER_CELL_COUNT - 1)) + 1
      );

      setSweepState({ normalizedPos, movingRight, cellIndex });
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const headIndex = sweepState.normalizedPos * (SCANNER_CELL_COUNT - 1);
  const isCyanMode = isListening && !isSpeaking;
  const coreColor = isCyanMode ? '#00E5FF' : '#FF1E27';
  const glowColor = isCyanMode ? '#00E5FF' : '#FF4D55';
  const filamentWarm = isCyanMode ? '#FFFFFF' : '#FFC425';
  const active = isScannerActive || isSurveillanceLock || isTurboActive;
  const baseIntensity = active ? 1.0 : 0.35;

  const statusText = isTurboActive
    ? 'VARREDURA CRÍTICA • TURBO'
    : isSurveillanceLock
      ? 'VIGILÂNCIA 360° • S2 LOCK'
      : isScannerActive
        ? 'SCANNER DE VIGILÂNCIA • S1 ATIVO'
        : 'SCANNER DE VIGILÂNCIA • STANDBY';

  return (
    <button
      type="button"
      onClick={onToggleScanner}
      aria-label="Alternar scanner de vigilância S1"
      className="w-full px-3.5 py-1 text-left focus-visible:outline-2 focus-visible:outline-[#00E5FF] cursor-pointer"
    >
      <div className="flex items-center justify-between mb-1">
        <span
          className="font-orbitron font-bold text-[10px] tracking-[0.08em]"
          style={{
            color:
              isScannerActive || isSurveillanceLock ? glowColor : '#69768E',
          }}
        >
          {statusText}
        </span>
        <span
          className="font-mono-tech text-[10px]"
          style={{
            color:
              isScannerActive || isSurveillanceLock ? glowColor : '#69768E',
          }}
        >
          CÉLULA {sweepState.cellIndex}/8
        </span>
      </div>

      <div
        className="relative w-full h-[22px] rounded-lg bg-[#06080C] px-[5px] py-[4px] overflow-hidden"
        style={{
          border: `1px solid ${
            isScannerActive || isSurveillanceLock
              ? `${coreColor}8C`
              : '#283244'
          }`,
          boxShadow: active
            ? `0 0 18px -4px ${glowColor}44`
            : undefined,
        }}
      >
        <div className="grid grid-cols-8 gap-1 w-full h-full">
          {Array.from({ length: SCANNER_CELL_COUNT }).map((_, i) => {
            const signedDelta = i - headIndex;
            const dist = Math.abs(signedDelta);
            const isTrailing = sweepState.movingRight
              ? signedDelta < 0
              : signedDelta > 0;
            const trailReach = isTrailing ? 3.1 : 0.95;
            const normGlow =
              Math.pow(Math.max(0, Math.min(1, 1 - dist / trailReach)), 1.65) *
              baseIntensity;

            const hotAlpha =
              normGlow > 0.45 ? Math.min(1, (normGlow - 0.45) / 0.55) : 0;

            return (
              <div
                key={i}
                className="relative h-full rounded-[3px] overflow-hidden"
                style={{
                  backgroundColor: 'rgba(62, 14, 19, 0.36)',
                }}
              >
                {normGlow > 0.02 && (
                  <div
                    className="absolute inset-0 rounded-[3px]"
                    style={{
                      backgroundColor: coreColor,
                      opacity: Math.min(1, normGlow * 0.96),
                      boxShadow:
                        hotAlpha > 0.1
                          ? `0 0 ${8 * hotAlpha}px ${glowColor}`
                          : undefined,
                    }}
                  />
                )}
                {hotAlpha > 0 && (
                  <div
                    className="absolute inset-0 rounded-[3px]"
                    style={{
                      background: `radial-gradient(circle, rgba(255,255,255,${(
                        hotAlpha * 0.88
                      ).toFixed(2)}) 0%, ${filamentWarm}${Math.round(
                        hotAlpha * 180
                      )
                        .toString(16)
                        .padStart(2, '0')} 45%, transparent 100%)`,
                    }}
                  />
                )}
                <div
                  className="absolute top-[1.5px] left-[2px] right-[2px] h-[1px]"
                  style={{
                    backgroundColor: `rgba(255,255,255,${(
                      0.14 +
                      normGlow * 0.18
                    ).toFixed(2)})`,
                  }}
                />
              </div>
            );
          })}
        </div>
      </div>
    </button>
  );
};
