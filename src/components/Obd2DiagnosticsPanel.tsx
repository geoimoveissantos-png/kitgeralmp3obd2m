import React, { useState } from 'react';
import {
  AlertTriangle,
  BatteryCharging,
  Bluetooth,
  BluetoothConnected,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cpu,
  Flame,
  Fuel,
  Gauge,
  Lock,
  Play,
  RefreshCw,
  ShieldAlert,
  Sliders,
  Trash2,
  Unplug,
  Usb,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react';
import {
  ObdActiveAlert,
  ObdAlertThresholds,
  ObdConnectionMode,
  ObdSimulationScenario,
  ObdTelemetrySnapshot,
} from '../models/obd2Models';
import { ObdAlertLogEntry } from '../hooks/useObd2Diagnostics';

type DiagnosticsTab = 'telemetry' | 'dtc' | 'limits' | 'guide';

interface Obd2DiagnosticsPanelProps {
  canUseObd2: boolean;
  isRefreshingPermission?: boolean;
  onRefreshPermission?: () => void;
  connectionMode: ObdConnectionMode;
  deviceLabel: string;
  isConnecting: boolean;
  connectionError: string | null;
  telemetry: ObdTelemetrySnapshot;
  thresholds: ObdAlertThresholds;
  activeAlerts: ObdActiveAlert[];
  alertLog: ObdAlertLogEntry[];
  voiceAlertsEnabled: boolean;
  simulationScenario: ObdSimulationScenario;
  isDtcBusy: boolean;
  dtcStatusNotice: string | null;
  supportsWebBluetooth: boolean;
  supportsWebSerial: boolean;
  onToggleVoiceAlerts: () => void;
  onConnectBle: () => void;
  onConnectSerial: () => void;
  onStartSimulation: (scenario?: ObdSimulationScenario) => void;
  onChangeSimulationScenario: (scenario: ObdSimulationScenario) => void;
  onDisconnect: () => void;
  onReadDtcs: () => void;
  onClearDtcs: () => void;
  onUpdateThreshold: <K extends keyof ObdAlertThresholds>(
    key: K,
    value: number
  ) => void;
  onResetThresholds: () => void;
}

const ArcGauge: React.FC<{
  label: string;
  valueText: string;
  unit: string;
  ratio: number;
  accent: string;
  sublabel: string;
  isAlert?: boolean;
}> = ({ label, valueText, unit, ratio, accent, sublabel, isAlert = false }) => {
  const clamped = Math.max(0, Math.min(1, ratio));
  const r = 28;
  const circumference = Math.PI * r;
  const strokeDashoffset = circumference * (1 - clamped);
  const strokeColor = isAlert ? '#FF1E27' : accent;

  return (
    <div
      className="rounded-xl bg-[#131923] border p-2.5 flex flex-col items-center justify-between transition-colors"
      style={{
        borderColor: isAlert ? 'rgba(255, 30, 39, 0.7)' : '#283244',
        backgroundColor: isAlert ? 'rgba(62, 14, 19, 0.35)' : '#131923',
      }}
    >
      <span className="font-orbitron font-bold text-[9.5px] tracking-wider text-[#A7B3C7] text-center whitespace-nowrap">
        {label}
      </span>

      <div className="relative w-[74px] h-[44px] flex items-end justify-center mt-1">
        <svg viewBox="0 0 72 42" className="w-full h-full overflow-visible">
          <path
            d="M 8 36 A 28 28 0 0 1 64 36"
            fill="none"
            stroke="#1F2937"
            strokeWidth="5.5"
            strokeLinecap="round"
          />
          <path
            d="M 8 36 A 28 28 0 0 1 64 36"
            fill="none"
            stroke={strokeColor}
            strokeWidth="5.5"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            style={{
              transition: 'stroke-dashoffset 250ms ease-out, stroke 180ms ease',
            }}
          />
        </svg>
        <div className="absolute bottom-0 flex items-baseline gap-0.5">
          <span
            className="font-mono-tech font-bold text-sm leading-none tabular-nums"
            style={{ color: isAlert ? '#FF4D55' : '#F2F6FF' }}
          >
            {valueText}
          </span>
          <span className="font-mono-tech text-[9px] text-[#69768E]">
            {unit}
          </span>
        </div>
      </div>

      <span
        className="font-mono-tech text-[9.5px] mt-1 truncate max-w-full"
        style={{ color: isAlert ? '#FF4D55' : '#69768E' }}
      >
        {sublabel}
      </span>
    </div>
  );
};

const MetricRow: React.FC<{
  label: string;
  value: string;
  unit?: string;
  state?: 'normal' | 'warning' | 'critical';
}> = ({ label, value, unit, state = 'normal' }) => {
  const valueColor =
    state === 'critical'
      ? '#FF4D55'
      : state === 'warning'
        ? '#E6FF2B'
        : '#F2F6FF';

  return (
    <div className="flex items-center justify-between gap-2 py-1 border-b border-[#283244]/50 last:border-b-0">
      <span className="text-xs text-[#A7B3C7] truncate">{label}</span>
      <div className="flex items-baseline gap-1 shrink-0">
        <span
          className="font-mono-tech font-semibold text-xs tabular-nums"
          style={{ color: valueColor }}
        >
          {value}
        </span>
        {unit && (
          <span className="font-mono-tech text-[10px] text-[#69768E]">
            {unit}
          </span>
        )}
      </div>
    </div>
  );
};

const SCENARIO_OPTIONS: Array<{
  id: ObdSimulationScenario;
  label: string;
  hint: string;
}> = [
  { id: 'normal', label: 'Normal', hint: 'Índices seguros' },
  { id: 'overheat', label: 'Superaquecimento', hint: 'Radiador > 102 °C' },
  { id: 'high_rpm', label: 'Giro & Vel. Alta', hint: 'RPM > 6200' },
  { id: 'low_voltage', label: 'Bateria / Alt.', hint: 'Tensão < 12.1 V' },
  { id: 'dtc_fault', label: 'Falha Injeção', hint: 'P0171 + P0300' },
];

export const Obd2DiagnosticsPanel: React.FC<Obd2DiagnosticsPanelProps> = ({
  canUseObd2,
  isRefreshingPermission = false,
  onRefreshPermission,
  connectionMode,
  deviceLabel,
  isConnecting,
  connectionError,
  telemetry,
  thresholds,
  activeAlerts,
  alertLog,
  voiceAlertsEnabled,
  simulationScenario,
  isDtcBusy,
  dtcStatusNotice,
  supportsWebBluetooth,
  supportsWebSerial,
  onToggleVoiceAlerts,
  onConnectBle,
  onConnectSerial,
  onStartSimulation,
  onChangeSimulationScenario,
  onDisconnect,
  onReadDtcs,
  onClearDtcs,
  onUpdateThreshold,
  onResetThresholds,
}) => {
  const [isExpanded, setIsExpanded] = useState(true);
  const [activeTab, setActiveTab] = useState<DiagnosticsTab>('telemetry');
  const [confirmClearDtc, setConfirmClearDtc] = useState(false);

  const isConnected = connectionMode !== 'disconnected';
  const hasCritical = activeAlerts.some((a) => a.severity === 'critical');
  const hasAnyAlert = activeAlerts.length > 0;

  const statusColor = !isConnected
    ? '#69768E'
    : hasCritical
      ? '#FF4D55'
      : hasAnyAlert
        ? '#E6FF2B'
        : connectionMode === 'simulation'
          ? '#00E5FF'
          : '#22E65A';

  const statusText = !isConnected
    ? 'Aguardando Pareamento'
    : connectionMode === 'simulation'
      ? 'Simulação Ativa'
      : connectionMode === 'ble'
        ? 'Bluetooth BLE Ativo'
        : 'Serial BT 2.1 Ativo';

  const effectiveVolt = telemetry.alternatorCharging
    ? telemetry.alternatorVoltageV
    : telemetry.batteryVoltageV;

  const coolantState =
    telemetry.coolantTempC > thresholds.maxCoolantTempC
      ? 'critical'
      : telemetry.coolantTempC > thresholds.maxCoolantTempC - 6
        ? 'warning'
        : 'normal';

  const rpmState =
    telemetry.rpm > thresholds.maxRpm
      ? 'critical'
      : telemetry.rpm > thresholds.maxRpm - 700
        ? 'warning'
        : 'normal';

  const voltageState =
    effectiveVolt < thresholds.minBatteryVoltageV ||
    effectiveVolt > thresholds.maxAlternatorVoltageV
      ? 'critical'
      : 'normal';

  return (
    <section
      aria-label="Diagnósticos OBD2 Bluetooth em Desenvolvimento"
      className="w-full rounded-[18px] bg-[#0C1017] border border-[#283244] p-3 flex flex-col gap-2.5"
    >
      {/* Header Strip */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="font-orbitron font-bold text-xs text-[#F2F6FF] tracking-wide">
              Diagnósticos OBD2 · Bluetooth
            </h2>
            <span className="font-mono-tech text-[10px] text-[#E6FF2B]">
              Em Desenvolvimento
            </span>
          </div>
          <div className="flex items-center gap-1.5 mt-0.5 text-[11px] font-mono-tech">
            <span
              className="inline-block w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: statusColor }}
              aria-hidden="true"
            />
            <span className="truncate" style={{ color: statusColor }}>
              {statusText}
            </span>
            <span className="text-[#69768E]" aria-hidden="true">
              ·
            </span>
            <span className="text-[#A7B3C7] truncate">{deviceLabel}</span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onToggleVoiceAlerts}
            title={
              voiceAlertsEnabled
                ? 'Desativar alertas automáticos por voz'
                : 'Ativar alertas automáticos por voz'
            }
            className="min-h-[36px] rounded-lg px-2.5 py-1 flex items-center gap-1.5 border text-[10px] font-orbitron font-bold cursor-pointer transition-colors whitespace-nowrap"
            style={{
              backgroundColor: voiceAlertsEnabled
                ? 'rgba(0, 229, 255, 0.14)'
                : '#131923',
              borderColor: voiceAlertsEnabled
                ? 'rgba(0, 229, 255, 0.5)'
                : '#283244',
              color: voiceAlertsEnabled ? '#00E5FF' : '#69768E',
            }}
          >
            {voiceAlertsEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
            <span>{voiceAlertsEnabled ? 'VOZ ALERTA' : 'VOZ OFF'}</span>
          </button>

          <button
            type="button"
            onClick={() => setIsExpanded((v) => !v)}
            aria-label={
              isExpanded
                ? 'Recolher painel de diagnósticos'
                : 'Expandir painel de diagnósticos'
            }
            className="min-h-[36px] min-w-[36px] rounded-lg bg-[#131923] border border-[#283244] hover:border-[#00E5FF]/60 flex items-center justify-center text-[#A7B3C7] cursor-pointer transition-colors"
          >
            {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>
        </div>
      </div>

      {isExpanded && !canUseObd2 && (
        <div className="rounded-xl bg-[#131923] border border-[#283244] p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#3E0E13]/70 border border-[#FF1E27]/50 flex items-center justify-center shrink-0">
              <Lock size={17} className="text-[#FF4D55]" />
            </div>
            <div className="min-w-0">
              <div className="font-orbitron font-bold text-xs text-[#F2F6FF]">
                Telemetria OBD2 Bloqueada pelo Administrador
              </div>
              <p className="text-xs text-[#A7B3C7] mt-0.5 leading-snug">
                Solicite ao administrador a liberação da telemetria Bluetooth OBD2
                nas ações do seu usuário no painel Admin.
              </p>
            </div>
          </div>
          {onRefreshPermission && (
            <button
              type="button"
              disabled={isRefreshingPermission}
              onClick={onRefreshPermission}
              className="min-h-[38px] rounded-lg bg-[#1A2230] hover:bg-[#232D3F] border border-[#00E5FF]/50 px-3 py-1.5 flex items-center gap-1.5 font-orbitron font-bold text-[10px] text-[#00E5FF] shrink-0 cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              <RefreshCw
                size={13}
                className={isRefreshingPermission ? 'animate-spin' : ''}
              />
              <span>Verificar Liberação</span>
            </button>
          )}
        </div>
      )}

      {isExpanded && canUseObd2 && (
        <>
          {/* Connection Action Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            <button
              type="button"
              disabled={isConnecting}
              onClick={onConnectBle}
              title={
                supportsWebBluetooth
                  ? 'Conectar scanner ELM327 Bluetooth BLE'
                  : 'Web Bluetooth requer Chrome/Edge em contexto seguro'
              }
              className="min-h-[40px] rounded-lg px-2.5 py-1.5 flex items-center justify-center gap-1.5 border text-[10.5px] font-orbitron font-bold cursor-pointer transition-colors whitespace-nowrap disabled:opacity-50"
              style={{
                backgroundColor:
                  connectionMode === 'ble'
                    ? 'rgba(34, 230, 90, 0.16)'
                    : '#131923',
                borderColor:
                  connectionMode === 'ble' ? '#22E65A' : '#283244',
                color: connectionMode === 'ble' ? '#22E65A' : '#00E5FF',
              }}
            >
              {connectionMode === 'ble' ? (
                <BluetoothConnected size={14} className="shrink-0" />
              ) : (
                <Bluetooth size={14} className="shrink-0" />
              )}
              <span>Bluetooth BLE</span>
            </button>

            <button
              type="button"
              disabled={isConnecting}
              onClick={onConnectSerial}
              title={
                supportsWebSerial
                  ? 'Conectar porta Serial Bluetooth 2.1 (SPP COM)'
                  : 'Disponível em Chrome/Edge Desktop para BT 2.1 SPP'
              }
              className="min-h-[40px] rounded-lg px-2.5 py-1.5 flex items-center justify-center gap-1.5 border text-[10.5px] font-orbitron font-bold cursor-pointer transition-colors whitespace-nowrap disabled:opacity-50"
              style={{
                backgroundColor:
                  connectionMode === 'serial'
                    ? 'rgba(34, 230, 90, 0.16)'
                    : '#131923',
                borderColor:
                  connectionMode === 'serial' ? '#22E65A' : '#283244',
                color: connectionMode === 'serial' ? '#22E65A' : '#A7B3C7',
              }}
            >
              <Usb size={14} className="shrink-0" />
              <span>Serial BT 2.1</span>
            </button>

            <button
              type="button"
              disabled={isConnecting}
              onClick={() => onStartSimulation(simulationScenario)}
              className="min-h-[40px] rounded-lg px-2.5 py-1.5 flex items-center justify-center gap-1.5 border text-[10.5px] font-orbitron font-bold cursor-pointer transition-colors whitespace-nowrap"
              style={{
                backgroundColor:
                  connectionMode === 'simulation'
                    ? 'rgba(0, 229, 255, 0.16)'
                    : '#131923',
                borderColor:
                  connectionMode === 'simulation' ? '#00E5FF' : '#283244',
                color:
                  connectionMode === 'simulation' ? '#00E5FF' : '#E6FF2B',
              }}
            >
              <Play size={14} className="shrink-0" />
              <span>Simular OBD2</span>
            </button>

            <button
              type="button"
              disabled={!isConnected}
              onClick={onDisconnect}
              className="min-h-[40px] rounded-lg px-2.5 py-1.5 flex items-center justify-center gap-1.5 border border-[#283244] bg-[#131923] hover:border-[#FF4D55]/70 text-[10.5px] font-orbitron font-bold text-[#FF4D55] cursor-pointer transition-colors whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Unplug size={14} className="shrink-0" />
              <span>Desconectar</span>
            </button>
          </div>

          {connectionError && (
            <div className="rounded-xl bg-[#3E0E13]/45 border border-[#FF1E27]/60 px-3 py-2 flex items-start gap-2 text-xs text-[#F2F6FF]">
              <AlertTriangle
                size={15}
                className="text-[#FF4D55] shrink-0 mt-0.5"
              />
              <span className="leading-snug">{connectionError}</span>
            </div>
          )}

          {/* Active Threshold Breach Banner */}
          {activeAlerts.length > 0 && (
            <div
              role="alert"
              className="rounded-xl px-3 py-2 flex flex-col gap-1 border"
              style={{
                backgroundColor: hasCritical
                  ? 'rgba(62, 14, 19, 0.55)'
                  : 'rgba(58, 42, 9, 0.45)',
                borderColor: hasCritical
                  ? 'rgba(255, 30, 39, 0.75)'
                  : 'rgba(230, 255, 43, 0.6)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <ShieldAlert
                    size={15}
                    style={{ color: hasCritical ? '#FF4D55' : '#E6FF2B' }}
                  />
                  <span
                    className="font-orbitron font-bold text-[10.5px]"
                    style={{ color: hasCritical ? '#FF4D55' : '#E6FF2B' }}
                  >
                    {activeAlerts.length} ALERTA(S) DE LIMITE EXCEDIDO
                  </span>
                </div>
                <span className="font-mono-tech text-[10px] text-[#A7B3C7]">
                  {voiceAlertsEnabled ? 'VOZ ATIVA' : 'SILENCIOSO'}
                </span>
              </div>
              <div className="flex flex-col gap-0.5">
                {activeAlerts.slice(0, 3).map((alert) => (
                  <div
                    key={alert.id}
                    className="flex items-center justify-between gap-2 text-xs font-mono-tech"
                  >
                    <span className="text-[#F2F6FF] truncate">
                      {alert.parameter}
                    </span>
                    <span
                      className="shrink-0 tabular-nums"
                      style={{
                        color:
                          alert.severity === 'critical' ? '#FF4D55' : '#E6FF2B',
                      }}
                    >
                      {alert.currentValue} (lim: {alert.limitValue})
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Tab Navigation */}
          <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#070A10] border border-[#283244]">
            {(
              [
                { id: 'telemetry', label: 'Telemetria', Icon: Gauge },
                {
                  id: 'dtc',
                  label:
                    telemetry.dtcs.length > 0
                      ? `DTC (${telemetry.dtcs.length})`
                      : 'Falhas DTC',
                  Icon: Wrench,
                },
                { id: 'limits', label: 'Limites', Icon: Sliders },
                { id: 'guide', label: 'Conectar', Icon: BookOpen },
              ] as const
            ).map(({ id, label, Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className="min-h-[36px] rounded-lg px-1.5 py-1 flex items-center justify-center gap-1 text-[10.5px] font-orbitron font-bold cursor-pointer transition-colors whitespace-nowrap"
                  style={{
                    backgroundColor: active ? '#1A2230' : 'transparent',
                    color: active ? '#00E5FF' : '#A7B3C7',
                  }}
                >
                  <Icon size={13} className="shrink-0" />
                  <span className="truncate">{label}</span>
                </button>
              );
            })}
          </div>

          {/* TAB 1: LIVE TELEMETRY */}
          {activeTab === 'telemetry' && (
            <div className="flex flex-col gap-2.5">
              {/* Visual Arc Gauges Row */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <ArcGauge
                  label="ROTAÇÃO"
                  valueText={`${Math.round(telemetry.rpm)}`}
                  unit="RPM"
                  ratio={telemetry.rpm / 8000}
                  accent="#00E5FF"
                  sublabel={`Máx ${thresholds.maxRpm}`}
                  isAlert={rpmState === 'critical'}
                />
                <ArcGauge
                  label="VELOCIDADE"
                  valueText={`${Math.round(telemetry.speedKmh)}`}
                  unit="km/h"
                  ratio={telemetry.speedKmh / 220}
                  accent="#22E65A"
                  sublabel={`Carga ${Math.round(telemetry.engineLoadPercent)}%`}
                  isAlert={telemetry.speedKmh > thresholds.maxSpeedKmh}
                />
                <ArcGauge
                  label="RADIADOR"
                  valueText={`${Math.round(telemetry.coolantTempC)}`}
                  unit="°C"
                  ratio={(telemetry.coolantTempC - 40) / 90}
                  accent="#FF7A1A"
                  sublabel={`Adm. ${Math.round(telemetry.intakeAirTempC)} °C`}
                  isAlert={coolantState === 'critical'}
                />
                <ArcGauge
                  label="ELÉTRICA"
                  valueText={effectiveVolt.toFixed(1)}
                  unit="V"
                  ratio={(effectiveVolt - 10) / 6}
                  accent="#E6FF2B"
                  sublabel={
                    telemetry.alternatorCharging
                      ? 'Alternador ON'
                      : 'Só Bateria'
                  }
                  isAlert={voltageState === 'critical'}
                />
              </div>

              {/* 4 Detailed OBD2 Telemetry Groups */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {/* Motor e Desempenho */}
                <div className="rounded-xl bg-[#131923] border border-[#283244] p-2.5">
                  <div className="flex items-center justify-between gap-2 pb-1.5 mb-1 border-b border-[#283244]">
                    <div className="flex items-center gap-1.5">
                      <Cpu size={14} className="text-[#00E5FF]" />
                      <span className="font-orbitron font-bold text-[10.5px] text-[#F2F6FF]">
                        Motor e Desempenho
                      </span>
                    </div>
                    <span className="font-mono-tech text-[10px] text-[#69768E]">
                      ECU LIVE
                    </span>
                  </div>
                  <MetricRow
                    label="Rotação do Motor"
                    value={`${Math.round(telemetry.rpm)}`}
                    unit="RPM"
                    state={rpmState}
                  />
                  <MetricRow
                    label="Velocidade Real (OBD2)"
                    value={`${Math.round(telemetry.speedKmh)}`}
                    unit="km/h"
                    state={
                      telemetry.speedKmh > thresholds.maxSpeedKmh
                        ? 'warning'
                        : 'normal'
                    }
                  />
                  <MetricRow
                    label="Carga Calculada"
                    value={`${Math.round(telemetry.engineLoadPercent)}`}
                    unit="%"
                    state={
                      telemetry.engineLoadPercent >
                      thresholds.maxEngineLoadPercent
                        ? 'warning'
                        : 'normal'
                    }
                  />
                  <MetricRow
                    label="Posição Borboleta (TPS)"
                    value={`${Math.round(telemetry.throttlePositionPercent)}`}
                    unit="%"
                  />
                  <MetricRow
                    label="Avanço da Ignição"
                    value={telemetry.ignitionTimingDeg.toFixed(1)}
                    unit="° APMS"
                  />
                </div>

                {/* Temperaturas */}
                <div className="rounded-xl bg-[#131923] border border-[#283244] p-2.5">
                  <div className="flex items-center justify-between gap-2 pb-1.5 mb-1 border-b border-[#283244]">
                    <div className="flex items-center gap-1.5">
                      <Flame size={14} className="text-[#FF7A1A]" />
                      <span className="font-orbitron font-bold text-[10.5px] text-[#F2F6FF]">
                        Temperaturas
                      </span>
                    </div>
                    <span className="font-mono-tech text-[10px] text-[#69768E]">
                      TÉRMICO
                    </span>
                  </div>
                  <MetricRow
                    label="Arrefecimento (Radiador)"
                    value={`${Math.round(telemetry.coolantTempC)}`}
                    unit="°C"
                    state={coolantState}
                  />
                  <MetricRow
                    label="Ar de Admissão (IAT)"
                    value={`${Math.round(telemetry.intakeAirTempC)}`}
                    unit="°C"
                    state={
                      telemetry.intakeAirTempC > thresholds.maxIntakeTempC
                        ? 'warning'
                        : 'normal'
                    }
                  />
                  <MetricRow
                    label="Óleo do Motor"
                    value={
                      telemetry.oilTempC !== null
                        ? `${Math.round(telemetry.oilTempC)}`
                        : 'N/D'
                    }
                    unit={telemetry.oilTempC !== null ? '°C' : undefined}
                    state={
                      telemetry.oilTempC !== null &&
                      telemetry.oilTempC > thresholds.maxOilTempC
                        ? 'critical'
                        : 'normal'
                    }
                  />
                  <MetricRow
                    label="Combustível"
                    value={
                      telemetry.fuelTempC !== null
                        ? `${Math.round(telemetry.fuelTempC)}`
                        : 'N/D'
                    }
                    unit={telemetry.fuelTempC !== null ? '°C' : undefined}
                  />
                  <MetricRow
                    label="Luz da Injeção (MIL)"
                    value={telemetry.milOn ? 'ACESA' : 'APAGADA'}
                    state={telemetry.milOn ? 'critical' : 'normal'}
                  />
                </div>

                {/* Sistema de Combustível e Emissões */}
                <div className="rounded-xl bg-[#131923] border border-[#283244] p-2.5">
                  <div className="flex items-center justify-between gap-2 pb-1.5 mb-1 border-b border-[#283244]">
                    <div className="flex items-center gap-1.5">
                      <Fuel size={14} className="text-[#22E65A]" />
                      <span className="font-orbitron font-bold text-[10.5px] text-[#F2F6FF]">
                        Combustível & Emissões
                      </span>
                    </div>
                    <span className="font-mono-tech text-[10px] text-[#69768E]">
                      LAMBDA / MAF
                    </span>
                  </div>
                  <MetricRow
                    label="Consumo Instantâneo"
                    value={
                      telemetry.instantFuelKmL > 0
                        ? telemetry.instantFuelKmL.toFixed(1)
                        : '0.0'
                    }
                    unit="km/l"
                  />
                  <MetricRow
                    label="Consumo Médio"
                    value={telemetry.averageFuelKmL.toFixed(1)}
                    unit="km/l"
                  />
                  <MetricRow
                    label="Sonda Lambda (O₂)"
                    value={`${telemetry.lambdaVoltageV.toFixed(2)} V`}
                    unit={`STFT ${telemetry.shortTermFuelTrimPercent >= 0 ? '+' : ''}${telemetry.shortTermFuelTrimPercent.toFixed(1)}%`}
                  />
                  <MetricRow
                    label="Coletor (MAP / MAF)"
                    value={`${telemetry.mapKpa} kPa`}
                    unit={`${telemetry.mafGramsPerSec.toFixed(1)} g/s`}
                  />
                  <MetricRow
                    label="Mistura Ar/Combustível"
                    value={telemetry.fuelMixtureStatus}
                    state={
                      telemetry.fuelMixtureStatus.includes('Pobre') ||
                      telemetry.fuelMixtureStatus.includes('Rica')
                        ? 'warning'
                        : 'normal'
                    }
                  />
                </div>

                {/* Parte Elétrica */}
                <div className="rounded-xl bg-[#131923] border border-[#283244] p-2.5 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2 pb-1.5 mb-1 border-b border-[#283244]">
                      <div className="flex items-center gap-1.5">
                        <BatteryCharging size={14} className="text-[#E6FF2B]" />
                        <span className="font-orbitron font-bold text-[10.5px] text-[#F2F6FF]">
                          Parte Elétrica
                        </span>
                      </div>
                      <span className="font-mono-tech text-[10px] text-[#69768E]">
                        ATRV / ECU
                      </span>
                    </div>
                    <MetricRow
                      label="Tensão da Bateria"
                      value={telemetry.batteryVoltageV.toFixed(1)}
                      unit="V"
                      state={
                        telemetry.batteryVoltageV < thresholds.minBatteryVoltageV
                          ? 'critical'
                          : 'normal'
                      }
                    />
                    <MetricRow
                      label="Carga do Alternador"
                      value={
                        telemetry.alternatorCharging
                          ? telemetry.alternatorVoltageV.toFixed(1)
                          : 'Desligado'
                      }
                      unit={telemetry.alternatorCharging ? 'V' : undefined}
                      state={voltageState}
                    />
                    <MetricRow
                      label="Regime de Carga"
                      value={
                        !telemetry.alternatorCharging
                          ? 'Bateria em Repouso'
                          : telemetry.alternatorVoltageV < 13.2
                            ? 'Carregamento Fraco'
                            : telemetry.alternatorVoltageV >
                                thresholds.maxAlternatorVoltageV
                              ? 'Sobretensão'
                              : 'Alternador Nominal'
                      }
                      state={
                        telemetry.alternatorCharging &&
                        (telemetry.alternatorVoltageV < 13.2 ||
                          telemetry.alternatorVoltageV >
                            thresholds.maxAlternatorVoltageV)
                          ? 'critical'
                          : 'normal'
                      }
                    />
                  </div>

                  {!isConnected && (
                    <button
                      type="button"
                      onClick={() => onStartSimulation('normal')}
                      className="mt-2 w-full min-h-[34px] rounded-lg bg-[#1A2230] hover:bg-[#232D3F] border border-[#00E5FF]/40 text-[10.5px] font-orbitron font-bold text-[#00E5FF] cursor-pointer transition-colors"
                    >
                      Testar Painel com Simulação Agora
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: DTC ERROR CODES */}
          {activeTab === 'dtc' && (
            <div className="flex flex-col gap-2.5">
              <div className="rounded-xl bg-[#131923] border border-[#283244] p-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {telemetry.milOn || telemetry.dtcs.length > 0 ? (
                    <AlertTriangle size={18} className="text-[#FF4D55]" />
                  ) : (
                    <CheckCircle2 size={18} className="text-[#22E65A]" />
                  )}
                  <div>
                    <div className="font-orbitron font-bold text-xs text-[#F2F6FF]">
                      {telemetry.milOn || telemetry.dtcs.length > 0
                        ? 'Luz da Injeção (MIL) ACESA'
                        : 'Luz da Injeção (MIL) APAGADA'}
                    </div>
                    <div className="font-mono-tech text-[10.5px] text-[#A7B3C7]">
                      {telemetry.dtcs.length > 0
                        ? `${telemetry.dtcs.length} código(s) de falha ativo(s)`
                        : 'Nenhuma falha OBD2 registrada'}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={!isConnected || isDtcBusy}
                    onClick={onReadDtcs}
                    className="min-h-[38px] rounded-lg bg-[#1A2230] hover:bg-[#222C3E] border border-[#00E5FF]/50 px-3 py-1.5 flex items-center gap-1.5 font-orbitron font-bold text-[10.5px] text-[#00E5FF] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
                  >
                    <RefreshCw
                      size={13}
                      className={isDtcBusy ? 'animate-spin' : ''}
                    />
                    <span>Ler DTCs (03)</span>
                  </button>

                  {!confirmClearDtc ? (
                    <button
                      type="button"
                      disabled={
                        !isConnected ||
                        isDtcBusy ||
                        (telemetry.dtcs.length === 0 && !telemetry.milOn)
                      }
                      onClick={() => setConfirmClearDtc(true)}
                      className="min-h-[38px] rounded-lg bg-[#3E0E13]/65 hover:bg-[#3E0E13] border border-[#FF1E27]/60 px-3 py-1.5 flex items-center gap-1.5 font-orbitron font-bold text-[10.5px] text-[#FF4D55] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
                    >
                      <Trash2 size={13} />
                      <span>Apagar Falhas</span>
                    </button>
                  ) : (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmClearDtc(false);
                          onClearDtcs();
                        }}
                        className="min-h-[38px] rounded-lg bg-[#FF1E27] px-2.5 py-1.5 font-orbitron font-bold text-[10px] text-white cursor-pointer whitespace-nowrap"
                      >
                        Confirmar Reset (04)
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmClearDtc(false)}
                        className="min-h-[38px] rounded-lg bg-[#131923] border border-[#283244] px-2.5 py-1.5 font-orbitron font-bold text-[10px] text-[#A7B3C7] cursor-pointer"
                      >
                        Cancelar
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {dtcStatusNotice && (
                <div className="rounded-lg bg-[#070A10] border border-[#00E5FF]/40 px-3 py-2 text-xs text-[#00E5FF] font-mono-tech">
                  {dtcStatusNotice}
                </div>
              )}

              {telemetry.dtcs.length === 0 ? (
                <div className="rounded-xl bg-[#131923] border border-[#283244] p-4 text-center flex flex-col items-center gap-1.5">
                  <CheckCircle2 size={22} className="text-[#22E65A]" />
                  <p className="text-sm font-medium text-[#F2F6FF]">
                    Sistema de Injeção sem códigos de erro (DTC)
                  </p>
                  <p className="text-xs text-[#69768E]">
                    Conecte o scanner ROXO OBD2 ao veículo ou selecione o cenário
                    &ldquo;Falha Injeção&rdquo; na aba Limites para testar a leitura e limpeza.
                  </p>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {telemetry.dtcs.map((fault) => (
                    <div
                      key={fault.code}
                      className="rounded-xl bg-[#131923] border border-[#FF1E27]/50 p-2.5 flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono-tech font-bold text-sm text-[#FF4D55]">
                            {fault.code}
                          </span>
                          <span className="text-[#69768E]" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-xs text-[#E6FF2B]">
                            {fault.system}
                          </span>
                        </div>
                        <p className="text-xs text-[#F2F6FF] mt-0.5 leading-snug">
                          {fault.description}
                        </p>
                      </div>
                      <span className="font-mono-tech text-[10px] uppercase text-[#FF4D55] shrink-0">
                        {fault.severity === 'critical' ? 'CRÍTICO' : 'ATENÇÃO'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: THRESHOLDS, VOICE TEST SCENARIOS & ALERT LOG */}
          {activeTab === 'limits' && (
            <div className="flex flex-col gap-2.5">
              {/* Bench Test Scenarios */}
              <div className="rounded-xl bg-[#131923] border border-[#283244] p-2.5">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="font-orbitron font-bold text-[10.5px] text-[#00E5FF]">
                    Cenários de Teste & Alertas de Voz
                  </span>
                  <span className="font-mono-tech text-[10px] text-[#69768E]">
                    DISPARA VOZ K.I.T.T.
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                  {SCENARIO_OPTIONS.map((sc) => {
                    const selected =
                      connectionMode === 'simulation' &&
                      simulationScenario === sc.id;
                    return (
                      <button
                        key={sc.id}
                        type="button"
                        onClick={() => onChangeSimulationScenario(sc.id)}
                        className="rounded-lg px-2 py-1.5 text-left border cursor-pointer transition-colors"
                        style={{
                          backgroundColor: selected
                            ? 'rgba(0, 229, 255, 0.14)'
                            : '#070A10',
                          borderColor: selected ? '#00E5FF' : '#283244',
                        }}
                      >
                        <div className="font-orbitron font-bold text-[10px] text-[#F2F6FF] truncate">
                          {sc.label}
                        </div>
                        <div className="font-mono-tech text-[9.5px] text-[#69768E] truncate">
                          {sc.hint}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Editable Threshold Inputs */}
              <div className="rounded-xl bg-[#131923] border border-[#283244] p-2.5">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="font-orbitron font-bold text-[10.5px] text-[#F2F6FF]">
                    Limites de Segurança (Disparo Automático por Voz)
                  </span>
                  <button
                    type="button"
                    onClick={onResetThresholds}
                    className="text-[10px] font-mono-tech text-[#00E5FF] hover:underline cursor-pointer"
                  >
                    Restaurar Padrões
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(
                    [
                      {
                        key: 'maxCoolantTempC',
                        label: 'Radiador Máx (°C)',
                        step: 1,
                      },
                      {
                        key: 'maxOilTempC',
                        label: 'Óleo Máx (°C)',
                        step: 1,
                      },
                      {
                        key: 'maxIntakeTempC',
                        label: 'Admissão Máx (°C)',
                        step: 1,
                      },
                      {
                        key: 'maxRpm',
                        label: 'Rotação Máx (RPM)',
                        step: 100,
                      },
                      {
                        key: 'maxSpeedKmh',
                        label: 'Velocidade Máx (km/h)',
                        step: 5,
                      },
                      {
                        key: 'maxEngineLoadPercent',
                        label: 'Carga Motor Máx (%)',
                        step: 2,
                      },
                      {
                        key: 'minBatteryVoltageV',
                        label: 'Bateria Mín (V)',
                        step: 0.1,
                      },
                      {
                        key: 'maxAlternatorVoltageV',
                        label: 'Alternador Máx (V)',
                        step: 0.1,
                      },
                    ] as const
                  ).map((field) => (
                    <label
                      key={field.key}
                      className="flex flex-col gap-1 bg-[#070A10] border border-[#283244] rounded-lg px-2 py-1.5"
                    >
                      <span className="text-[10px] text-[#A7B3C7] truncate">
                        {field.label}
                      </span>
                      <input
                        type="number"
                        step={field.step}
                        value={thresholds[field.key]}
                        onChange={(e) =>
                          onUpdateThreshold(
                            field.key,
                            Number.parseFloat(e.target.value)
                          )
                        }
                        className="w-full bg-transparent font-mono-tech font-bold text-xs text-[#F2F6FF] outline-none"
                      />
                    </label>
                  ))}
                </div>
              </div>

              {/* Recent Spoken Alerts */}
              {alertLog.length > 0 && (
                <div className="rounded-xl bg-[#131923] border border-[#283244] p-2.5">
                  <span className="font-orbitron font-bold text-[10px] text-[#A7B3C7] block mb-1.5">
                    Histórico Recente de Alertas Emitidos
                  </span>
                  <div className="max-h-[120px] overflow-y-auto flex flex-col gap-1 pr-1">
                    {alertLog.map((entry) => (
                      <div
                        key={entry.id}
                        className="text-[11px] font-mono-tech flex items-start justify-between gap-2 py-1 border-b border-[#283244]/50 last:border-b-0"
                      >
                        <span
                          className="leading-snug"
                          style={{
                            color:
                              entry.severity === 'critical'
                                ? '#FF4D55'
                                : '#E6FF2B',
                          }}
                        >
                          {entry.message}
                        </span>
                        <span className="text-[#69768E] shrink-0">
                          {new Date(entry.timestamp).toLocaleTimeString(
                            'pt-BR',
                            { hour: '2-digit', minute: '2-digit', second: '2-digit' }
                          )}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 4: CONNECTION INSTRUCTIONS */}
          {activeTab === 'guide' && (
            <div className="rounded-xl bg-[#131923] border border-[#283244] p-3 flex flex-col gap-2.5 text-xs text-[#A7B3C7]">
              <div>
                <h3 className="font-orbitron font-bold text-xs text-[#00E5FF]">
                  Instruções de Conexão · ROXO Scanner Bluetooth OBD2 2.1
                </h3>
                <p className="mt-1 leading-relaxed">
                  Siga os passos abaixo para parear o scanner automotivo ROXO OBD2
                  (chip ELM327 v2.1) e ler os dados em tempo real da injeção
                  eletrônica no painel ou via aplicativo no Android.
                </p>
              </div>

              <ol className="flex flex-col gap-2 list-decimal list-inside text-[#F2F6FF]">
                <li className="leading-snug">
                  <strong className="text-[#00E5FF]">Encaixe na porta OBD2:</strong>{' '}
                  <span className="text-[#A7B3C7]">
                    Com o carro desligado, conecte o scanner ROXO no conector de
                    16 pinos (geralmente abaixo do volante ou perto da caixa de
                    fusíveis). O LED vermelho do adaptador deve acender.
                  </span>
                </li>
                <li className="leading-snug">
                  <strong className="text-[#00E5FF]">Ligue a ignição:</strong>{' '}
                  <span className="text-[#A7B3C7]">
                    Gire a chave para a posição de painel aceso (ou dê partida no
                    motor para monitorar alternador, sonda lambda, RPM e consumo).
                  </span>
                </li>
                <li className="leading-snug">
                  <strong className="text-[#00E5FF]">Pareie no Bluetooth:</strong>{' '}
                  <span className="text-[#A7B3C7]">
                    Abra as configurações de Bluetooth do celular ou multimídia
                    Android, busque por <span className="font-mono-tech text-[#F2F6FF]">OBDII</span>,{' '}
                    <span className="font-mono-tech text-[#F2F6FF]">ROXO OBD2</span> ou{' '}
                    <span className="font-mono-tech text-[#F2F6FF]">ELM327</span> e confirme o PIN{' '}
                    <span className="font-mono-tech text-[#E6FF2B]">1234</span> (ou{' '}
                    <span className="font-mono-tech text-[#E6FF2B]">0000</span>).
                  </span>
                </li>
                <li className="leading-snug">
                  <strong className="text-[#00E5FF]">Escolha o modo de conexão:</strong>{' '}
                  <span className="text-[#A7B3C7]">
                    Para adaptadores Bluetooth 4.0/BLE, toque em{' '}
                    <strong className="text-[#F2F6FF]">Bluetooth BLE</strong> acima.
                    Em computadores (Chrome/Edge) com scanner Bluetooth 2.1 Classic (SPP),
                    toque em <strong className="text-[#F2F6FF]">Serial BT 2.1</strong> e
                    selecione a porta COM criada pelo pareamento.
                  </span>
                </li>
                <li className="leading-snug">
                  <strong className="text-[#00E5FF]">Uso no Android / Apps OBD2:</strong>{' '}
                  <span className="text-[#A7B3C7]">
                    Navegadores móveis ainda restringem acesso direto ao perfil antigo
                    Bluetooth 2.1 SPP. No Android, utilize o scanner pareado nos apps{' '}
                    <strong className="text-[#F2F6FF]">Torque</strong> ou{' '}
                    <strong className="text-[#F2F6FF]">Car Scanner ELM OBD2</strong> (Protocolo
                    Automático ISO 15765-4 CAN / ISO 9141-2), ou use{' '}
                    <strong className="text-[#F2F6FF]">Simular OBD2</strong> aqui no cockpit
                    para validar todos os medidores e alertas de voz.
                  </span>
                </li>
              </ol>

              <div className="rounded-lg bg-[#070A10] border border-[#283244] px-2.5 py-2 font-mono-tech text-[10.5px] text-[#A7B3C7] flex flex-wrap items-center justify-between gap-2">
                <span>
                  Web Bluetooth neste navegador:{' '}
                  <strong className={supportsWebBluetooth ? 'text-[#22E65A]' : 'text-[#FF4D55]'}>
                    {supportsWebBluetooth ? 'SUPORTADO' : 'INDISPONÍVEL'}
                  </strong>
                </span>
                <span>
                  Serial BT 2.1 (SPP):{' '}
                  <strong className={supportsWebSerial ? 'text-[#22E65A]' : 'text-[#E6FF2B]'}>
                    {supportsWebSerial ? 'SUPORTADO' : 'DESKTOP CHROME/EDGE'}
                  </strong>
                </span>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
};
