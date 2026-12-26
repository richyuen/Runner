import * as THREE from 'three';
import { smooth } from '../core/math';
import { hex, U } from './uniforms';
import type { InkMaterial } from './InkMaterial';

const u = <T>(value: T) => ({ value });

/** Shadow coverage for ordinary running. */
export const SUN_SPAN = 34;

/** Everything the director can push on: the look of the page rather than the world. */
export const FX = {
  /** Outline weight and strength, hand wobble in pixels, and how much light is scratched into the dark. */
  uLine: u(new THREE.Vector4(1, 0.95, 1.5, 0.35)),
  /** Shutter time in seconds; the longer it is, the longer the hairs. */
  shutter: 1 / 75,
  /** Pen strokes laid over fast movement. */
  uStreak: u(0.6),
  /** Vanishing point of the current motion, in uv. It stays where it was when the motion stops. */
  uFoe: u(new THREE.Vector2(0.5, 0.55)),
  /** What the ink burst closes in on: the vanishing point, or the middle of the page if that is nowhere near it. */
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
// rain and snow fall in front of the drawing: they have no outline and cause none
const float FLECK = 1024.0;
float luma(vec3 c) { return dot(c, vec3(0.3, 0.59, 0.11)); }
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
`;

/** Runs at the size of the drawing, which is larger than the page: shrinking it is what makes the lines clean. */
const INK_FRAG = /* glsl */ `${COMMON}
uniform sampler2D tColor;
uniform sampler2D tInfo;
uniform vec4 uLine;
uniform float uPen;
uniform mat4 uInvProj;
uniform mat4 uCamWorld;
uniform vec3 uSunDir;
uniform vec3 uHorizon;
uniform vec3 uZenith;
uniform vec3 uSunGlow;
uniform float uCloud;
uniform vec4 uFog;
uniform float uBack;
uniform float uHalo;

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

vec4 tap(vec2 p, vec4 c) {
  vec4 s = textureLod(tInfo, p, 0.0);
  return s.w >= FLECK ? c : s;
}
float inv(float z) { return z <= 0.0 ? 1e-4 : 1.0 / max(z, 0.05); }

// 1/z is linear across a flat surface, so its second difference only fires on real breaks in depth.
// x: this pixel is on the near side of one, y: on the far side. Only the near side is inked, so a
// line is as wide as the pen that drew it and thin things stay thin.
vec2 breaks(vec2 p, vec2 r, vec4 c) {
  float ic = inv(c.z);
  float x = 2.0 * ic - inv(tap(p + vec2(r.x, 0.0), c).z) - inv(tap(p - vec2(r.x, 0.0), c).z);
  float y = 2.0 * ic - inv(tap(p + vec2(0.0, r.y), c).z) - inv(tap(p - vec2(0.0, r.y), c).z);
  // from further back, through a longer lens, the same step in depth is a smaller part of the way
  float keen = max(1.0, c.z / (max(c.z, uBack) - uBack * 0.6));
  return smoothstep(0.028, 0.05, vec2(max(x, y), max(-x, -y)) / ic * keen);
}

void main() {
  vec2 px = 1.0 / uRes;
  vec2 asp = vec2(uRes.x / uRes.y, 1.0);
  vec4 col = textureLod(tColor, vUv, 0.0);
  vec4 c0 = textureLod(tInfo, vUv, 0.0);
  vec3 rgb = c0.z <= 0.0 ? sky(vUv) : col.rgb;

  // the hand is sure but it is not a ruler: nudge where we look, and draw it afresh a few times a second
  vec2 n1 = texture(uNoise, vUv * asp * 1.5 + uBoil).rg - 0.5;
  vec2 n2 = texture(uNoise, vUv * asp * 1.1 - uBoil.yx + 0.37).gr - 0.5;
  float pencil = texture(uNoise, vUv * asp * 5.0 + uBoil * 0.3).g;
  float press = texture(uNoise, vUv * asp * 2.3 - uBoil * 0.7).g;

  vec2 p1 = vUv + n1 * px * uPen * uLine.z * 1.4;
  vec4 c1 = tap(p1, c0);
  float z1 = c1.z <= 0.0 ? 200.0 : c1.z;
  float off = max(z1 - uBack, 0.0);
  float nib = uPen * uLine.x * mix(1.75, 0.85, smoothstep(2.0, 40.0, off));
  float wide = max(1.0, nib * (0.55 + 0.9 * press));
  vec2 e = breaks(p1, px * wide, c1);

  // creases and changes of paint get a finer pen, and only on one side
  vec2 r2 = px * max(1.0, wide * 0.6);
  vec4 f = tap(p1 + vec2(r2.x, 0.0), c1);
  vec4 g = tap(p1 + vec2(0.0, r2.y), c1);
  float crease = smoothstep(0.30, 0.48, max(distance(f.xy, c1.xy), distance(g.xy, c1.xy)));
  float paint = step(0.5, abs(f.w - c1.w) + abs(g.w - c1.w));
  float fine = max(crease * 0.9, paint * 0.7) * (1.0 - e.y) * (0.5 + 0.7 * pencil);

  // here and there the outline is gone over a second time, a little off the first
  vec2 p2 = vUv + n2 * px * uPen * uLine.z * 7.0;
  vec4 c2 = tap(p2, c0);
  float again = breaks(p2, px * max(1.0, nib * 0.55), c2).x * smoothstep(0.38, 0.62, pencil);
  float line = max(max(e.x, fine), again * 0.75);

  // far things are drawn with a lighter hand
  float fade = exp(-pow(off * uFog.x * 0.9, 1.6) * 1.1);
  line *= uLine.y * mix(0.05, 1.0, fade);

  // gouache: a thin pale contour round whatever matters, so it reads at speed
  if (uHalo > 0.0 && c0.w >= 0.0) {
    float mine = c0.z <= 0.0 ? 1e3 : c0.z;
    float lit = 0.0;
    for (int i = 0; i < 8; i++) {
      float a = float(i) * 0.7854 + 0.39;
      vec4 q = tap(p1 + vec2(cos(a), sin(a)) * px * uPen * (1.0 + 1.2 * press), c0);
      if (q.w < 0.0 && q.z < mine - 0.25) lit = max(lit, 1.0 - smoothstep(45.0, 110.0, q.z));
    }
    lit *= uHalo * (1.0 - smoothstep(0.40, 0.72, luma(rgb))) * smoothstep(0.12, 0.3, pencil);
    if (lit > 0.0) {
      // a pale thing stands out by itself: only dark ones need it
      vec3 thing = vec3(0.0);
      for (int i = 0; i < 4; i++) {
        float a = float(i) * 1.5708 + 0.39;
        vec2 q = p1 + vec2(cos(a), sin(a)) * px * uPen * 3.5;
        if (tap(q, c0).w < 0.0) thing = max(thing, textureLod(tColor, q, 0.0).rgb);
      }
      lit *= 1.0 - smoothstep(0.34, 0.52, luma(thing));
    }
    rgb = mix(rgb, PAPER * 0.92, lit);
    line *= 1.0 - lit;
  }
  // pickups are drawn with a finer pen
  if (col.a > 0.98 && c0.w < 0.0) line *= 1.0 - 0.75 * smoothstep(9.0, 30.0, c0.z - uBack * 0.6);

  // a stroke of white over the dark and a stroke of ink over the light
  if (c0.w >= FLECK) {
    vec2 q = vUv + vec2(9.0, 3.0) * px * uPen;
    vec4 b = textureLod(tInfo, q, 0.0);
    vec3 bg = b.z <= 0.0 ? sky(q) : textureLod(tColor, q, 0.0).rgb;
    float dark = 1.0 - smoothstep(0.42, 0.62, luma(bg));
    rgb = mix(bg, mix(INK * 2.0, PAPER, dark), mix(0.38, 0.80, dark));
    line = 0.0;
  }

  // in the dark the line becomes a scratch of light on the lit side, scraperboard style
  float dk = (1.0 - smoothstep(0.10, 0.26, luma(rgb))) * uLine.w;
  vec3 ink = mix(INK, vec3(0.66, 0.68, 0.64), dk * smoothstep(0.25, 0.75, pencil));
  rgb = mix(rgb, ink, clamp(line, 0.0, 1.0) * mix(1.0, 0.62, dk));
  oColor = vec4(rgb, col.a);
}
`;

/** Runs at the size of the page. Speed is drawn, not blurred: edges grow hairs behind them, and a pen adds strokes. */
const SPEED_FRAG = /* glsl */ `${COMMON}
uniform sampler2D tInk;
uniform sampler2D tInfo;
uniform mat4 uInvProj;
uniform mat4 uCamWorld;
uniform mat4 uPrevVP;
uniform float uHeroId;
uniform float uStreak;
uniform vec2 uFoe;
uniform vec2 uWhip;
uniform float uPage;
uniform float uSoft;
uniform float uBack;

// where a point at this depth has come from since the shutter opened
vec2 travel(vec2 uv, float z) {
  vec4 v = uInvProj * vec4(uv * 2.0 - 1.0, 1.0, 1.0);
  vec3 vp = v.xyz / v.w;
  vp *= z / -vp.z;
  vec4 q = uPrevVP * (uCamWorld * vec4(vp, 1.0));
  vec2 d = q.w > 0.0 ? uv - (q.xy / q.w * 0.5 + 0.5) : vec2(0.0);
  return d + uWhip;
}

// how much of a pixel lies under a stroke that is h to either side of its middle, d away
float cover(float h, float d) {
  return clamp(h + 0.5 - d, 0.0, 1.0) - clamp(0.5 - h - d, 0.0, 1.0);
}

vec4 drawing(vec2 p) {
  vec2 o = uSoft / uRes;
  return 0.25 * (textureLod(tInk, p + o * vec2(1.0, 0.4), 0.0) + textureLod(tInk, p + o * vec2(-0.4, 1.0), 0.0) + textureLod(tInk, p - o * vec2(1.0, 0.4), 0.0) + textureLod(tInk, p - o * vec2(-0.4, 1.0), 0.0));
}

void main() {
  vec4 info = textureLod(tInfo, vUv, 0.0);
  if (info.z > 0.0 && info.w >= uHeroId) {
    oColor = drawing(vUv);
    return;
  }
  float z = info.z <= 0.0 ? 400.0 : info.z;
  vec2 asp = vec2(uRes.x / uRes.y, 1.0);

  // Everything runs along the motion: around the vanishing point when driving forward, in rows when whipping
  vec2 rel = (vUv - uFoe) * asp;
  vec2 mid = (vec2(0.5) - uFoe) * asp;
  float away = length(mid);
  mid = away < 0.25 ? vec2(0.0, -1.0) : mid / away;
  float rad = length(rel);
  // arc length across the streaks: an angle near the vanishing point, plain distance far from it
  float arc = atan(mid.x * rel.y - mid.y * rel.x, dot(mid, rel)) * (away + 0.55);
  // how much narrower than that a row is this close in, so that a hair can still be a whole pixel wide there
  float pinch = rad / (away + 0.55);
  float whip = clamp(length(uWhip) * 30.0, 0.0, 1.0);
  float row = mix(arc * 1.24, vUv.y * 2.6, whip);

  vec4 img = drawing(vUv);
  vec3 c = img.rgb;

  // A few hairs reach right back to where their edge used to be, and come to a point there
  float hx = arc * uRes.y / (uPage * 5.5);
  float hk = floor(hx);
  vec4 hq = dice(uint(int(hk) + 8192) * 977u + uint(uBoil.x * 1000.0) * 131u);
  float hd = abs(hx - hk - 0.5 - (hq.z - 0.5) * 0.5) * uPage * 5.5 * pinch;
  float hw = min(uPage * (0.4 + 1.1 * hq.y), uPage * 5.5 * pinch * 0.25);
  float reach = hq.x * hq.x * hq.x * 2.4;
  vec2 hv = (travel(vUv, max(2.4, uBack * 0.7)) - uWhip) * reach;
  float hl = length(hv * asp);
  if (hl > 0.003 && hd < hw + 0.5) {
    // The places to look are rungs of a ladder that runs out from the vanishing point, the same one for every
    // pixel of the row: a thin pole then leaves a whole hair or none, never a row of dots
    float way = dot(hv * asp, rel) < 0.0 ? -1.0 : 1.0;
    float grow = min(hl / rad, 0.8);
    float rung = abs(log(1.0 + way * grow)) / 9.0;
    float at = ceil(way * log(rad) / rung - hq.w) + hq.w;
    float back = z;
    for (int i = 0; i < 9; i++) {
      float t = abs(exp(way * (at + float(i)) * rung) / rad - 1.0) / grow;
      if (hl * t > 0.2) break;
      vec2 p = vUv + hv * t;
      vec4 s = textureLod(tInfo, p, 0.0);
      if (s.z <= 0.0 || s.w >= uHeroId) continue;
      // only what stands clear of the things behind it leaves one: not the floor, nor a lamp on the ceiling
      if (s.z > min(back, z) * 0.8) {
        back = s.z;
        continue;
      }
      // as long as that thing has really come this far, and is solid enough to leave a mark
      float came = length((travel(p, s.z) - uWhip) * asp) * reach;
      float next = abs(exp(way * (at + float(i) + 0.6) * rung) / rad - 1.0) / grow;
      float same = textureLod(tInfo, vUv + hv * next, 0.0).w;
      if (came >= hl * t && abs(same - s.w) < 0.5) c = mix(c, drawing(p).rgb, cover(hw * (1.0 - hl * t / came), hd));
      break;
    }
  }
  // a whip of the camera drags the wet ink: rows of brush marks, each with its own start
  if (whip > 0.01) {
    float hair = texture(uBristle, vec2(0.5, row + uBoil.x)).r;
    vec3 sum = vec3(0.0);
    for (int i = 0; i < 7; i++) sum += textureLod(tInk, vUv + uWhip * ((float(i) / 6.0 - 0.5) * (0.5 + 1.6 * hair) + hair * 0.6), 0.0).rgb;
    c = mix(c, sum / 7.0 * (0.86 + 0.3 * hair), whip);
  }

  // Speed lines: single tapering strokes, thickest at the edge of the page
  float fast = smoothstep(0.03, 0.11, length(travel(vUv, 4.0) * asp)) * uStreak;
  if (fast > 0.01) {
    float across = mix(arc, vUv.y, whip) * uRes.y / (uPage * 17.0);
    float k = floor(across);
    uint id = uint(int(k) + 4096) * 613u;
    float start = dice(id).x * 9.0 - uTime * 5.0;
    // strokes get longer away from the vanishing point, but not without end: once it is off the page they are all alike
    float k0 = max(1.0, away);
    float along = log(max(rad, 0.02) / k0) * 2.6 * k0 + start;
    float j = floor(along);
    vec4 q = dice(id + uint(int(j) + 100000) * 7919u);
    float t = along - j;
    float press = smoothstep(0.0, 0.5, t) * (1.0 - smoothstep(0.82, 1.0, t));
    float h = uPage * (0.35 + 0.9 * q.y * q.y) * press * smoothstep(0.15, 0.6, rad) * 1.1;
    float d = abs(across - k - 0.5 - (q.z - 0.5) * 0.8) * uPage * 17.0 * mix(pinch, 1.0, whip);
    float mark = cover(h, d) * step(q.x, 0.55 * fast);
    if (mark > 0.0) {
      // ink over what is light and white over what is dark, but one or the other from end to end
      float tone = 0.0;
      for (int i = 0; i < 4; i++) tone += luma(textureLod(tInk, uFoe + rel / rad * k0 * exp((j + 0.35 + 0.15 * float(i) - start) / (2.6 * k0)) / asp, 0.0).rgb);
      bool light = tone > 0.8;
      c = mix(c, light ? INK : PAPER * 0.75, mark * (light ? 0.85 : 0.40));
    }
  }
  oColor = vec4(c, img.a);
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
uniform float uSteps;
uniform float uPage;

vec4 crisp(vec2 uv, vec2 px) {
  vec4 m = texture(tImg, uv);
  vec3 a = texture(tImg, uv + vec2(px.x, 0.0)).rgb + texture(tImg, uv - vec2(px.x, 0.0)).rgb + texture(tImg, uv + vec2(0.0, px.y)).rgb + texture(tImg, uv - vec2(0.0, px.y)).rgb;
  return vec4(clamp(m.rgb + (m.rgb - a * 0.25) * 0.35, 0.0, 1.0), m.a);
}

// Tapering upright strokes on the page: gap apart and len long in pixels at 1080p; want is how many are there
float pen(vec2 p, float gap, float len, float want, float weight) {
  p = vec2(p.x + p.y * 0.07, p.y) / uPage;
  float k = floor(p.x / gap);
  uint id = uint(int(k) + 4096) * 977u + uint(uBoil.y * 1000.0) * 57u;
  float v = p.y / len + dice(id).x * 13.0;
  vec4 q = dice(id + uint(int(floor(v)) + 64) * 7919u);
  if (q.x > want) return 0.0;
  float t = fract(v);
  float h = weight * uPage * (0.5 + 0.8 * q.w) * smoothstep(0.0, 0.2, t) * (1.0 - smoothstep(0.45, 1.0, t));
  float off = abs(p.x / gap - k - 0.5 - (q.y - 0.5) * 0.6) * gap * uPage;
  return clamp(h + 0.5 - off, 0.0, 1.0) - clamp(0.5 - h - off, 0.0, 1.0);
}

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
  vec4 img = uSteps > 0.5 ? fxaa(vUv, 1.0 / uRes) : crisp(vUv, 1.0 / uRes);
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

  // The corners are darkened a little, and hatched: but never the orange, which has to stay flat (on a phone the title fills them)
  vec2 d = (vUv - 0.5) * vec2(1.0, 0.92);
  float r = length(d) * 1.42;
  float vig = smoothstep(0.62, 1.12, r) * uGrade.w;
  c *= 1.0 - 0.42 * vig * (1.0 - 0.7 * accent);
  c = mix(c, INK, 0.75 * pen(vUv * uRes, 4.5, 90.0, vig * 0.85 * (1.0 - smoothstep(0.45, 0.72, luma(c))) * (1.0 - accent) - 0.05, 0.55));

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
const TOUCH = matchMedia('(pointer: coarse)').matches;
/** Fine enough for crisp edges on a big screen; phones get by with less. */
const SHADOW_SIZE = TOUCH ? 2048 : 4096;
/** No more than this many pixels on the page, whatever the screen, and in the drawing it is shrunk from. */
const PAGE_PIXELS = TOUCH ? 2.2e6 : 3.7e6;
const DRAWING_PIXELS = TOUCH ? 2.8e6 : 5.4e6;

export class Pipeline {
  readonly renderer: THREE.WebGLRenderer;
  private gbuf: THREE.WebGLRenderTarget;
  private inkRT: THREE.WebGLRenderTarget;
  private speedRT: THREE.WebGLRenderTarget;
  private shadowRT: THREE.WebGLRenderTarget;
  private shadowCam = new THREE.OrthographicCamera(-34, 34, 34, -34, 1, 160);
  private ink: Pass;
  private speed: Pass;
  private final: Pass;
  /** Size of the page, which is what ends up on screen, and of the larger drawing it is shrunk from. */
  private page = new THREE.Vector2(1, 1);
  private sheet = new THREE.Vector2(1, 1);
  private uPage = u(1);
  private uSoft = u(0);
  private uSteps = u(0);
  private uInvProj = u(new THREE.Matrix4());
  private uCamWorld = u(new THREE.Matrix4());
  private uPrevVP = u(new THREE.Matrix4());
  private prevCam = new THREE.PerspectiveCamera();
  shadows = true;
  /** Size of the drawing relative to the best we would do; lowered automatically when the GPU can't keep up. */
  scale = 1;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    this.renderer.autoClear = false;
    this.renderer.info.autoReset = false;
    const rt = (opt: THREE.RenderTargetOptions) => new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...opt });
    this.gbuf = rt({ count: 2, depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.gbuf.textures[1]!.type = THREE.HalfFloatType;
    this.inkRT = rt({});
    this.speedRT = rt({});
    const depth = new THREE.DepthTexture(SHADOW_SIZE, SHADOW_SIZE, THREE.UnsignedIntType);
    depth.compareFunction = THREE.LessEqualCompare;
    depth.minFilter = depth.magFilter = THREE.LinearFilter;
    this.shadowRT = new THREE.WebGLRenderTarget(SHADOW_SIZE, SHADOW_SIZE, { depthBuffer: true, depthTexture: depth });
    U.uShadowMap.value = depth;
    this.shadowCam.layers.set(CAST_LAYER);

    const shared = { uRes: u(this.page), uTime: U.uTime, uBoil: U.uBoil, uNoise: U.uNoise, uBristle: U.uBristle };
    const cam = { uInvProj: this.uInvProj, uCamWorld: this.uCamWorld };
    this.ink = new Pass(INK_FRAG, {
      ...shared, ...cam, uRes: u(this.sheet), uPen: U.uPen, tColor: u(this.gbuf.textures[0]), tInfo: u(this.gbuf.textures[1]), uLine: FX.uLine, uCloud: FX.uCloud,
      uSunDir: U.uSunDir, uHorizon: U.uHorizon, uZenith: U.uZenith, uSunGlow: U.uSunGlow, uFog: U.uFog, uBack: U.uBack, uHalo: FX.uHalo,
    });
    this.speed = new Pass(SPEED_FRAG, {
      ...shared, ...cam, tInk: u(this.inkRT.texture), tInfo: u(this.gbuf.textures[1]), uPrevVP: this.uPrevVP, uHeroId: u(HERO_ID),
      uStreak: FX.uStreak, uFoe: FX.uFoe, uWhip: FX.uWhip, uPage: this.uPage, uSoft: this.uSoft, uBack: U.uBack,
    });
    this.final = new Pass(FINAL_FRAG, {
      ...shared, tImg: u(this.speedRT.texture), uSteps: this.uSteps, uPage: this.uPage, uBurst: FX.uBurst, uFlash: FX.uFlash, uWipe: FX.uWipe, uLate: FX.uLate,
      uShadowTint: FX.uShadowTint, uLightTint: FX.uLightTint, uGrade: FX.uGrade, uFocus: FX.uFocus, uInvert: FX.uInvert,
    });
  }

  resize(w: number, h: number, dpr: number) {
    const best = Math.min(dpr, 2, Math.sqrt(PAGE_PIXELS / (w * h)));
    // on a slow machine the drawing shrinks first, and once it is about as small as the page they shrink together
    const small = Math.min(1, this.scale * 1.5);
    const W = Math.max(2, Math.round(w * best * small));
    const H = Math.max(2, Math.round(h * best * small));
    // drawn up to twice the size, then shrunk: a line can be a pixel wide and still have no steps in it
    const k = (Math.min(2, Math.max(1, Math.sqrt(DRAWING_PIXELS / (w * h)) / best)) * this.scale) / small;
    const dark = this.scale < 0.6 ? Math.min(2048, SHADOW_SIZE) : SHADOW_SIZE;
    if (this.shadowRT.width !== dark) this.shadowRT.setSize(dark, dark);
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(W, H, false);
    this.page.set(W, H);
    this.sheet.set(Math.max(2, Math.round(W * k)), Math.max(2, Math.round(H * k)));
    this.gbuf.setSize(this.sheet.x, this.sheet.y);
    this.inkRT.setSize(this.sheet.x, this.sheet.y);
    this.speedRT.setSize(W, H);
    // pens are sized for a 1080p page, and scale with the picture rather than with either side of it
    this.uPage.value = Math.max(0.72, Math.sqrt(W * H) / 1440);
    U.uPen.value = this.uPage.value * k;
    this.uSoft.value = k > 1.15 && k < 1.9 ? 0.2 : 0;
    this.uSteps.value = k > 1.15 ? 0 : 1;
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
    const t = (c.right - c.left) / this.shadowRT.width;
    U.uShadowTexel.value = t;
    const v = focus.clone().applyMatrix4(c.matrixWorldInverse);
    const dx = v.x - Math.round(v.x / t) * t;
    const dy = v.y - Math.round(v.y / t) * t;
    c.position.addScaledVector(new THREE.Vector3().setFromMatrixColumn(c.matrixWorld, 0), dx).addScaledVector(new THREE.Vector3().setFromMatrixColumn(c.matrixWorld, 1), dy);
    c.updateMatrixWorld();
    c.updateProjectionMatrix();
    U.uShadowMat.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
  }

  /** `velocity` is how the camera is moving (m/s); it sets the direction and length of the speed lines. */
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
      FX.uFoe.value.set(((f.x * e[0]!) / w - e[8]!) * 0.5 + 0.5, ((f.y * e[5]!) / w - e[9]!) * 0.5 + 0.5);
      U.uThin.value = (1.25 * U.uPen.value) / e[5]! / this.sheet.y;
    }
    // much to one side of the middle, and a burst would leave the other half of a wide page black
    const v = FX.uFoe.value;
    const near = (d: number) => d * (1 - smooth(0.05, 0.25, Math.abs(d)));
    FX.uFocus.value.set(0.5 + near(v.x - 0.5), 0.52 + near(v.y - 0.52));

    this.ink.render(r, this.inkRT);
    this.speed.render(r, this.speedRT);
    this.final.render(r, null);
  }
}

/** Ids at or above this belong to the runner; no speed line ever crosses her. */
export const HERO_ID = 960;
