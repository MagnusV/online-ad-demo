// Teeb lihtsad mööblimudelid (GLB, meetrites) kastidest. Käivita: node modules/arview/make-glb.mjs
// Päris mudeli saab Blenderist: Export glTF 2.0 (.glb), materjal "body" on värvivariandi jaoks.
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const dir = join(dirname(fileURLToPath(import.meta.url)), 'models');
mkdirSync(dir, { recursive: true });

const MATS = {
  body: { c: [0.18, 0.42, 0.38, 1], r: 0.9, name: 'body' },
  soft: { c: [0.9, 0.86, 0.78, 1], r: 0.95, name: 'soft' },
  wood: { c: [0.55, 0.38, 0.22, 1], r: 0.6, name: 'wood' }
};
const FACES = [
  [[1, 0, 0], [[1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1]]],
  [[-1, 0, 0], [[-1, -1, 1], [-1, 1, 1], [-1, 1, -1], [-1, -1, -1]]],
  [[0, 1, 0], [[-1, 1, -1], [-1, 1, 1], [1, 1, 1], [1, 1, -1]]],
  [[0, -1, 0], [[-1, -1, 1], [-1, -1, -1], [1, -1, -1], [1, -1, 1]]],
  [[0, 0, 1], [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]]],
  [[0, 0, -1], [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]]]
];
function build(boxes) {
  const groups = {};
  for (const b of boxes) {
    const g = groups[b.m] || (groups[b.m] = { p: [], n: [], i: [] });
    const [cx, cy, cz] = b.at, [sx, sy, sz] = b.size.map(v => v / 2);
    for (const [nrm, vs] of FACES) {
      const base = g.p.length / 3;
      for (const v of vs) { g.p.push(cx + v[0] * sx, cy + v[1] * sy, cz + v[2] * sz); g.n.push(...nrm); }
      g.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  const names = Object.keys(groups), bufs = [], views = [], acc = [], prims = [], mats = [];
  let off = 0;
  const push = (arr, Type, target) => { const buf = Buffer.from(new Type(arr).buffer); const pad = (4 - buf.length % 4) % 4; views.push({ buffer: 0, byteOffset: off, byteLength: buf.length, target }); bufs.push(buf, Buffer.alloc(pad)); off += buf.length + pad; return views.length - 1; };
  names.forEach((m, k) => {
    const g = groups[m];
    const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
    for (let j = 0; j < g.p.length; j += 3) for (let a = 0; a < 3; a++) { mn[a] = Math.min(mn[a], g.p[j + a]); mx[a] = Math.max(mx[a], g.p[j + a]); }
    const vp = push(g.p, Float32Array, 34962), vn = push(g.n, Float32Array, 34962), vi = push(g.i, Uint16Array, 34963);
    acc.push({ bufferView: vp, componentType: 5126, count: g.p.length / 3, type: 'VEC3', min: mn, max: mx });
    acc.push({ bufferView: vn, componentType: 5126, count: g.n.length / 3, type: 'VEC3' });
    acc.push({ bufferView: vi, componentType: 5123, count: g.i.length, type: 'SCALAR' });
    prims.push({ attributes: { POSITION: k * 3, NORMAL: k * 3 + 1 }, indices: k * 3 + 2, material: k });
    const M = MATS[m]; mats.push({ name: M.name, pbrMetallicRoughness: { baseColorFactor: M.c, metallicFactor: 0, roughnessFactor: M.r } });
  });
  const bin = Buffer.concat(bufs);
  const json = { asset: { version: '2.0', generator: 'make-glb.mjs' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0 }], meshes: [{ primitives: prims }], materials: mats, accessors: acc, bufferViews: views, buffers: [{ byteLength: bin.length }] };
  let js = Buffer.from(JSON.stringify(json)); js = Buffer.concat([js, Buffer.alloc((4 - js.length % 4) % 4, 0x20)]);
  const head = Buffer.alloc(12); head.write('glTF', 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + js.length + 8 + bin.length, 8);
  const c1 = Buffer.alloc(8); c1.writeUInt32LE(js.length, 0); c1.write('JSON', 4);
  const c2 = Buffer.alloc(8); c2.writeUInt32LE(bin.length, 0); c2.write('BIN\0', 4);
  return Buffer.concat([head, c1, js, c2, bin]);
}
const legs = (w, d, h, x0, z0, s = 0.05) => [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => ({ m: 'wood', at: [a * (w / 2 - x0), h / 2, b * (d / 2 - z0)], size: [s, h, s] }));
const MODELS = {
  diivan: [
    { m: 'body', at: [0, 0.27, 0], size: [2.0, 0.22, 0.9] },
    { m: 'soft', at: [-0.47, 0.44, 0.07], size: [0.95, 0.14, 0.7] }, { m: 'soft', at: [0.47, 0.44, 0.07], size: [0.95, 0.14, 0.7] },
    { m: 'body', at: [0, 0.62, -0.38], size: [1.7, 0.5, 0.16] },
    { m: 'soft', at: [-0.42, 0.66, -0.26], size: [0.8, 0.38, 0.12] }, { m: 'soft', at: [0.42, 0.66, -0.26], size: [0.8, 0.38, 0.12] },
    { m: 'body', at: [-0.92, 0.5, 0], size: [0.16, 0.36, 0.9] }, { m: 'body', at: [0.92, 0.5, 0], size: [0.16, 0.36, 0.9] },
    ...legs(1.9, 0.8, 0.16, 0.08, 0.08, 0.06)
  ],
  tool: [
    { m: 'body', at: [0, 0.46, 0], size: [0.46, 0.05, 0.46] },
    { m: 'body', at: [0, 0.74, -0.21], size: [0.46, 0.5, 0.04] },
    ...legs(0.46, 0.46, 0.44, 0.03, 0.03, 0.04)
  ],
  laud: [
    { m: 'wood', at: [0, 0.4, 0], size: [1.1, 0.04, 0.6] },
    { m: 'body', at: [0, 0.34, 0], size: [1.0, 0.06, 0.5] },
    ...legs(1.1, 0.6, 0.38, 0.06, 0.06, 0.05)
  ]
};
for (const [k, boxes] of Object.entries(MODELS)) { const b = build(boxes); writeFileSync(join(dir, k + '.glb'), b); console.log(k + '.glb', b.length, 'baiti'); }
