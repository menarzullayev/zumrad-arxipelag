// Builds the Claude Artifact variant of the site into dist-artifact/ (no dependencies; run from the repo root):
//   node tools/build-artifact.mjs
// What differs from the normal build, and why (see docs/ARTIFACT.md):
//  - the host serves no .hdr or .glb files, and rejects minified bundles at public review, so the code is shipped as the
//    readable ES modules in src/ with three.js from the jsdelivr CDN (an import map);
//  - the sky (as a one-entry deflate zip) and the two tree models are stored as base64 .txt files in assets/data/;
//    <meta name="asset-mode" content="b64"> tells src/assets.js to decode them;
//  - a claude:search description and a link preview image are added.
import { copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { deflateRawSync } from 'node:zlib';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'dist-artifact');
const THREE_VERSION = JSON.parse(readFileSync(join(ROOT, 'node_modules/three/package.json'), 'utf8')).version;

rmSync(OUT, { recursive: true, force: true });
mkdirSync(join(OUT, 'assets/data'), { recursive: true });
cpSync(join(ROOT, 'src'), join(OUT, 'src'), { recursive: true });
for (const d of ['audio', 'tex']) cpSync(join(ROOT, 'public/assets', d), join(OUT, 'assets', d), { recursive: true });
for (const f of ['CREDITS.md', 'poster.jpg']) copyFileSync(join(ROOT, 'public/assets', f), join(OUT, 'assets', f));
if (existsSync(join(ROOT, 'public/assets/thumb.jpg'))) copyFileSync(join(ROOT, 'public/assets/thumb.jpg'), join(OUT, 'thumb.jpg'));

// a one-entry zip (deflate), enough for the loader in src/assets.js (it reads the first local file header)
function zipOne(name, data) {
  const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  let crc = 0xffffffff; for (const b of data) crc = crcTable[(crc ^ b) & 0xff] ^ (crc >>> 8); crc = (crc ^ 0xffffffff) >>> 0;
  const comp = deflateRawSync(data, { level: 9 }), nm = Buffer.from(name);
  const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(8, 8);
  lh.writeUInt32LE(crc, 14); lh.writeUInt32LE(comp.length, 18); lh.writeUInt32LE(data.length, 22); lh.writeUInt16LE(nm.length, 26);
  const cd = Buffer.alloc(46); cd.writeUInt32LE(0x02014b50, 0); cd.writeUInt16LE(20, 4); cd.writeUInt16LE(20, 6); cd.writeUInt16LE(8, 10);
  cd.writeUInt32LE(crc, 16); cd.writeUInt32LE(comp.length, 20); cd.writeUInt32LE(data.length, 24); cd.writeUInt16LE(nm.length, 28);
  const eo = Buffer.alloc(22); eo.writeUInt32LE(0x06054b50, 0); eo.writeUInt16LE(1, 8); eo.writeUInt16LE(1, 10);
  eo.writeUInt32LE(46 + nm.length, 12); eo.writeUInt32LE(30 + nm.length + comp.length, 16);
  return Buffer.concat([lh, nm, comp, cd, nm, eo]);
}
const b64 = (buf) => Buffer.from(buf).toString('base64');
const data = join(OUT, 'assets/data');
writeFileSync(join(data, 'sky_4k.txt'), b64(zipOne('sky_4k.hdr', readFileSync(join(ROOT, 'public/assets/hdri/sky_4k.hdr')))));
for (const n of ['tree', 'tree_far']) writeFileSync(join(data, `${n}.txt`), b64(readFileSync(join(ROOT, `public/assets/models/${n}.glb`))));

let html = readFileSync(join(ROOT, 'index.html'), 'utf8');
const search = 'A real-time tropical archipelago in the browser: a Gerstner-wave ocean with refraction and caustics, karst limestone islands, a beach with trees and a rocking fishing boat. Six cinematic drone shots, a free camera, an underwater view with light shafts and a live sound mix of sea, surf, wind and gulls. A start screen with an Enter button, a dark glass interface in English with an Uzbek switch; looks like drone footage of a nature scene built with three.js.';
const head = `<meta name="claude:search" content="${search}">\n  <meta name="asset-mode" content="b64">\n  ${existsSync(join(OUT, 'thumb.jpg')) ? '<link rel="artifact-thumbnail" href="thumb.jpg">\n  ' : ''}`;
html = html.replace(/(<title>[^<]*<\/title>)/, `$1\n  ${head}`);
const map = `<script type="importmap">\n  { "imports": { "three": "https://cdn.jsdelivr.net/npm/three@${THREE_VERSION}/build/three.module.js", "three/addons/": "https://cdn.jsdelivr.net/npm/three@${THREE_VERSION}/examples/jsm/" } }\n  </script>\n  <script type="module" src="./src/main.js"></script>`;
if (!html.includes('<script type="module" src="/src/main.js"></script>')) throw new Error('index.html: the module script tag was not found');
writeFileSync(join(OUT, 'index.html'), html.replace('<script type="module" src="/src/main.js"></script>', map));

const files = []; const walk = (d) => readdirSync(d, { withFileTypes: true }).forEach((e) => (e.isDirectory() ? walk(join(d, e.name)) : files.push(join(d, e.name))));
walk(OUT);
console.log(`dist-artifact: ${files.length} files; three ${THREE_VERSION}. Publish in two calls (64 MiB each): the data/ files are the heavy ones.`);
