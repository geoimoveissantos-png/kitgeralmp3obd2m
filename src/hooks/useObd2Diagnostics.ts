import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_OBD_THRESHOLDS,
  INITIAL_OBD_TELEMETRY,
  ObdActiveAlert,
  ObdAlertThresholds,
  ObdConnectionMode,
  ObdSimulationScenario,
  ObdTelemetrySnapshot,
  evaluateObdAlerts,
} from '../models/obd2Models';
import {
  ObdTransport,
  clearElm327Dtcs,
  connectElm327Ble,
  connectElm327Serial,
  generateSimulatedObdSnapshot,
  getBrowserObdCapabilities,
  pollLiveElm327Snapshot,
  readElm327Dtcs,
} from '../services/obd2BluetoothService';

const ALERT_VOICE_COOLDOWN_MS = 20000;

export interface ObdAlertLogEntry {
  id: string;
  parameter: string;
  severity: 'warning' | 'critical';
  message: string;
  timestamp: number;
}

export function useObd2Diagnostics(
  onVoiceAlert: (message: string, tag: string) => void
) {
  const onVoiceAlertRef = useRef(onVoiceAlert);
  onVoiceAlertRef.current = onVoiceAlert;

  const [connectionMode, setConnectionMode] =
    useState<ObdConnectionMode>('disconnected');
  const [deviceLabel, setDeviceLabel] = useState<string>(
    'ROXO OBD2 v2.1 · Desconectado'
  );
  const [isConnecting, setIsConnecting] = useState(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [telemetry, setTelemetry] = useState<ObdTelemetrySnapshot>(
    INITIAL_OBD_TELEMETRY
  );
  const [thresholds, setThresholds] = useState<ObdAlertThresholds>(
    DEFAULT_OBD_THRESHOLDS
  );
  const [voiceAlertsEnabled, setVoiceAlertsEnabled] = useState(true);
  const [simulationScenario, setSimulationScenario] =
    useState<ObdSimulationScenario>('normal');
  const [isDtcBusy, setIsDtcBusy] = useState(false);
  const [dtcStatusNotice, setDtcStatusNotice] = useState<string | null>(null);
  const [alertLog, setAlertLog] = useState<ObdAlertLogEntry[]>([]);

  const transportRef = useRef<ObdTransport | null>(null);
  const telemetryRef = useRef(telemetry);
  telemetryRef.current = telemetry;
  const thresholdsRef = useRef(thresholds);
  thresholdsRef.current = thresholds;
  const voiceAlertsEnabledRef = useRef(voiceAlertsEnabled);
  voiceAlertsEnabledRef.current = voiceAlertsEnabled;

  const rollingFuelRef = useRef<number[]>([]);
  const simTickRef = useRef(0);
  const simClearedDtcRef = useRef(false);
  const lastSpokenAlertRef = useRef<Map<string, number>>(new Map());

  const capabilities = useMemo(() => getBrowserObdCapabilities(), []);

  const activeAlerts: ObdActiveAlert[] = useMemo(() => {
    if (connectionMode === 'disconnected') return [];
    return evaluateObdAlerts(telemetry, thresholds);
  }, [connectionMode, telemetry, thresholds]);

  const dispatchAlertVoices = useCallback((snapshot: ObdTelemetrySnapshot) => {
    const alerts = evaluateObdAlerts(snapshot, thresholdsRef.current);
    if (alerts.length === 0) return;

    const now = Date.now();
    const spokenNow: ObdActiveAlert[] = [];

    for (const alert of alerts) {
      const last = lastSpokenAlertRef.current.get(alert.id) ?? 0;
      if (now - last >= ALERT_VOICE_COOLDOWN_MS) {
        lastSpokenAlertRef.current.set(alert.id, now);
        spokenNow.push(alert);
      }
    }

    if (spokenNow.length > 0) {
      const primary = spokenNow[0];
      setAlertLog((prev) =>
        [
          ...spokenNow.map((a) => ({
            id: `${a.id}_${now}`,
            parameter: a.parameter,
            severity: a.severity,
            message: a.voiceMessage,
            timestamp: now,
          })),
          ...prev,
        ].slice(0, 12)
      );

      if (voiceAlertsEnabledRef.current) {
        onVoiceAlertRef.current(
          primary.voiceMessage,
          primary.severity === 'critical' ? 'ALERTA CRÍTICO OBD2' : 'ALERTA OBD2'
        );
      }
    }
  }, []);

  const disconnect = useCallback(async (silent = false) => {
    const active = transportRef.current;
    transportRef.current = null;
    if (active) {
      try {
        await active.disconnect();
      } catch {
        // Ignore disconnect cleanup error
      }
    }
    setConnectionMode('disconnected');
    setDeviceLabel('ROXO OBD2 v2.1 · Desconectado');
    setDtcStatusNotice(null);
    if (!silent) {
      onVoiceAlertRef.current(
        'Scanner Bluetooth OBD2 desconectado do painel de diagnósticos.',
        'OBD2 OFFLINE'
      );
    }
  }, []);

  const connectBle = useCallback(async () => {
    setConnectionError(null);
    setDtcStatusNotice(null);
    setIsConnecting(true);
    try {
      await disconnect(true);
      rollingFuelRef.current = [];
      lastSpokenAlertRef.current.clear();

      const transport = await connectElm327Ble(() => {
        transportRef.current = null;
        setConnectionMode('disconnected');
        setDeviceLabel('ROXO OBD2 v2.1 · Conexão perdida');
        setConnectionError('Conexão Bluetooth BLE com o scanner foi encerrada.');
      });

      transportRef.current = transport;
      setConnectionMode('ble');
      setDeviceLabel(transport.deviceLabel);

      const initialDtcs = await readElm327Dtcs(transport).catch(() => []);
      const firstSnap = await pollLiveElm327Snapshot(
        transport,
        { ...INITIAL_OBD_TELEMETRY, dtcs: initialDtcs },
        rollingFuelRef.current
      );
      setTelemetry(firstSnap);
      onVoiceAlertRef.current(
        `Scanner ${transport.deviceLabel} conectado via Bluetooth. Leitura OBD2 em tempo real iniciada.`,
        'OBD2 CONECTADO'
      );
      dispatchAlertVoices(firstSnap);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Não foi possível parear o scanner OBD2 via Web Bluetooth.';
      setConnectionError(msg);
      setConnectionMode('disconnected');
    } finally {
      setIsConnecting(false);
    }
  }, [disconnect, dispatchAlertVoices]);

  const connectSerial = useCallback(async () => {
    setConnectionError(null);
    setDtcStatusNotice(null);
    setIsConnecting(true);
    try {
      await disconnect(true);
      rollingFuelRef.current = [];
      lastSpokenAlertRef.current.clear();

      const transport = await connectElm327Serial(() => {
        transportRef.current = null;
        setConnectionMode('disconnected');
        setDeviceLabel('ROXO OBD2 v2.1 · Porta fechada');
        setConnectionError('Conexão serial Bluetooth SPP foi encerrada.');
      });

      transportRef.current = transport;
      setConnectionMode('serial');
      setDeviceLabel(transport.deviceLabel);

      const initialDtcs = await readElm327Dtcs(transport).catch(() => []);
      const firstSnap = await pollLiveElm327Snapshot(
        transport,
        { ...INITIAL_OBD_TELEMETRY, dtcs: initialDtcs },
        rollingFuelRef.current
      );
      setTelemetry(firstSnap);
      onVoiceAlertRef.current(
        'Scanner ROXO OBD2 2.1 conectado via porta serial Bluetooth. Telemetria ativa.',
        'OBD2 SERIAL ON'
      );
      dispatchAlertVoices(firstSnap);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Falha ao abrir porta serial Bluetooth OBD2.';
      setConnectionError(msg);
      setConnectionMode('disconnected');
    } finally {
      setIsConnecting(false);
    }
  }, [disconnect, dispatchAlertVoices]);

  const startSimulation = useCallback(
    async (scenario: ObdSimulationScenario = simulationScenario) => {
      setConnectionError(null);
      setDtcStatusNotice(null);
      if (transportRef.current) {
        await disconnect(true);
      }
      simTickRef.current = 0;
      simClearedDtcRef.current = false;
      lastSpokenAlertRef.current.clear();
      setSimulationScenario(scenario);
      setConnectionMode('simulation');
      setDeviceLabel('ROXO OBD2 v2.1 · Simulação Ativa');

      const snap = generateSimulatedObdSnapshot(scenario, 1, false);
      setTelemetry(snap);
      if (scenario === 'normal') {
        onVoiceAlertRef.current(
          'Simulador de telemetria ROXO OBD2 ativado. Todos os índices do motor estão dentro da faixa normal.',
          'OBD2 SIMULAÇÃO'
        );
      } else {
        dispatchAlertVoices(snap);
      }
    },
    [disconnect, dispatchAlertVoices, simulationScenario]
  );

  const changeSimulationScenario = useCallback(
    (scenario: ObdSimulationScenario) => {
      simClearedDtcRef.current = false;
      lastSpokenAlertRef.current.clear();
      setDtcStatusNotice(null);
      setSimulationScenario(scenario);
      if (connectionMode === 'simulation') {
        const snap = generateSimulatedObdSnapshot(
          scenario,
          ++simTickRef.current,
          false
        );
        setTelemetry(snap);
        dispatchAlertVoices(snap);
      } else {
        startSimulation(scenario);
      }
    },
    [connectionMode, dispatchAlertVoices, startSimulation]
  );

  // Live polling effect for BLE / Serial / Simulation
  useEffect(() => {
    if (connectionMode === 'disconnected') return;

    if (connectionMode === 'simulation') {
      const id = window.setInterval(() => {
        simTickRef.current += 1;
        const snap = generateSimulatedObdSnapshot(
          simulationScenario,
          simTickRef.current,
          simClearedDtcRef.current
        );
        setTelemetry(snap);
        dispatchAlertVoices(snap);
      }, 1100);
      return () => window.clearInterval(id);
    }

    let cancelled = false;
    let inFlight = false;
    const id = window.setInterval(async () => {
      const transport = transportRef.current;
      if (!transport || inFlight || cancelled) return;
      inFlight = true;
      try {
        const nextSnap = await pollLiveElm327Snapshot(
          transport,
          telemetryRef.current,
          rollingFuelRef.current
        );
        if (!cancelled) {
          setTelemetry(nextSnap);
          dispatchAlertVoices(nextSnap);
        }
      } catch (err: unknown) {
        if (!cancelled) {
          setConnectionError(
            err instanceof Error ? err.message : 'Erro ao ler dados PID OBD2.'
          );
        }
      } finally {
        inFlight = false;
      }
    }, 1250);

    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [connectionMode, dispatchAlertVoices, simulationScenario]);

  useEffect(() => {
    return () => {
      transportRef.current?.disconnect().catch(() => {});
    };
  }, []);

  const readDtcs = useCallback(async () => {
    setDtcStatusNotice(null);
    if (connectionMode === 'simulation') {
      setIsDtcBusy(true);
      window.setTimeout(() => {
        const snap = generateSimulatedObdSnapshot(
          simulationScenario,
          simTickRef.current,
          simClearedDtcRef.current
        );
        setTelemetry(snap);
        setIsDtcBusy(false);
        const msg =
          snap.dtcs.length > 0
            ? `${snap.dtcs.length} código(s) DTC lido(s): ${snap.dtcs.map((d) => d.code).join(', ')}.`
            : 'Varredura concluída: nenhum código de erro armazenado na ECU.';
        setDtcStatusNotice(msg);
        onVoiceAlertRef.current(msg, 'LEITURA DTC');
      }, 450);
      return;
    }

    const transport = transportRef.current;
    if (!transport) return;
    setIsDtcBusy(true);
    try {
      const dtcs = await readElm327Dtcs(transport);
      setTelemetry((prev) => ({
        ...prev,
        milOn: dtcs.length > 0 || prev.milOn,
        dtcs,
      }));
      const msg =
        dtcs.length > 0
          ? `Detectados ${dtcs.length} código(s) de falha: ${dtcs.map((d) => d.code).join(', ')}.`
          : 'Nenhum código de falha (DTC) encontrado na central.';
      setDtcStatusNotice(msg);
      onVoiceAlertRef.current(msg, 'LEITURA DTC');
    } catch (err: unknown) {
      setConnectionError(
        err instanceof Error ? err.message : 'Falha ao ler códigos DTC.'
      );
    } finally {
      setIsDtcBusy(false);
    }
  }, [connectionMode, simulationScenario]);

  const clearDtcs = useCallback(async () => {
    setDtcStatusNotice(null);
    if (connectionMode === 'simulation') {
      setIsDtcBusy(true);
      window.setTimeout(() => {
        simClearedDtcRef.current = true;
        setTelemetry((prev) => ({ ...prev, milOn: false, dtcs: [] }));
        setIsDtcBusy(false);
        const msg =
          'Códigos de erro apagados e luz da injeção eletrônica resetada na simulação.';
        setDtcStatusNotice(msg);
        onVoiceAlertRef.current(msg, 'RESET DTC');
      }, 500);
      return;
    }

    const transport = transportRef.current;
    if (!transport) return;
    setIsDtcBusy(true);
    try {
      const ok = await clearElm327Dtcs(transport);
      if (ok) {
        setTelemetry((prev) => ({ ...prev, milOn: false, dtcs: [] }));
        const msg =
          'Comando Mode 04 enviado: alertas de falha e luz da injeção apagados na ECU.';
        setDtcStatusNotice(msg);
        onVoiceAlertRef.current(msg, 'RESET DTC');
      } else {
        setDtcStatusNotice(
          'ECU recusou limpeza de falhas. Verifique se a ignição está ligada com motor desligado.'
        );
      }
    } catch (err: unknown) {
      setConnectionError(
        err instanceof Error ? err.message : 'Falha ao apagar DTCs na ECU.'
      );
    } finally {
      setIsDtcBusy(false);
    }
  }, [connectionMode]);

  const updateThreshold = useCallback(
    <K extends keyof ObdAlertThresholds>(key: K, value: number) => {
      if (!Number.isFinite(value)) return;
      lastSpokenAlertRef.current.clear();
      setThresholds((prev) => ({ ...prev, [key]: value }));
    },
    []
  );

  const resetThresholds = useCallback(() => {
    lastSpokenAlertRef.current.clear();
    setThresholds(DEFAULT_OBD_THRESHOLDS);
  }, []);

  return {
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
    capabilities,
    setVoiceAlertsEnabled,
    connectBle,
    connectSerial,
    startSimulation,
    changeSimulationScenario,
    disconnect,
    readDtcs,
    clearDtcs,
    updateThreshold,
    resetThresholds,
  };
}
