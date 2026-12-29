// Game of Farms — brushes: the painted ground, wood and cloth that the scenery is made of. All
// of it is drawn on canvases once, when the board is first built.
import * as THREE from '../vendor/three.module.min.js';
import { breeze } from './models.js';

// the same "random" every time
export function rand(seed) {
  let s = (seed * 9301 + 49297) % 233280;
  return () => (s = (s * 9301 + 49297) % 233280) / 233280;
}
export const soft = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

export function canvas(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}
export function texture(c, repeat) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// a fine mottle that repeats without a seam, laid over all the ground so that it stays crisp
// up close, however far its big picture is stretched
const grain = (() => {
  const S = 256, [c, x] = canvas(S), rnd = rand(5);
  x.fillStyle = '#808080';
  x.fillRect(0, 0, S, S);
  x.lineCap = 'round';
  for (let i = 0; i < 5200; i++) {
    const px = rnd() * S, py = rnd() * S, a = -1.57 + (rnd() - 0.5) * 2.2, l = 3 + rnd() * 9, v = rnd() < 0.5 ? 40 + rnd() * 50 : 165 + rnd() * 80;
    x.strokeStyle = `rgba(${v},${v},${v},${0.25 + rnd() * 0.35})`;
    x.lineWidth = 0.8 + rnd() * 1.4;
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
      if (px + ox < -14 || px + ox > S + 14 || py + oy < -14 || py + oy > S + 14) continue;
      x.beginPath(); x.moveTo(px + ox, py + oy); x.lineTo(px + ox + Math.cos(a) * l, py + oy + Math.sin(a) * l); x.stroke();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
})();
export function earthy(m, much = 0.5) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uGrain = { value: grain };
    sh.vertexShader = 'varying vec2 vOver;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vOver = (modelMatrix * vec4(transformed, 1.0)).xz;');
    sh.fragmentShader = 'uniform sampler2D uGrain;\nvarying vec2 vOver;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      diffuseColor.rgb *= 1.0 + ${much.toFixed(2)} * (texture2D(uGrain, vOver * 0.9).r + 0.6 * texture2D(uGrain, vOver.yx * 0.23).r - 0.8);`);
  };
  m.customProgramCacheKey = () => 'earthy' + much;
  return m;
}

// dabs of color scattered over a canvas
export function dabs(x, S, n, colors, size, alpha, rnd, inside) {
  for (let i = 0; i < n; i++) {
    const px = rnd() * S, py = rnd() * S;
    if (inside && !inside(px / S, py / S)) continue;
    x.globalAlpha = alpha * (0.5 + rnd() * 0.5);
    x.fillStyle = colors[(rnd() * colors.length) | 0];
    x.beginPath();
    x.ellipse(px, py, size * (0.4 + rnd()), size * (0.3 + rnd() * 0.6), rnd() * 3, 0, Math.PI * 2);
    x.fill();
  }
  x.globalAlpha = 1;
}

// planks and the board's frame: long grain, along the texture's x
export const wood = (() => {
  const W = 512, H = 128, [c, x] = canvas(W, H), rnd = rand(9);
  x.fillStyle = '#ffffff';
  x.fillRect(0, 0, W, H);
  for (let i = 0; i < 420; i++) {
    const y = rnd() * H, l = 60 + rnd() * 260, px = rnd() * W, v = rnd();
    x.strokeStyle = v < 0.7 ? `rgba(70,38,18,${0.06 + rnd() * 0.14})` : `rgba(255,226,180,${0.1 + rnd() * 0.2})`;
    x.lineWidth = 0.6 + rnd() * 1.8;
    for (const ox of [-W, 0]) { x.beginPath(); x.moveTo(px + ox, y); x.bezierCurveTo(px + ox + l * 0.3, y + (rnd() - 0.5) * 5, px + ox + l * 0.7, y + (rnd() - 0.5) * 5, px + ox + l, y); x.stroke(); }
  }
  return texture(c, true);
})();

// a flag's cloth, rippling out from its pole (its left side, x = 0)
const cloths = new Map();
const clothGeo = (() => { const g = new THREE.PlaneGeometry(1, 0.62, 10, 3); g.translate(0.5, 0, 0); return g; })();
export function cloth(color, size) {
  if (!cloths.has(color)) {
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.8, side: THREE.DoubleSide });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uBreeze = breeze;
      sh.vertexShader = 'uniform float uBreeze;\nvarying float vFold;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        float q = position.x * 7.0 - uBreeze * 5.0 + position.y * 1.3 + modelMatrix[3].x;
        transformed.z += sin(q) * 0.11 * position.x;
        transformed.y -= 0.1 * position.x * position.x;
        vFold = cos(q) * position.x;`);
      sh.fragmentShader = 'varying float vFold;\n' + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb *= 1.0 + 0.28 * vFold;');
    };
    m.customProgramCacheKey = () => 'cloth';
    cloths.set(color, m);
  }
  const o = new THREE.Mesh(clothGeo, cloths.get(color));
  o.scale.setScalar(size);
  o.castShadow = true;
  return o;
}
const poleMat = new THREE.MeshStandardMaterial({ color: '#8a6239', roughness: 0.8 }), ballMat = new THREE.MeshStandardMaterial({ color: '#f2c23b', metalness: 0.5, roughness: 0.35 });
export function flag(color, high, size) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.028, high, 8), poleMat), knob = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), ballMat);
  pole.position.y = high / 2; knob.position.y = high + 0.02;
  pole.castShadow = true;
  const c = cloth(color, size);
  c.position.set(0.015, high - size * 0.34, 0);
  g.add(pole, knob, c);
  return g;
}

// words on a sign or lying over the land
export function words(text, w, h, o = {}) {
  const [c, x] = canvas(512, Math.round((512 * h) / w));
  const tex = texture(c);
  const draw = () => {
    x.clearRect(0, 0, c.width, c.height);
    if (o.bg) {
      x.fillStyle = o.bg; x.fillRect(0, 0, c.width, c.height);
      const rnd = rand(3);
      for (let i = 0; i < 90; i++) { x.fillStyle = i % 3 ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.07)'; x.fillRect(rnd() * 512 - 60, rnd() * c.height, 40 + rnd() * 200, 1 + rnd() * 2); }
      x.strokeStyle = 'rgba(255,255,255,0.75)'; x.lineWidth = 5; x.strokeRect(9, 9, 494, c.height - 18);
    }
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
    const lines = String(text).split('\n');
    const fs = o.size || Math.min((c.height / lines.length) * 0.7, 90);
    x.font = `${o.weight || 800} ${fs}px ${o.font || 'Rubik, sans-serif'}`;
    lines.forEach((l, k) => {
      const y = (c.height / lines.length) * (k + 0.5) + fs * 0.04;
      if (o.edge) { x.strokeStyle = o.edge; x.lineWidth = fs * 0.24; x.strokeText(l, 256, y, 470); }
      x.fillStyle = o.color || '#3c2d20';
      x.fillText(l, 256, y, 470);
    });
    tex.needsUpdate = true;
  };
  draw();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw);
  // (words over the land always read clearly, whatever the light)
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), o.bg ? new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.28 }) : new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }));
  if (!o.upright) m.rotation.x = -Math.PI / 2;
  return m;
}
