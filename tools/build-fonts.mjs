// Copies the display fonts out of node_modules, cutting the Chinese one down to the characters the game uses.
//   npm run fonts
import subsetFont from 'subset-font';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const out = path.join(root, 'src/ui/fonts');
fs.mkdirSync(out, { recursive: true });

const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const text = walk(path.join(root, 'src')).filter((f) => /\.(ts|css|html)$/.test(f)).map((f) => fs.readFileSync(f, 'utf8')).join('') + fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const glyphs = [...new Set(text.match(/[\u3000-\u303f\u4e00-\u9fff\uff00-\uffef]/g) ?? [])].sort().join('');

const from = (p) => path.join(root, 'node_modules/@fontsource', p);
const zcool = await subsetFont(fs.readFileSync(from('zcool-qingke-huangyou/files/zcool-qingke-huangyou-chinese-simplified-400-normal.woff2')), glyphs, { targetFormat: 'woff2' });
fs.writeFileSync(path.join(out, 'huangyou.woff2'), zcool);
fs.copyFileSync(from('anton/files/anton-latin-400-normal.woff2'), path.join(out, 'anton.woff2'));
fs.copyFileSync(from('anton/LICENSE'), path.join(out, 'LICENSE-Anton.txt'));
fs.copyFileSync(from('zcool-qingke-huangyou/LICENSE'), path.join(out, 'LICENSE-ZCOOL-QingKe-HuangYou.txt'));
console.log(`${glyphs.length} Chinese characters (${glyphs}), ${zcool.length} bytes`);
