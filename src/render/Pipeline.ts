import * as THREE from 'three';
import { hex, U } from './uniforms';
import type { InkMaterial } from './InkMaterial';

const u = <T>(value: T) => ({ value });

/** Shadow coverage for ordinary running. */
export const SUN_SPAN = 34;

/** Everything the director can push on: the look of the page rather than the world. */
export const FX = {
  /** Outline weight and strength, hand wobble in pixels, and how much light is scratched into the dark. */
  uLine: u(new THREE.Vector4(1, 0.95, 1.5, 0.35)),
  /** Shutter time in seconds; longer smears more. */
  shutter: 1 / 75,
  /** Dry-brush streaks laid over fast movement. */
  uStreak: u(0.6),
  /** Vanishing point of the current motion, in uv. */
  uFoe: u(new THREE.Vector2(0.5, 0.55)),
  /** What the ink burst closes in on: the vanishing point, but never outside the picture. */
  uFocus: u(new THREE.Vector2(0.5, 0.52)),
  /** Black ink spikes closing in from the edges, 0..1 */
  uBurst: u(0),
  /** Paper-white flash, 0..1 */
  uFlash: u(0),
  /** Ink wipe: x = leading edge, y = trailing edge (both -0.3..1.3), z = direction, w = lean */
  uWipe: u(new THREE.Vector4(-0.4, -0.4, 1, 0)),
  /** Lateness: darkness hatched in from the edges, 0..1 */
  uLate: u(0),
  uShadowTint: u(hex('#22303a')),
  uLightTint: u(hex('#f6ecd2')),
  /** x saturation, y contrast, z lift, w vignette */
  uGrade: u(new THREE.Vector4(0.62, 1.12, 0.0, 0.55)),
  uCloud: u(0.6),
  /** Whip-pan: extra screen-space velocity in uv */
  uWhip: u(new THREE.Vector2()),
  uInvert: u(0),
  /** Half the width of the ground the sun's shadows cover, in metres. Close-ups want it small. */
  span: SUN_SPAN,
  /** Strength of the pale contour around obstacles and pickups. */
  uHalo: u(0.85),
};

const FSQ_VERT = /* glsl */ `
out vec2 vUv;
void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const COMMON = /* glsl */ `
in vec2 vUv;
layout(location = 0) out vec4 oColor;
uniform vec2 uRes;
uniform float uTime;
uniform vec2 uBoil;
uniform sampler2D uNoise;
uniform sampler2D uBristle;
const vec3 INK = vec3(0.063, 0.073, 0.084);
const vec3 PAPER = vec3(0.957, 0.933, 0.867);
float luma(vec3 c) { return dot(c, vec3(0.3, 0.59, 0.11)); }
`;

const INK_FRAG = /* glsl */ `${COMMON}
uniform sampler2D tColor;
uniform sampler2D tInfo;
uniform vec4 uLine;
uniform mat4 uInvProj;
uniform mat4 uCamWorld;
uniform vec3 uSunDir;
uniform vec3 uHorizon;
uniform vec3 uZenith;
uniform vec3 uSunGlow;
uniform float uCloud;
uniform vec4 uFog;
uniform float uHalo;
uniform float uHeroId;

vec3 sky(vec2 uv) {
  vec4 v = uInvProj * vec4(uv * 2.0 - 1.0, 1.0, 1.0);
  vec3 d = normalize(mat3(uCamWorld) * (v.xyz / v.w));
  float h = clamp(d.y, 0.0, 1.0);
  vec3 c = mix(uHorizon, uZenith, pow(h, 0.62));
  vec2 q = d.xz / (0.18 + h) * 0.09;
  float a = texture(uNoise, q + 0.2).r;
  float b = texture(uNoise, q * vec2(3.0, 5.0)).g;
  float cl = smoothstep(0.50, 0.78, a + (b - 0.5) * 0.30);
  c = mix(c, uHorizon * 1.06, cl * uCloud * 0.75);
  c += (b - 0.5) * 0.03;
  c = mix(c, uSunGlow, pow(max(dot(d, uSunDir), 0.0), 7.0) * 0.75);
  return c;
}

// rain and snow fall in front of the drawing: they have no outline and cause none
const float FLECK = 1024.0;
vec4 behind(vec4 s, vec4 c) { return s.w >= FLECK ? c : s; }

vec2 crossEdge(vec2 p, vec2 r, vec4 c) {
  vec4 a = behind(texture(tInfo, p + vec2(r.x, r.y)), c);
  vec4 b = behind(texture(tInfo, p - vec2(r.x, r.y)), c);
  vec4 d = behind(texture(tInfo, p + vec2(-r.x, r.y)), c);
  vec4 e = behind(texture(tInfo, p - vec2(-r.x, r.y)), c);
  // 1/z is linear across a flat surface, so its second difference only fires on real depth breaks
  float ic = 1.0 / max(c.z, 0.05);
  vec4 iz = 1.0 / max(vec4(a.z, b.z, d.z, e.z), 0.05);
  float dd = max(abs(iz.x + iz.y - 2.0 * ic), abs(iz.z + iz.w - 2.0 * ic)) / ic;
  float depth = smoothstep(0.018, 0.075, dd);
  vec4 nd = vec4(distance(a.xy, c.xy), distance(b.xy, c.xy), distance(d.xy, c.xy), distance(e.xy, c.xy));
  float nrm = smoothstep(0.30, 0.75, max(max(nd.x, nd.y), max(nd.z, nd.w)));
  float id = step(0.5, abs(a.w - c.w) + abs(b.w - c.w) + abs(d.w - c.w) + abs(e.w - c.w));
  return vec2(depth, max(nrm * 0.75, id * 0.62));
}

void main() {
  vec2 px = 1.0 / uRes;
  float s = uRes.y / 1080.0;
  // the hand is never quite steady: nudge where we look, and re-draw a few times a second
  vec2 n1 = texture(uNoise, vUv * vec2(2.6, 1.5) + uBoil).rg - 0.5;
  vec2 n2 = texture(uNoise, vUv * vec2(1.9, 1.2) - uBoil.yx + 0.37).gr - 0.5;
  vec2 p1 = vUv + n1 * px * s * uLine.z * 2.4;
  vec2 p2 = vUv + n2 * px * s * uLine.z * 5.0;

  vec4 col = texture(tColor, vUv);
  vec4 c0 = texture(tInfo, vUv);
  vec3 rgb = c0.z <= 0.0 ? sky(vUv) : col.rgb;

  vec4 c1 = texture(tInfo, p1);
  vec4 c2 = texture(tInfo, p2);
  float near1 = c1.z <= 0.0 ? 200.0 : c1.z;
  float weight = uLine.x * s * mix(1.55, 0.75, smoothstep(3.0, 40.0, near1));
  vec2 e1 = crossEdge(p1, px * weight, c1);
  vec2 e2 = crossEdge(p2, px * weight * 0.7, c2);

  float pencil = texture(uNoise, vUv * vec2(9.0, 5.0) + uBoil * 0.3).g;
  float line = max(e1.x, e1.y * (0.45 + 0.75 * pencil));
  line = max(line, max(e2.x * 0.55, e2.y * 0.30) * smoothstep(0.35, 0.7, pencil));
  // far things are drawn with a lighter hand
  float fade = exp(-pow(near1 * uFog.x * 0.9, 1.6) * 1.1);
  line *= uLine.y * mix(0.05, 1.0, fade);

  // gouache: a pale contour round whatever matters, so it reads at speed
  if (uHalo > 0.0) {
    float lit = 0.0;
    float mine = c0.z <= 0.0 ? 1e3 : c0.z;
    if (col.a < 0.2 || mine > 60.0) {
      vec2 r = px * s;
      for (int i = 0; i < 8; i++) {
        float a = float(i) * 0.7854 + 0.39;
        vec2 q = vUv + n1 * px * s * 2.0 + vec2(cos(a), sin(a)) * r * 3.4;
        float f = textureLod(tColor, q, 0.0).a;
        vec4 g = textureLod(tInfo, q, 0.0);
        if (f > 0.2 && g.z > 0.0 && g.z < mine - 0.25 && g.w < uHeroId) lit = max(lit, 1.0 - smoothstep(45.0, 110.0, g.z));
      }
    }
    if (col.a < 0.2) rgb = mix(rgb, PAPER * 0.97, lit * uHalo * (0.75 + 0.35 * pencil));
  }
  // pickups are drawn with a finer pen
  if (col.a > 0.98 && c0.w < uHeroId) line *= 1.0 - 0.75 * smoothstep(9.0, 30.0, c0.z);

  // a stroke of white over the dark and a stroke of ink over the light
  if (c0.w >= FLECK) {
    vec2 q = vUv + vec2(9.0, 3.0) * px * s;
    vec4 g = texture(tInfo, q);
    vec3 bg = g.z <= 0.0 ? sky(q) : texture(tColor, q).rgb;
    float dark = smoothstep(0.62, 0.42, luma(bg));
    rgb = mix(bg, mix(INK * 2.0, PAPER, dark), mix(0.38, 0.80, dark));
    line = 0.0;
  } else if (c1.w >= FLECK || c2.w >= FLECK) line *= 0.3;

  float l = luma(rgb);
  // in the dark the line becomes a scratch of light on the lit side, scraperboard style
  float dk = (1.0 - smoothstep(0.10, 0.26, l)) * uLine.w;
  vec3 ink = mix(INK, vec3(0.66, 0.68, 0.64), dk * smoothstep(0.25, 0.75, pencil));
  rgb = mix(rgb, ink, clamp(line, 0.0, 1.0) * mix(1.0, 0.62, dk));
  oColor = vec4(rgb, col.a);
}
`;

const SMEAR_FRAG = /* glsl */ `${COMMON}
uniform sampler2D tInk;
uniform sampler2D tInfo;
uniform mat4 uInvProj;
uniform mat4 uCamWorld;
uniform mat4 uPrevVP;
uniform float uHeroId;
uniform float uStreak;
uniform vec2 uFoe;
uniform vec2 uWhip;

void main() {
  vec4 info = texture(tInfo, vUv);
  float z = info.z <= 0.0 ? 400.0 : info.z;
  bool hero = info.z > 0.0 && info.w >= uHeroId;
  vec4 v = uInvProj * vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
  vec3 vp = v.xyz / v.w;
  vp *= z / -vp.z;
  vec4 q = uPrevVP * (uCamWorld * vec4(vp, 1.0));
  vec2 vel = q.w > 0.0 ? vUv - (q.xy / q.w * 0.5 + 0.5) : vec2(0.0);
  vel += uWhip;
  float len = length(vel * vec2(uRes.x / uRes.y, 1.0));
  vel *= min(1.0, 0.16 / max(len, 1e-5));
  len = min(len, 0.16);

  // Bristles run along the motion: around the vanishing point when driving forward, in rows when whipping
  vec2 asp = vec2(uRes.x / uRes.y, 1.0);
  vec2 rel = (vUv - uFoe) * asp;
  vec2 mid = (vec2(0.5) - uFoe) * asp;
  float away = length(mid);
  mid = away < 0.25 ? vec2(0.0, -1.0) : mid / away;
  float rad = length(rel);
  // arc length across the streaks: an angle near the vanishing point, plain distance far from it
  float arc = atan(mid.x * rel.y - mid.y * rel.x, dot(mid, rel)) * (away + 0.55);
  float whip = clamp(length(uWhip) * 30.0, 0.0, 1.0);
  float row = mix(arc * 0.62, vUv.y * 1.3, whip);
  vec4 br = texture(uBristle, vec2((rad - away) * 0.30 - uTime * 1.7, row * 1.1));
  float hair = texture(uBristle, vec2(0.5, row * 2.0 + uBoil.x)).r;

  if (hero) { oColor = texture(tInk, vUv); return; }
  vec3 acc = vec3(0.0);
  float w = 0.0;
  const int N = 11;
  float reach = 0.45 + 1.15 * hair;
  for (int i = 0; i < N; i++) {
    float t = (float(i) / float(N - 1) - 0.35) * reach;
    vec2 p = vUv - vel * t;
    vec4 inf = textureLod(tInfo, p, 0.0);
    // never drag the runner's colours into the street behind her
    float k = (inf.z > 0.0 && inf.w >= uHeroId) ? 0.0 : 1.0;
    acc += textureLod(tInk, p, 0.0).rgb * k;
    w += k;
  }
  vec3 c = w > 0.0 ? acc / w : texture(tInk, vUv).rgb;

  float fast = smoothstep(0.018, 0.085, len) * uStreak;
  float dash = br.g * br.g * fast * smoothstep(0.16, 0.55, rad + whip);
  float l = luma(c);
  c = mix(c, l > 0.30 ? INK : PAPER * 0.8, dash * (l > 0.30 ? 0.66 : 0.26));
  oColor = vec4(c, texture(tInk, vUv).a);
}
`;

const FINAL_FRAG = /* glsl */ `${COMMON}
uniform sampler2D tImg;
uniform float uBurst;
uniform float uFlash;
uniform vec4 uWipe;
uniform float uLate;
uniform vec3 uShadowTint;
uniform vec3 uLightTint;
uniform vec4 uGrade;
uniform vec2 uFocus;
uniform float uInvert;

vec4 fxaa(vec2 uv, vec2 px) {
  vec4 m = texture(tImg, uv);
  float M = luma(m.rgb);
  float nw = luma(texture(tImg, uv + vec2(-1.0, -1.0) * px).rgb);
  float ne = luma(texture(tImg, uv + vec2(1.0, -1.0) * px).rgb);
  float sw = luma(texture(tImg, uv + vec2(-1.0, 1.0) * px).rgb);
  float se = luma(texture(tImg, uv + vec2(1.0, 1.0) * px).rgb);
  float lo = min(M, min(min(nw, ne), min(sw, se)));
  float hi = max(M, max(max(nw, ne), max(sw, se)));
  if (hi - lo < 0.05) return m;
  vec2 dir = vec2(-((nw + ne) - (sw + se)), (nw + sw) - (ne + se));
  float r = max((nw + ne + sw + se) * 0.03125, 0.0078125);
  dir = clamp(dir / (min(abs(dir.x), abs(dir.y)) + r), -8.0, 8.0) * px;
  vec3 a = 0.5 * (texture(tImg, uv + dir * (1.0 / 3.0 - 0.5)).rgb + texture(tImg, uv + dir * (2.0 / 3.0 - 0.5)).rgb);
  vec3 b = a * 0.5 + 0.25 * (texture(tImg, uv - dir * 0.5).rgb + texture(tImg, uv + dir * 0.5).rgb);
  float lb = luma(b);
  return vec4(lb < lo || lb > hi ? a : b, m.a);
}

void main() {
  vec2 asp = vec2(uRes.x / uRes.y, 1.0);
  vec4 img = fxaa(vUv, 1.0 / uRes);
  vec3 c = img.rgb;
  float accent = img.a;

  // Grade: cool shadows, warm paper lights, everything but the accents drained
  float l = luma(c);
  float sat = max(uGrade.x, accent * 1.12);
  c = mix(vec3(l), c, sat);
  float k = mix(1.0, 0.35, accent);
  c = mix(c, mix(uShadowTint, uLightTint, smoothstep(0.02, 0.95, l)) * (0.45 + 0.75 * l), 0.34 * k);
  c = (c - 0.5) * uGrade.y + 0.5 + uGrade.z;

  // Paper
  float grain = texture(uBristle, vUv * asp * 2.6 + uBoil * 0.7).a;
  float tooth = texture(uNoise, vUv * asp * 1.1).g;
  c *= 0.955 + 0.075 * grain + 0.03 * tooth;

  // Vignette, hatched rather than airbrushed
  vec2 d = (vUv - 0.5) * vec2(1.0, 0.92);
  float r = length(d) * 1.42;
  float vb = texture(uNoise, vec2(atan(d.y, d.x) * 0.9, r * 0.35)).a;
  float vig = smoothstep(0.62, 1.12, r + (vb - 0.5) * 0.22);
  c = mix(c, INK, vig * uGrade.w);

  // Running late: ink scribbles in from every side
  if (uLate > 0.001) {
    float a = atan(d.y, d.x) / 6.28318;
    float hair = texture(uBristle, vec2(0.3, a * 4.0 + uBoil.x)).r;
    float hair2 = texture(uBristle, vec2(0.7, a * 9.0 - uBoil.y)).r;
    float lim = 1.22 - uLate * 0.66 - (hair * 0.30 + hair2 * 0.12) * (0.35 + 0.65 * uLate);
    float m = smoothstep(lim, lim + 0.03, r);
    c = mix(c, INK * 0.7, m * 0.96);
  }

  // Burst: focus lines slam in around the vanishing point
  if (uBurst > 0.001) {
    vec2 q = (vUv - uFocus) * asp;
    float a = atan(q.y, q.x) / 6.28318;
    float hair = texture(uBristle, vec2(0.13, a * 3.0 + uBoil.y)).r;
    float hair2 = texture(uBristle, vec2(0.57, a * 7.0 + uBoil.x)).r;
    float lim = mix(1.45, 0.30, uBurst) + (hair * 0.75 + hair2 * 0.35 - 0.45) * -0.62;
    float m = smoothstep(lim, lim + 0.02, length(q));
    c = mix(c, INK * 0.8, m);
  }

  if (uFlash > 0.001) {
    float f = texture(uNoise, vUv * asp * 0.8 + uBoil).r;
    c = mix(c, PAPER, smoothstep(0.0, 1.0, uFlash * 1.25 - (1.0 - uFlash) * (f - 0.3) * 0.8));
  }
  if (uInvert > 0.001) c = mix(c, vec3(1.0) - c * 0.9, uInvert);

  // Wipe: a slab of black with bristled edges crossing the page
  if (uWipe.x > -0.39) {
    float y = vUv.y * 0.9;
    float hA = texture(uBristle, vec2(0.21, y * 1.7 + uBoil.x)).r;
    float hB = texture(uBristle, vec2(0.81, y * 1.3 + uBoil.y)).r;
    float x = (uWipe.z > 0.0 ? vUv.x : 1.0 - vUv.x) + (vUv.y - 0.5) * uWipe.w;
    float lead = uWipe.x + (hA - 0.2) * 0.16;
    float trail = uWipe.y - (hB - 0.2) * 0.16;
    float m = step(x, lead) * step(trail, x);
    float streak = texture(uBristle, vec2(vUv.x * 0.7, y * 1.1)).b;
    c = mix(c, INK * (0.55 + 0.7 * streak), m);
  }
  oColor = vec4(c, 1.0);
}
`;

class Pass {
  readonly mat: THREE.ShaderMaterial;
  private static cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private static geo: THREE.BufferGeometry;
  private scene = new THREE.Scene();
  constructor(frag: string, uniforms: Record<string, THREE.IUniform>) {
    if (!Pass.geo) {
      Pass.geo = new THREE.BufferGeometry();
      Pass.geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    }
    this.mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: FSQ_VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false });
    const m = new THREE.Mesh(Pass.geo, this.mat);
    m.frustumCulled = false;
    this.scene.add(m);
  }
  render(r: THREE.WebGLRenderer, target: THREE.WebGLRenderTarget | null) {
    r.setRenderTarget(target);
    r.render(this.scene, Pass.cam);
  }
}

/** Objects on this layer cast shadows. */
export const CAST_LAYER = 1;
const SHADOW_SIZE = 2048;
/** No more than this many pixels, whatever the screen: ink does not get better past here, only slower. */
const MAX_PIXELS = 3.7e6;

export class Pipeline {
  readonly renderer: THREE.WebGLRenderer;
  private gbuf: THREE.WebGLRenderTarget;
  private inkRT: THREE.WebGLRenderTarget;
  private smearRT: THREE.WebGLRenderTarget;
  private shadowRT: THREE.WebGLRenderTarget;
  private shadowCam = new THREE.OrthographicCamera(-34, 34, 34, -34, 1, 160);
  private ink: Pass;
  private smear: Pass;
  private final: Pass;
  private res = new THREE.Vector2(1, 1);
  private uInvProj = u(new THREE.Matrix4());
  private uCamWorld = u(new THREE.Matrix4());
  private uPrevVP = u(new THREE.Matrix4());
  private prevCam = new THREE.PerspectiveCamera();
  shadows = true;
  /** Render scale relative to device pixels; lowered automatically when the GPU can't keep up. */
  scale = 1;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    this.renderer.autoClear = false;
    this.renderer.info.autoReset = false;
    const rt = (opt: THREE.RenderTargetOptions) => new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...opt });
    this.gbuf = rt({ count: 2, depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.gbuf.textures[1]!.type = THREE.HalfFloatType;
    this.inkRT = rt({});
    this.smearRT = rt({});
    const depth = new THREE.DepthTexture(SHADOW_SIZE, SHADOW_SIZE, THREE.UnsignedIntType);
    depth.compareFunction = THREE.LessEqualCompare;
    depth.minFilter = depth.magFilter = THREE.LinearFilter;
    this.shadowRT = new THREE.WebGLRenderTarget(SHADOW_SIZE, SHADOW_SIZE, { depthBuffer: true, depthTexture: depth });
    U.uShadowMap.value = depth;
    this.shadowCam.layers.set(CAST_LAYER);

    const shared = { uRes: u(this.res), uTime: U.uTime, uBoil: U.uBoil, uNoise: U.uNoise, uBristle: U.uBristle };
    const cam = { uInvProj: this.uInvProj, uCamWorld: this.uCamWorld };
    this.ink = new Pass(INK_FRAG, {
      ...shared, ...cam, tColor: u(this.gbuf.textures[0]), tInfo: u(this.gbuf.textures[1]), uLine: FX.uLine, uCloud: FX.uCloud,
      uSunDir: U.uSunDir, uHorizon: U.uHorizon, uZenith: U.uZenith, uSunGlow: U.uSunGlow, uFog: U.uFog, uHalo: FX.uHalo, uHeroId: u(HERO_ID),
    });
    this.smear = new Pass(SMEAR_FRAG, {
      ...shared, ...cam, tInk: u(this.inkRT.texture), tInfo: u(this.gbuf.textures[1]), uPrevVP: this.uPrevVP, uHeroId: u(HERO_ID),
      uStreak: FX.uStreak, uFoe: FX.uFoe, uWhip: FX.uWhip,
    });
    this.final = new Pass(FINAL_FRAG, {
      ...shared, tImg: u(this.smearRT.texture), uBurst: FX.uBurst, uFlash: FX.uFlash, uWipe: FX.uWipe, uLate: FX.uLate,
      uShadowTint: FX.uShadowTint, uLightTint: FX.uLightTint, uGrade: FX.uGrade, uFocus: FX.uFocus, uInvert: FX.uInvert,
    });
  }

  resize(w: number, h: number, dpr: number) {
    const r = Math.min(dpr, 2, Math.sqrt(MAX_PIXELS / (w * h))) * this.scale;
    this.renderer.setPixelRatio(1);
    const W = Math.max(2, Math.round(w * r));
    const H = Math.max(2, Math.round(h * r));
    this.renderer.setSize(W, H, false);
    this.res.set(W, H);
    this.gbuf.setSize(W, H);
    this.inkRT.setSize(W, H);
    this.smearRT.setSize(W, H);
  }

  /** Aim the sun's depth camera at the stretch of world just ahead of the player. */
  private aimSun(focus: THREE.Vector3) {
    const c = this.shadowCam;
    const d = U.uSunDir.value;
    const w = FX.span;
    c.left = c.bottom = -w;
    c.right = c.top = w;
    c.near = 0;
    c.far = w * 4;
    U.uShadowPad.value = w * 0.0015;
    c.position.copy(focus).addScaledVector(d, w * 2);
    c.up.set(0, 1, 0);
    c.lookAt(focus);
    c.updateMatrixWorld();
    // snap to whole texels so shadow edges don't crawl
    const t = (c.right - c.left) / SHADOW_SIZE;
    const v = focus.clone().applyMatrix4(c.matrixWorldInverse);
    const dx = v.x - Math.round(v.x / t) * t;
    const dy = v.y - Math.round(v.y / t) * t;
    c.position.addScaledVector(new THREE.Vector3().setFromMatrixColumn(c.matrixWorld, 0), dx).addScaledVector(new THREE.Vector3().setFromMatrixColumn(c.matrixWorld, 1), dy);
    c.updateMatrixWorld();
    c.updateProjectionMatrix();
    U.uShadowMat.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
  }

  /** `velocity` is how the camera is moving (m/s); it sets the direction and length of the smears. */
  render(scene: THREE.Scene, camera: THREE.PerspectiveCamera, velocity: THREE.Vector3, sunFocus: THREE.Vector3) {
    const r = this.renderer;
    r.info.reset();
    camera.updateMatrixWorld();
    if (this.shadows) {
      this.aimSun(sunFocus);
      const swapped: [THREE.Mesh, THREE.Material, number][] = [];
      scene.traverseVisible((o) => {
        const m = o as THREE.Mesh;
        const s = m.isMesh && (m.material as InkMaterial).shadow;
        if (s && m.layers.isEnabled(CAST_LAYER)) {
          swapped.push([m, m.material as THREE.Material, (m as THREE.InstancedMesh).count]);
          m.material = s;
          if (m.userData.near !== undefined) (m as THREE.InstancedMesh).count = m.userData.near;
        }
      });
      r.setRenderTarget(this.shadowRT);
      r.clear(true, true, false);
      r.render(scene, this.shadowCam);
      for (const [m, mat, n] of swapped) {
        m.material = mat;
        if (m.userData.near !== undefined) (m as THREE.InstancedMesh).count = n;
      }
    }

    r.setRenderTarget(this.gbuf);
    r.setClearColor(0x000000, 0);
    r.clear(true, true, false);
    r.render(scene, camera);

    this.uInvProj.value.copy(camera.projectionMatrixInverse);
    this.uCamWorld.value.copy(camera.matrixWorld);
    this.prevCam.copy(camera, false);
    this.prevCam.matrixAutoUpdate = false;
    this.prevCam.matrixWorld.copy(camera.matrixWorld);
    this.prevCam.matrixWorld.elements[12]! -= velocity.x * FX.shutter;
    this.prevCam.matrixWorld.elements[13]! -= velocity.y * FX.shutter;
    this.prevCam.matrixWorld.elements[14]! -= velocity.z * FX.shutter;
    const inv = this.prevCam.matrixWorld.clone().invert();
    this.uPrevVP.value.multiplyMatrices(camera.projectionMatrix, inv);

    if (velocity.lengthSq() > 1) {
      // where the direction of travel meets the page (either end of the line will do)
      const f = velocity.clone().transformDirection(camera.matrixWorldInverse);
      const w = Math.max(Math.abs(f.z), 0.02) * (f.z > 0 ? -1 : 1);
      const e = camera.projectionMatrix.elements;
      FX.uFoe.value.set(((f.x * e[0]!) / w) * 0.5 + 0.5, ((f.y * e[5]!) / w) * 0.5 + 0.5);
      U.uThin.value = (1.15 / e[5]!) / this.res.y;
    }
    const v = FX.uFoe.value;
    const inside = v.x > 0.25 && v.x < 0.75 && v.y > 0.2 && v.y < 0.8;
    FX.uFocus.value.set(inside ? v.x : 0.5, inside ? v.y : 0.52);

    this.ink.render(r, this.inkRT);
    this.smear.render(r, this.smearRT);
    this.final.render(r, null);
  }
}

/** Ids at or above this belong to the runner; the smear pass keeps her crisp. */
export const HERO_ID = 960;
