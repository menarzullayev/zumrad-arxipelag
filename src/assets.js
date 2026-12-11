// Where the heavy files come from. Normal sites serve them as they are. The Claude Artifact host serves neither .hdr nor
// .glb files, so tools/build-artifact.mjs stores them as base64 text (the sky as a one-entry zip) and sets
// <meta name="asset-mode" content="b64">; this module then decodes them in the page.
import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';

const B64 = document.querySelector('meta[name="asset-mode"]')?.content === 'b64';

async function fetchB64(url) {
  const bin = atob((await (await fetch(url)).text()).trim());
  const u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return u;
}

async function skyFromZip(url) {
  const zip = await fetchB64(url);
  const dv = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  const method = dv.getUint16(8, true), csize = dv.getUint32(18, true), start = 30 + dv.getUint16(26, true) + dv.getUint16(28, true);
  let bytes = zip.subarray(start, start + csize);
  if (method === 8) bytes = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
  const d = new RGBELoader().parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
  // what RGBELoader.load does after parsing
  const tex = new THREE.DataTexture(d.data, d.width, d.height, d.format, d.type);
  tex.colorSpace = THREE.LinearSRGBColorSpace; tex.minFilter = THREE.LinearFilter; tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false; tex.flipY = true; tex.needsUpdate = true;
  return tex;
}

export const loadSky = (manager) => (B64 ? skyFromZip('assets/data/sky_4k.txt') : new RGBELoader(manager).loadAsync('assets/hdri/sky_4k.hdr'));
export async function loadTree(gltfLoader, name) {
  if (!B64) return gltfLoader.loadAsync(`assets/models/${name}.glb`);
  return gltfLoader.parseAsync((await fetchB64(`assets/data/${name}.txt`)).buffer, '');
}
