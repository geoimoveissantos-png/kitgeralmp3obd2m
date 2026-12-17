export type NightVisionLevel = 'standard' | 'colorhunter' | 'wise_max';

export interface NightVisionConfig {
  enabled: boolean;
  level: NightVisionLevel;
  gainMultiplier: number; // 1.0 - 4.5
  temporalDenoise: number; // 0.0 - 0.85
  chromaBoost: number; // 1.0 - 1.5
  gamma: number; // 1.0 - 2.6
}

export const NIGHT_VISION_PRESETS: Record<
  NightVisionLevel,
  Omit<NightVisionConfig, 'enabled' | 'level'> & {
    label: string;
    description: string;
  }
> = {
  standard: {
    label: 'SUAVE',
    description: 'Clareamento moderado com preservação natural de contraste',
    gainMultiplier: 1.85,
    temporalDenoise: 0.38,
    chromaBoost: 1.12,
    gamma: 1.65,
  },
  colorhunter: {
    label: 'COLORHUNTER',
    description: 'Realce colorido para baixa luminosidade com redução de ruído',
    gainMultiplier: 2.95,
    temporalDenoise: 0.56,
    chromaBoost: 1.26,
    gamma: 2.05,
  },
  wise_max: {
    label: 'WISE-ISP MAX',
    description: 'Ganho máximo noturno com integração temporal de luz',
    gainMultiplier: 4.25,
    temporalDenoise: 0.72,
    chromaBoost: 1.34,
    gamma: 2.4,
  },
};

/**
 * Attempts to unlock hardware low-light sensor gains (exposure, brightness, contrast)
 * on USB UVC cameras like Logitech Brio when supported by the browser/OS driver.
 */
export async function applyHardwareLowLightConstraints(
  stream: MediaStream | null,
  enabled: boolean,
  level: NightVisionLevel
): Promise<boolean> {
  if (!stream) return false;
  const track = stream.getVideoTracks()[0];
  if (
    !track ||
    typeof track.getCapabilities !== 'function' ||
    typeof track.applyConstraints !== 'function'
  ) {
    return false;
  }

  try {
    const caps = track.getCapabilities() as MediaTrackCapabilities & {
      exposureMode?: string[];
      exposureCompensation?: { min: number; max: number };
      brightness?: { min: number; max: number };
      contrast?: { min: number; max: number };
      saturation?: { min: number; max: number };
    };

    const advanced: Record<string, unknown> = {};
    let hasAny = false;

    const factor =
      level === 'wise_max' ? 0.85 : level === 'colorhunter' ? 0.65 : 0.45;

    if (
      caps.exposureCompensation &&
      typeof caps.exposureCompensation.max === 'number'
    ) {
      const target = enabled
        ? caps.exposureCompensation.min +
          (caps.exposureCompensation.max - caps.exposureCompensation.min) *
            Math.min(1, 0.5 + factor * 0.5)
        : 0;
      advanced.exposureCompensation = Math.min(
        caps.exposureCompensation.max,
        Math.max(caps.exposureCompensation.min, target)
      );
      hasAny = true;
    }

    if (caps.brightness && typeof caps.brightness.max === 'number') {
      const mid = (caps.brightness.min + caps.brightness.max) / 2;
      advanced.brightness = enabled
        ? mid + (caps.brightness.max - mid) * (factor * 0.55)
        : mid;
      hasAny = true;
    }

    if (caps.contrast && typeof caps.contrast.max === 'number') {
      const mid = (caps.contrast.min + caps.contrast.max) / 2;
      advanced.contrast = enabled
        ? mid + (caps.contrast.max - mid) * 0.18
        : mid;
      hasAny = true;
    }

    if (caps.saturation && typeof caps.saturation.max === 'number') {
      const mid = (caps.saturation.min + caps.saturation.max) / 2;
      advanced.saturation = enabled
        ? mid + (caps.saturation.max - mid) * 0.22
        : mid;
      hasAny = true;
    }

    if (!hasAny) return false;

    await track.applyConstraints({
      advanced: [advanced as MediaTrackConstraintSet],
    });
    return true;
  } catch {
    return false;
  }
}

const VERTEX_SHADER = `
  attribute vec2 a_pos;
  varying vec2 v_uv;
  void main() {
    v_uv = a_pos * 0.5 + 0.5;
    gl_Position = vec4(a_pos, 0.0, 1.0);
  }
`;

// Pass 1: Motion-aware 3D-NR (Spatial + Temporal raw frame integration, zero feedback drift)
const TEMPORAL_DENOISE_FRAGMENT_SHADER = `
  precision mediump float;
  uniform sampler2D u_video;
  uniform sampler2D u_prev;
  uniform vec2 u_texel;
  uniform float u_denoise;
  uniform float u_hasPrev;
  varying vec2 v_uv;

  void main() {
    vec3 curr = texture2D(u_video, v_uv).rgb;

    // Gentle spatial 3x3 cross denoiser for low-light sensor grain
    vec3 n1 = texture2D(u_video, v_uv + vec2(u_texel.x, 0.0)).rgb;
    vec3 n2 = texture2D(u_video, v_uv - vec2(u_texel.x, 0.0)).rgb;
    vec3 n3 = texture2D(u_video, v_uv + vec2(0.0, u_texel.y)).rgb;
    vec3 n4 = texture2D(u_video, v_uv - vec2(0.0, u_texel.y)).rgb;
    vec3 spatialAvg = (curr * 2.0 + n1 + n2 + n3 + n4) / 6.0;

    // Edge-preserving blend: denoise flat dark regions while preserving sharp edges
    float edgeDiff = length(curr - spatialAvg);
    float spatialBlend = smoothstep(0.14, 0.02, edgeDiff) * 0.55;
    vec3 cleanCurr = mix(curr, spatialAvg, spatialBlend);

    // Motion-adaptive temporal accumulation (WiseISP photon integration)
    vec3 prev = texture2D(u_prev, v_uv).rgb;
    float motion = length(cleanCurr - prev);
    float temporalWeight = u_hasPrev * u_denoise * smoothstep(0.16, 0.015, motion);
    vec3 integrated = mix(cleanCurr, prev, temporalWeight);

    gl_FragColor = vec4(clamp(integrated, 0.0, 1.0), 1.0);
  }
`;

// Pass 2: WiseISP / ColorHunter Tone Mapping + Highlight Compression + Chroma Boost
const TONE_MAP_FRAGMENT_SHADER = `
  precision mediump float;
  uniform sampler2D u_tex;
  uniform vec2 u_texel;
  uniform float u_gain;
  uniform float u_gamma;
  uniform float u_chroma;
  varying vec2 v_uv;

  float getLuma(vec3 c) {
    return dot(c, vec3(0.2126, 0.7152, 0.0722));
  }

  void main() {
    vec3 integrated = texture2D(u_tex, v_uv).rgb;

    // Local spatial detail for clarity/sharpening
    vec3 n1 = texture2D(u_tex, v_uv + vec2(u_texel.x, 0.0)).rgb;
    vec3 n2 = texture2D(u_tex, v_uv - vec2(u_texel.x, 0.0)).rgb;
    vec3 n3 = texture2D(u_tex, v_uv + vec2(0.0, u_texel.y)).rgb;
    vec3 n4 = texture2D(u_tex, v_uv - vec2(0.0, u_texel.y)).rgb;
    vec3 blur = (integrated * 2.0 + n1 + n2 + n3 + n4) / 6.0;
    vec3 detail = integrated - blur;

    // Adaptive shadow lift: strongly brighten dark regions, protect bright lights
    float luma = max(getLuma(integrated), 0.0001);
    float shadowWeight = pow(1.0 - clamp(luma, 0.0, 1.0), 1.45);
    float adaptiveGain = 1.0 + (u_gain - 1.0) * shadowWeight;

    vec3 boosted = integrated * adaptiveGain;
    vec3 gammaLifted = pow(max(boosted, vec3(0.0)), vec3(1.0 / max(u_gamma, 1.0)));

    // Soft highlight roll-off (HDR protection)
    vec3 hdrMapped = (gammaLifted / (1.0 + gammaLifted * 0.22)) * 1.16;

    // Clarity recovery
    hdrMapped += detail * 0.35;

    // Full-color low-light chroma restoration (ColorHunter)
    float outLuma = getLuma(hdrMapped);
    vec3 colorRestored = mix(vec3(outLuma), hdrMapped, u_chroma);

    gl_FragColor = vec4(clamp(colorRestored, 0.0, 1.0), 1.0);
  }
`;

function compileShader(
  gl: WebGLRenderingContext,
  type: number,
  source: string
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function createProgram(
  gl: WebGLRenderingContext,
  vsSource: string,
  fsSource: string
): WebGLProgram | null {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSource);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSource);
  if (!vs || !fs) return null;
  const prog = gl.createProgram();
  if (!prog) return null;
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    gl.deleteProgram(prog);
    return null;
  }
  return prog;
}

export class NightVisionProcessor {
  private outputCanvas: HTMLCanvasElement;
  private gl: WebGLRenderingContext | null = null;
  private temporalProgram: WebGLProgram | null = null;
  private toneMapProgram: WebGLProgram | null = null;
  private quadBuf: WebGLBuffer | null = null;
  private videoTex: WebGLTexture | null = null;
  private accumTexA: WebGLTexture | null = null;
  private accumTexB: WebGLTexture | null = null;
  private fboA: WebGLFramebuffer | null = null;
  private fboB: WebGLFramebuffer | null = null;
  private width = 0;
  private height = 0;
  private ping = 0;
  private hasPrev = false;

  private fallbackCtx: CanvasRenderingContext2D | null = null;

  constructor(canvas?: HTMLCanvasElement) {
    this.outputCanvas = canvas ?? document.createElement('canvas');
    this.initWebGL();
  }

  public getCanvas(): HTMLCanvasElement {
    return this.outputCanvas;
  }

  private initWebGL() {
    try {
      const gl = this.outputCanvas.getContext('webgl', {
        alpha: false,
        antialias: false,
        preserveDrawingBuffer: true,
      });
      if (!gl) {
        this.fallbackCtx = this.outputCanvas.getContext('2d');
        return;
      }

      const temporalProg = createProgram(
        gl,
        VERTEX_SHADER,
        TEMPORAL_DENOISE_FRAGMENT_SHADER
      );
      const toneMapProg = createProgram(
        gl,
        VERTEX_SHADER,
        TONE_MAP_FRAGMENT_SHADER
      );
      if (!temporalProg || !toneMapProg) {
        this.fallbackCtx = this.outputCanvas.getContext('2d');
        return;
      }

      const quad = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, quad);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
        gl.STATIC_DRAW
      );

      const createTex = () => {
        const tex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        return tex;
      };

      this.gl = gl;
      this.temporalProgram = temporalProg;
      this.toneMapProgram = toneMapProg;
      this.quadBuf = quad;
      this.videoTex = createTex();
      this.accumTexA = createTex();
      this.accumTexB = createTex();
      this.fboA = gl.createFramebuffer();
      this.fboB = gl.createFramebuffer();
    } catch {
      this.gl = null;
      this.fallbackCtx = this.outputCanvas.getContext('2d');
    }
  }

  private ensureSize(w: number, h: number) {
    if (this.width === w && this.height === h) return;
    this.width = w;
    this.height = h;
    this.outputCanvas.width = w;
    this.outputCanvas.height = h;
    this.hasPrev = false;

    const gl = this.gl;
    if (!gl || !this.accumTexA || !this.accumTexB || !this.fboA || !this.fboB) {
      return;
    }

    const setupTarget = (tex: WebGLTexture, fbo: WebGLFramebuffer) => {
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        w,
        h,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        null
      );
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(
        gl.FRAMEBUFFER,
        gl.COLOR_ATTACHMENT0,
        gl.TEXTURE_2D,
        tex,
        0
      );
    };

    setupTarget(this.accumTexA, this.fboA);
    setupTarget(this.accumTexB, this.fboB);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  public resetTemporalHistory() {
    this.hasPrev = false;
  }

  public processFrame(
    videoEl: HTMLVideoElement,
    level: NightVisionLevel
  ): HTMLCanvasElement {
    const w = videoEl.videoWidth || 1280;
    const h = videoEl.videoHeight || 720;
    this.ensureSize(w, h);

    const preset = NIGHT_VISION_PRESETS[level];

    if (
      !this.gl ||
      !this.temporalProgram ||
      !this.toneMapProgram ||
      !this.quadBuf
    ) {
      const ctx = this.fallbackCtx;
      if (ctx) {
        const brightPct = Math.round(preset.gainMultiplier * 88);
        const satPct = Math.round(preset.chromaBoost * 115);
        ctx.save();
        ctx.filter = `brightness(${brightPct}%) contrast(122%) saturate(${satPct}%)`;
        ctx.drawImage(videoEl, 0, 0, w, h);
        ctx.restore();
      }
      return this.outputCanvas;
    }

    const gl = this.gl;
    gl.viewport(0, 0, w, h);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.videoTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      videoEl
    );
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);

    const readTex = this.ping === 0 ? this.accumTexA : this.accumTexB;
    const writeFbo = this.ping === 0 ? this.fboB : this.fboA;
    const writeTex = this.ping === 0 ? this.accumTexB : this.accumTexA;

    // Pass 1: Pure temporal/spatial low-light integration into writeFbo
    gl.bindFramebuffer(gl.FRAMEBUFFER, writeFbo);
    gl.useProgram(this.temporalProgram);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuf);
    const posLoc1 = gl.getAttribLocation(this.temporalProgram, 'a_pos');
    gl.enableVertexAttribArray(posLoc1);
    gl.vertexAttribPointer(posLoc1, 2, gl.FLOAT, false, 0, 0);

    gl.uniform1i(gl.getUniformLocation(this.temporalProgram, 'u_video'), 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, readTex);
    gl.uniform1i(gl.getUniformLocation(this.temporalProgram, 'u_prev'), 1);

    gl.uniform2f(
      gl.getUniformLocation(this.temporalProgram, 'u_texel'),
      1 / w,
      1 / h
    );
    gl.uniform1f(
      gl.getUniformLocation(this.temporalProgram, 'u_denoise'),
      preset.temporalDenoise
    );
    gl.uniform1f(
      gl.getUniformLocation(this.temporalProgram, 'u_hasPrev'),
      this.hasPrev ? 1.0 : 0.0
    );

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    // Pass 2: WiseISP / ColorHunter tone mapping & chroma recovery to output canvas
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.useProgram(this.toneMapProgram);

    const posLoc2 = gl.getAttribLocation(this.toneMapProgram, 'a_pos');
    gl.enableVertexAttribArray(posLoc2);
    gl.vertexAttribPointer(posLoc2, 2, gl.FLOAT, false, 0, 0);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, writeTex);
    gl.uniform1i(gl.getUniformLocation(this.toneMapProgram, 'u_tex'), 0);
    gl.uniform2f(
      gl.getUniformLocation(this.toneMapProgram, 'u_texel'),
      1 / w,
      1 / h
    );
    gl.uniform1f(
      gl.getUniformLocation(this.toneMapProgram, 'u_gain'),
      preset.gainMultiplier
    );
    gl.uniform1f(
      gl.getUniformLocation(this.toneMapProgram, 'u_gamma'),
      preset.gamma
    );
    gl.uniform1f(
      gl.getUniformLocation(this.toneMapProgram, 'u_chroma'),
      preset.chromaBoost
    );

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    this.ping = 1 - this.ping;
    this.hasPrev = true;

    return this.outputCanvas;
  }

  public dispose() {
    const gl = this.gl;
    if (!gl) return;
    if (this.videoTex) gl.deleteTexture(this.videoTex);
    if (this.accumTexA) gl.deleteTexture(this.accumTexA);
    if (this.accumTexB) gl.deleteTexture(this.accumTexB);
    if (this.fboA) gl.deleteFramebuffer(this.fboA);
    if (this.fboB) gl.deleteFramebuffer(this.fboB);
    if (this.quadBuf) gl.deleteBuffer(this.quadBuf);
    if (this.temporalProgram) gl.deleteProgram(this.temporalProgram);
    if (this.toneMapProgram) gl.deleteProgram(this.toneMapProgram);
    this.gl = null;
  }
}
