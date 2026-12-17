import React from 'react';
import {
  CruiseMode,
  PodGlowColor,
  PodGroup,
  VEHICLE_SUBSYSTEMS,
  VehicleSubsystemId,
  VehicleTelemetry,
  getLiveSubsystemMetric,
} from '../models/kittModels';

interface TelemetryPodsBankProps {
  cruiseMode: CruiseMode;
  activeSubsystems: Set<VehicleSubsystemId>;
  telemetry: VehicleTelemetry;
  onToggleSubsystem: (id: VehicleSubsystemId) => void;
}

function getColors(glowColor: PodGlowColor) {
  switch (glowColor) {
    case PodGlowColor.AMBER_YELLOW:
      return { active: '#E6FF2B', dim: 'rgba(46, 49, 15, 0.45)' };
    case PodGlowColor.CRIMSON_RED:
      return { active: '#FF1E27', dim: 'rgba(62, 14, 19, 0.45)' };
    case PodGlowColor.ELECTRIC_CYAN:
      return { active: '#00E5FF', dim: 'rgba(11, 53, 66, 0.45)' };
  }
}

const DiagnosticLedPod: React.FC<{
  subsystem: VehicleSubsystemId;
  metricText: string;
  isActive: boolean;
  onClick: () => void;
}> = ({ subsystem, metricText, isActive, onClick }) => {
  const meta = VEHICLE_SUBSYSTEMS[subsystem];
  const { active, dim } = getColors(meta.glowColor);

  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full min-h-[46px] rounded-lg px-2.5 py-1.5 flex items-center justify-between gap-2 transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#00E5FF]"
      style={{
        backgroundColor: isActive ? active : dim,
        border: `1px solid ${isActive ? active : '#283244'}`,
        boxShadow: isActive ? `0 0 14px ${active}4D` : undefined,
      }}
    >
      <span
        className="font-orbitron font-bold text-[10px] truncate text-left"
        style={{ color: isActive ? '#06080C' : '#69768E' }}
      >
        {meta.codeLabel}
      </span>
      <span
        className="font-mono-tech font-medium text-[10px] whitespace-nowrap text-right"
        style={{
          color: isActive
            ? 'rgba(6, 8, 12, 0.88)'
            : 'rgba(167, 179, 199, 0.65)',
        }}
      >
        {metricText}
      </span>
    </button>
  );
};

export const TelemetryPodsBank: React.FC<TelemetryPodsBankProps> = ({
  cruiseMode,
  activeSubsystems,
  telemetry,
  onToggleSubsystem,
}) => {
  const allSubs = Object.values(VEHICLE_SUBSYSTEMS);
  const leftBank = allSubs.filter((s) => s.group === PodGroup.DIAG_LEFT);
  const rightBank = allSubs.filter((s) => s.group === PodGroup.DIAG_RIGHT);

  const turboActive = telemetry.turboBoostTimerSec > 0;
  const normalLit = true;
  const autoLit =
    cruiseMode === CruiseMode.AUTO_CRUISE ||
    cruiseMode === CruiseMode.PURSUIT ||
    turboActive;
  const pursuitLit = cruiseMode === CruiseMode.PURSUIT || turboActive;

  return (
    <section
      aria-label="Banco de Telemetria de Bordo"
      className="w-full rounded-[18px] bg-[#0C1017] border border-[#283244] p-3 flex items-center gap-2.5"
    >
      <div className="flex-1 flex flex-col gap-2 min-w-0">
        {leftBank.map((sub) => (
          <DiagnosticLedPod
            key={sub.id}
            subsystem={sub.id}
            metricText={getLiveSubsystemMetric(sub.id, telemetry)}
            isActive={activeSubsystems.has(sub.id)}
            onClick={() => onToggleSubsystem(sub.id)}
          />
        ))}
      </div>

      {/* Center 3-tier vertical power meter */}
      <div
        aria-hidden="true"
        className="w-[18px] rounded-lg bg-[#131923] border border-[#283244] p-[3px] flex flex-col gap-1 shrink-0"
      >
        <div
          className="w-full h-[70px] rounded-[4px] transition-colors"
          style={{
            backgroundColor: normalLit ? '#22E65A' : '#1A2220',
            boxShadow: normalLit ? '0 0 10px #22E65A55' : undefined,
          }}
        />
        <div
          className="w-full h-[70px] rounded-[4px] transition-colors"
          style={{
            backgroundColor: autoLit ? '#FF7A1A' : '#231B14',
            boxShadow: autoLit ? '0 0 10px #FF7A1A55' : undefined,
          }}
        />
        <div
          className="w-full h-[70px] rounded-[4px] transition-colors"
          style={{
            backgroundColor: pursuitLit ? '#448AFF' : '#161C2C',
            boxShadow: pursuitLit ? '0 0 10px #448AFF55' : undefined,
          }}
        />
      </div>

      <div className="flex-1 flex flex-col gap-2 min-w-0">
        {rightBank.map((sub) => (
          <DiagnosticLedPod
            key={sub.id}
            subsystem={sub.id}
            metricText={getLiveSubsystemMetric(sub.id, telemetry)}
            isActive={activeSubsystems.has(sub.id)}
            onClick={() => onToggleSubsystem(sub.id)}
          />
        ))}
      </div>
    </section>
  );
};
