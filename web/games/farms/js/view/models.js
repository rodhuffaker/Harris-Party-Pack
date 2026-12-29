// Game of Farms — scenery modelled in Blender. The wheat, trees, bales, barn, windmill, walls,
// rushes and rocks are Settlers' own models; the cows, corn, farmhouse, machines and trucks are
// this game's (tools/farms/scenery). Every copy of a model is drawn in one go, and the
// graphics chip bends the crops and trees in the breeze.
import * as THREE from '../vendor/three.module.min.js';
import forest from '../../../settlers/js/view/models/forest.js';
import fields from '../../../settlers/js/view/models/fields.js';
import pasture from '../../../settlers/js/view/models/pasture.js';
import lake from '../../../settlers/js/view/models/lake.js';
import mountains from '../../../settlers/js/view/models/mountains.js';
import desert from '../../../settlers/js/view/models/desert.js';
import farm from './models/farm.js';
import harvest from './models/harvest.js';

const MODELS = { ...forest, ...fields, ...pasture, ...lake, ...mountains, ...desert, ...farm, ...harvest };
// a Settlers tile is small: this many times bigger, its models suit the farms and the trucks
export const K = 2.4;

const bytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)).buffer;
function unpack(m) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(new Int16Array(bytes(m.position)), (v) => (v / 32767) * m.size), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(new Int8Array(bytes(m.normal)), (v) => v / 127), 3));
  g.setAttribute('color', new THREE.BufferAttribute(Float32Array.from(new Uint8Array(bytes(m.color)), (v) => (v / 255) ** 2), 3));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(bytes(m.index)), 1));
  return g;
}
const geos = {};
export const geo = (name) => {
  if (!MODELS[name]) throw new Error(`No model ${name}`);
  return geos[name] || (geos[name] = unpack(MODELS[name]));
};

// the breeze: each tree leans from its foot, in its own time; a field of wheat bows further, in
// waves that roll across the whole valley. (Seconds; view3d.js keeps it running.)
export const breeze = { value: 0 };
const TREE = 'sin(uBreeze * 1.3 + root.x * 3.7 + root.z * 2.9) * 0.05 * (0.65 + 0.35 * sin(uBreeze * 0.27 + root.x * 0.4))';
const WAVE = '(sin(uBreeze * 1.7 - root.x * 2.1 - root.z * 1.3) * 0.13 + sin(uBreeze * 3.1 + root.x * 13.0 + root.z * 9.0) * 0.05) * (0.6 + 0.4 * sin(uBreeze * 0.31 + root.z * 0.3))';
function bend(material, lean) {
  material.onBeforeCompile = (sh) => {
    sh.uniforms.uBreeze = breeze;
    sh.vertexShader = 'uniform float uBreeze;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 root = (modelMatrix * vec4(instanceMatrix[3].xyz, 1.0)).xyz;
        // the lean is the same way for every copy, whichever way it is turned
        vec2 wind = vec2(1.0, 0.4) * (${lean}) * transformed.y;
        transformed.x += dot(wind, normalize(instanceMatrix[0].xz));
        transformed.z += dot(wind, normalize(instanceMatrix[2].xz));
      #endif`);
  };
  return material;
}
// crops and grass: both sides of a blade catch the light alike
function blades(lean, key) {
  const m = bend(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }), lean);
  const bow = m.onBeforeCompile;
  m.onBeforeCompile = (sh) => {
    bow(sh);
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'));
  };
  m.customProgramCacheKey = () => key;
  return m;
}
const PAINTED = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
const LEAFY = bend(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), TREE);
const FROND = bend(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }), TREE);
FROND.customProgramCacheKey = () => 'frond';
const WHEAT = blades(WAVE, 'wheat'), GRASS = blades(TREE, 'grass');
const LEAFY_SHADOW = bend(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), TREE);
const LOOK = {
  fern: { m: FROND, flat: true }, grassTuft: { m: GRASS, flat: true }, daisies: { m: GRASS, flat: true }, desertGrass: { m: GRASS, flat: true },
  rushes: { m: GRASS, flat: true }, lilies: { m: PAINTED, flat: true }, wheat: { m: WHEAT, flat: true }, stubble: { m: WHEAT, flat: true }, corn: { m: GRASS },
  young: { m: GRASS, flat: true }, hayGrass: { m: WHEAT, flat: true }, cornStubble: { m: PAINTED, flat: true },
};
for (const n of ['pineTall', 'pineWide', 'leafyRound', 'leafyTwin', 'bush', 'appleTree', 'treeFar', 'fruitTree', 'fruit']) LOOK[n] = { m: LEAFY };

// a stand-in for one copy of a model: put it in a group, place it, then plant() draws it
export function sprout(name, x, y, z, size = 1, turn = 0, tint) {
  const o = new THREE.Object3D();
  o.position.set(x, y, z);
  o.rotation.y = turn;
  o.scale.setScalar(size * K);
  o.userData.model = name;
  o.userData.tint = tint;
  return o;
}

// one copy of a model on its own, for something that moves; color: what its paint is mixed with
const painted = new Map();
export function single(name, color) {
  if (color && !painted.has(color)) painted.set(color, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, color }));
  const o = new THREE.Mesh(geo(name), color ? painted.get(color) : PAINTED);
  o.castShadow = o.receiveShadow = true;
  o.scale.setScalar(K);
  return o;
}

// swaps a group's stand-ins for the real thing, one instanced mesh per model
const WHITE = new THREE.Color('#ffffff');
export function plant(group) {
  const by = new Map(), made = [];
  for (const o of group.children.slice()) {
    const name = o.userData.model;
    if (!name) continue;
    if (!by.has(name)) by.set(name, []);
    by.get(name).push(o);
    group.remove(o);
  }
  for (const [name, list] of by) {
    const look = LOOK[name] || { m: PAINTED };
    const im = new THREE.InstancedMesh(geo(name), look.m, list.length);
    list.forEach((o, i) => {
      o.updateMatrix();
      im.setMatrixAt(i, o.matrix);
      o.userData.im = im; o.userData.i = i;   // (where to find this copy again)
      im.setColorAt(i, o.userData.tint || WHITE);
    });
    im.castShadow = !look.flat;
    im.receiveShadow = true;
    if (look.m === LEAFY) im.customDepthMaterial = LEAFY_SHADOW;
    group.add(im);
    made.push(im);
  }
  return made;
}
// lets go of what plant() made in a group that is being thrown away
export function uproot(group) { group.traverse((o) => { if (o.isInstancedMesh) o.dispose(); }); }

// an empty instanced mesh for things that walk about: place each copy with setMatrixAt
export function flock(name, most) {
  const im = new THREE.InstancedMesh(geo(name), PAINTED, most);
  im.count = 0;
  im.castShadow = im.receiveShadow = true;
  im.frustumCulled = false;
  return im;
}
