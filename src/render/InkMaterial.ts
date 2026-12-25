import * as THREE from 'three';
import { PAL, U } from './uniforms';

export interface InkOptions {
  /** Pulls trailing vertices into streaks along uSmear. For the hero. */
  smear?: boolean;
  /** Per-instance lean and jostle, growing with height. For people. */
  crowd?: boolean;
  /** Gentle flutter growing with height or distance from the hinge. For trees and washing. */
  wind?: boolean;
  /** Never let it get thinner than a pixel. For cables and twigs. */
  thin?: boolean;
  doubleSide?: boolean;
  /** Extra uniforms (e.g. the smear vector). */
  uniforms?: Record<string, THREE.IUniform>;
}

const VERT = /* glsl */ `
#include <common>
#include <skinning_pars_vertex>
#define PAL_N ${PAL.length}
attribute float aPal;
uniform vec4 uPal[PAL_N];
uniform vec4 uBend;
uniform float uTime;
uniform sampler2D uNoise;
uniform float uThin;
#ifdef USE_INSTANCING
  attribute vec4 aInst;
#else
  uniform vec4 uInst;
#endif
#ifdef CROWD
  uniform vec3 uSway;
#endif
#ifdef SMEAR
  uniform vec3 uSmear;
  uniform vec3 uSmearC;
#endif
varying vec3 vWPos;
varying vec3 vN;
varying vec3 vOPos;
varying vec3 vON;
varying float vDepth;
flat varying vec4 vCol;
flat varying float vId;
flat varying vec4 vInst;
flat varying float vFlag;

void main() {
  vec3 transformed = position;
  vec3 objectNormal = normal;
  vOPos = position;
  vON = normal;
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <skinning_vertex>

  #ifdef USE_INSTANCING
    vec4 inst = aInst;
    mat4 M = modelMatrix * instanceMatrix;
  #else
    vec4 inst = uInst;
    mat4 M = modelMatrix;
  #endif

  #ifdef CROWD
    float hgt = max(transformed.y, 0.0);
    float ph = inst.x * 40.0;
    vec2 lean = uSway.xy * (0.6 + 0.8 * inst.x) + vec2(sin(uTime * 7.0 + ph), cos(uTime * 6.1 + ph * 1.7)) * uSway.z;
  #endif

  vec4 wp = M * vec4(transformed, 1.0);
  vec3 wn = mat3(M) * objectNormal;

  #ifdef CROWD
    float k = pow(hgt / 1.7, 1.4) * inst.y;
    wp.xz += lean * k;
    wp.y -= dot(lean, lean) * k * 0.35;
  #endif
  #ifdef WIND
    // a negative hinge means it hangs from its origin rather than growing out of the ground
    float wk = inst.y < -0.5 ? -min(position.y, 0.0) * 7.0 : max(position.y - inst.y, 0.0);
    wp.xz += vec2(sin(uTime * 3.1 + wp.z * 0.4 + position.y * 1.3), cos(uTime * 2.3 + wp.x * 0.7)) * wk * 0.012 * (1.0 + inst.w);
  #endif
  #ifdef THIN
    wp.xyz += normalize(wn) * max(0.0, distance(wp.xyz, cameraPosition) * uThin - 0.012);
  #endif
  #ifdef SMEAR
    float sl = length(uSmear);
    if (sl > 0.002) {
      vec3 sd = uSmear / sl;
      vec3 rel = wp.xyz - uSmearC;
      float along = dot(rel, sd);
      vec3 across = rel - sd * along;
      float n = texture2D(uNoise, across.xy * 0.42 + across.z * 0.31 + 0.13).g;
      float n2 = texture2D(uNoise, across.yx * 1.7 + across.z * 1.1).b;
      float back = smoothstep(-0.10, 0.42, along + (n - 0.5) * 0.35);
      wp.xyz += uSmear * back * (0.15 + 1.25 * n * n + 0.55 * n2 * n2);
    }
  #endif

  float ahead = max(uBend.w - wp.z - uBend.z, 0.0);
  wp.xy += uBend.xy * ahead * ahead;

  vWPos = wp.xyz;
  vN = wn;
  vec4 mv = viewMatrix * wp;
  vDepth = -mv.z;
  int pi = int(aPal + 0.5);
  vCol = uPal[pi];
  vInst = inst;
  #ifdef WIND
    vFlag = 0.0;
  #else
    vFlag = inst.w;
  #endif
  vId = aPal + 64.0 * floor(inst.x * 15.0);
  gl_Position = projectionMatrix * mv;
}
`;

const FRAG = /* glsl */ `
layout(location = 0) out vec4 oColor;
layout(location = 1) out vec4 oInfo;
uniform sampler2D uNoise;
uniform sampler2D uHatch;
uniform vec3 uSunDir;
uniform vec3 uLit;
uniform vec3 uShade;
uniform vec3 uBounce;
uniform vec3 uHorizon;
uniform vec3 uSunGlow;
uniform vec4 uFog;
uniform float uHatchAmt;
uniform float uGlow;
uniform float uShadowAmt;
uniform highp sampler2DShadow uShadowMap;
uniform mat4 uShadowMat;
uniform float uShadowPad;
uniform vec4 uCover;
uniform float uWet;
varying vec3 vWPos;
varying vec3 vN;
varying vec3 vOPos;
varying vec3 vON;
varying float vDepth;
flat varying vec4 vCol;
flat varying float vId;
flat varying vec4 vInst;
flat varying float vFlag;

float sunlight(vec3 p, vec3 n, float rough) {
  vec4 s = uShadowMat * vec4(p + n * uShadowPad, 1.0);
  vec3 c = s.xyz / s.w;
  vec2 q = abs(c.xy - 0.5) * 2.0;
  float inside = 1.0 - smoothstep(0.86, 0.98, max(q.x, q.y));
  if (inside <= 0.0 || c.z > 1.0) return 1.0;
  // two taps nudged by the paper: a dry-brush edge rather than a clean one
  vec2 j = (vec2(rough, fract(rough * 7.3)) - 0.5) * 0.0032;
  float l = texture(uShadowMap, vec3(c.xy + j, c.z - 0.0011)) * 0.6 + texture(uShadowMap, vec3(c.xy - j * 0.6, c.z - 0.0011)) * 0.4;
  return mix(1.0, l, inside * uShadowAmt);
}

void main() {
  vec3 N = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
  vec3 an = abs(vON);
  bool flatUp = an.y > an.x && an.y > an.z;
  vec2 suv = flatUp ? vOPos.xz : (an.x > an.z ? vOPos.zy : vOPos.xy);
  suv += vInst.x * 7.31;

  vec4 wash = texture2D(uNoise, suv * 0.11);
  float fine = texture2D(uNoise, suv * 0.9).g;

  // Light in two flat tones with a wandering, watercolour edge
  float ndl = dot(N, uSunDir);
  float edge = (wash.g - 0.5) * 0.22 + (fine - 0.5) * 0.16;
  float lit = smoothstep(-0.02, 0.16, ndl + edge) * sunlight(vWPos, N, texture2D(uNoise, vWPos.xz * 0.7 + vWPos.y * 0.9).g);

  vec3 base = vCol.rgb * mix(1.0, 0.82 + 0.36 * wash.r, 0.75) * (1.0 - vInst.z);
  bool accent = vCol.a > 0.5 && vCol.a < 1.5;
  bool emit = vCol.a > 1.5 && vCol.a < 2.5;
  bool glass = vCol.a > 2.5 && vCol.a < 3.5;
  bool signal = vCol.a > 3.5;
  vec3 V = normalize(vWPos - cameraPosition);
  float sheen = 0.0;

  #ifndef SMEAR
  // Snow and sand settle thickly where nobody goes and wear into tracks down the road
  if (uCover.a > 0.0 && N.y > 0.3 && !accent && !signal && !emit) {
    float road = vWPos.y < 0.12 ? 1.0 - smoothstep(3.2, 3.9, abs(vWPos.x)) : 0.0;
    float worn = texture2D(uNoise, vec2(vWPos.x * 0.42, vWPos.z * 0.011)).r;
    float heap = texture2D(uNoise, vWPos.xz * 0.21 + vWPos.y * 0.3).g;
    float c = smoothstep(0.3, 0.7, N.y) * uCover.a - road * (0.12 + 0.85 * worn);
    base = mix(base, uCover.rgb * (0.94 + 0.12 * fine), smoothstep(0.40, 0.52, c + (heap - 0.5) * 0.45) * 0.94);
  }
  // Rain turns the road into a poor mirror: sky down the middle, buildings up the sides
  if (uWet > 0.0 && N.y > 0.8 && vWPos.y < 0.4) {
    float pool = smoothstep(0.44, 0.60, texture2D(uNoise, vWPos.xz * vec2(0.16, 0.045)).r + (fine - 0.5) * 0.12);
    sheen = uWet * pow(1.0 - clamp(-V.y, 0.0, 1.0), 2.2) * mix(0.28, 0.97, pool);
    base *= 1.0 - 0.38 * uWet;
  }
  #endif

  vec3 shade = uShade * (0.88 + 0.24 * N.y);
  if (accent) shade = mix(shade, vec3(0.80, 0.76, 0.78), 0.55);
  vec3 sunCol = accent ? mix(uLit, vec3(1.02, 0.99, 0.95), 0.7) : uLit;
  vec3 col = base * mix(shade, sunCol, lit) + uBounce * (0.4 - 0.4 * N.y);

  // Pen strokes, kept at a constant size on the page by swapping octaves with distance
  float lod = log2(max(vDepth, 0.6) * 0.95);
  float fl = floor(lod);
  float s0 = exp2(-fl) * 1.15;
  float ang = flatUp ? 0.0 : (0.16 + 0.5 * floor(vInst.x * 3.0) * 0.4) * (an.x > an.z ? -1.0 : 1.0);
  mat2 R = mat2(cos(ang), sin(ang), -sin(ang), cos(ang));
  vec2 huv = R * suv;
  vec4 h = mix(texture2D(uHatch, huv * s0), texture2D(uHatch, huv * s0 * 0.5), lod - fl);
  float lum = dot(col, vec3(0.3, 0.59, 0.11));
  float dark = clamp((1.0 - lit) * 0.62 + (0.42 - lum) * 0.5 + (wash.r - 0.5) * 0.5, 0.0, 1.0) * uHatchAmt;
  if (accent) dark *= 0.55;
  float strokes = dark < 0.34 ? h.r * dark / 0.34 : dark < 0.67 ? mix(h.r, h.g, (dark - 0.34) / 0.33) : mix(h.g, max(h.b, h.a * 0.7), (dark - 0.67) / 0.33);
  // On near-black paint the pen turns to a scratch of light, like scraperboard
  float blackness = 1.0 - smoothstep(0.10, 0.22, lum);
  vec3 stroked = mix(col * vec3(0.40, 0.42, 0.45), col + 0.13 + 0.10 * lit, blackness);
  col = mix(col, stroked, strokes * mix(0.72, 0.5, blackness));

  if (glass) {
    float g1 = vWPos.x * 0.9 + vWPos.y * 1.25 + vWPos.z * 0.9 + vInst.x * 9.0;
    float glint = smoothstep(0.80, 0.84, fract(g1 * 0.36)) * (1.0 - smoothstep(0.93, 0.95, fract(g1 * 0.36)));
    col = mix(col, uHorizon * 0.72, 0.16 + 0.42 * glint * (0.4 + 0.6 * lit));
  }
  if (signal) col = vCol.rgb * (0.93 + 0.12 * lit) + (fine - 0.5) * 0.06;
  if (emit) col = mix(col * 0.86, vCol.rgb * 1.08 + (fine - 0.5) * 0.05, uGlow);

  if (sheen > 0.0) {
    float sides = smoothstep(0.8, 5.0, abs(vWPos.x) + (fine - 0.5) * 2.4);
    col = mix(col, mix(uHorizon * 1.12, uShade * 0.40, sides), sheen);
  }

  // Everything dissolves into paper with distance
  float f = 1.0 - exp(-pow(vDepth * uFog.x, uFog.y));
  f *= uFog.z * exp(-max(vWPos.y, 0.0) * uFog.w * 0.35);
  if (signal) f *= 0.3;
  vec3 air = mix(uHorizon, uSunGlow, pow(max(dot(V, uSunDir), 0.0), 5.0) * 0.8);
  col = mix(col, air, f * (emit ? 1.0 - 0.4 * uGlow : 1.0));

  // alpha: 1 = keep the colour, 0.25 = something she can run into
  oColor = vec4(col, signal ? 1.0 : accent ? 1.0 - f * 0.5 : vFlag * 0.25);
  oInfo = vec4((mat3(viewMatrix) * N).xy, vDepth, vId);
}
`;

const SHADOW_FRAG = /* glsl */ `
layout(location = 0) out vec4 oColor;
void main() { oColor = vec4(1.0); }
`;

export class InkMaterial extends THREE.ShaderMaterial {
  /** Same vertex work, no shading: used for the sun's depth pass. */
  readonly shadow: THREE.ShaderMaterial;

  constructor(o: InkOptions = {}) {
    const defines: Record<string, string> = {};
    if (o.smear) defines.SMEAR = '';
    if (o.crowd) defines.CROWD = '';
    if (o.wind) defines.WIND = '';
    if (o.thin) defines.THIN = '';
    const uniforms = { ...U, uInst: { value: new THREE.Vector4() }, ...o.uniforms };
    super({
      glslVersion: THREE.GLSL3,
      vertexShader: VERT,
      fragmentShader: FRAG,
      defines,
      uniforms: uniforms as unknown as Record<string, THREE.IUniform>,
      side: o.doubleSide ? THREE.DoubleSide : THREE.FrontSide,
    });
    this.shadow = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: VERT,
      fragmentShader: SHADOW_FRAG,
      defines,
      uniforms: uniforms as unknown as Record<string, THREE.IUniform>,
      side: THREE.DoubleSide,
    });
  }
}
