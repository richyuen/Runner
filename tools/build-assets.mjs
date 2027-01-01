// Rebuilds every GLB in public/assets by running the Blender scripts side by side.
//   npm run assets            all kits
//   npm run assets -- street  just one
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const kits = ['runner', 'face', 'people', 'street', 'transit', 'office', 'side', 'cuts', 'roofs', 'hand', 'arrive', 'evening', 'cat'];
const pick = process.argv.slice(2).filter((a) => !a.startsWith('-'));

function findBlender() {
  if (process.env.BLENDER) return process.env.BLENDER;
  const local = path.join(root, '.tools');
  if (fs.existsSync(local))
    for (const d of fs.readdirSync(local).reverse())
      for (const exe of ['blender.exe', 'blender']) {
        const p = path.join(local, d, exe);
        if (d.startsWith('blender') && fs.existsSync(p)) return p;
      }
  throw new Error('Blender not found. Run "npm run setup:blender", or set the BLENDER environment variable.');
}

const blender = findBlender();
const run = (kit) =>
  new Promise((done) => {
    const t = Date.now();
    const p = spawn(blender, ['-b', '--factory-startup', '--python-exit-code', '1', '-P', path.join(root, 'tools/blender', kit + '.py')]);
    let log = '';
    p.stdout.on('data', (d) => (log += d));
    p.stderr.on('data', (d) => (log += d));
    p.on('close', (code) => {
      const line = log.split('\n').find((l) => l.startsWith('EXPORT'));
      console.log(`${code ? 'FAIL' : 'ok  '} ${kit.padEnd(8)} ${((Date.now() - t) / 1000).toFixed(1)}s  ${line ?? ''}`);
      if (code) console.log(log.split('\n').slice(-15).join('\n'));
      done(code);
    });
  });

const codes = await Promise.all((pick.length ? pick : kits).map(run));
process.exit(codes.some(Boolean) ? 1 : 0);
