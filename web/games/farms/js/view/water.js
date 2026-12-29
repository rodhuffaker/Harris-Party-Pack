// Game of Farms — running water: the river and the canal, in the valley and out across the
// countryside. The bed shows through at the edges, and ripples slide downstream.
import * as THREE from '../vendor/three.module.min.js';
import { canvas, rand } from './paint.js';
import { breeze } from './models.js';

const streaks = (() => {
  const S = 256, [c, x] = canvas(S), rnd = rand(23);
  x.fillStyle = '#000';
  x.fillRect(0, 0, S, S);
  x.lineCap = 'round';
  for (let i = 0; i < 190; i++) {
    const px = rnd() * S, py = rnd() * S, l = 14 + rnd() * 56, sway = (rnd() - 0.5) * 14;
    x.strokeStyle = `rgba(255,255,255,${0.1 + rnd() * 0.4})`;
    x.lineWidth = 1.5 + rnd() * 5;
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) { x.beginPath(); x.moveTo(px + ox, py + oy); x.quadraticCurveTo(px + ox + sway, py + oy + l / 2, px + ox, py + oy + l); x.stroke(); }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
})();

const WATER = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.22, metalness: 0, transparent: true, side: THREE.DoubleSide });
WATER.onBeforeCompile = (sh) => {
  Object.assign(sh.uniforms, { uFlow: breeze, uStreaks: { value: streaks } });
  sh.vertexShader = 'attribute vec3 flow;\nvarying vec3 vFlow;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vFlow = flow;');
  // vFlow: across (-1 to 1), downstream, and how wide the water is there
  sh.fragmentShader = 'uniform float uFlow;\nuniform sampler2D uStreaks;\nvarying vec3 vFlow;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
    float wide = abs(vFlow.x), side = vFlow.x * vFlow.z * 0.5;
    float mid = 1.0 - wide * wide;                     // it runs faster in the middle
    vec2 q = vec2(side, vFlow.y);
    float a = texture2D(uStreaks, vec2(q.x * 0.9, q.y * 0.33 - uFlow * 0.10)).r;
    float b = texture2D(uStreaks, vec2(q.x * 1.7 + 0.4 + sin(q.y * 1.7) * 0.05, q.y * 0.6 - uFlow * 0.23)).r;
    float glint = smoothstep(0.32, 0.85, a * 0.75 + b * 0.6);
    vec3 deep = vec3(0.030, 0.205, 0.345), pale = vec3(0.115, 0.44, 0.50);
    diffuseColor.rgb = mix(deep, pale, clamp(wide * wide * 0.9 + a * 0.35, 0.0, 1.0)) + vec3(0.55, 0.68, 0.70) * glint * (0.35 + 0.65 * mid);
    float lap = smoothstep(0.80, 0.93, wide + 0.05 * sin(q.y * 9.0 + uFlow * 1.3) + 0.04 * sin(q.y * 23.0 - uFlow * 0.9));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.80, 0.90, 0.88), lap * 0.45);
    diffuseColor.a = mix(0.93, 0.62, smoothstep(0.55, 1.0, wide));`);
};

// a run of water along world points [x, z], w wide, lying at height y
export function stream(pts, w, y, from = 0) {
  const pos = [], flow = [], idx = [], ACROSS = 4;
  let len = from;
  pts.forEach(([x, z], i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l, wide = typeof w === 'function' ? w(i / (pts.length - 1)) : w;
    if (i) len += Math.hypot(x - pts[i - 1][0], z - pts[i - 1][1]);
    for (let k = 0; k <= ACROSS; k++) {
      const s = (k / ACROSS) * 2 - 1;
      pos.push(x + nx * s * wide / 2, y, z + nz * s * wide / 2);
      flow.push(s, len, wide);
      if (i && k) { const q = i * (ACROSS + 1) + k, p = q - ACROSS - 1; idx.push(p - 1, p, q - 1, p, q, q - 1); }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setAttribute('flow', new THREE.Float32BufferAttribute(flow, 3));
  g.setIndex(idx);
  // (wound to face the sky, so that both sides of the sheet are lit from above)
  const m = new THREE.Mesh(g, WATER);
  m.receiveShadow = true;
  return m;
}
