import { GRADE_PRESETS } from "./presets";
import type { GradeSettings } from "@/types/studio";

const VERTEX_SHADER_SRC = `#version 300 es
in vec2 a_pos;
in vec2 a_uv;
out vec2 v_uv;
void main() {
  v_uv = a_uv;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER_SRC = `#version 300 es
precision highp float;

uniform sampler2D u_tex;
uniform vec2 u_texelSize;

uniform float u_exposure;
uniform float u_contrast;
uniform float u_warmth;
uniform float u_tint;
uniform float u_saturation;
uniform float u_vibrance;
uniform float u_sharpness;
uniform float u_shadows;
uniform float u_highlights;
uniform float u_fade;
uniform float u_vignette;
uniform float u_grain;

uniform vec3 u_shadowTint;
uniform vec3 u_highlightTint;
uniform float u_splitStrength;
uniform float u_tealOrangeMix;
uniform float u_skinProtect;
uniform float u_monochrome;
uniform float u_fadeBlacks;

in vec2 v_uv;
out vec4 fragColor;

float luminance(vec3 c) {
  return dot(c, vec3(0.2126, 0.7152, 0.0722));
}

float skinMask(vec3 c) {
  float maxC = max(c.r, max(c.g, c.b));
  float minC = min(c.r, min(c.g, c.b));
  float chroma = maxC - minC;
  float warmthWeight = smoothstep(0.02, 0.14, c.r - c.b) * smoothstep(0.0, 0.09, c.r - c.g * 0.88);
  float satGate = smoothstep(0.04, 0.2, chroma) * (1.0 - smoothstep(0.55, 0.85, chroma));
  return clamp(warmthWeight * satGate, 0.0, 1.0);
}

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

void main() {
  vec4 center = texture(u_tex, v_uv);
  vec3 col = center.rgb;

  // 1. Luminance-only Unsharp Mask
  if (u_sharpness > 0.001) {
    float yC = luminance(col);
    float yN = luminance(texture(u_tex, v_uv + vec2(0.0, -u_texelSize.y)).rgb);
    float yS = luminance(texture(u_tex, v_uv + vec2(0.0,  u_texelSize.y)).rgb);
    float yE = luminance(texture(u_tex, v_uv + vec2( u_texelSize.x, 0.0)).rgb);
    float yW = luminance(texture(u_tex, v_uv + vec2(-u_texelSize.x, 0.0)).rgb);
    float lap = yC - 0.25 * (yN + yS + yE + yW);
    col = clamp(col + lap * (u_sharpness * 1.15), 0.0, 1.0);
  }

  float skin = skinMask(col) * u_skinProtect;

  // 2. Exposure
  col *= exp2(u_exposure * 1.35);
  col = clamp(col, 0.0, 1.0);

  // 3. Shadows & Highlights
  float y = luminance(col);
  if (abs(u_shadows) > 0.001) {
    float shMask = pow(1.0 - y, 2.2);
    col = clamp(col * (1.0 + u_shadows * 0.72 * shMask), 0.0, 1.0);
  }
  y = luminance(col);
  if (abs(u_highlights) > 0.001) {
    float hiMask = pow(y, 2.0);
    col = clamp(col + u_highlights * 0.38 * hiMask, 0.0, 1.0);
  }

  // 4. Warmth & Tint
  if (abs(u_warmth) > 0.001) {
    float wAmt = u_warmth * 0.22;
    col.r = clamp(col.r + wAmt * 0.85, 0.0, 1.0);
    col.g = clamp(col.g + wAmt * 0.14, 0.0, 1.0);
    col.b = clamp(col.b - wAmt * 0.92, 0.0, 1.0);
  }
  if (abs(u_tint) > 0.001) {
    float tAmt = u_tint * 0.15;
    col.g = clamp(col.g - tAmt, 0.0, 1.0);
    col.r = clamp(col.r + tAmt * 0.42, 0.0, 1.0);
    col.b = clamp(col.b + tAmt * 0.48, 0.0, 1.0);
  }

  // 5. Contrast
  if (abs(u_contrast) > 0.001) {
    float c = 1.0 + u_contrast * 0.65;
    col = clamp((col - 0.5) * c + 0.5, 0.0, 1.0);
  }

  // 6. Preset Split-Toning & Filmic Matte Blacks
  if (u_splitStrength > 0.001) {
    float lum = luminance(col);
    float shW = smoothstep(0.55, 0.05, lum);
    float hiW = smoothstep(0.45, 0.95, lum);
    vec3 toned = col;
    toned = mix(toned, toned + (u_shadowTint - toned) * 0.45, shW * u_splitStrength * (1.0 - skin * 0.55));
    toned = mix(toned, toned * mix(vec3(1.0), u_highlightTint, 0.45), hiW * u_splitStrength);

    if (u_tealOrangeMix > 0.001) {
      vec3 tealPush = vec3(-0.04, 0.03, 0.07) * shW * u_tealOrangeMix * (1.0 - skin * 0.65);
      vec3 warmPush = vec3(0.06, 0.02, -0.04) * hiW * u_tealOrangeMix;
      toned += tealPush + warmPush;
    }
    col = clamp(toned, 0.0, 1.0);
  }

  float totalFade = clamp(u_fadeBlacks + u_fade * 0.09, 0.0, 0.18);
  if (totalFade > 0.001) {
    col = mix(vec3(totalFade), vec3(1.0), col);
  }

  // 7. Monochrome / Vibrance / Saturation
  float lumaNow = luminance(col);
  if (u_monochrome > 0.5) {
    float mono = dot(col, vec3(0.32, 0.56, 0.12));
    col = vec3(mono);
  } else {
    if (abs(u_vibrance) > 0.001) {
      float mx = max(col.r, max(col.g, col.b));
      float mn = min(col.r, min(col.g, col.b));
      float curSat = mx - mn;
      float vibAmt = u_vibrance * (1.0 - curSat) * (1.0 - skin * 0.65) * 0.75;
      col = clamp(mix(vec3(lumaNow), col, 1.0 + vibAmt), 0.0, 1.0);
      lumaNow = luminance(col);
    }
    if (abs(u_saturation) > 0.001) {
      float satBoost = u_saturation >= 0.0
        ? 1.0 + u_saturation * mix(0.85, 0.42, skin)
        : 1.0 + u_saturation;
      col = clamp(mix(vec3(lumaNow), col, satBoost), 0.0, 1.0);
    }
  }

  // 8. Optical Vignette
  if (u_vignette > 0.001) {
    vec2 centered = v_uv - 0.5;
    float dist = length(centered * vec2(1.05, 1.0));
    float vig = 1.0 - smoothstep(0.34, 0.85, dist) * (u_vignette * 0.62);
    col *= clamp(vig, 0.25, 1.0);
  }

  // 9. Organic Film Grain (subtle midtone-weighted monochrome grain)
  if (u_grain > 0.001) {
    vec2 grainCoord = floor(v_uv / u_texelSize);
    float n = (hash12(grainCoord) + hash12(grainCoord + 17.3)) * 0.5 - 0.5;
    float midWeight = 1.0 - abs(luminance(col) - 0.5) * 1.1;
    col = clamp(col + n * u_grain * 0.085 * max(0.35, midWeight), 0.0, 1.0);
  }

  fragColor = vec4(clamp(col, 0.0, 1.0), center.a);
}
`;

function compileShader(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error("Failed to allocate WebGL shader");
  gl.shaderSource(shader, src);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(shader) || "Shader compile error";
    gl.deleteShader(shader);
    throw new Error(info);
  }
  return shader;
}

export class WebGLGradeRenderer {
  private canvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext | null = null;
  private program: WebGLProgram | null = null;
  private texture: WebGLTexture | null = null;
  private vao: WebGLVertexArrayObject | null = null;
  private uniforms: Record<string, WebGLUniformLocation | null> = {};
  private texWidth = 0;
  private texHeight = 0;
  public readonly maxTextureSize: number = 4096;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const gl = canvas.getContext("webgl2", {
      alpha: false,
      antialias: false,
      premultipliedAlpha: false,
      preserveDrawingBuffer: true,
    });
    if (!gl) return;

    this.gl = gl;
    this.maxTextureSize = gl.getParameter(gl.MAX_TEXTURE_SIZE) || 4096;

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER_SRC);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SRC);
    const program = gl.createProgram();
    if (!program) throw new Error("Failed to create WebGL program");
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const info = gl.getProgramInfoLog(program) || "Program link error";
      gl.deleteProgram(program);
      throw new Error(info);
    }
    this.program = program;

    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    this.vao = vao;

    const quad = new Float32Array([
      -1, -1, 0, 1,
       1, -1, 1, 1,
      -1,  1, 0, 0,
       1,  1, 1, 0,
    ]);
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, quad, gl.STATIC_DRAW);

    const aPos = gl.getAttribLocation(program, "a_pos");
    const aUv = gl.getAttribLocation(program, "a_uv");
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 16, 0);
    gl.enableVertexAttribArray(aUv);
    gl.vertexAttribPointer(aUv, 2, gl.FLOAT, false, 16, 8);

    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.texture = tex;

    const names = [
      "u_tex",
      "u_texelSize",
      "u_exposure",
      "u_contrast",
      "u_warmth",
      "u_tint",
      "u_saturation",
      "u_vibrance",
      "u_sharpness",
      "u_shadows",
      "u_highlights",
      "u_fade",
      "u_vignette",
      "u_grain",
      "u_shadowTint",
      "u_highlightTint",
      "u_splitStrength",
      "u_tealOrangeMix",
      "u_skinProtect",
      "u_monochrome",
      "u_fadeBlacks",
    ];
    for (const name of names) {
      this.uniforms[name] = gl.getUniformLocation(program, name);
    }
  }

  public isSupported(): boolean {
    return this.gl !== null && this.program !== null;
  }

  public setSource(image: TexImageSource, width: number, height: number): void {
    const gl = this.gl;
    if (!gl || !this.texture) return;

    this.texWidth = width;
    this.texHeight = height;
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }

    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  }

  public render(grade: GradeSettings): void {
    const gl = this.gl;
    if (!gl || !this.program || !this.vao || !this.texture || this.texWidth === 0) return;

    const preset = GRADE_PRESETS[grade.preset] ?? GRADE_PRESETS.original;
    const sh = preset.shader;

    gl.viewport(0, 0, this.texWidth, this.texHeight);
    gl.useProgram(this.program);
    gl.bindVertexArray(this.vao);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.texture);

    gl.uniform1i(this.uniforms.u_tex, 0);
    gl.uniform2f(this.uniforms.u_texelSize, 1 / this.texWidth, 1 / this.texHeight);
    gl.uniform1f(this.uniforms.u_exposure, grade.exposure / 100);
    gl.uniform1f(this.uniforms.u_contrast, grade.contrast / 100);
    gl.uniform1f(this.uniforms.u_warmth, grade.warmth / 100);
    gl.uniform1f(this.uniforms.u_tint, grade.tint / 100);
    gl.uniform1f(this.uniforms.u_saturation, grade.saturation / 100);
    gl.uniform1f(this.uniforms.u_vibrance, grade.vibrance / 100);
    gl.uniform1f(this.uniforms.u_sharpness, grade.sharpness / 100);
    gl.uniform1f(this.uniforms.u_shadows, grade.shadows / 100);
    gl.uniform1f(this.uniforms.u_highlights, grade.highlights / 100);
    gl.uniform1f(this.uniforms.u_fade, grade.fade / 100);
    gl.uniform1f(this.uniforms.u_vignette, grade.vignette / 100);
    gl.uniform1f(this.uniforms.u_grain, grade.grain / 100);

    gl.uniform3fv(this.uniforms.u_shadowTint, sh.shadowTint);
    gl.uniform3fv(this.uniforms.u_highlightTint, sh.highlightTint);
    gl.uniform1f(this.uniforms.u_splitStrength, sh.splitStrength);
    gl.uniform1f(this.uniforms.u_tealOrangeMix, sh.tealOrangeMix);
    gl.uniform1f(this.uniforms.u_skinProtect, sh.skinProtect);
    gl.uniform1f(this.uniforms.u_monochrome, sh.monochrome);
    gl.uniform1f(this.uniforms.u_fadeBlacks, sh.fadeBlacks);

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  public dispose(): void {
    const gl = this.gl;
    if (!gl) return;
    if (this.texture) gl.deleteTexture(this.texture);
    if (this.program) gl.deleteProgram(this.program);
    if (this.vao) gl.deleteVertexArray(this.vao);
    this.gl = null;
  }
}

export function renderGradeFallback2D(
  canvas: HTMLCanvasElement,
  source: CanvasImageSource & { width?: number; height?: number; naturalWidth?: number; naturalHeight?: number },
  grade: GradeSettings,
): void {
  const w = source.naturalWidth ?? source.width ?? 1;
  const h = source.naturalHeight ?? source.height ?? 1;
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const brightness = 1 + grade.exposure * 0.0045;
  const contrast = 1 + grade.contrast * 0.0055;
  const saturate = grade.preset === "classic_mono" ? 0 : Math.max(0, 1 + grade.saturation * 0.0085);
  const sepia = grade.warmth > 0 ? grade.warmth * 0.0022 : 0;

  ctx.filter = `brightness(${brightness}) contrast(${contrast}) saturate(${saturate}) sepia(${sepia})`;
  ctx.drawImage(source, 0, 0, w, h);
  ctx.filter = "none";
}
