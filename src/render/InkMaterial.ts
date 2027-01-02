import * as THREE from 'three';
import { PAINTS, PAL, PALETTE_INDEX, U } from './uniforms';

export interface InkOptions {
  /** Pulls trailing vertices into streaks along uSmear. For the hero. */
  smear?: boolean;
  /** Painted wet in wet, with washes of colour of its own, and a cheek that can be pulled about. For her face. */
  face?: boolean;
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
#define PAINT ${PALETTE_INDEX.paint}
#define BRAKE ${PALETTE_INDEX.brake}
#define UNLIT ${PALETTE_INDEX.red}
const int PAINTS[${PAINTS.length}] = int[${PAINTS.length}](${PAINTS.map((n) => PALETTE_INDEX[n]).join(', ')});
attribute float aPal;
uniform vec4 uPal[PAL_N];
uniform vec4 uBend;
uniform float uTime;
uniform sampler2D uNoise;
uniform float uThin;
uniform float uShadowTexel;
#ifdef USE_INSTANCING
  attribute vec4 aInst;
#else
  uniform vec4 uInst;
#endif
#ifdef CROWD
  uniform vec3 uSway;
#endif
#ifdef FACE
  attribute vec3 aWash;
  attribute vec3 aPull;
  uniform float uPull;
  varying vec3 vWash;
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
  #ifdef FACE
    transformed += aPull * uPull;
    vWash = aWash;
  #endif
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
    #ifndef DEPTH
      // whatever hangs right in front of the lens is drawn up out of its way
      vec2 off = abs(M[3].xz - cameraPosition.xz);
      if (inst.y < -0.5) wp.y = mix(M[3].y, wp.y, max(smoothstep(0.2, 0.34, off.x), smoothstep(1.0, 1.4, off.y)));
    #endif
  #endif
  #ifdef THIN
    #ifdef DEPTH
      // a wire is thinner than the shadow map can hold: fatten it until it casts one whole line
      wp.xyz += normalize(wn) * uShadowTexel * 0.7;
    #else
      wp.xyz += normalize(wn) * max(0.0, distance(wp.xyz, cameraPosition) * uThin - 0.012);
    #endif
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
  if (pi == PAINT) pi = PAINTS[int(fract(inst.x * 7.7 + 0.13) * ${PAINTS.length}.0)];
  vCol = uPal[pi];
  #if defined(USE_INSTANCING) && !defined(CROWD) && !defined(WIND)
    // only those who are standing still have their foot on it
    if (pi == BRAKE && inst.y < 0.5) vCol = vec4(uPal[UNLIT].rgb * 0.8, 0.0);
  #endif
  vInst = inst;
  #ifdef WIND
    vFlag = 0.0;
  #else
    vFlag = inst.w;
  #endif
  vId = aPal + 64.0 * floor(inst.x * 15.0) - max(vCol.a - 5.0, 0.0);
  gl_Position = projectionMatrix * mv;
  #if defined(FACE) && !defined(DEPTH)
    // a line too fine to draw from here would break up into dots: it is left out, all of it at once
    float off = distance((modelMatrix * vec4(0.0, 1.48, -0.07, 1.0)).xyz, cameraPosition);
    if (aWash.z < 0.0 && -0.001 * aWash.z < 0.9 * uThin * off) gl_Position = vec4(0.0, 0.0, -2.0, 1.0);
  #endif
}
`;

const FRAG = /* glsl */ `
layout(location = 0) out vec4 oColor;
layout(location = 1) out vec4 oInfo;
uniform sampler2D uNoise;
uniform float uPen;
uniform vec3 uSunDir;
uniform vec3 uLit;
uniform vec3 uShade;
uniform vec3 uBounce;
uniform vec3 uHorizon;
uniform vec3 uSunGlow;
uniform vec4 uFog;
uniform float uBack;
uniform float uHatchAmt;
uniform float uGlow;
uniform float uShadowAmt;
uniform highp sampler2DShadow uShadowMap;
uniform mat4 uShadowMat;
uniform float uShadowPad;
uniform vec4 uCover;
uniform float uWet;
uniform float uTime;
varying vec3 vWPos;
varying vec3 vN;
varying vec3 vOPos;
varying vec3 vON;
varying float vDepth;
flat varying vec4 vCol;
flat varying float vId;
flat varying vec4 vInst;
flat varying float vFlag;
#ifdef FACE
  uniform vec4 uBlush;
  varying vec3 vWash;
#endif
// how ragged the edge of a shadow is on anything upright, in pixels: cloth and skin want a surer hand
#ifdef SMEAR
  #define BRISTLE 3.5
#else
  #define BRISTLE 8.0
#endif

uint scramble(uint x) {
  x ^= x >> 16;
  x *= 0x7feb352du;
  x ^= x >> 15;
  x *= 0x846ca68bu;
  return x ^ (x >> 16);
}
vec4 dice(uint x) {
  uint v = scramble(x);
  return vec4(v & 255u, (v >> 8) & 255u, (v >> 16) & 255u, v >> 24) / 255.0;
}

// One side or the other of a threshold, with an edge a pixel wide however close we look; most: the softest it may get
float crisp(float x, float at, float most) {
  float w = clamp(fwidth(x) * 0.75, 0.004, most);
  return smoothstep(at - w, at + w, x);
}

// A fine line along one contour of x
float contour(float x, float at, float wide) {
  float w = max(length(vec2(dFdx(x), dFdy(x))), 1e-5);
  return clamp(wide * uPen * 0.5 + 0.5 - abs(x - at) / w, 0.0, 1.0);
}

// dir: which way the strokes run. over: how far this row of bristles runs past the edge of the shadow, in metres
float sunlight(vec3 p, vec3 n, vec3 dir, float over) {
  vec3 c = (uShadowMat * vec4(p + n * uShadowPad, 1.0)).xyz;
  vec3 along = mat3(uShadowMat) * dir;
  vec2 q = abs(c.xy - 0.5) * 2.0;
  float inside = 1.0 - smoothstep(0.86, 0.98, max(q.x, q.y));
  c.z -= 0.0009;
  float o = 0.6 / float(textureSize(uShadowMap, 0).x);
  vec3 e = c + along * over;
  float l = (texture(uShadowMap, e + vec3(o, o * 0.4, 0.0)) + texture(uShadowMap, e + vec3(-o * 0.4, o, 0.0)) + texture(uShadowMap, e - vec3(o * 0.6, o * 1.4, 0.0))) / 3.0;
  // Strokes would tear the shadow of a wire or a twig to bits: whatever has light again just beyond it keeps its own outline
  float here = texture(uShadowMap, c);
  vec3 from = l > here ? c : e;
  vec3 on = along * (l > here == over < 0.0 ? 0.4 : -0.4);
  float past = max(texture(uShadowMap, from + on), texture(uShadowMap, from + on * 0.6));
  if (past > 0.5 && abs(l - here) > 0.2) l = here;
  l = crisp(l, 0.5, 0.25);
  return c.z > 1.0 ? 1.0 : mix(1.0, l, inside * uShadowAmt);
}

/** How far each bristle overshoots: rows about two pixels wide on the page, -0.5..0.5. */
float bristle(float x) {
  float w = max(length(vec2(dFdx(x), dFdy(x))), 1e-6);
  float oct = max(floor(log2(2.6 * uPen * w)), -12.0);
  vec4 q = dice(uint(int(floor(x / exp2(oct))) * (1 << int(oct + 12.0))) + 5u);
  return (q.x - 0.5) * q.y;
}

/**
 * Separate, tapering pen marks that stay the same size on the page however far away the surface is.
 * uv.x runs across them and uv.y along them, in metres. want: how many of them are there, 0..1.
 * gap: the space between them in pixels of a 1080p page. reach: how much longer they are than that.
 */
float marks(vec2 uv, float want, float gap, float reach, float weight, uint seed) {
  float w = max(length(vec2(dFdx(uv.x), dFdy(uv.x))), 1e-6);
  float lod = log2(gap * uPen * w);
  float oct = max(floor(lod), -12.0);
  float up = clamp(lod - oct, 0.0, 1.0);
  float S = exp2(oct);
  float u = uv.x / S;
  float k = floor(u);
  // every other mark thins away before the next, wider spacing takes over
  float keep = fract(k * 0.5) < 0.25 ? 1.0 : 1.0 - up;
  uint id = uint(int(k) * (1 << int(oct + 12.0))) * 31u + seed;
  float v = uv.y / (S * reach) + dice(id).x * 17.0;
  float j = floor(v);
  float t = v - j;
  vec4 q = dice(id + uint(int(j)) * 7919u);
  if (q.x >= want) return 0.0;
  float press = smoothstep(0.0, 0.14, t) * (1.0 - smoothstep(0.5, 1.0, t));
  float mid = 0.5 + (q.y - 0.5) * 0.5 + (t - 0.5) * (q.z - 0.5) * 0.45;
  float d = abs(u - k - mid) * S / w;
  float h = uPen * weight * (0.55 + 0.9 * q.w) * press * keep * 0.5;
  return clamp(h + 0.5 - d, 0.0, 1.0) - clamp(0.5 - h - d, 0.0, 1.0);
}

void main() {
  vec3 N = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
  vec3 an = abs(vON);
  bool flatUp = an.y > an.x && an.y > an.z;
  vec2 suv = flatUp ? vOPos.xz : (an.x > an.z ? vOPos.zy : vOPos.xy);
  suv += vInst.x * 7.31;

  #ifdef SMEAR
    // she is painted in one go: where front, side and top meet, the grain would change and show as a patch
    vec4 wash = texture2D(uNoise, vec2(vOPos.x + vOPos.z, vOPos.y) * 0.11 + 0.31);
  #else
    vec4 wash = texture2D(uNoise, suv * 0.11);
  #endif
  float fine = texture2D(uNoise, suv * 0.9).g;

  // Light in two flat tones, cut with a knife rather than blended
  float ndl = dot(N, uSunDir);
  float edge = (wash.g - 0.5) * 0.10 + (fine - 0.5) * 0.05;
  // shadows are filled in along the strokes, and no two strokes stop at quite the same place
  float over = bristle(suv.x) * min(0.32, length(vec2(dFdx(suv.y), dFdy(suv.y))) * uPen * (flatUp ? 13.0 : BRISTLE) * (uBack > 0.0 ? 0.35 : 1.0));
  float sun = sunlight(vWPos, N, flatUp ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0), over);
  // a raindrop is one stroke of the pen: nothing falls across it, and nothing is drawn on it
  bool fleck = vId > 1000.0;
  if (fleck) sun = 1.0;
  // seen from the side, she never quite goes into the shade, and what she has to deal with comes out of it to meet her
  #if defined(SMEAR) || defined(FACE)
    else if (uBack > 0.0) sun = max(sun, 0.8);
  #else
    else if (uBack > 0.0 && vFlag > 0.8) sun = max(sun, 0.8);
  #endif
  float lit = crisp(ndl + edge, 0.07, 0.09) * sun;

  vec3 base = vCol.rgb * mix(1.0, 0.82 + 0.36 * wash.r, 0.75) * (1.0 - vInst.z);
  bool accent = (vCol.a > 0.5 && vCol.a < 1.5) || vCol.a > 5.5;
  bool emit = vCol.a > 1.5 && vCol.a < 2.5;
  bool glass = vCol.a > 2.5 && vCol.a < 3.5;
  bool signal = vCol.a > 3.5 && vCol.a < 4.5;
  bool skin = vCol.a > 4.5 && vCol.a < 5.5;
  // On her skin one tone runs into the next, and only the pen has an edge. The hat throws a shadow, but never one to hide in
  bool hers = vCol.a > 1.1 && vCol.a < 1.4;
  #ifdef FACE
    bool flesh = vCol.a > 0.5;
    hers = true;
  #endif
  if (hers) {
    base = vCol.rgb * mix(1.0, 0.82 + 0.36 * wash.r, 0.35) * (1.0 - vInst.z);
    lit = smoothstep(-0.40, 0.62, ndl + (fine - 0.5) * 0.10) * (0.62 + 0.38 * sun);
  }
  #ifdef FACE
    if (flesh) base = mix(base, uBlush.rgb * (1.0 - vInst.z), vWash.x);
    lit *= 1.0 - 0.8 * vWash.y;
  #endif
  vec3 V = normalize(vWPos - cameraPosition);
  float sheen = 0.0;
  float rim = 0.0;
  vec3 mirror = vec3(0.0);

  #ifndef SMEAR
  // Snow and sand settle thickly where nobody goes and wear into tracks down the road, which is a wide one if she is up on the roofs
  if (uCover.a > 0.0 && N.y > 0.3 && !accent && !signal && !emit) {
    float road = vWPos.y < 0.12 ? 1.0 - smoothstep(0.0, 0.7, abs(vWPos.x) - (vWPos.y < -2.6 ? 6.3 : 3.2)) : 0.0;
    float worn = texture2D(uNoise, vec2(vWPos.x * 0.42, vWPos.z * 0.011)).r;
    float heap = texture2D(uNoise, vWPos.xz * 0.21 + vWPos.y * 0.3).g;
    float c = smoothstep(0.3, 0.7, N.y) * uCover.a - road * (0.12 + 0.85 * worn) + (heap - 0.5) * 0.45 + (fine - 0.5) * 0.12;
    base = mix(base, uCover.rgb * (0.94 + 0.12 * fine), crisp(c, 0.46, 0.05) * 0.94);
    rim = contour(c, 0.46, 1.1) * road * step(0.42, wash.g);
  }
  // Rain stands on the road in pools with a clean edge, and the houses stand in the pools on their heads
  if (uWet > 0.0 && N.y > 0.8 && vWPos.y < 0.4) {
    float deep = texture2D(uNoise, vWPos.xz * vec2(0.16, 0.045)).r + (fine - 0.5) * 0.10;
    float pool = crisp(deep, 0.53, 0.05);
    float graze = pow(1.0 - clamp(-V.y, 0.0, 1.0), 2.2);
    vec2 ripple = texture2D(uNoise, vWPos.xz * vec2(0.5, 1.6) + uTime * 0.07).rg - 0.5;
    vec3 back = vec3(V.x + ripple.x * 0.05, max(0.004, -V.y + ripple.y * 0.02), V.z);
    float hand = back.x < 0.0 ? -1.0 : 1.0;
    float away = (8.0 * hand - vWPos.x) / (hand * max(abs(back.x), 1e-3));
    vec2 house = vec2(vWPos.z + back.z * away, back.y * away);
    float sky = crisp(house.y, 16.0 + 6.0 * fract(floor(house.x / 15.0) * 0.618), 1.5);
    vec2 pane = abs(fract(house / vec2(3.4, 3.0)) - 0.5);
    float far = max(fwidth(house.x) / 3.4, fwidth(house.y) / 3.0);
    float window = mix(step(pane.x, 0.27) * step(pane.y, 0.25), 0.27, smoothstep(0.12, 0.35, far));
    mirror = mix(uShade * mix(0.62, 0.16, window), uHorizon * 1.08, sky);
    // from the side there is a whole wall in the road, and it would look like one: only the pools have anything in them, and that is mostly the light
    float plain = uBack > 0.0 ? 1.0 : 0.0;
    mirror = mix(mirror, mix(uLit * 0.60, uShade * 0.5, window * 0.55 * smoothstep(0.42, 0.72, graze)), plain);
    sheen = uWet * mix(mix(0.26, 0.05, plain) * graze, mix(0.45, 0.3, plain) + 0.5 * graze, pool);
    rim = contour(deep, 0.53, 1.3) * step(0.4, wash.g) * uWet;
    base *= 1.0 - 0.38 * uWet;
    // a ring for every drop that lands
    vec2 g = floor(vWPos.xz / 0.55);
    ivec2 cell = ivec2(g) + 8192;
    uint id = uint(cell.x) * 40503u + uint(cell.y) * 9973u;
    float clock = uTime * 1.9 + dice(id).x;
    vec4 q = dice(id + uint(int(clock)) * 7919u);
    float reachd = length(vWPos.xz - (g + 0.3 + 0.4 * q.xy) * 0.55);
    float age = fract(clock);
    float ring = contour(reachd, 0.015 + 0.15 * age, 1.1) * (1.0 - age) * step(q.z, 0.55) * (1.0 - smoothstep(0.008, 0.02, fwidth(reachd)));
    ring *= step(0.9, uWet);
    mirror = mix(mirror, uHorizon * 1.2, ring);
    sheen = max(sheen, ring * 0.8);
  }
  #endif

  vec3 shade = uShade * (0.88 + 0.24 * N.y);
  if (accent) shade = mix(shade, vec3(0.80, 0.76, 0.78), 0.55);
  vec3 sunCol = accent ? mix(uLit, vec3(1.02, 0.99, 0.95), 0.7) : uLit;
  if (hers) {
    shade = mix(shade, vec3(0.62, 0.62, 0.62), 0.5);
    sunCol = mix(sunCol, vec3(1.0, 0.98, 0.95), 0.7);
  }
  vec3 col = base * mix(shade, sunCol, lit) + uBounce * (0.4 - 0.4 * N.y);

  // Tone is built up from pen strokes: a few long ones, then finer ones between them as it gets darker
  float ang = flatUp ? 0.0 : 0.05 + 0.09 * (fract(vInst.x * 5.0) - 0.5);
  mat2 R = mat2(cos(ang), sin(ang), -sin(ang), cos(ang));
  vec2 huv = R * suv;
  float lum = dot(col, vec3(0.3, 0.59, 0.11));
  float dark = clamp((1.0 - lit) * 0.62 + (0.42 - lum) * 0.5 + (wash.r - 0.5) * 0.5, 0.0, 1.0) * uHatchAmt;
  if (accent) dark *= 0.55;
  if (skin) dark *= 0.35;
  // the pen goes where the wash is already dark, and leaves the rest of the sheet alone
  float patches = smoothstep(0.30, 0.72, texture2D(uNoise, suv * 0.23 + 0.5).r);
  float want = fleck ? 0.0 : dark * mix(0.55, 1.35, patches) * (N.y < -0.5 ? 0.62 : 1.0);
  float reach = flatUp ? 60.0 : 30.0;
  #ifdef FACE
    // on skin the pen follows the jaw, in short strokes, and only where the light does not reach
    float side = sign(vOPos.x);
    float round = atan(vOPos.x, -vOPos.z);
    huv = mat2(0.86, 0.51 * side, -0.51 * side, 0.86) * vec2(round * 0.085, vOPos.y);
    // and it keeps to the cheeks and the jaw: nobody scribbles over a nose
    want = flesh ? clamp((0.62 - lit) * 1.1 + vWash.z * 0.25 - 0.12, 0.0, 0.62) * mix(0.3, 1.0, smoothstep(0.25, 0.85, abs(round))) : max(vWash.z, 0.0) * 0.6;
    reach = 13.0;
    if (!flesh) {
      huv = vec2(atan(vOPos.x, 0.02 - vOPos.z) * 0.1, vOPos.y);
      reach = 44.0;
    }
  #endif
  float strokes = marks(huv, want, 5.0, reach, 0.95, 11u);
  strokes = max(strokes, marks(huv + 3.7, want * 1.7 - 0.62, 3.0, reach, 0.85, 97u));
  // On near-black paint the pen turns to a scratch of light, like scraperboard
  float blackness = 1.0 - smoothstep(0.10, 0.22, lum);
  vec3 stroked = mix(col * vec3(0.34, 0.36, 0.39), col + 0.12 + 0.10 * lit, blackness);
  col = mix(col, stroked, strokes * mix(mix(0.38, 0.92, smoothstep(0.15, 0.75, dark)), 0.42, blackness));

  if (glass) {
    float g1 = vWPos.x * 0.9 + vWPos.y * 1.25 + vWPos.z * 0.9 + vInst.x * 9.0;
    float glint = smoothstep(0.80, 0.84, fract(g1 * 0.36)) * (1.0 - smoothstep(0.93, 0.95, fract(g1 * 0.36)));
    col = mix(col, uHorizon * 0.72, 0.16 + 0.42 * glint * (0.4 + 0.6 * lit));
  }
  if (signal) col = vCol.rgb * (0.93 + 0.12 * lit) + (fine - 0.5) * 0.06;
  if (emit) col = mix(col * 0.86, vCol.rgb * 1.08 + (fine - 0.5) * 0.05, uGlow);

  col = mix(col, mirror, sheen);
  col *= 1.0 - 0.72 * rim;

  // Everything dissolves into paper with distance
  float f = 1.0 - exp(-pow(max(vDepth - uBack, 0.0) * uFog.x, uFog.y));
  f *= uFog.z * exp(-max(vWPos.y, 0.0) * uFog.w * 0.35);
  if (signal) f *= 0.3;
  vec3 air = mix(uHorizon, uSunGlow, pow(max(dot(V, uSunDir), 0.0), 5.0) * 0.8);
  col = mix(col, air, f * (emit ? 1.0 - 0.4 * uGlow : 1.0));

  // alpha: 1 = keep the colour. A negative id marks what she can run into or pick up
  oColor = vec4(col, signal ? 1.0 : accent ? 1.0 - f * 0.5 : 0.0);
  bool matters = vId < 960.0 && ((signal && vCol.a > 3.9) || accent || vFlag > 0.8);
  oInfo = vec4((mat3(viewMatrix) * N).xy, vDepth, matters ? -1.0 - vId : vId);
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
    if (o.face) defines.FACE = '';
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
      defines: { ...defines, DEPTH: '' },
      uniforms: uniforms as unknown as Record<string, THREE.IUniform>,
      side: THREE.DoubleSide,
    });
  }
}
