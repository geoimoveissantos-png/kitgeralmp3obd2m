export type ObdConnectionMode =
  | 'disconnected'
  | 'ble'
  | 'serial'
  | 'simulation';

export type ObdSimulationScenario =
  | 'normal'
  | 'overheat'
  | 'high_rpm'
  | 'low_voltage'
  | 'dtc_fault';

export type FuelMixtureStatus =
  | 'Malha Fechada · Estequiométrica'
  | 'Malha Aberta · Aquecimento'
  | 'Mistura Rica (Excesso)'
  | 'Mistura Pobre (Falta)'
  | 'Corte em Desaceleração';

export interface ObdDtcFault {
  code: string;
  description: string;
  system: string;
  severity: 'warning' | 'critical';
}

export interface ObdTelemetrySnapshot {
  timestamp: number;
  // Motor e desempenho
  rpm: number;
  speedKmh: number;
  engineLoadPercent: number;
  throttlePositionPercent: number;
  ignitionTimingDeg: number;
  // Temperaturas
  coolantTempC: number;
  intakeAirTempC: number;
  oilTempC: number | null;
  fuelTempC: number | null;
  // Sistema de combustível e emissões
  instantFuelKmL: number;
  averageFuelKmL: number;
  lambdaVoltageV: number;
  shortTermFuelTrimPercent: number;
  mapKpa: number;
  mafGramsPerSec: number;
  fuelMixtureStatus: FuelMixtureStatus;
  // Parte elétrica
  batteryVoltageV: number;
  alternatorVoltageV: number;
  alternatorCharging: boolean;
  // Códigos de falha e estado MIL
  milOn: boolean;
  dtcs: ObdDtcFault[];
}

export interface ObdAlertThresholds {
  maxCoolantTempC: number;
  maxIntakeTempC: number;
  maxOilTempC: number;
  maxRpm: number;
  maxSpeedKmh: number;
  maxEngineLoadPercent: number;
  minBatteryVoltageV: number;
  maxAlternatorVoltageV: number;
}

export interface ObdActiveAlert {
  id: string;
  parameter: string;
  severity: 'warning' | 'critical';
  currentValue: string;
  limitValue: string;
  voiceMessage: string;
  triggeredAt: number;
}

export const DEFAULT_OBD_THRESHOLDS: ObdAlertThresholds = {
  maxCoolantTempC: 102,
  maxIntakeTempC: 60,
  maxOilTempC: 120,
  maxRpm: 6200,
  maxSpeedKmh: 120,
  maxEngineLoadPercent: 92,
  minBatteryVoltageV: 12.1,
  maxAlternatorVoltageV: 15.0,
};

export const INITIAL_OBD_TELEMETRY: ObdTelemetrySnapshot = {
  timestamp: Date.now(),
  rpm: 840,
  speedKmh: 0,
  engineLoadPercent: 21,
  throttlePositionPercent: 12,
  ignitionTimingDeg: 11.5,
  coolantTempC: 88,
  intakeAirTempC: 31,
  oilTempC: 91,
  fuelTempC: 36,
  instantFuelKmL: 0,
  averageFuelKmL: 11.4,
  lambdaVoltageV: 0.48,
  shortTermFuelTrimPercent: 1.5,
  mapKpa: 34,
  mafGramsPerSec: 3.1,
  fuelMixtureStatus: 'Malha Fechada · Estequiométrica',
  batteryVoltageV: 12.6,
  alternatorVoltageV: 14.2,
  alternatorCharging: true,
  milOn: false,
  dtcs: [],
};

export const COMMON_OBD_DTC_CATALOG: Record<
  string,
  Omit<ObdDtcFault, 'code'>
> = {
  P0101: {
    description: 'Falha de faixa/desempenho no sensor de fluxo de ar (MAF)',
    system: 'Admissão / Ar',
    severity: 'warning',
  },
  P0106: {
    description: 'Pressão absoluta do coletor (MAP) fora de especificação',
    system: 'Admissão / MAP',
    severity: 'warning',
  },
  P0113: {
    description: 'Sinal alto no sensor de temperatura do ar de admissão (IAT)',
    system: 'Admissão / Temperatura',
    severity: 'warning',
  },
  P0118: {
    description: 'Temperatura alta ou circuito aberto no sensor do radiador (ECT)',
    system: 'Arrefecimento',
    severity: 'critical',
  },
  P0130: {
    description: 'Mau funcionamento no circuito da sonda lambda (Banco 1 Sensor 1)',
    system: 'Emissões / Lambda',
    severity: 'warning',
  },
  P0135: {
    description: 'Falha no aquecedor da sonda lambda (Banco 1 Sensor 1)',
    system: 'Emissões / Lambda',
    severity: 'warning',
  },
  P0171: {
    description: 'Mistura ar/combustível muito pobre (Banco 1)',
    system: 'Injeção Eletrônica',
    severity: 'critical',
  },
  P0172: {
    description: 'Mistura ar/combustível muito rica (Banco 1)',
    system: 'Injeção Eletrônica',
    severity: 'warning',
  },
  P0300: {
    description: 'Falha de ignição aleatória / múltipla nos cilindros',
    system: 'Ignição / Combustão',
    severity: 'critical',
  },
  P0301: {
    description: 'Falha de combustão detectada no cilindro 1',
    system: 'Ignição / Cilindro 1',
    severity: 'critical',
  },
  P0420: {
    description: 'Eficiência do catalisador abaixo do limite mínimo (Banco 1)',
    system: 'Escapamento / Emissões',
    severity: 'warning',
  },
  P0562: {
    description: 'Tensão baixa detectada no sistema elétrico / módulo ECU',
    system: 'Parte Elétrica',
    severity: 'critical',
  },
};

export function describeDtcCode(code: string): ObdDtcFault {
  const normalized = code.trim().toUpperCase();
  const known = COMMON_OBD_DTC_CATALOG[normalized];
  if (known) {
    return { code: normalized, ...known };
  }
  const prefix = normalized[0];
  const system =
    prefix === 'P'
      ? 'Trem de Força / Injeção'
      : prefix === 'C'
        ? 'Chassi / Freios'
        : prefix === 'B'
          ? 'Carroceria'
          : 'Rede CAN / Comunicação';
  return {
    code: normalized,
    description: `Código de falha OBD2 genérico (${normalized}) detectado pela ECU`,
    system,
    severity: normalized.startsWith('P03') || normalized.startsWith('P01') ? 'critical' : 'warning',
  };
}

/**
 * Extracts compact hex byte array from an ELM327 response for a given Mode+PID (e.g. "410C").
 */
export function extractObdPayloadBytes(
  rawResponse: string,
  expectedHeaderHex: string
): number[] | null {
  const cleaned = rawResponse
    .replace(/[^0-9A-Fa-f]/g, '')
    .toUpperCase();
  const header = expectedHeaderHex.toUpperCase();
  const idx = cleaned.indexOf(header);
  if (idx === -1) return null;
  const tail = cleaned.slice(idx + header.length);
  const bytes: number[] = [];
  for (let i = 0; i + 1 < tail.length; i += 2) {
    const val = Number.parseInt(tail.slice(i, i + 2), 16);
    if (!Number.isNaN(val)) bytes.push(val);
  }
  return bytes;
}

/**
 * Decodes Mode 03 DTC response bytes into standard OBD2 codes like P0300.
 */
export function parseMode03Dtcs(rawResponse: string): ObdDtcFault[] {
  const cleaned = rawResponse
    .replace(/[^0-9A-Fa-f]/g, '')
    .toUpperCase();
  const idx = cleaned.indexOf('43');
  if (idx === -1) return [];
  const data = cleaned.slice(idx + 2);
  const codes = new Set<string>();
  const prefixes = ['P', 'C', 'B', 'U'];

  for (let i = 0; i + 3 < data.length; i += 4) {
    const pair = data.slice(i, i + 4);
    if (pair === '0000') continue;
    const firstNibble = Number.parseInt(pair[0], 16);
    if (Number.isNaN(firstNibble)) continue;
    const letter = prefixes[(firstNibble >> 2) & 0x03];
    const secondChar = (firstNibble & 0x03).toString(16).toUpperCase();
    const code = `${letter}${secondChar}${pair.slice(1)}`;
    codes.add(code);
  }

  return Array.from(codes).map(describeDtcCode);
}

export function evaluateObdAlerts(
  snapshot: ObdTelemetrySnapshot,
  thresholds: ObdAlertThresholds
): ObdActiveAlert[] {
  const alerts: ObdActiveAlert[] = [];
  const now = snapshot.timestamp;

  if (snapshot.coolantTempC > thresholds.maxCoolantTempC) {
    alerts.push({
      id: 'coolant_high',
      parameter: 'Temperatura do Radiador',
      severity: 'critical',
      currentValue: `${snapshot.coolantTempC.toFixed(0)} °C`,
      limitValue: `${thresholds.maxCoolantTempC} °C`,
      voiceMessage: `Alerta crítico KITT! Temperatura do líquido de arrefecimento atingiu ${snapshot.coolantTempC.toFixed(0)} graus Celsius, acima do limite seguro de ${thresholds.maxCoolantTempC} graus.`,
      triggeredAt: now,
    });
  }

  if (snapshot.intakeAirTempC > thresholds.maxIntakeTempC) {
    alerts.push({
      id: 'intake_high',
      parameter: 'Ar de Admissão',
      severity: 'warning',
      currentValue: `${snapshot.intakeAirTempC.toFixed(0)} °C`,
      limitValue: `${thresholds.maxIntakeTempC} °C`,
      voiceMessage: `Atenção motorista. Temperatura do ar de admissão elevada em ${snapshot.intakeAirTempC.toFixed(0)} graus Celsius.`,
      triggeredAt: now,
    });
  }

  if (
    snapshot.oilTempC !== null &&
    snapshot.oilTempC > thresholds.maxOilTempC
  ) {
    alerts.push({
      id: 'oil_high',
      parameter: 'Temperatura do Óleo',
      severity: 'critical',
      currentValue: `${snapshot.oilTempC.toFixed(0)} °C`,
      limitValue: `${thresholds.maxOilTempC} °C`,
      voiceMessage: `Alerta de motor! Temperatura do óleo em ${snapshot.oilTempC.toFixed(0)} graus Celsius excedeu o limite seguro.`,
      triggeredAt: now,
    });
  }

  if (snapshot.rpm > thresholds.maxRpm) {
    alerts.push({
      id: 'rpm_high',
      parameter: 'Rotação do Motor',
      severity: 'critical',
      currentValue: `${Math.round(snapshot.rpm)} RPM`,
      limitValue: `${thresholds.maxRpm} RPM`,
      voiceMessage: `Alerta de rotação! Motor atingiu ${Math.round(snapshot.rpm)} RPM, ultrapassando a faixa segura de ${thresholds.maxRpm} giros.`,
      triggeredAt: now,
    });
  }

  if (snapshot.speedKmh > thresholds.maxSpeedKmh) {
    alerts.push({
      id: 'speed_high',
      parameter: 'Velocidade OBD2',
      severity: 'warning',
      currentValue: `${Math.round(snapshot.speedKmh)} km/h`,
      limitValue: `${thresholds.maxSpeedKmh} km/h`,
      voiceMessage: `Atenção! Velocidade real via scanner OBD2 em ${Math.round(snapshot.speedKmh)} quilômetros por hora, acima do limite configurado de ${thresholds.maxSpeedKmh}.`,
      triggeredAt: now,
    });
  }

  if (snapshot.engineLoadPercent > thresholds.maxEngineLoadPercent) {
    alerts.push({
      id: 'load_high',
      parameter: 'Carga do Motor',
      severity: 'warning',
      currentValue: `${Math.round(snapshot.engineLoadPercent)}%`,
      limitValue: `${thresholds.maxEngineLoadPercent}%`,
      voiceMessage: `Carga calculada do motor em ${Math.round(snapshot.engineLoadPercent)} por cento, operando próximo ao limite máximo.`,
      triggeredAt: now,
    });
  }

  const effectiveVoltage = snapshot.alternatorCharging
    ? snapshot.alternatorVoltageV
    : snapshot.batteryVoltageV;

  if (effectiveVoltage < thresholds.minBatteryVoltageV) {
    alerts.push({
      id: 'voltage_low',
      parameter: 'Tensão Elétrica',
      severity: 'critical',
      currentValue: `${effectiveVoltage.toFixed(1)} V`,
      limitValue: `≥ ${thresholds.minBatteryVoltageV.toFixed(1)} V`,
      voiceMessage: `Alerta elétrico! Tensão da bateria ou alternador caiu para ${effectiveVoltage.toFixed(1)} volts, abaixo do nível seguro.`,
      triggeredAt: now,
    });
  } else if (effectiveVoltage > thresholds.maxAlternatorVoltageV) {
    alerts.push({
      id: 'voltage_high',
      parameter: 'Sobrecarga Alternador',
      severity: 'critical',
      currentValue: `${effectiveVoltage.toFixed(1)} V`,
      limitValue: `≤ ${thresholds.maxAlternatorVoltageV.toFixed(1)} V`,
      voiceMessage: `Alerta crítico no alternador! Sobretensão elétrica detectada em ${effectiveVoltage.toFixed(1)} volts.`,
      triggeredAt: now,
    });
  }

  if (snapshot.milOn || snapshot.dtcs.length > 0) {
    const firstCode = snapshot.dtcs[0]?.code ?? 'P0300';
    const extraCount =
      snapshot.dtcs.length > 1 ? ` e mais ${snapshot.dtcs.length - 1}` : '';
    alerts.push({
      id: `dtc_${firstCode}`,
      parameter: 'Injeção Eletrônica (DTC)',
      severity: 'critical',
      currentValue: `${snapshot.dtcs.length || 1} falha(s) · ${firstCode}`,
      limitValue: '0 falhas',
      voiceMessage: `Luz da injeção acesa! Código de falha ${firstCode}${extraCount} registrado na central eletrônica.`,
      triggeredAt: now,
    });
  }

  return alerts;
}
