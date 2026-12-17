import {
  FuelMixtureStatus,
  ObdDtcFault,
  ObdSimulationScenario,
  ObdTelemetrySnapshot,
  describeDtcCode,
  extractObdPayloadBytes,
  parseMode03Dtcs,
} from '../models/obd2Models';

interface BleCharacteristicLike {
  uuid: string;
  properties: {
    write?: boolean;
    writeWithoutResponse?: boolean;
    notify?: boolean;
    indicate?: boolean;
  };
  value?: DataView;
  startNotifications: () => Promise<BleCharacteristicLike>;
  stopNotifications?: () => Promise<BleCharacteristicLike>;
  addEventListener: (
    type: string,
    listener: (ev: { target?: { value?: DataView } }) => void
  ) => void;
  removeEventListener?: (
    type: string,
    listener: (ev: { target?: { value?: DataView } }) => void
  ) => void;
  writeValue: (value: BufferSource) => Promise<void>;
  writeValueWithoutResponse?: (value: BufferSource) => Promise<void>;
}

interface BleServiceLike {
  uuid: string;
  getCharacteristics: () => Promise<BleCharacteristicLike[]>;
}

interface BleGattServerLike {
  connected: boolean;
  connect: () => Promise<BleGattServerLike>;
  disconnect: () => void;
  getPrimaryServices: () => Promise<BleServiceLike[]>;
}

interface BleDeviceLike {
  name?: string;
  gatt?: BleGattServerLike;
  addEventListener: (type: string, listener: () => void) => void;
}

interface SerialPortLike {
  readable: ReadableStream<Uint8Array> | null;
  writable: WritableStream<Uint8Array> | null;
  open: (options: { baudRate: number }) => Promise<void>;
  close: () => Promise<void>;
}

const KNOWN_BLE_SERVICES = [
  '0000fff0-0000-1000-8000-00805f9b34fb',
  '0000ffe0-0000-1000-8000-00805f9b34fb',
  '6e400001-b5a3-f393-e0a9-e50e24dcca9e',
  'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
  '000018f0-0000-1000-8000-00805f9b34fb',
];

export function getBrowserObdCapabilities() {
  const nav =
    typeof navigator !== 'undefined'
      ? (navigator as unknown as {
          bluetooth?: { requestDevice: (opts: unknown) => Promise<BleDeviceLike> };
          serial?: { requestPort: () => Promise<SerialPortLike> };
        })
      : {};
  return {
    supportsWebBluetooth: Boolean(nav.bluetooth),
    supportsWebSerial: Boolean(nav.serial),
    isSecureContext:
      typeof window !== 'undefined' ? Boolean(window.isSecureContext) : false,
  };
}

export interface ObdTransport {
  sendCommand: (cmd: string, timeoutMs?: number) => Promise<string>;
  disconnect: () => Promise<void>;
  deviceLabel: string;
}

/**
 * Connects to a BLE-capable ELM327 adapter via Web Bluetooth GATT.
 */
export async function connectElm327Ble(
  onUnexpectedDisconnect: () => void
): Promise<ObdTransport> {
  const nav = navigator as unknown as {
    bluetooth?: {
      requestDevice: (opts: {
        filters?: Array<{ namePrefix?: string; services?: string[] }>;
        acceptAllDevices?: boolean;
        optionalServices?: string[];
      }) => Promise<BleDeviceLike>;
    };
  };

  if (!nav.bluetooth) {
    throw new Error(
      'Web Bluetooth não está disponível neste navegador. Use Chrome/Edge em contexto HTTPS ou o modo Serial BT 2.1.'
    );
  }

  const device = await nav.bluetooth.requestDevice({
    acceptAllDevices: true,
    optionalServices: KNOWN_BLE_SERVICES,
  });

  if (!device.gatt) {
    throw new Error('Dispositivo Bluetooth não expôs perfil GATT.');
  }

  device.addEventListener('gattserverdisconnected', () => {
    onUnexpectedDisconnect();
  });

  const server = await device.gatt.connect();
  const services = await server.getPrimaryServices();

  let writeChar: BleCharacteristicLike | null = null;
  let notifyChar: BleCharacteristicLike | null = null;

  for (const service of services) {
    const chars = await service.getCharacteristics();
    for (const ch of chars) {
      if (!writeChar && (ch.properties.write || ch.properties.writeWithoutResponse)) {
        writeChar = ch;
      }
      if (!notifyChar && (ch.properties.notify || ch.properties.indicate)) {
        notifyChar = ch;
      }
    }
    if (writeChar && notifyChar) break;
  }

  if (!writeChar || !notifyChar) {
    server.disconnect();
    throw new Error(
      'Serviço serial BLE do ELM327 não encontrado. Adaptadores Bluetooth 2.1 Classic (SPP) exigem conexão via Porta Serial BT ou aplicativo ponte Android (Torque / Car Scanner).'
    );
  }

  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  let buffer = '';
  let pendingResolve: ((resp: string) => void) | null = null;
  let pendingTimer: number | null = null;

  const onNotify = (ev: { target?: { value?: DataView } }) => {
    const dv = ev.target?.value;
    if (!dv) return;
    buffer += decoder.decode(dv, { stream: true });
    if (buffer.includes('>') && pendingResolve) {
      const done = pendingResolve;
      const result = buffer.replace(/>/g, '').trim();
      buffer = '';
      pendingResolve = null;
      if (pendingTimer !== null) {
        window.clearTimeout(pendingTimer);
        pendingTimer = null;
      }
      done(result);
    }
  };

  await notifyChar.startNotifications();
  notifyChar.addEventListener('characteristicvaluechanged', onNotify);

  let queue = Promise.resolve();
  const sendCommand = (cmd: string, timeoutMs = 2200): Promise<string> => {
    const run = async () => {
      buffer = '';
      const bytes = encoder.encode(`${cmd.trim()}\r`);
      const respPromise = new Promise<string>((resolve) => {
        pendingResolve = resolve;
        pendingTimer = window.setTimeout(() => {
          if (pendingResolve === resolve) {
            const partial = buffer.replace(/>/g, '').trim();
            buffer = '';
            pendingResolve = null;
            pendingTimer = null;
            resolve(partial);
          }
        }, timeoutMs);
      });

      if (writeChar!.properties.writeWithoutResponse && writeChar!.writeValueWithoutResponse) {
        await writeChar!.writeValueWithoutResponse(bytes);
      } else {
        await writeChar!.writeValue(bytes);
      }
      return respPromise;
    };
    const next = queue.then(run, run);
    queue = next.then(
      () => undefined,
      () => undefined
    );
    return next;
  };

  await initializeElm327(sendCommand);

  return {
    deviceLabel: device.name || 'Scanner OBD2 BLE',
    sendCommand,
    disconnect: async () => {
      try {
        notifyChar?.removeEventListener?.('characteristicvaluechanged', onNotify);
        await notifyChar?.stopNotifications?.();
      } catch {
        // Ignore cleanup error
      }
      if (device.gatt?.connected) {
        device.gatt.disconnect();
      }
    },
  };
}

/**
 * Connects to a Bluetooth 2.1 Classic SPP ELM327 adapter paired as an OS Serial COM/RFCOMM port.
 */
export async function connectElm327Serial(
  onUnexpectedDisconnect: () => void
): Promise<ObdTransport> {
  const nav = navigator as unknown as {
    serial?: { requestPort: () => Promise<SerialPortLike> };
  };

  if (!nav.serial) {
    throw new Error(
      'Web Serial não suportada neste navegador. Disponível em Chrome/Edge Desktop para adaptadores Bluetooth 2.1 SPP pareados.'
    );
  }

  const port = await nav.serial.requestPort();
  try {
    await port.open({ baudRate: 38400 });
  } catch {
    await port.open({ baudRate: 9600 });
  }

  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  let reader: ReadableStreamDefaultReader<Uint8Array> | null =
    port.readable?.getReader() ?? null;
  let writer: WritableStreamDefaultWriter<Uint8Array> | null =
    port.writable?.getWriter() ?? null;

  if (!reader || !writer) {
    await port.close();
    throw new Error('Porta serial OBD2 não possui canais de leitura e escrita.');
  }

  let closed = false;
  let buffer = '';
  const pending: {
    resolve: ((resp: string) => void) | null;
    timer: number | null;
  } = {
    resolve: null,
    timer: null,
  };

  (async () => {
    try {
      while (!closed && reader) {
        const { value, done } = await reader.read();
        if (done) break;
        if (value) {
          buffer += decoder.decode(value, { stream: true });
          if (buffer.includes('>') && pending.resolve) {
            const resolveFn = pending.resolve;
            const res = buffer.replace(/>/g, '').trim();
            buffer = '';
            pending.resolve = null;
            if (pending.timer !== null) {
              window.clearTimeout(pending.timer);
              pending.timer = null;
            }
            resolveFn(res);
          }
        }
      }
    } catch {
      if (!closed) {
        onUnexpectedDisconnect();
      }
    }
  })();

  let queue = Promise.resolve();
  const sendCommand = (cmd: string, timeoutMs = 2200): Promise<string> => {
    const run = async () => {
      if (closed || !writer) return '';
      buffer = '';
      const respPromise = new Promise<string>((resolve) => {
        pending.resolve = resolve;
        pending.timer = window.setTimeout(() => {
          if (pending.resolve === resolve) {
            const partial = buffer.replace(/>/g, '').trim();
            buffer = '';
            pending.resolve = null;
            pending.timer = null;
            resolve(partial);
          }
        }, timeoutMs);
      });
      await writer.write(encoder.encode(`${cmd.trim()}\r`));
      return respPromise;
    };
    const next = queue.then(run, run);
    queue = next.then(
      () => undefined,
      () => undefined
    );
    return next;
  };

  await initializeElm327(sendCommand);

  return {
    deviceLabel: 'ROXO OBD2 v2.1 (Serial BT)',
    sendCommand,
    disconnect: async () => {
      closed = true;
      try {
        await reader?.cancel();
      } catch {
        // Ignore
      }
      try {
        reader?.releaseLock();
      } catch {
        // Ignore
      }
      try {
        writer?.releaseLock();
      } catch {
        // Ignore
      }
      try {
        await port.close();
      } catch {
        // Ignore
      }
    },
  };
}

async function initializeElm327(
  sendCommand: (cmd: string, timeoutMs?: number) => Promise<string>
) {
  await sendCommand('ATZ', 2500);
  await sendCommand('ATE0', 1200);
  await sendCommand('ATL0', 1200);
  await sendCommand('ATS0', 1200);
  await sendCommand('ATH0', 1200);
  await sendCommand('ATSP0', 1800);
}

function parseVoltageString(raw: string): number | null {
  const match = raw.match(/(\d+(?:\.\d+)?)\s*V?/i);
  if (!match) return null;
  const val = Number.parseFloat(match[1]);
  return Number.isFinite(val) ? val : null;
}

export async function pollLiveElm327Snapshot(
  transport: ObdTransport,
  prev: ObdTelemetrySnapshot,
  rollingFuelSamples: number[]
): Promise<ObdTelemetrySnapshot> {
  const [
    rpmRaw,
    speedRaw,
    coolantRaw,
    intakeRaw,
    loadRaw,
    throttleRaw,
    timingRaw,
    mapRaw,
    mafRaw,
    lambdaRaw,
    stftRaw,
    fuelStatusRaw,
    voltRaw,
    ecuVoltRaw,
    statusRaw,
    oilRaw,
    fuelTempRaw,
  ] = await Promise.all([
    transport.sendCommand('010C', 1400),
    transport.sendCommand('010D', 1400),
    transport.sendCommand('0105', 1400),
    transport.sendCommand('010F', 1400),
    transport.sendCommand('0104', 1400),
    transport.sendCommand('0111', 1400),
    transport.sendCommand('010E', 1400),
    transport.sendCommand('010B', 1400),
    transport.sendCommand('0110', 1400),
    transport.sendCommand('0114', 1400),
    transport.sendCommand('0106', 1400),
    transport.sendCommand('0103', 1400),
    transport.sendCommand('ATRV', 1200),
    transport.sendCommand('0142', 1200),
    transport.sendCommand('0101', 1200),
    transport.sendCommand('015C', 1000),
    transport.sendCommand('015E', 1000),
  ]);

  const rpmBytes = extractObdPayloadBytes(rpmRaw, '410C');
  const rpm =
    rpmBytes && rpmBytes.length >= 2
      ? Math.round((rpmBytes[0] * 256 + rpmBytes[1]) / 4)
      : prev.rpm;

  const speedBytes = extractObdPayloadBytes(speedRaw, '410D');
  const speedKmh =
    speedBytes && speedBytes.length >= 1 ? speedBytes[0] : prev.speedKmh;

  const coolantBytes = extractObdPayloadBytes(coolantRaw, '4105');
  const coolantTempC =
    coolantBytes && coolantBytes.length >= 1
      ? coolantBytes[0] - 40
      : prev.coolantTempC;

  const intakeBytes = extractObdPayloadBytes(intakeRaw, '410F');
  const intakeAirTempC =
    intakeBytes && intakeBytes.length >= 1
      ? intakeBytes[0] - 40
      : prev.intakeAirTempC;

  const loadBytes = extractObdPayloadBytes(loadRaw, '4104');
  const engineLoadPercent =
    loadBytes && loadBytes.length >= 1
      ? Math.round((loadBytes[0] * 100) / 255)
      : prev.engineLoadPercent;

  const throttleBytes = extractObdPayloadBytes(throttleRaw, '4111');
  const throttlePositionPercent =
    throttleBytes && throttleBytes.length >= 1
      ? Math.round((throttleBytes[0] * 100) / 255)
      : prev.throttlePositionPercent;

  const timingBytes = extractObdPayloadBytes(timingRaw, '410E');
  const ignitionTimingDeg =
    timingBytes && timingBytes.length >= 1
      ? Number(((timingBytes[0] / 2) - 64).toFixed(1))
      : prev.ignitionTimingDeg;

  const mapBytes = extractObdPayloadBytes(mapRaw, '410B');
  const mapKpa =
    mapBytes && mapBytes.length >= 1 ? mapBytes[0] : prev.mapKpa;

  const mafBytes = extractObdPayloadBytes(mafRaw, '4110');
  const mafGramsPerSec =
    mafBytes && mafBytes.length >= 2
      ? Number((((mafBytes[0] * 256 + mafBytes[1]) / 100)).toFixed(2))
      : Number(
          Math.max(
            1.8,
            (rpm * mapKpa * 0.00011) // Speed-density estimation when vehicle only reports MAP
          ).toFixed(2)
        );

  const lambdaBytes = extractObdPayloadBytes(lambdaRaw, '4114');
  const lambdaVoltageV =
    lambdaBytes && lambdaBytes.length >= 1
      ? Number((lambdaBytes[0] / 200).toFixed(2))
      : prev.lambdaVoltageV;

  const stftBytes = extractObdPayloadBytes(stftRaw, '4106');
  const shortTermFuelTrimPercent =
    stftBytes && stftBytes.length >= 1
      ? Number((((stftBytes[0] - 128) * 100) / 128).toFixed(1))
      : prev.shortTermFuelTrimPercent;

  const fuelStatusBytes = extractObdPayloadBytes(fuelStatusRaw, '4103');
  let fuelMixtureStatus: FuelMixtureStatus = prev.fuelMixtureStatus;
  if (fuelStatusBytes && fuelStatusBytes.length >= 1) {
    const code = fuelStatusBytes[0];
    if (code === 1) fuelMixtureStatus = 'Malha Aberta · Aquecimento';
    else if (code === 2) {
      if (shortTermFuelTrimPercent > 10) {
        fuelMixtureStatus = 'Mistura Pobre (Falta)';
      } else if (shortTermFuelTrimPercent < -10) {
        fuelMixtureStatus = 'Mistura Rica (Excesso)';
      } else {
        fuelMixtureStatus = 'Malha Fechada · Estequiométrica';
      }
    } else if (code === 4) fuelMixtureStatus = 'Corte em Desaceleração';
  }

  // Fuel consumption km/l from MAF (14.7g air per 1g fuel, ~740 g/L gasoline)
  const litersPerHour = (mafGramsPerSec * 3600) / (14.7 * 740);
  const instantFuelKmL =
    speedKmh > 2 && litersPerHour > 0.1
      ? Number(Math.min(40, speedKmh / litersPerHour).toFixed(1))
      : 0;

  if (instantFuelKmL > 0) {
    rollingFuelSamples.push(instantFuelKmL);
    if (rollingFuelSamples.length > 30) rollingFuelSamples.shift();
  }
  const averageFuelKmL =
    rollingFuelSamples.length > 0
      ? Number(
          (
            rollingFuelSamples.reduce((a, b) => a + b, 0) /
            rollingFuelSamples.length
          ).toFixed(1)
        )
      : prev.averageFuelKmL;

  const atrvVolt = parseVoltageString(voltRaw);
  const ecuVoltBytes = extractObdPayloadBytes(ecuVoltRaw, '4142');
  const ecuVolt =
    ecuVoltBytes && ecuVoltBytes.length >= 2
      ? Number(((ecuVoltBytes[0] * 256 + ecuVoltBytes[1]) / 1000).toFixed(2))
      : null;

  const measuredVolt = atrvVolt ?? ecuVolt ?? prev.alternatorVoltageV;
  const alternatorCharging = rpm > 450;
  const batteryVoltageV = alternatorCharging
    ? Number(Math.max(12.2, measuredVolt - 1.5).toFixed(1))
    : Number(measuredVolt.toFixed(1));
  const alternatorVoltageV = Number(measuredVolt.toFixed(1));

  const statusBytes = extractObdPayloadBytes(statusRaw, '4101');
  const milOn =
    statusBytes && statusBytes.length >= 1
      ? (statusBytes[0] & 0x80) !== 0
      : prev.milOn;

  const oilBytes = extractObdPayloadBytes(oilRaw, '415C');
  const oilTempC =
    oilBytes && oilBytes.length >= 1 ? oilBytes[0] - 40 : prev.oilTempC;

  const fuelTempBytes = extractObdPayloadBytes(fuelTempRaw, '415E');
  const fuelTempC =
    fuelTempBytes && fuelTempBytes.length >= 1
      ? Number(((fuelTempBytes[0] * 256 + (fuelTempBytes[1] ?? 0)) / 20).toFixed(0))
      : prev.fuelTempC;

  return {
    timestamp: Date.now(),
    rpm,
    speedKmh,
    engineLoadPercent,
    throttlePositionPercent,
    ignitionTimingDeg,
    coolantTempC,
    intakeAirTempC,
    oilTempC,
    fuelTempC,
    instantFuelKmL,
    averageFuelKmL,
    lambdaVoltageV,
    shortTermFuelTrimPercent,
    mapKpa,
    mafGramsPerSec,
    fuelMixtureStatus,
    batteryVoltageV,
    alternatorVoltageV,
    alternatorCharging,
    milOn,
    dtcs: prev.dtcs,
  };
}

export async function readElm327Dtcs(
  transport: ObdTransport
): Promise<ObdDtcFault[]> {
  const raw = await transport.sendCommand('03', 2800);
  return parseMode03Dtcs(raw);
}

export async function clearElm327Dtcs(
  transport: ObdTransport
): Promise<boolean> {
  const raw = await transport.sendCommand('04', 2800);
  return raw.toUpperCase().includes('44') || !raw.toUpperCase().includes('ERROR');
}

/**
 * Generates realistic OBD2 telemetry frames for bench testing and voice alert verification.
 */
export function generateSimulatedObdSnapshot(
  scenario: ObdSimulationScenario,
  tick: number,
  clearedDtcFlag: boolean
): ObdTelemetrySnapshot {
  const wave = Math.sin(tick * 0.45);
  const jitter = Math.cos(tick * 0.9);

  if (scenario === 'overheat') {
    const coolant = Math.round(106 + wave * 3);
    const oil = Math.round(123 + jitter * 2);
    return {
      timestamp: Date.now(),
      rpm: Math.round(3150 + wave * 180),
      speedKmh: Math.round(88 + wave * 4),
      engineLoadPercent: Math.round(68 + wave * 5),
      throttlePositionPercent: Math.round(44 + wave * 4),
      ignitionTimingDeg: Number((18.5 + jitter * 1.2).toFixed(1)),
      coolantTempC: coolant,
      intakeAirTempC: Math.round(54 + wave * 3),
      oilTempC: oil,
      fuelTempC: 49,
      instantFuelKmL: Number((9.1 + wave * 0.4).toFixed(1)),
      averageFuelKmL: 10.6,
      lambdaVoltageV: Number((0.68 + wave * 0.14).toFixed(2)),
      shortTermFuelTrimPercent: Number((4.8 + jitter * 1.6).toFixed(1)),
      mapKpa: Math.round(74 + wave * 6),
      mafGramsPerSec: Number((22.4 + wave * 2.1).toFixed(1)),
      fuelMixtureStatus: 'Malha Fechada · Estequiométrica',
      batteryVoltageV: 12.5,
      alternatorVoltageV: 14.0,
      alternatorCharging: true,
      milOn: !clearedDtcFlag,
      dtcs: clearedDtcFlag ? [] : [describeDtcCode('P0118')],
    };
  }

  if (scenario === 'high_rpm') {
    const rpm = Math.round(6480 + wave * 240);
    const speed = Math.round(134 + wave * 6);
    return {
      timestamp: Date.now(),
      rpm,
      speedKmh: speed,
      engineLoadPercent: Math.round(94 + jitter * 3),
      throttlePositionPercent: Math.round(89 + wave * 5),
      ignitionTimingDeg: Number((29.0 + jitter * 1.5).toFixed(1)),
      coolantTempC: 96,
      intakeAirTempC: 44,
      oilTempC: 112,
      fuelTempC: 42,
      instantFuelKmL: Number((5.2 + wave * 0.3).toFixed(1)),
      averageFuelKmL: 8.9,
      lambdaVoltageV: Number((0.84 + jitter * 0.05).toFixed(2)),
      shortTermFuelTrimPercent: Number((-8.4 + wave * 2.0).toFixed(1)),
      mapKpa: Math.round(98 + jitter * 2),
      mafGramsPerSec: Number((58.6 + wave * 4.5).toFixed(1)),
      fuelMixtureStatus: 'Mistura Rica (Excesso)',
      batteryVoltageV: 12.6,
      alternatorVoltageV: 14.3,
      alternatorCharging: true,
      milOn: false,
      dtcs: [],
    };
  }

  if (scenario === 'low_voltage') {
    return {
      timestamp: Date.now(),
      rpm: Math.round(880 + wave * 45),
      speedKmh: 0,
      engineLoadPercent: 28,
      throttlePositionPercent: 14,
      ignitionTimingDeg: 10.5,
      coolantTempC: 89,
      intakeAirTempC: 33,
      oilTempC: 90,
      fuelTempC: 35,
      instantFuelKmL: 0,
      averageFuelKmL: 11.2,
      lambdaVoltageV: Number((0.42 + wave * 0.18).toFixed(2)),
      shortTermFuelTrimPercent: 2.1,
      mapKpa: 38,
      mafGramsPerSec: 3.6,
      fuelMixtureStatus: 'Malha Fechada · Estequiométrica',
      batteryVoltageV: Number((11.4 + jitter * 0.1).toFixed(1)),
      alternatorVoltageV: Number((11.7 + jitter * 0.1).toFixed(1)),
      alternatorCharging: false,
      milOn: !clearedDtcFlag,
      dtcs: clearedDtcFlag ? [] : [describeDtcCode('P0562')],
    };
  }

  if (scenario === 'dtc_fault') {
    return {
      timestamp: Date.now(),
      rpm: Math.round(1450 + wave * 120),
      speedKmh: Math.round(42 + wave * 5),
      engineLoadPercent: Math.round(48 + jitter * 4),
      throttlePositionPercent: 26,
      ignitionTimingDeg: 15.2,
      coolantTempC: 92,
      intakeAirTempC: 37,
      oilTempC: 95,
      fuelTempC: 38,
      instantFuelKmL: Number((8.7 + wave * 0.5).toFixed(1)),
      averageFuelKmL: 9.8,
      lambdaVoltageV: Number((0.18 + Math.abs(wave) * 0.15).toFixed(2)),
      shortTermFuelTrimPercent: Number((16.4 + jitter * 1.8).toFixed(1)),
      mapKpa: 52,
      mafGramsPerSec: 11.4,
      fuelMixtureStatus: 'Mistura Pobre (Falta)',
      batteryVoltageV: 12.5,
      alternatorVoltageV: 14.1,
      alternatorCharging: true,
      milOn: !clearedDtcFlag,
      dtcs: clearedDtcFlag
        ? []
        : [describeDtcCode('P0171'), describeDtcCode('P0300')],
    };
  }

  // Normal city/highway cruising simulation
  const speed = Math.round(64 + wave * 14);
  const rpm = Math.round(2150 + wave * 340);
  const instantKmL = Number((12.8 + wave * 1.4).toFixed(1));
  return {
    timestamp: Date.now(),
    rpm,
    speedKmh: speed,
    engineLoadPercent: Math.round(38 + wave * 8),
    throttlePositionPercent: Math.round(24 + wave * 6),
    ignitionTimingDeg: Number((21.0 + jitter * 2.2).toFixed(1)),
    coolantTempC: Math.round(90 + wave * 2),
    intakeAirTempC: Math.round(32 + jitter * 2),
    oilTempC: Math.round(94 + wave * 2),
    fuelTempC: 37,
    instantFuelKmL: instantKmL,
    averageFuelKmL: 12.4,
    lambdaVoltageV: Number((0.49 + wave * 0.34).toFixed(2)),
    shortTermFuelTrimPercent: Number((1.2 + jitter * 2.1).toFixed(1)),
    mapKpa: Math.round(46 + wave * 7),
    mafGramsPerSec: Number((13.5 + wave * 2.4).toFixed(1)),
    fuelMixtureStatus: 'Malha Fechada · Estequiométrica',
    batteryVoltageV: 12.6,
    alternatorVoltageV: 14.2,
    alternatorCharging: true,
    milOn: false,
    dtcs: [],
  };
}
