export enum CruiseMode {
  NORMAL_CRUISE = 'NORMAL_CRUISE',
  AUTO_CRUISE = 'AUTO_CRUISE',
  PURSUIT = 'PURSUIT',
}

export interface CruiseModeConfig {
  id: CruiseMode;
  displayTitle: string;
  shortTitle: string;
  targetSpeedKmh: number;
  description: string;
}

export const CRUISE_MODE_CONFIG: Record<CruiseMode, CruiseModeConfig> = {
  [CruiseMode.NORMAL_CRUISE]: {
    id: CruiseMode.NORMAL_CRUISE,
    displayTitle: 'NORMAL CRUISE',
    shortTitle: 'NORMAL',
    targetSpeedKmh: 68,
    description: 'Controle manual assistido com telemetria padrão',
  },
  [CruiseMode.AUTO_CRUISE]: {
    id: CruiseMode.AUTO_CRUISE,
    displayTitle: 'AUTO CRUISE',
    shortTitle: 'AUTO',
    targetSpeedKmh: 112,
    description: 'Piloto automático Tesla-KITT com leitura de faixas',
  },
  [CruiseMode.PURSUIT]: {
    id: CruiseMode.PURSUIT,
    displayTitle: 'PURSUIT',
    shortTitle: 'PURSUIT',
    targetSpeedKmh: 248,
    description: 'Modo perseguição de alta potência e resposta máxima',
  },
};

export enum PodGlowColor {
  AMBER_YELLOW = 'AMBER_YELLOW',
  CRIMSON_RED = 'CRIMSON_RED',
  ELECTRIC_CYAN = 'ELECTRIC_CYAN',
}

export enum PodGroup {
  UPPER_LEFT = 'UPPER_LEFT',
  UPPER_RIGHT = 'UPPER_RIGHT',
  LOWER_LEFT = 'LOWER_LEFT',
  LOWER_RIGHT = 'LOWER_RIGHT',
  DIAG_LEFT = 'DIAG_LEFT',
  DIAG_RIGHT = 'DIAG_RIGHT',
}

export enum VehicleSubsystemId {
  AIR = 'AIR',
  OIL = 'OIL',
  S1 = 'S1',
  S2 = 'S2',
  P1_TURBO_BOOST = 'P1_TURBO_BOOST',
  P2_SKI_MODE = 'P2_SKI_MODE',
  P3_MICRO_JAM = 'P3_MICRO_JAM',
  P4_SUPER_PURSUIT = 'P4_SUPER_PURSUIT',
  ALT = 'ALT',
  OIL_PRESS = 'OIL_PRESS',
  OIL_TEMP = 'OIL_TEMP',
  EGT = 'EGT',
  FUEL = 'FUEL',
  AUX = 'AUX',
  SAT_COMM = 'SAT_COMM',
  ACC = 'ACC',
  RADAR = 'RADAR',
  MPI = 'MPI',
}

export interface VehicleSubsystemMeta {
  id: VehicleSubsystemId;
  codeLabel: string;
  title: string;
  defaultMetric: string;
  group: PodGroup;
  glowColor: PodGlowColor;
}

export const VEHICLE_SUBSYSTEMS: Record<VehicleSubsystemId, VehicleSubsystemMeta> = {
  [VehicleSubsystemId.AIR]: {
    id: VehicleSubsystemId.AIR,
    codeLabel: 'AIR',
    title: 'Pressão Pneumática',
    defaultMetric: '36.4 PSI',
    group: PodGroup.UPPER_LEFT,
    glowColor: PodGlowColor.AMBER_YELLOW,
  },
  [VehicleSubsystemId.OIL]: {
    id: VehicleSubsystemId.OIL,
    codeLabel: 'OIL',
    title: 'Óleo da Turbina',
    defaultMetric: '92 °C',
    group: PodGroup.UPPER_LEFT,
    glowColor: PodGlowColor.AMBER_YELLOW,
  },
  [VehicleSubsystemId.S1]: {
    id: VehicleSubsystemId.S1,
    codeLabel: 'S1',
    title: 'Varredura Scanner',
    defaultMetric: 'ATIVO',
    group: PodGroup.UPPER_RIGHT,
    glowColor: PodGlowColor.AMBER_YELLOW,
  },
  [VehicleSubsystemId.S2]: {
    id: VehicleSubsystemId.S2,
    codeLabel: 'S2',
    title: 'Vigilância 360°',
    defaultMetric: 'LOCK',
    group: PodGroup.UPPER_RIGHT,
    glowColor: PodGlowColor.AMBER_YELLOW,
  },
  [VehicleSubsystemId.P1_TURBO_BOOST]: {
    id: VehicleSubsystemId.P1_TURBO_BOOST,
    codeLabel: 'P1',
    title: 'Turbo Boost',
    defaultMetric: 'PRONTO',
    group: PodGroup.LOWER_LEFT,
    glowColor: PodGlowColor.CRIMSON_RED,
  },
  [VehicleSubsystemId.P2_SKI_MODE]: {
    id: VehicleSubsystemId.P2_SKI_MODE,
    codeLabel: 'P2',
    title: 'Ski Mode',
    defaultMetric: 'NIVELADO',
    group: PodGroup.LOWER_LEFT,
    glowColor: PodGlowColor.CRIMSON_RED,
  },
  [VehicleSubsystemId.P3_MICRO_JAM]: {
    id: VehicleSubsystemId.P3_MICRO_JAM,
    codeLabel: 'P3',
    title: 'Micro-Jam ECM',
    defaultMetric: 'STANDBY',
    group: PodGroup.LOWER_RIGHT,
    glowColor: PodGlowColor.CRIMSON_RED,
  },
  [VehicleSubsystemId.P4_SUPER_PURSUIT]: {
    id: VehicleSubsystemId.P4_SUPER_PURSUIT,
    codeLabel: 'P4',
    title: 'Super Pursuit',
    defaultMetric: 'RETRÁTIL',
    group: PodGroup.LOWER_RIGHT,
    glowColor: PodGlowColor.CRIMSON_RED,
  },
  [VehicleSubsystemId.ALT]: {
    id: VehicleSubsystemId.ALT,
    codeLabel: 'ALT',
    title: 'Alternador / HV',
    defaultMetric: '14.4 V',
    group: PodGroup.DIAG_LEFT,
    glowColor: PodGlowColor.AMBER_YELLOW,
  },
  [VehicleSubsystemId.OIL_PRESS]: {
    id: VehicleSubsystemId.OIL_PRESS,
    codeLabel: 'OIL PRESS',
    title: 'Pressão Óleo',
    defaultMetric: '64 PSI',
    group: PodGroup.DIAG_LEFT,
    glowColor: PodGlowColor.AMBER_YELLOW,
  },
  [VehicleSubsystemId.OIL_TEMP]: {
    id: VehicleSubsystemId.OIL_TEMP,
    codeLabel: 'OIL TEMP',
    title: 'Temp. Óleo',
    defaultMetric: '94 °C',
    group: PodGroup.DIAG_LEFT,
    glowColor: PodGlowColor.CRIMSON_RED,
  },
  [VehicleSubsystemId.EGT]: {
    id: VehicleSubsystemId.EGT,
    codeLabel: 'EGT',
    title: 'Exaustão Turbina',
    defaultMetric: '540 °C',
    group: PodGroup.DIAG_LEFT,
    glowColor: PodGlowColor.CRIMSON_RED,
  },
  [VehicleSubsystemId.FUEL]: {
    id: VehicleSubsystemId.FUEL,
    codeLabel: 'FUEL',
    title: 'Célula Hidrogênio',
    defaultMetric: '94%',
    group: PodGroup.DIAG_LEFT,
    glowColor: PodGlowColor.CRIMSON_RED,
  },
  [VehicleSubsystemId.AUX]: {
    id: VehicleSubsystemId.AUX,
    codeLabel: 'AUX',
    title: 'Energia Auxiliar',
    defaultMetric: '99%',
    group: PodGroup.DIAG_RIGHT,
    glowColor: PodGlowColor.AMBER_YELLOW,
  },
  [VehicleSubsystemId.SAT_COMM]: {
    id: VehicleSubsystemId.SAT_COMM,
    codeLabel: 'SAT COMM',
    title: 'Link Satélite',
    defaultMetric: 'ONLINE',
    group: PodGroup.DIAG_RIGHT,
    glowColor: PodGlowColor.AMBER_YELLOW,
  },
  [VehicleSubsystemId.ACC]: {
    id: VehicleSubsystemId.ACC,
    codeLabel: 'ACC',
    title: 'Climatização ACC',
    defaultMetric: '21.5 °C',
    group: PodGroup.DIAG_RIGHT,
    glowColor: PodGlowColor.CRIMSON_RED,
  },
  [VehicleSubsystemId.RADAR]: {
    id: VehicleSubsystemId.RADAR,
    codeLabel: 'RADAR',
    title: 'Radar Doppler',
    defaultMetric: 'VARRENDO',
    group: PodGroup.DIAG_RIGHT,
    glowColor: PodGlowColor.CRIMSON_RED,
  },
  [VehicleSubsystemId.MPI]: {
    id: VehicleSubsystemId.MPI,
    codeLabel: 'MPI',
    title: 'Injeção MPI',
    defaultMetric: 'ÓTIMA',
    group: PodGroup.DIAG_RIGHT,
    glowColor: PodGlowColor.CRIMSON_RED,
  },
};

export enum VoiceEngineType {
  LOCAL_NEURAL = 'LOCAL_NEURAL',
  FISH_AUDIO = 'FISH_AUDIO',
  GEMINI_TTS = 'GEMINI_TTS',
}

export interface VoiceEngineMeta {
  type: VoiceEngineType;
  label: string;
  badge: string;
  description: string;
}

export const VOICE_ENGINE_META: Record<VoiceEngineType, VoiceEngineMeta> = {
  [VoiceEngineType.LOCAL_NEURAL]: {
    type: VoiceEngineType.LOCAL_NEURAL,
    label: 'Voz Neural Local',
    badge: 'OFFLINE ATIVO',
    description: 'Síntese em tempo real via motor Web Speech TTS com perfis K.I.T.T.',
  },
  [VoiceEngineType.FISH_AUDIO]: {
    type: VoiceEngineType.FISH_AUDIO,
    label: 'FishAudio Cloud',
    badge: 'API FISHAUDIO',
    description: 'Síntese neural de alta fidelidade via api.fish.audio/v1/tts',
  },
  [VoiceEngineType.GEMINI_TTS]: {
    type: VoiceEngineType.GEMINI_TTS,
    label: 'Gemini AI Voice',
    badge: 'GEMINI TTS',
    description: 'Voz generativa gemini-3.8-flash-lite-tts via servidor Gemini API',
  },
};

export interface VoiceProfile {
  id: string;
  engine: VoiceEngineType;
  displayName: string;
  subtitle: string;
  pitch: number;
  speechRate: number;
  fishReferenceId: string;
  geminiVoiceName: string;
}

export const DEFAULT_VOICE_CATALOG: VoiceProfile[] = [
  {
    id: 'fish_kitt_default',
    engine: VoiceEngineType.FISH_AUDIO,
    displayName: 'FishAudio • K.I.T.T. Padrão',
    subtitle: 'Modelo 901b47fa...b3f7 • API FishAudio',
    pitch: 1.0,
    speechRate: 1.0,
    fishReferenceId: '901b47fa732440ada8237fabbe25b3f7',
    geminiVoiceName: '',
  },
  {
    id: 'fish_ptbr_narrator',
    engine: VoiceEngineType.FISH_AUDIO,
    displayName: 'FishAudio • Copiloto PT-BR',
    subtitle: 'Voz neural natural em português • API FishAudio',
    pitch: 1.0,
    speechRate: 1.0,
    fishReferenceId: 'b545c585f631496c91481529104e8934',
    geminiVoiceName: '',
  },
  {
    id: 'local_kitt_classic',
    engine: VoiceEngineType.LOCAL_NEURAL,
    displayName: 'K.I.T.T. Clássico',
    subtitle: 'Barítono calmo e preciso • Motor Local',
    pitch: 0.8,
    speechRate: 0.97,
    fishReferenceId: '',
    geminiVoiceName: '',
  },
  {
    id: 'local_karr_proto',
    engine: VoiceEngineType.LOCAL_NEURAL,
    displayName: 'K.A.R.R. Protótipo',
    subtitle: 'Tom grave metálico • Motor Local',
    pitch: 0.66,
    speechRate: 0.9,
    fishReferenceId: '',
    geminiVoiceName: '',
  },
  {
    id: 'local_tesla_copilot',
    engine: VoiceEngineType.LOCAL_NEURAL,
    displayName: 'Tesla Neural Copilot',
    subtitle: 'Voz clara moderna • Motor Local',
    pitch: 1.02,
    speechRate: 1.05,
    fishReferenceId: '',
    geminiVoiceName: '',
  },
  {
    id: 'local_tactical_fast',
    engine: VoiceEngineType.LOCAL_NEURAL,
    displayName: 'Briefing Tático Rápido',
    subtitle: 'Cadência acelerada para Pursuit • Motor Local',
    pitch: 0.94,
    speechRate: 1.18,
    fishReferenceId: '',
    geminiVoiceName: '',
  },
  {
    id: 'gemini_charon',
    engine: VoiceEngineType.GEMINI_TTS,
    displayName: 'Gemini TTS • Charon (K.I.T.T.)',
    subtitle: 'Síntese neural Gemini servidor',
    pitch: 1.0,
    speechRate: 1.0,
    fishReferenceId: '',
    geminiVoiceName: 'Charon',
  },
  {
    id: 'gemini_aoede',
    engine: VoiceEngineType.GEMINI_TTS,
    displayName: 'Gemini TTS • Kore (Tesla)',
    subtitle: 'Síntese neural Gemini servidor',
    pitch: 1.0,
    speechRate: 1.0,
    fishReferenceId: '',
    geminiVoiceName: 'Kore',
  },
];

export interface RadarBlip {
  id: number;
  laneOffset: number; // -1 (left lane), 0 (center), +1 (right lane)
  distanceProgress: number; // 0 (top horizon) to 1 (near car)
  isThreat: boolean;
}

export interface VehicleTelemetry {
  speedKmh: number;
  rpm: number;
  boostBar: number;
  batteryPercent: number;
  cabinTempC: number;
  oilTempC: number;
  oilPressPsi: number;
  egtTempC: number;
  airPsi: number;
  gear: string;
  turboBoostTimerSec: number;
  skiModeTiltDeg: number;
  radarBlips: RadarBlip[];
}

export const INITIAL_TELEMETRY: VehicleTelemetry = {
  speedKmh: 68,
  rpm: 2400,
  boostBar: 0.25,
  batteryPercent: 94,
  cabinTempC: 21.5,
  oilTempC: 92,
  oilPressPsi: 64,
  egtTempC: 540,
  airPsi: 36.4,
  gear: 'D',
  turboBoostTimerSec: 0,
  skiModeTiltDeg: 0,
  radarBlips: [
    { id: 1, laneOffset: -0.95, distanceProgress: 0.28, isThreat: false },
    { id: 2, laneOffset: 0.95, distanceProgress: 0.56, isThreat: false },
  ],
};

export interface ChatMessage {
  id: number;
  isDriver: boolean;
  text: string;
  isDemoPlaceholder?: boolean;
  actionTag?: string | null;
}

export enum VoiceActionModuleId {
  RASTREADOR = 'RASTREADOR',
  POSTO = 'POSTO',
  PEDEBREQUE = 'PEDEBREQUE',
  ME_AJUDA_AI = 'ME_AJUDA_AI',
  ELETRICO = 'ELETRICO',
  EJETAR = 'EJETAR',
  CHUVA = 'CHUVA',
  CHAMADA_POLICIA = 'CHAMADA_POLICIA',
}

export interface VoiceActionModule {
  id: VoiceActionModuleId;
  code: string;
  title: string;
  subtitle: string;
  audioUrl: string;
  transcript: string;
  keywords: string[];
}

export const VOICE_ACTION_MODULES: VoiceActionModule[] = [
  {
    id: VoiceActionModuleId.RASTREADOR,
    code: '01',
    title: 'Módulo Rastreador',
    subtitle: 'Rastreador & alerta central',
    audioUrl: '/assets/aistudio/rastreadorpoliciageral2_28054541.mp3',
    transcript:
      'Esse veículo tem rastreadores espalhados pelo carro inteiro. Já enviei um alerta para a central de monitoramento e tirei fotos de todos os ângulos.',
    keywords: [
      'rastreador',
      'rastreadores',
      'rastreamento',
      'seguranca',
      'monitoramento',
      'modulo 1',
      'modulo 01',
      'botao 1',
      'botao 01',
    ],
  },
  {
    id: VoiceActionModuleId.POSTO,
    code: '02',
    title: 'Módulo Posto',
    subtitle: 'Parada de serviço',
    audioUrl: '/assets/aistudio/postogeral_ab142020.mp3',
    transcript:
      'Sugiro que o senhor pare no próximo posto de serviço para esticar as pernas e ir ao banheiro, pois não tenho impermeabilização nos bancos.',
    keywords: [
      'posto',
      'banheiro',
      'servico',
      'parada',
      'modulo 2',
      'modulo 02',
      'botao 2',
      'botao 02',
    ],
  },
  {
    id: VoiceActionModuleId.PEDEBREQUE,
    code: '03',
    title: 'Módulo Pé de Breque',
    subtitle: 'Alvo à frente',
    audioUrl: '/assets/aistudio/pedebrequegeral_06f6d83f.mp3',
    transcript:
      'Esse pé de breque aí na frente está atrapalhando o nosso caminho. O senhor quer que eu elimine o alvo?',
    keywords: [
      'pedebreque',
      'pe de breque',
      'pe-de-breque',
      'alvo',
      'eliminar',
      'modulo 3',
      'modulo 03',
      'botao 3',
      'botao 03',
    ],
  },
  {
    id: VoiceActionModuleId.ME_AJUDA_AI,
    code: '04',
    title: 'Módulo Me Ajuda Aí',
    subtitle: 'Alerta de combustível',
    audioUrl: '/assets/aistudio/meajudaigeral_86bcc504.mp3',
    transcript:
      'O combustível parece estar acabando. Acho melhor você parar no próximo posto, pois esse carro é difícil de empurrar. Me ajuda aí!',
    keywords: [
      'me ajuda ai',
      'me ajuda',
      'meajuda',
      'combustivel',
      'gasolina',
      'empurrar',
      'modulo 4',
      'modulo 04',
      'botao 4',
      'botao 04',
    ],
  },
  {
    id: VoiceActionModuleId.ELETRICO,
    code: '05',
    title: 'Módulo Elétrico',
    subtitle: 'Pneus & radiador',
    audioUrl: '/assets/aistudio/eletricogeral_c890c49c.mp3',
    transcript:
      'Aproveite para calibrar os pneus e verificar o nível da água do radiador. Lembre-se que esse carro não é um carro elétrico ainda.',
    keywords: [
      'eletrico',
      'carro eletrico',
      'pneus',
      'radiador',
      'calibrar',
      'modulo 5',
      'modulo 05',
      'botao 5',
      'botao 05',
    ],
  },
  {
    id: VoiceActionModuleId.EJETAR,
    code: '06',
    title: 'Módulo Ejetar',
    subtitle: 'Ejetar passageiro',
    audioUrl: '/assets/aistudio/ejetargeral_3cde3dd1.mp3',
    transcript:
      'O senhor quer que eu ejete o passageiro inoportuno agora?',
    keywords: [
      'ejetar',
      'ejecao',
      'passageiro',
      'limpeza',
      'modulo 6',
      'modulo 06',
      'botao 6',
      'botao 06',
    ],
  },
  {
    id: VoiceActionModuleId.CHUVA,
    code: '07',
    title: 'Módulo Chuva',
    subtitle: 'Aderência máxima',
    audioUrl: '/assets/aistudio/chuvageral_533183a8.mp3',
    transcript:
      'A chuva está deixando a pista escorregadia. Vou acionar o módulo de aderência máxima, senhor.',
    keywords: [
      'chuva',
      'escorregadia',
      'aderencia',
      'pista',
      'modulo 7',
      'modulo 07',
      'botao 7',
      'botao 07',
    ],
  },
  {
    id: VoiceActionModuleId.CHAMADA_POLICIA,
    code: '08',
    title: 'Módulo Chamada Polícia',
    subtitle: 'Emergência 190 & satélite',
    audioUrl: '/assets/aistudio/chamadapoliciasemplaca__1__cb7bfcce.mp3',
    transcript:
      'Detectei diálogo suspeito e alerta de segurança. Estou ligando imediatamente para a Polícia Militar 190 e já enviei a localização via satélite.',
    keywords: [
      'chamada policia',
      'policia',
      'policial',
      '190',
      'emergencia',
      'sequestro',
      'modulo 8',
      'modulo 08',
      'botao 8',
      'botao 08',
    ],
  },
];

export function normalizeCommandText(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function findMatchingVoiceModule(command: string): VoiceActionModule | null {
  const normalized = normalizeCommandText(command);
  if (!normalized) return null;
  return (
    VOICE_ACTION_MODULES.find((mod) =>
      mod.keywords.some((kw) => normalized.includes(kw))
    ) ?? null
  );
}

export function getLiveSubsystemMetric(
  id: VehicleSubsystemId,
  telemetry: VehicleTelemetry
): string {
  switch (id) {
    case VehicleSubsystemId.AIR:
      return `${telemetry.airPsi.toFixed(1)} PSI`;
    case VehicleSubsystemId.OIL:
    case VehicleSubsystemId.OIL_TEMP:
      return `${telemetry.oilTempC} °C`;
    case VehicleSubsystemId.OIL_PRESS:
      return `${telemetry.oilPressPsi} PSI`;
    case VehicleSubsystemId.EGT:
      return `${telemetry.egtTempC} °C`;
    case VehicleSubsystemId.FUEL:
      return `${telemetry.batteryPercent}%`;
    case VehicleSubsystemId.ACC:
      return `${telemetry.cabinTempC.toFixed(1)} °C`;
    case VehicleSubsystemId.P1_TURBO_BOOST:
      return telemetry.turboBoostTimerSec > 0
        ? 'ATIVO!'
        : `${telemetry.boostBar.toFixed(2)} BAR`;
    case VehicleSubsystemId.P2_SKI_MODE:
      return telemetry.skiModeTiltDeg > 0 ? '26° TILT' : 'NIVELADO';
    case VehicleSubsystemId.RADAR:
      return `${telemetry.radarBlips.length} ALVOS`;
    default:
      return VEHICLE_SUBSYSTEMS[id].defaultMetric;
  }
}

export enum CameraVoiceAction {
  OPEN_CAMERA = 'OPEN_CAMERA',
  OPEN_REAR_CAMERA = 'OPEN_REAR_CAMERA',
  OPEN_USB_CAMERA = 'OPEN_USB_CAMERA',
  CLOSE_CAMERA = 'CLOSE_CAMERA',
  SWITCH_CAMERA = 'SWITCH_CAMERA',
  TAKE_PHOTO = 'TAKE_PHOTO',
  START_RECORDING = 'START_RECORDING',
  STOP_RECORDING = 'STOP_RECORDING',
  OPEN_ARCHIVE = 'OPEN_ARCHIVE',
  CLOSE_ARCHIVE = 'CLOSE_ARCHIVE',
  NIGHT_VISION_ON = 'NIGHT_VISION_ON',
  NIGHT_VISION_OFF = 'NIGHT_VISION_OFF',
}

const CAMERA_COMMAND_RULES: Array<{
  action: CameraVoiceAction;
  keywords: string[];
}> = [
  {
    action: CameraVoiceAction.CLOSE_CAMERA,
    keywords: [
      'fechar camera',
      'fecha a camera',
      'desligar camera',
      'desliga a camera',
      'encerrar camera',
      'ocultar camera',
      'fechar a camera',
    ],
  },
  {
    action: CameraVoiceAction.OPEN_REAR_CAMERA,
    keywords: [
      'camera traseira',
      'abrir camera traseira',
      'usar camera traseira',
      'trocar para camera traseira',
      'trocar para traseira',
      'camera de tras',
    ],
  },
  {
    action: CameraVoiceAction.OPEN_USB_CAMERA,
    keywords: [
      'camera usb',
      'abrir camera usb',
      'abrir usb',
      'usar camera usb',
      'camera externa',
    ],
  },
  {
    action: CameraVoiceAction.SWITCH_CAMERA,
    keywords: [
      'trocar camera',
      'trocar a camera',
      'rotacionar camera',
      'rotacionar a camera',
      'virar camera',
      'girar camera',
      'alternar camera',
      'camera frontal',
    ],
  },
  {
    action: CameraVoiceAction.STOP_RECORDING,
    keywords: [
      'parar gravacao',
      'parar de gravar',
      'parar video',
      'encerrar gravacao',
      'finalizar gravacao',
      'stop rec',
    ],
  },
  {
    action: CameraVoiceAction.START_RECORDING,
    keywords: [
      'gravar video',
      'iniciar gravacao',
      'comecar gravacao',
      'gravar camera',
      'ativar rec',
      'gravar',
    ],
  },
  {
    action: CameraVoiceAction.TAKE_PHOTO,
    keywords: [
      'tirar foto',
      'tira foto',
      'bater foto',
      'capturar foto',
      'fazer foto',
      'tirar uma foto',
      'picture',
      'foto',
    ],
  },
  {
    action: CameraVoiceAction.NIGHT_VISION_OFF,
    keywords: [
      'desativar visao noturna',
      'desligar visao noturna',
      'fechar visao noturna',
      'desativar modo noturno',
      'desligar modo noturno',
    ],
  },
  {
    action: CameraVoiceAction.NIGHT_VISION_ON,
    keywords: [
      'visao noturna',
      'ativar visao noturna',
      'ligar visao noturna',
      'modo noturno',
      'color hunter',
      'wise isp',
    ],
  },
  {
    action: CameraVoiceAction.CLOSE_ARCHIVE,
    keywords: ['fechar arquivo', 'sair do arquivo', 'fechar galeria'],
  },
  {
    action: CameraVoiceAction.OPEN_ARCHIVE,
    keywords: [
      'abrir arquivo',
      'ver arquivo',
      'mostrar arquivo',
      'acessar arquivo',
      'abrir galeria',
      'arquivo',
    ],
  },
  {
    action: CameraVoiceAction.OPEN_CAMERA,
    keywords: [
      'abrir camera',
      'abra a camera',
      'abrir a camera',
      'ligar camera',
      'liga a camera',
      'ativar camera',
      'mostrar camera',
      'iniciar camera',
      'camera',
    ],
  },
];

export function findMatchingCameraCommand(
  command: string
): CameraVoiceAction | null {
  const normalized = normalizeCommandText(command);
  if (!normalized) return null;
  for (const rule of CAMERA_COMMAND_RULES) {
    if (rule.keywords.some((kw) => normalized.includes(kw))) {
      return rule.action;
    }
  }
  return null;
}

export enum Mp3VoiceAction {
  PLAY_MP3 = 'PLAY_MP3',
  PAUSE_MP3 = 'PAUSE_MP3',
  NEXT_MP3 = 'NEXT_MP3',
  PREV_MP3 = 'PREV_MP3',
  SELECT_MP3 = 'SELECT_MP3',
}

const MP3_COMMAND_RULES: Array<{
  action: Mp3VoiceAction;
  keywords: string[];
}> = [
  {
    action: Mp3VoiceAction.PAUSE_MP3,
    keywords: [
      'pausar mp3',
      'parar mp3',
      'pausar musica',
      'parar musica',
      'desligar mp3',
      'fechar mp3',
    ],
  },
  {
    action: Mp3VoiceAction.NEXT_MP3,
    keywords: [
      'proxima musica',
      'proximo mp3',
      'avancar musica',
      'pular musica',
      'proxima faixa',
    ],
  },
  {
    action: Mp3VoiceAction.PREV_MP3,
    keywords: [
      'musica anterior',
      'mp3 anterior',
      'voltar musica',
      'faixa anterior',
    ],
  },
  {
    action: Mp3VoiceAction.SELECT_MP3,
    keywords: [
      'selecionar mp3',
      'escolher mp3',
      'abrir pen drive',
      'abrir pendrive',
      'escolher musica',
      'carregar mp3',
    ],
  },
  {
    action: Mp3VoiceAction.PLAY_MP3,
    keywords: [
      'tocar mp3',
      'iniciar mp3',
      'abrir mp3',
      'tocar musica',
      'tocar musicas',
      'tocar do pen drive',
      'pen drive',
      'pendrive',
      'mp3',
    ],
  },
];

export function findMatchingMp3Command(command: string): Mp3VoiceAction | null {
  const normalized = normalizeCommandText(command);
  if (!normalized) return null;
  for (const rule of MP3_COMMAND_RULES) {
    if (rule.keywords.some((kw) => normalized.includes(kw))) {
      return rule.action;
    }
  }
  return null;
}

export const QUICK_VOICE_COMMANDS: string[] = [
  'Abrir Câmera',
  'Abrir Arquivo',
  'Módulo Rastreador',
  'Módulo Posto',
  'Módulo Pé de Breque',
  'Módulo Me Ajuda Aí',
  'Módulo Elétrico',
  'Módulo Ejetar',
  'Módulo Chuva',
  'Módulo Chamada Polícia',
  'Ativar modo Pursuit',
  'Engajar Auto Cruise',
  'Acionar Turbo Boost',
];
