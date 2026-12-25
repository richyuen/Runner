import * as THREE from 'three';
import { Assets } from './render/Assets';
import { FX, Pipeline } from './render/Pipeline';
import { U } from './render/uniforms';
import { Stage } from './world/Stage';
import { applyLook, LOOKS } from './world/looks';
import { streetScenery } from './world/scenery';
import { Hero } from './actors/Hero';
import { Rng } from './core/math';

// Temporary look-development scene.
const q = new URLSearchParams(location.search);
const canvas = document.getElementById('view') as HTMLCanvasElement;
const pipe = new Pipeline(canvas);
const scene = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(74, 1, 0.1, 420);
const assets = new Assets();
const base = import.meta.env.BASE_URL + 'assets/';
const [, rig] = await Promise.all([assets.kit(base + 'street.glb'), assets.rig(base + 'runner.glb')]);
const hero = new Hero(rig);
scene.add(hero.root, hero.scarf.mesh);
const stage = new Stage(assets);
scene.add(stage.root);
streetScenery(stage, new Rng(5), 400);
stage.place('fence', 34, 0);
stage.place('van', 46, -2.3);
stage.place('taxi', 30, 2.3);
stage.place('pipe', 58, 0);
stage.place('cart', 66, 2.3);
stage.place('bus', 92, -2.3);
stage.place('cabbages', 22, -2.3);
stage.build();
applyLook(LOOKS.street);

const fit = () => {
  pipe.resize(innerWidth, innerHeight, devicePixelRatio);
  cam.aspect = innerWidth / innerHeight;
  cam.updateProjectionMatrix();
};
addEventListener('resize', fit);
fit();
let s = 0;
const V = new THREE.Vector3(0, 0, -24);
function step(dt: number) {
  U.uTime.value += dt;
  FX.shutter = +(q.get('shutter') ?? 1 / 75);
  const b = Math.floor(U.uTime.value * 9);
  U.uBoil.value.set((b * 0.377) % 1, (b * 0.713) % 1);
  s += 24 * dt;
  hero.root.position.set(0, 0, -s);
  hero.rate = 1.25;
  hero.play((q.get('clip') as 'run') ?? 'run', 30, false);
  hero.update(dt, new THREE.Vector3(0, 0, 24));
  U.uBend.value.set(0, 0, 8, -s);
  const view = q.get('view') ?? 'back';
  if (view === 'back') {
    cam.position.set(0.2, 2.0, -s + 3.3);
    cam.lookAt(0, 1.2, -s - 7);
  } else if (view === 'side') {
    cam.position.set(4.2, 1.1, -s - 1.0);
    cam.lookAt(0, 1.0, -s - 0.6);
  } else if (view === 'front') {
    cam.position.set(0.5, 1.45, -s - 1.5);
    cam.lookAt(0, 1.42, -s);
  }
  stage.update(s);
}
function draw() {
  pipe.render(scene, cam, V, new THREE.Vector3(0, 0, -s - 24));
}
Object.assign(window, { __look: { step, draw, FX, U, pipe, stage, hero } });
if (!q.has('manual')) {
  let last = performance.now();
  const loop = (t: number) => {
    step(Math.min(0.05, (t - last) / 1000));
    last = t;
    draw();
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
document.title = 'ready';
