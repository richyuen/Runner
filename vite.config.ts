import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';

// The models keep their names from one version to the next. Asking for them by content as well stops a browser
// from putting old ones it still has together with new code.
const models = createHash('sha1');
for (const f of readdirSync('public/assets').sort()) models.update(readFileSync(`public/assets/${f}`));

/** What gets published carries the licences of what it is made with. */
const licences: Plugin = {
  name: 'licences',
  generateBundle() {
    const from = [
      ['three.js', 'node_modules/three/LICENSE'],
      ['Anton', 'src/ui/fonts/LICENSE-Anton.txt'],
      ['ZCOOL QingKe HuangYou', 'src/ui/fonts/LICENSE-ZCOOL-QingKe-HuangYou.txt'],
    ] as const;
    const source = from.map(([what, file]) => `${what}\n\n${readFileSync(file, 'utf8').trim()}\n`).join(`\n${'-'.repeat(80)}\n\n`);
    this.emitFile({ type: 'asset', fileName: 'licences.txt', source });
  },
};

export default defineConfig({
  base: './',
  define: { __MODELS__: JSON.stringify(models.digest('hex').slice(0, 8)) },
  plugins: [licences],
  server: { port: 5180, strictPort: true },
  build: { target: 'es2022', chunkSizeWarningLimit: 1200, assetsInlineLimit: 0 },
});
