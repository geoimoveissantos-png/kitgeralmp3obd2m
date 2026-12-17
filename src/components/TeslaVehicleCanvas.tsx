import React, { useEffect, useRef } from 'react';
import {
  CRUISE_MODE_CONFIG,
  CruiseMode,
  VehicleSubsystemId,
  VehicleTelemetry,
} from '../models/kittModels';

interface TeslaVehicleCanvasProps {
  cruiseMode: CruiseMode;
  telemetry: VehicleTelemetry;
  activeSubsystems: Set<VehicleSubsystemId>;
  className?: string;
}

export const TeslaVehicleCanvas: React.FC<TeslaVehicleCanvasProps> = ({
  cruiseMode,
  telemetry,
  activeSubsystems,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef({ cruiseMode, telemetry, activeSubsystems });
  stateRef.current = { cruiseMode, telemetry, activeSubsystems };

  const turboActive = telemetry.turboBoostTimerSec > 0;
  const modeAccent =
    cruiseMode === CruiseMode.NORMAL_CRUISE
      ? '#C8FF1E'
      : cruiseMode === CruiseMode.AUTO_CRUISE
        ? '#FF7A1A'
        : '#448AFF';

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();
    let scannerPhase = 0;
    let roadDashOffset = 0;
    let currentSkiTilt = 0;

    const render = (now: number) => {
      const dt = Math.min(80, now - lastTime);
      lastTime = now;

      const {
        cruiseMode: mode,
        telemetry: tel,
        activeSubsystems: subs,
      } = stateRef.current;

      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      const targetW = Math.max(1, Math.round(rect.width * dpr));
      const targetH = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const w = rect.width;
      const h = rect.height;
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, w, h);

      const scannerPeriod = mode === CruiseMode.PURSUIT ? 900 : 1700;
      scannerPhase = (scannerPhase + (dt / scannerPeriod) * Math.PI * 2) % (Math.PI * 2);

      const dashPeriod =
        tel.turboBoostTimerSec > 0
          ? 210
          : mode === CruiseMode.PURSUIT
            ? 320
            : mode === CruiseMode.AUTO_CRUISE
              ? 550
              : 820;
      roadDashOffset = (roadDashOffset + (dt / dashPeriod) * 60) % 46;

      currentSkiTilt += (tel.skiModeTiltDeg - currentSkiTilt) * 0.16;

      const radarActive =
        subs.has(VehicleSubsystemId.RADAR) || subs.has(VehicleSubsystemId.S2);
      const microJamActive = subs.has(VehicleSubsystemId.P3_MICRO_JAM);
      const isTurbo = tel.turboBoostTimerSec > 0;
      const superPursuit = subs.has(VehicleSubsystemId.P4_SUPER_PURSUIT);

      const accent =
        mode === CruiseMode.NORMAL_CRUISE
          ? '#C8FF1E'
          : mode === CruiseMode.AUTO_CRUISE
            ? '#FF7A1A'
            : '#448AFF';

      const cx = w / 2;
      const horizonY = h * 0.08;
      const laneHalfTop = w * 0.11;
      const laneHalfBottom = w * 0.34;
      const outerHalfTop = w * 0.24;
      const outerHalfBottom = w * 0.56;

      // Inner highway lane lines
      const laneColor =
        mode === CruiseMode.AUTO_CRUISE ? '#00E5FF' : `${accent}8C`;
      ctx.save();
      ctx.strokeStyle = laneColor;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([24, 22]);
      ctx.lineDashOffset = -roadDashOffset;

      ctx.beginPath();
      ctx.moveTo(cx - laneHalfTop, horizonY);
      ctx.lineTo(cx - laneHalfBottom, h);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(cx + laneHalfTop, horizonY);
      ctx.lineTo(cx + laneHalfBottom, h);
      ctx.stroke();
      ctx.restore();

      // Outer road boundaries
      ctx.save();
      ctx.strokeStyle = 'rgba(40, 50, 68, 0.7)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx - outerHalfTop, horizonY);
      ctx.lineTo(cx - outerHalfBottom, h);
      ctx.moveTo(cx + outerHalfTop, horizonY);
      ctx.lineTo(cx + outerHalfBottom, h);
      ctx.stroke();
      ctx.restore();

      // Autopilot / Pursuit center path ribbon
      if (mode === CruiseMode.AUTO_CRUISE || mode === CruiseMode.PURSUIT) {
        const ribbonGrad = ctx.createLinearGradient(0, horizonY, 0, h * 0.72);
        const baseRibbon =
          mode === CruiseMode.AUTO_CRUISE
            ? 'rgba(0, 229, 255, 0.22)'
            : 'rgba(68, 138, 255, 0.22)';
        ribbonGrad.addColorStop(0, 'rgba(0,0,0,0)');
        ribbonGrad.addColorStop(0.5, baseRibbon);
        ribbonGrad.addColorStop(1, 'rgba(0,0,0,0)');

        ctx.fillStyle = ribbonGrad;
        ctx.beginPath();
        ctx.moveTo(cx - laneHalfTop * 0.38, horizonY + 12);
        ctx.lineTo(cx + laneHalfTop * 0.38, horizonY + 12);
        ctx.lineTo(cx + laneHalfBottom * 0.32, h * 0.72);
        ctx.lineTo(cx - laneHalfBottom * 0.32, h * 0.72);
        ctx.closePath();
        ctx.fill();
      }

      // Radar Blips (Adjacent traffic)
      if (radarActive) {
        tel.radarBlips.forEach((blip) => {
          const progress = Math.max(0, Math.min(1, blip.distanceProgress));
          const yPos = horizonY + (h * 0.78 - horizonY) * progress;
          const laneSpread =
            laneHalfTop + (laneHalfBottom - laneHalfTop) * progress;
          const xPos = cx + blip.laneOffset * laneSpread * 1.15;
          const bCarW = 16 + progress * 14;
          const bCarH = 26 + progress * 20;
          const blipColor = blip.isThreat
            ? '#FF1E27'
            : 'rgba(0, 229, 255, 0.75)';

          ctx.save();
          ctx.strokeStyle = blip.isThreat
            ? 'rgba(255, 30, 39, 0.45)'
            : 'rgba(0, 229, 255, 0.35)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.roundRect(
            xPos - bCarW / 2,
            yPos - bCarH / 2,
            bCarW,
            bCarH,
            5
          );
          ctx.stroke();

          ctx.fillStyle = blipColor;
          ctx.beginPath();
          ctx.arc(xPos, yPos, 3, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });
      }

      // K.I.T.T. Car Dimensions
      const carW = Math.min(116, Math.max(72, w * 0.25));
      const carH = carW * 1.92;
      const carCy = h * 0.62;
      const carTop = carCy - carH / 2;
      const carLeft = cx - carW / 2;

      // Forward Radar Sweep Arc
      if (radarActive) {
        const sweepRg = ctx.createRadialGradient(
          cx,
          carTop,
          2,
          cx,
          carTop,
          carH * 1.05
        );
        sweepRg.addColorStop(
          0,
          mode === CruiseMode.PURSUIT
            ? 'rgba(255, 30, 39, 0.32)'
            : 'rgba(0, 229, 255, 0.30)'
        );
        sweepRg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = sweepRg;
        ctx.beginPath();
        ctx.moveTo(cx, carTop);
        ctx.arc(
          cx,
          carTop,
          carH * 0.85,
          (225 * Math.PI) / 180,
          (315 * Math.PI) / 180
        );
        ctx.closePath();
        ctx.fill();
      }

      // Micro-Jam ECM Pulsing Perimeter Ring
      if (microJamActive) {
        const jamRadius = carH * (0.62 + 0.08 * Math.sin(scannerPhase));
        ctx.save();
        ctx.strokeStyle = 'rgba(230, 255, 43, 0.40)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([10, 10]);
        ctx.beginPath();
        ctx.arc(cx, carCy, jamRadius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Car Silhouette with Ski Mode Rotation
      ctx.save();
      ctx.translate(cx, carCy);
      ctx.rotate((currentSkiTilt * Math.PI) / 180);
      ctx.translate(-cx, -carCy);

      ctx.beginPath();
      ctx.moveTo(cx - carW * 0.36, carTop + carH * 0.04);
      ctx.lineTo(cx + carW * 0.36, carTop + carH * 0.04);
      ctx.lineTo(cx + carW * 0.5, carTop + carH * 0.24);
      ctx.lineTo(cx + carW * 0.48, carTop + carH * 0.82);
      ctx.lineTo(cx + carW * 0.4, carTop + carH * 0.98);
      ctx.lineTo(cx - carW * 0.4, carTop + carH * 0.98);
      ctx.lineTo(cx - carW * 0.48, carTop + carH * 0.82);
      ctx.lineTo(cx - carW * 0.5, carTop + carH * 0.24);
      ctx.closePath();

      const bodyGrad = ctx.createLinearGradient(0, carTop, 0, carTop + carH);
      bodyGrad.addColorStop(0, '#1D2432');
      bodyGrad.addColorStop(0.5, '#0B0E14');
      bodyGrad.addColorStop(1, '#161C26');
      ctx.fillStyle = bodyGrad;
      ctx.fill();

      ctx.strokeStyle = superPursuit
        ? '#448AFF'
        : 'rgba(167, 179, 199, 0.72)';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // T-Top Glass Roof & Windshield
      ctx.fillStyle = '#070A10';
      ctx.beginPath();
      ctx.roundRect(
        cx - carW * 0.33,
        carTop + carH * 0.34,
        carW * 0.66,
        carH * 0.36,
        8
      );
      ctx.fill();

      ctx.strokeStyle = 'rgba(0, 229, 255, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx, carTop + carH * 0.44);
      ctx.lineTo(cx, carTop + carH * 0.64);
      ctx.stroke();

      // Super Pursuit Aero-Fins
      if (superPursuit) {
        ctx.strokeStyle = '#448AFF';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(carLeft - 4, carTop + carH * 0.78);
        ctx.lineTo(carLeft + 4, carTop + carH * 0.96);
        ctx.moveTo(carLeft + carW + 4, carTop + carH * 0.78);
        ctx.lineTo(carLeft + carW - 4, carTop + carH * 0.96);
        ctx.stroke();
      }

      // Iconic KITT Front Sweeping Red Scanner Bar
      const scannerWidth = carW * 0.62;
      const scannerY = carTop + carH * 0.07;
      const normSweep = (Math.sin(scannerPhase) + 1) / 2;
      const dotX = cx - scannerWidth / 2 + scannerWidth * normSweep;

      ctx.strokeStyle = '#3E0E13';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cx - scannerWidth / 2, scannerY);
      ctx.lineTo(cx + scannerWidth / 2, scannerY);
      ctx.stroke();

      const dotGlow = ctx.createRadialGradient(
        dotX,
        scannerY,
        1,
        dotX,
        scannerY,
        18
      );
      dotGlow.addColorStop(0, '#FF4D55');
      dotGlow.addColorStop(0.45, '#FF1E27');
      dotGlow.addColorStop(1, 'rgba(255, 30, 39, 0)');
      ctx.fillStyle = dotGlow;
      ctx.beginPath();
      ctx.arc(dotX, scannerY, 18, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(dotX, scannerY, 2.6, 0, Math.PI * 2);
      ctx.fill();

      // Rear Taillights
      ctx.strokeStyle = '#FF1E27';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx - carW * 0.36, carTop + carH * 0.96);
      ctx.lineTo(cx + carW * 0.36, carTop + carH * 0.96);
      ctx.stroke();

      // Turbo Boost Exhaust Flames
      if (isTurbo) {
        const flameLen = 28 + 12 * Math.abs(Math.sin(scannerPhase * 2));
        const flameY = carTop + carH * 0.97;
        const flameGrad = ctx.createLinearGradient(0, flameY, 0, flameY + flameLen);
        flameGrad.addColorStop(0, '#E6FF2B');
        flameGrad.addColorStop(0.55, '#FF1E27');
        flameGrad.addColorStop(1, 'rgba(255, 30, 39, 0)');
        ctx.fillStyle = flameGrad;

        ctx.beginPath();
        ctx.ellipse(
          cx - carW * 0.17,
          flameY + flameLen / 2,
          carW * 0.11,
          flameLen / 2,
          0,
          0,
          Math.PI * 2
        );
        ctx.fill();

        ctx.beginPath();
        ctx.ellipse(
          cx + carW * 0.17,
          flameY + flameLen / 2,
          carW * 0.11,
          flameLen / 2,
          0,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }

      ctx.restore();
      ctx.restore();

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  return (
    <div
      className={`relative w-full rounded-[22px] border border-[#283244] overflow-hidden ${className}`}
      style={{
        background:
          'linear-gradient(180deg, #070A10 0%, #0C1017 50%, #07090E 100%)',
      }}
    >
      <canvas ref={canvasRef} className="w-full h-full block" />

      {/* Top Speedometer & Gear HUD Overlay */}
      <div className="pointer-events-none absolute inset-x-0 top-0 px-3.5 py-3 flex items-start justify-between">
        <div>
          <div className="flex items-end gap-1">
            <span className="font-orbitron font-bold text-[34px] leading-none text-[#F2F6FF] tabular-nums">
              {telemetry.speedKmh}
            </span>
            <span className="font-mono-tech text-[11px] text-[#69768E] pb-1">
              KM/H
            </span>
          </div>
          <div
            className="font-mono-tech text-[10px] mt-1"
            style={{ color: modeAccent }}
          >
            RPM {telemetry.rpm} • {telemetry.boostBar.toFixed(2)} BAR
          </div>
        </div>

        <div className="flex flex-col items-end">
          <div className="flex items-center gap-1.5">
            {['P', 'R', 'N', 'D'].map((gear) => (
              <span
                key={gear}
                className="font-orbitron font-bold text-xs"
                style={{
                  color:
                    gear === telemetry.gear
                      ? '#F2F6FF'
                      : 'rgba(105, 118, 142, 0.5)',
                }}
              >
                {gear}
              </span>
            ))}
          </div>
          <span
            className="font-orbitron font-bold text-[11px] mt-0.5"
            style={{ color: turboActive ? '#FF4D55' : modeAccent }}
          >
            {turboActive ? 'TURBO BOOST!' : CRUISE_MODE_CONFIG[cruiseMode].shortTitle}
          </span>
          <span className="font-mono-tech text-[10px] text-[#A7B3C7]">
            BAT {telemetry.batteryPercent}%
          </span>
        </div>
      </div>
    </div>
  );
};
