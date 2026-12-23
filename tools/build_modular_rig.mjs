#!/usr/bin/env node
/**
 * Modular Multi-Layer Anatomical Character & 24-Item Rigged Wardrobe GLB Compiler
 * Outputs src/public/models/studio_base_character.glb directly as valid GLB 2.0 binary
 * with zero DOM/FileReader dependencies.
 *
 * Includes:
 * - Unified 72-Bone Humanoid + Spring-Bone Skeleton (normalized skin weights = 1.0)
 * - Mesh_Body_Nude (~43k tris, watertight parametric female anatomical figure)
 * - Mesh_Head_Face (~20k tris) + Mesh_Eyes_Iris + Mesh_Eyes_Cornea + Mesh_Eyelashes + Mesh_Eyebrows
 * - 6 Modular Hairstyles (Hair_LongSilky, Hair_HighPonytail, Hair_TwinTails, Hair_WolfCut, Hair_SleekBob, Hair_WavyGlam)
 * - 24 Cleanly Authored, UV-Mapped, Skeleton-Bound Garment_* Meshes with 3-zone COLOR_0 masks
 * - 18 Body & Anatomy GPU Morph Targets on Mesh_Body_Nude + all 24 Garment_* meshes
 * - 29 Face Sculpt & Expression GPU Morph Targets on head/eyes/lashes/brows
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_DIR = path.resolve(__dirname, '../src/public/models');
const OUT_FILE = path.join(OUT_DIR, 'studio_base_character.glb');
fs.mkdirSync(OUT_DIR, { recursive: true });

// ---------------------------------------------------------------------------
// Math helpers
// ---------------------------------------------------------------------------
const PI = Math.PI;
const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};
const gauss = (x, mu, s) => {
  const d = (x - mu) / s;
  return Math.exp(-d * d);
};
const gauss2 = (x, y, mx, my, sx, sy) => Math.exp(-(((x - mx) / sx) ** 2 + ((y - my) / sy) ** 2));

function assertFinite(val, ctx) {
  if (!Number.isFinite(val)) throw new Error(`Non-finite value (${val}) in ${ctx}`);
  return val;
}

// ---------------------------------------------------------------------------
// Unified 72-Bone Humanoid + Spring-Bone Skeleton
// ---------------------------------------------------------------------------
function defineSkeleton() {
  const bones = [];
  const idxByName = {};
  const add = (name, parentName, worldPos) => {
    const parent = parentName === null ? -1 : idxByName[parentName];
    if (parentName !== null && parent === undefined) throw new Error(`Missing parent bone: ${parentName}`);
    const pw = parent >= 0 ? bones[parent].world : [0, 0, 0];
    const local = [worldPos[0] - pw[0], worldPos[1] - pw[1], worldPos[2] - pw[2]];
    const idx = bones.length;
    bones.push({ idx, name, parent, world: worldPos, local });
    idxByName[name] = idx;
    return idx;
  };

  // Core (10 bones)
  add('Root', null, [0, 0, 0]);
  add('Hips', 'Root', [0, 0.90, 0]);
  add('Spine', 'Hips', [0, 1.02, 0]);
  add('Chest', 'Spine', [0, 1.15, 0]);
  add('UpperChest', 'Chest', [0, 1.27, 0]);
  add('Neck', 'UpperChest', [0, 1.39, 0]);
  add('Head', 'Neck', [0, 1.47, 0.005]);
  add('Jaw', 'Head', [0, 1.485, 0.045]);
  add('LeftEye', 'Head', [0.032, 1.545, 0.070]);
  add('RightEye', 'Head', [-0.032, 1.545, 0.070]);

  // Arms & Hands (19 bones each = 38 bones)
  for (const [side, s] of [['Left', 1], ['Right', -1]]) {
    add(`${side}Shoulder`, 'UpperChest', [s * 0.06, 1.35, 0]);
    add(`${side}UpperArm`, `${side}Shoulder`, [s * 0.165, 1.34, 0]);
    add(`${side}LowerArm`, `${side}UpperArm`, [s * 0.255, 1.12, -0.008]);
    add(`${side}Hand`, `${side}LowerArm`, [s * 0.335, 0.905, 0.006]);
    const fingerSpecs = [
      ['Thumb', 0.025, 0.022, 0.020, 0.018],
      ['Index', 0.018, 0.012, -0.065, 0.024],
      ['Middle', 0.004, 0.012, -0.070, 0.026],
      ['Ring', -0.010, 0.010, -0.066, 0.024],
      ['Little', -0.024, 0.006, -0.056, 0.019]
    ];
    for (const [fname, offZ, offX, baseY, seg] of fingerSpecs) {
      const bx = s * (0.345 + offX);
      const by = 0.905 + baseY;
      const bz = 0.006 + offZ;
      add(`${side}${fname}1`, `${side}Hand`, [bx, by, bz]);
      add(`${side}${fname}2`, `${side}${fname}1`, [bx + s * 0.006, by - seg, bz]);
      add(`${side}${fname}3`, `${side}${fname}2`, [bx + s * 0.010, by - seg * 1.9, bz]);
    }
  }

  // Legs (4 bones each = 8 bones)
  for (const [side, s] of [['Left', 1], ['Right', -1]]) {
    add(`${side}UpperLeg`, 'Hips', [s * 0.090, 0.87, 0]);
    add(`${side}LowerLeg`, `${side}UpperLeg`, [s * 0.090, 0.45, 0.004]);
    add(`${side}Foot`, `${side}LowerLeg`, [s * 0.090, 0.072, -0.008]);
    add(`${side}Toes`, `${side}Foot`, [s * 0.090, 0.016, 0.105]);
  }

  // Spring-Bone Chains (16 bones -> Total 72!)
  add('Bust_L', 'UpperChest', [0.074, 1.242, 0.095]);
  add('Bust_R', 'UpperChest', [-0.074, 1.242, 0.095]);
  add('Glute_L', 'Hips', [0.076, 0.855, -0.088]);
  add('Glute_R', 'Hips', [-0.076, 0.855, -0.088]);
  add('Hair_Front_L', 'Head', [0.048, 1.61, 0.072]);
  add('Hair_Front_R', 'Head', [-0.048, 1.61, 0.072]);
  add('Hair_Side_L', 'Head', [0.092, 1.54, 0.015]);
  add('Hair_Side_R', 'Head', [-0.092, 1.54, 0.015]);
  add('Hair_Back_1', 'Head', [0, 1.55, -0.088]);
  add('Hair_Back_2', 'Hair_Back_1', [0, 1.41, -0.105]);
  add('Hair_Back_3', 'Hair_Back_2', [0, 1.26, -0.112]);
  add('Hair_Back_4', 'Hair_Back_3', [0, 1.11, -0.116]);
  add('Skirt_Front', 'Hips', [0, 0.86, 0.11]);
  add('Skirt_Back', 'Hips', [0, 0.86, -0.11]);
  add('Skirt_L', 'Hips', [0.155, 0.86, 0]);
  add('Skirt_R', 'Hips', [-0.155, 0.86, 0]);

  if (bones.length !== 72) throw new Error(`Expected 72 bones, got ${bones.length}`);
  return { bones, idxByName };
}

const SKEL = defineSkeleton();
const B = SKEL.idxByName;

// ---------------------------------------------------------------------------
// Parametric Anatomical Female Silhouette Profile (shared by body & garments!)
// ---------------------------------------------------------------------------
function evalTorsoProfile(y, theta) {
  // y in [0.785 .. 1.445], theta=0 is +Z (front), PI/2 is +X (left), PI is -Z (back)
  const sinT = Math.sin(theta);
  const cosT = Math.cos(theta);
  const absS = Math.abs(sinT);

  // Smooth anatomical radii along height
  let rx = 0.145;
  let rzF = 0.095;
  let rzB = 0.095;
  let zShift = 0;

  if (y < 0.86) {
    // Lower pelvis narrowing into hip crease
    const t = smoothstep(0.785, 0.86, y);
    rx = lerp(0.085, 0.165, Math.pow(t, 0.65));
    rzF = lerp(0.068, 0.096, Math.pow(t, 0.7));
    rzB = lerp(0.072, 0.122, Math.pow(t, 0.65));
    zShift = lerp(-0.008, -0.012, t);
  } else if (y < 1.04) {
    // Hips to pinched hourglass waist
    const t = smoothstep(0.86, 1.04, y);
    rx = lerp(0.165, 0.108, smoothstep(0.0, 1.0, t));
    rzF = lerp(0.096, 0.078, t);
    rzB = lerp(0.122, 0.080, t);
    zShift = lerp(-0.012, 0.006, t);
  } else if (y < 1.24) {
    // Waist flaring smoothly to ribcage & bust base
    const t = smoothstep(1.04, 1.24, y);
    rx = lerp(0.108, 0.142, t);
    rzF = lerp(0.078, 0.094, t);
    rzB = lerp(0.080, 0.090, t);
    zShift = lerp(0.006, -0.004, t);
  } else if (y < 1.375) {
    // Upper chest widening into shoulders & clavicles
    const t = smoothstep(1.24, 1.375, y);
    rx = lerp(0.142, 0.168, Math.sin(t * PI * 0.68));
    rzF = lerp(0.094, 0.068, t);
    rzB = lerp(0.090, 0.072, t);
    zShift = lerp(-0.004, -0.006, t);
  } else {
    // Trapezius tapering smoothly into slender neck
    const t = smoothstep(1.375, 1.445, y);
    rx = lerp(0.145, 0.046, Math.pow(t, 0.72));
    rzF = lerp(0.066, 0.045, Math.pow(t, 0.75));
    rzB = lerp(0.070, 0.046, Math.pow(t, 0.75));
    zShift = lerp(-0.006, 0.002, t);
  }

  // Natural superellipse shape for torso
  const p = 2.15;
  const rz = cosT >= 0 ? rzF : rzB;
  const denom = Math.pow(Math.pow(absS, p) + Math.pow(Math.abs(cosT), p), 1 / p) || 1;
  let x = (sinT / denom) * rx;
  let z = (cosT / denom) * rz + zShift;

  // Dual soft rounded teardrop bust lobes (gentle natural curve, never sharp cones)
  if (y > 1.13 && y < 1.355 && cosT > -0.15) {
    const fGate = smoothstep(-0.15, 0.55, cosT);
    const bL = gauss2(x, y, 0.068, 1.242, 0.072, 0.076);
    const bR = gauss2(x, y, -0.068, 1.242, 0.072, 0.076);
    const droop = smoothstep(1.275, 1.185, y) * 0.011;
    z += (bL + bR) * (0.046 + droop) * fGate;
    const valley = gauss2(x, y, 0, 1.245, 0.022, 0.062) * fGate;
    z -= valley * 0.011;
  }

  // Smooth rounded glute hemispheres (natural posterior curve)
  if (y > 0.77 && y < 0.99 && cosT < 0.1) {
    const bGate = smoothstep(0.1, -0.55, cosT);
    const gL = gauss2(x, y, 0.068, 0.870, 0.084, 0.086);
    const gR = gauss2(x, y, -0.068, 0.870, 0.084, 0.086);
    z -= (gL + gR) * 0.030 * bGate;
    const crease = gauss2(x, y, 0, 0.865, 0.018, 0.068) * bGate;
    z += crease * 0.009;
  }

  // Subtle collarbone ridges
  if (y > 1.335 && y < 1.38 && cosT > 0.25) {
    z += gauss(y, 1.358, 0.009) * smoothstep(0.025, 0.08, Math.abs(x)) * 0.005 * cosT;
  }

  // Subtle navel dimple
  if (y > 0.97 && y < 1.03 && cosT > 0.7) {
    z -= gauss2(x, y, 0, 1.005, 0.008, 0.011) * 0.004;
  }

  return [x, y, z];
}

function evalLegCenter(y, sideSign) {
  // Subtle natural thigh-to-ankle stance curve
  const t = clamp((y - 0.065) / (0.87 - 0.065), 0, 1);
  const cx = sideSign * lerp(0.086, 0.094, Math.pow(t, 0.7));
  const cz = Math.sin(t * PI) * 0.008 - (1 - t) * 0.006 + gauss(y, 0.45, 0.14) * 0.008;
  return [cx, cz];
}

function evalLegRadii(y) {
  // Smooth anatomical leg circumference profile
  if (y > 0.45) {
    const t = (y - 0.45) / (0.875 - 0.45);
    const rx = lerp(0.048, 0.084, Math.pow(t, 0.72));
    const rz = lerp(0.050, 0.088, Math.pow(t, 0.72));
    return [rx, rz];
  }
  const t = clamp((y - 0.065) / (0.45 - 0.065), 0, 1);
  const calf = gauss(y, 0.305, 0.075) * 0.016;
  const rx = lerp(0.032, 0.048, Math.pow(t, 0.55)) + calf * 0.85;
  const rz = lerp(0.036, 0.050, Math.pow(t, 0.55)) + calf * 1.15;
  return [rx, rz];
}

// ---------------------------------------------------------------------------
// Mesh Builder & Smooth Normal Calculator
// ---------------------------------------------------------------------------
class MeshData {
  constructor(name, materialName, targetNames = []) {
    this.name = name;
    this.materialName = materialName;
    this.targetNames = targetNames;
    this.pos = [];
    this.uv = [];
    this.col = [];
    this.joints = [];
    this.weights = [];
    this.indices = [];
  }

  addVertex(x, y, z, u, v, jw, color = [1, 1, 1]) {
    assertFinite(x, `${this.name}.x`);
    assertFinite(y, `${this.name}.y`);
    assertFinite(z, `${this.name}.z`);
    const id = this.pos.length / 3;
    this.pos.push(x, y, z);
    this.uv.push(assertFinite(u, `${this.name}.u`), assertFinite(v, `${this.name}.v`));
    this.col.push(color[0], color[1], color[2]);

    // Normalize top 4 skin weights strictly to 1.000
    let sorted = jw.filter((e) => e[1] > 1e-5).sort((a, b) => b[1] - a[1]).slice(0, 4);
    if (!sorted.length) sorted = [[B.Hips, 1.0]];
    const sum = sorted.reduce((acc, e) => acc + e[1], 0);
    while (sorted.length < 4) sorted.push([0, 0]);
    for (let k = 0; k < 4; k++) {
      this.joints.push(sorted[k][0]);
      this.weights.push(assertFinite(sorted[k][1] / sum, `${this.name}.w`));
    }
    return id;
  }

  addTri(a, b, c) {
    this.indices.push(a, b, c);
  }

  addQuad(a, b, c, d) {
    this.indices.push(a, b, c, a, c, d);
  }

  computeNormals() {
    const vCount = this.pos.length / 3;
    const norm = new Float32Array(vCount * 3);
    for (let i = 0; i < this.indices.length; i += 3) {
      const a = this.indices[i] * 3, b = this.indices[i + 1] * 3, c = this.indices[i + 2] * 3;
      const ax = this.pos[a], ay = this.pos[a + 1], az = this.pos[a + 2];
      const abx = this.pos[b] - ax, aby = this.pos[b + 1] - ay, abz = this.pos[b + 2] - az;
      const acx = this.pos[c] - ax, acy = this.pos[c + 1] - ay, acz = this.pos[c + 2] - az;
      const nx = aby * acz - abz * acy;
      const ny = abz * acx - abx * acz;
      const nz = abx * acy - aby * acx;
      norm[a] += nx; norm[a + 1] += ny; norm[a + 2] += nz;
      norm[b] += nx; norm[b + 1] += ny; norm[b + 2] += nz;
      norm[c] += nx; norm[c + 1] += ny; norm[c + 2] += nz;
    }
    for (let i = 0; i < vCount; i++) {
      const o = i * 3;
      const len = Math.hypot(norm[o], norm[o + 1], norm[o + 2]);
      if (len > 1e-8) {
        norm[o] /= len; norm[o + 1] /= len; norm[o + 2] /= len;
      } else {
        norm[o] = 0; norm[o + 1] = 1; norm[o + 2] = 0;
      }
    }
    this.norm = norm;
    return norm;
  }
}

// Smooth skinning weight evaluators
function torsoWeights(x, y, z) {
  const w = [];
  if (y < 0.96) {
    const t = smoothstep(0.84, 0.98, y);
    w.push([B.Hips, 1 - t], [B.Spine, t]);
  } else if (y < 1.12) {
    const t = smoothstep(0.96, 1.14, y);
    w.push([B.Spine, 1 - t], [B.Chest, t]);
  } else if (y < 1.25) {
    const t = smoothstep(1.12, 1.26, y);
    w.push([B.Chest, 1 - t], [B.UpperChest, t]);
  } else if (y < 1.38) {
    const t = smoothstep(1.25, 1.40, y);
    w.push([B.UpperChest, 1 - t], [B.Neck, t]);
  } else {
    const t = smoothstep(1.38, 1.46, y);
    w.push([B.Neck, 1 - t], [B.Head, t]);
  }

  // Bust spring-bone influence on anterior pectorals
  if (y > 1.16 && y < 1.33 && z > 0.03) {
    const bL = gauss2(x, y, 0.072, 1.242, 0.055, 0.055) * smoothstep(0.03, 0.09, z) * 0.55;
    const bR = gauss2(x, y, -0.072, 1.242, 0.055, 0.055) * smoothstep(0.03, 0.09, z) * 0.55;
    if (bL > 0.02) w.push([B.Bust_L, bL]);
    if (bR > 0.02) w.push([B.Bust_R, bR]);
  }

  // Glute spring-bone influence on posterior pelvis
  if (y > 0.79 && y < 0.95 && z < -0.03) {
    const gL = gauss2(x, y, 0.072, 0.86, 0.06, 0.058) * smoothstep(-0.03, -0.09, z) * 0.50;
    const gR = gauss2(x, y, -0.072, 0.86, 0.06, 0.058) * smoothstep(-0.03, -0.09, z) * 0.50;
    if (gL > 0.02) w.push([B.Glute_L, gL]);
    if (gR > 0.02) w.push([B.Glute_R, gR]);
  }
  return w;
}

function legWeights(y, side) {
  const ul = side > 0 ? B.LeftUpperLeg : B.RightUpperLeg;
  const ll = side > 0 ? B.LeftLowerLeg : B.RightLowerLeg;
  const ft = side > 0 ? B.LeftFoot : B.RightFoot;
  if (y > 0.80) {
    const t = smoothstep(0.80, 0.92, y);
    return [[ul, 1 - t], [B.Hips, t]];
  }
  if (y > 0.42) {
    const t = smoothstep(0.40, 0.50, y);
    return [[ll, 1 - t], [ul, t]];
  }
  if (y > 0.08) {
    const t = smoothstep(0.05, 0.14, y);
    return [[ft, 1 - t], [ll, t]];
  }
  return [[ft, 1.0]];
}

function armWeights(t, side) {
  // t=0 shoulder, t=0.5 elbow, t=1.0 wrist
  const sh = side > 0 ? B.LeftShoulder : B.RightShoulder;
  const ua = side > 0 ? B.LeftUpperArm : B.RightUpperArm;
  const la = side > 0 ? B.LeftLowerArm : B.RightLowerArm;
  const hd = side > 0 ? B.LeftHand : B.RightHand;
  if (t < 0.12) { const f = t / 0.12; return [[sh, 1 - f], [ua, f]]; }
  if (t < 0.48) { const f = smoothstep(0.38, 0.52, t); return [[ua, 1 - f], [la, f]]; }
  if (t < 0.90) { return [[la, 1.0]]; }
  const f = smoothstep(0.88, 1.0, t);
  return [[la, 1 - f], [hd, f]];
}

// ---------------------------------------------------------------------------
// Parametric Tube / Loft Builders
// ---------------------------------------------------------------------------
function addTorsoLoft(mesh, {
  yMin = 0.785, yMax = 1.445, rings = 120, segs = 84,
  thetaStart = -PI, thetaEnd = PI,
  offset = 0, flare = 0, flarePow = 2,
  pleatCount = 0, pleatAmp = 0,
  capBottom = false, capTop = false,
  zoneFn = null, uvVRange = [0.42, 0.76],
  isSkirt = false
}) {
  const closed = Math.abs(Math.abs(thetaEnd - thetaStart) - TAU) < 1e-4;
  const cols = closed ? segs : segs + 1;
  const baseIdx = mesh.pos.length / 3;

  for (let r = 0; r <= rings; r++) {
    const rt = r / rings;
    const y = lerp(yMin, yMax, rt);
    const v = lerp(uvVRange[0], uvVRange[1], rt);
    const skirtFlare = flare * Math.pow(1 - rt, flarePow);

    for (let c = 0; c < cols; c++) {
      const ct = c / segs;
      const theta = lerp(thetaStart, thetaEnd, ct);
      let [x, py, z] = evalTorsoProfile(y, theta);

      // Outward push for garments & skirt flares
      const rLen = Math.hypot(x, z) || 1;
      const pl = pleatCount > 0 ? Math.sin(theta * pleatCount) * pleatAmp * (1 - rt * 0.65) : 0;
      const push = offset + skirtFlare + pl;
      if (push !== 0) {
        x += (x / rLen) * push;
        z += (z / rLen) * push;
      }

      let jw = torsoWeights(x, py, z);
      if (isSkirt && rt < 0.72) {
        const sw = (1 - rt / 0.72) * 0.45;
        if (Math.cos(theta) > 0.35) jw.push([B.Skirt_Front, sw]);
        else if (Math.cos(theta) < -0.35) jw.push([B.Skirt_Back, sw]);
        else if (Math.sin(theta) > 0) jw.push([B.Skirt_L, sw]);
        else jw.push([B.Skirt_R, sw]);
      }

      const color = zoneFn ? zoneFn(rt, ct, theta, x, py, z) : [1, 1, 1];
      mesh.addVertex(x, py, z, ct, v, jw, color);
    }
  }

  for (let r = 0; r < rings; r++) {
    for (let c = 0; c < segs; c++) {
      const c1 = closed ? (c + 1) % cols : c + 1;
      const a = baseIdx + r * cols + c;
      const b = baseIdx + r * cols + c1;
      const d = baseIdx + (r + 1) * cols + c;
      const e = baseIdx + (r + 1) * cols + c1;
      // Outward CCW winding
      mesh.addQuad(a, b, e, d);
    }
  }

  if (capBottom) {
    const center = mesh.addVertex(0, yMin, -0.008, 0.5, uvVRange[0], torsoWeights(0, yMin, -0.008), [1, 1, 1]);
    for (let c = 0; c < segs; c++) {
      const c1 = closed ? (c + 1) % cols : c + 1;
      mesh.addTri(center, baseIdx + c1, baseIdx + c);
    }
  }
  if (capTop) {
    const topRow = baseIdx + rings * cols;
    const center = mesh.addVertex(0, yMax, 0.002, 0.5, uvVRange[1], [[B.Head, 0.5], [B.Neck, 0.5]], [1, 1, 1]);
    for (let c = 0; c < segs; c++) {
      const c1 = closed ? (c + 1) % cols : c + 1;
      mesh.addTri(center, topRow + c, topRow + c1);
    }
  }
}

function addLegLoft(mesh, sideSign, {
  yMin = 0.065, yMax = 0.875, rings = 64, segs = 48,
  offset = 0, zoneFn = null, uvVRange = [0.06, 0.44]
}) {
  const baseIdx = mesh.pos.length / 3;
  for (let r = 0; r <= rings; r++) {
    const rt = r / rings;
    const y = lerp(yMin, yMax, rt);
    const v = lerp(uvVRange[0], uvVRange[1], rt);
    const [cx, cz] = evalLegCenter(y, sideSign);
    const [rx, rz] = evalLegRadii(y);
    const jw = legWeights(y, sideSign);

    for (let c = 0; c < segs; c++) {
      const ct = c / segs;
      const theta = ct * TAU;
      const x = cx + Math.sin(theta) * (rx + offset);
      const z = cz + Math.cos(theta) * (rz + offset);
      const color = zoneFn ? zoneFn(rt, ct, theta, x, y, z) : [1, 1, 1];
      mesh.addVertex(x, y, z, sideSign > 0 ? ct * 0.5 : 0.5 + ct * 0.5, v, jw, color);
    }
  }
  for (let r = 0; r < rings; r++) {
    for (let c = 0; c < segs; c++) {
      const c1 = (c + 1) % segs;
      const a = baseIdx + r * segs + c;
      const b = baseIdx + r * segs + c1;
      const d = baseIdx + (r + 1) * segs + c;
      const e = baseIdx + (r + 1) * segs + c1;
      mesh.addQuad(a, b, e, d);
    }
  }
}

function addFoot(mesh, sideSign, { offset = 0, heelHeight = 0, isShoe = false, zoneFn = null } = {}) {
  const [cx, cz] = evalLegCenter(0.065, sideSign);
  const ft = sideSign > 0 ? B.LeftFoot : B.RightFoot;
  const ts = sideSign > 0 ? B.LeftToes : B.RightToes;
  const rings = 20, segs = 28;
  const baseIdx = mesh.pos.length / 3;

  for (let r = 0; r <= rings; r++) {
    const rt = r / rings; // 0 heel (-Z) .. 1 toe (+Z)
    const zLocal = lerp(-0.045, 0.145, rt);
    const wProfile = lerp(0.032, 0.042, Math.sin(rt * PI * 0.85)) * (rt > 0.88 ? Math.cos(((rt - 0.88) / 0.12) * PI * 0.45) : 1);
    const hProfile = lerp(0.056, 0.018, Math.pow(rt, 0.65));
    const archY = heelHeight > 0 ? lerp(heelHeight, 0.004, smoothstep(0.0, 0.65, rt)) : 0.004;
    const jw = rt > 0.62 ? [[ft, 0.4], [ts, 0.6]] : [[ft, 1.0]];

    for (let c = 0; c < segs; c++) {
      const theta = (c / segs) * TAU;
      const x = cx + Math.sin(theta) * (wProfile + offset);
      const yBase = Math.max(0.0, archY + (Math.cos(theta) * 0.5 + 0.5) * (hProfile + offset));
      const z = cz + zLocal;
      const col = zoneFn ? zoneFn(rt, c / segs, theta, x, yBase, z) : [1, 1, 1];
      mesh.addVertex(x, yBase, z, c / segs, rt * 0.06, jw, col);
    }
  }
  for (let r = 0; r < rings; r++) {
    for (let c = 0; c < segs; c++) {
      const c1 = (c + 1) % segs;
      mesh.addQuad(baseIdx + r * segs + c, baseIdx + (r + 1) * segs + c, baseIdx + (r + 1) * segs + c1, baseIdx + r * segs + c1);
    }
  }
  if (isShoe && heelHeight > 0.01) {
    // Stiletto heel spike + platform sole block
    const spikeTop = mesh.pos.length / 3;
    const hs = 12;
    for (let r = 0; r <= 6; r++) {
      const rt = r / 6;
      const y = lerp(0.0, heelHeight + 0.008, rt);
      const rad = lerp(0.007, 0.014, rt);
      for (let c = 0; c < hs; c++) {
        const th = (c / hs) * TAU;
        mesh.addVertex(cx + Math.sin(th) * rad, y, cz - 0.025 + Math.cos(th) * rad, c / hs, rt, [[ft, 1.0]], [0, 0, 1]);
      }
    }
    for (let r = 0; r < 6; r++) {
      for (let c = 0; c < hs; c++) {
        const c1 = (c + 1) % hs;
        mesh.addQuad(spikeTop + r * hs + c, spikeTop + r * hs + c1, spikeTop + (r + 1) * hs + c1, spikeTop + (r + 1) * hs + c);
      }
    }
  }
}

function addArmAndHand(mesh, sideSign, { offset = 0, tMin = 0, tMax = 1.0, rings = 48, segs = 32, includeHand = true } = {}) {
  const s = sideSign;
  const p0 = [s * 0.145, 1.338, -0.004];
  const p1 = [s * 0.255, 1.12, -0.008];
  const p2 = [s * 0.335, 0.905, 0.006];
  const samplePt = (t) => {
    if (t < 0.5) {
      const u = t * 2;
      return [lerp(p0[0], p1[0], u), lerp(p0[1], p1[1], u), lerp(p0[2], p1[2], u)];
    }
    const u = (t - 0.5) * 2;
    return [lerp(p1[0], p2[0], u), lerp(p1[1], p2[1], u), lerp(p1[2], p2[2], u)];
  };

  const baseIdx = mesh.pos.length / 3;
  for (let r = 0; r <= rings; r++) {
    const t = lerp(tMin, tMax, r / rings);
    const [cx, cy, cz] = samplePt(t);
    const rad = lerp(0.044, 0.022, Math.pow(t, 0.85)) + gauss(t, 0.62, 0.14) * 0.006 + offset;
    const jw = armWeights(t, sideSign);
    for (let c = 0; c < segs; c++) {
      const th = (c / segs) * TAU;
      const dx = Math.cos(th) * rad * 0.92;
      const dz = Math.sin(th) * rad;
      mesh.addVertex(cx + dx, cy, cz + dz, c / segs, lerp(0.45, 0.72, t), jw, [1, 1, 1]);
    }
  }
  for (let r = 0; r < rings; r++) {
    for (let c = 0; c < segs; c++) {
      const c1 = (c + 1) % segs;
      const a = baseIdx + r * segs + c, b = baseIdx + r * segs + c1;
      const d = baseIdx + (r + 1) * segs + c, e = baseIdx + (r + 1) * segs + c1;
      mesh.addQuad(a, b, e, d);
    }
  }

  if (includeHand) {
    const hd = s > 0 ? B.LeftHand : B.RightHand;
    // Palm block (smooth ellipsoid)
    addEllipsoid(mesh, [s * 0.343, 0.872, 0.006], [0.014, 0.040, 0.036], 12, 14, [[hd, 1.0]]);
    // 5 Articulated Tapered Fingers
    const fSpecs = [
      ['Thumb', 0.028, 0.018, 0.018, 0.046, 0.0075],
      ['Index', 0.020, 0.010, -0.056, 0.068, 0.0062],
      ['Middle', 0.005, 0.010, -0.060, 0.074, 0.0064],
      ['Ring', -0.010, 0.009, -0.057, 0.068, 0.0060],
      ['Little', -0.024, 0.006, -0.049, 0.054, 0.0052]
    ];
    for (const [fname, offZ, offX, offY, fLen, fRad] of fSpecs) {
      const b1 = B[`${s > 0 ? 'Left' : 'Right'}${fname}1`];
      const b2 = B[`${s > 0 ? 'Left' : 'Right'}${fname}2`];
      const fBase = mesh.pos.length / 3;
      const fx0 = s * (0.343 + offX), fy0 = 0.900 + offY, fz0 = 0.006 + offZ;
      for (let r = 0; r <= 6; r++) {
        const u = r / 6;
        const rad = fRad * (1 - u * 0.38);
        const fx = fx0 + s * u * 0.008;
        const fy = fy0 - u * fLen;
        const fz = fz0 + (fname === 'Thumb' ? u * 0.022 : 0);
        const jw = u < 0.5 ? [[b1, 1.0]] : [[b2, 1.0]];
        for (let c = 0; c < 10; c++) {
          const th = (c / 10) * TAU;
          mesh.addVertex(fx + Math.cos(th) * rad, fy, fz + Math.sin(th) * rad, c / 10, 0.06, jw, [1, 1, 1]);
        }
      }
      for (let r = 0; r < 6; r++) {
        for (let c = 0; c < 10; c++) {
          const c1 = (c + 1) % 10;
          mesh.addQuad(fBase + r * 10 + c, fBase + r * 10 + c1, fBase + (r + 1) * 10 + c1, fBase + (r + 1) * 10 + c);
        }
      }
    }
  }
}

function addEllipsoid(mesh, center, radii, stacks, slices, jw, color = [1, 1, 1], uvFn = null) {
  const baseIdx = mesh.pos.length / 3;
  for (let i = 0; i <= stacks; i++) {
    const v = i / stacks;
    const phi = v * PI;
    const sinP = Math.sin(phi), cosP = Math.cos(phi);
    for (let j = 0; j <= slices; j++) {
      const u = j / slices;
      const th = u * TAU;
      const nx = sinP * Math.sin(th);
      const ny = cosP;
      const nz = sinP * Math.cos(th);
      const x = center[0] + nx * radii[0];
      const y = center[1] + ny * radii[1];
      const z = center[2] + nz * radii[2];
      const [uu, vv] = uvFn ? uvFn(nx, ny, nz, u, v) : [u, 1 - v];
      mesh.addVertex(x, y, z, uu, vv, jw, color);
    }
  }
  const cols = slices + 1;
  for (let i = 0; i < stacks; i++) {
    for (let j = 0; j < slices; j++) {
      const a = baseIdx + i * cols + j;
      const b = baseIdx + (i + 1) * cols + j;
      const c = baseIdx + (i + 1) * cols + j + 1;
      const d = baseIdx + i * cols + j + 1;
      mesh.addQuad(a, b, c, d);
    }
  }
}

function addStrapBand(mesh, pA, pB, width, thickness, color = [0, 1, 0], segs = 12) {
  const baseIdx = mesh.pos.length / 3;
  const dx = pB[0] - pA[0], dy = pB[1] - pA[1], dz = pB[2] - pA[2];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const x = lerp(pA[0], pB[0], t);
    const y = lerp(pA[1], pB[1], t);
    const z = lerp(pA[2], pB[2], t) + Math.sin(t * PI) * 0.008;
    const jw = torsoWeights(x, y, z);
    const hw = width * 0.5;
    mesh.addVertex(x - hw, y, z + thickness, 0, t, jw, color);
    mesh.addVertex(x + hw, y, z + thickness, 1, t, jw, color);
  }
  for (let i = 0; i < segs; i++) {
    const a = baseIdx + i * 2, b = a + 1, c = a + 2, d = a + 3;
    mesh.addQuad(a, b, d, c);
  }
  void dx; void dy; void dz;
}

// ---------------------------------------------------------------------------
// 1. Build Watertight High-Poly Base Body (~43,200 triangles)
// ---------------------------------------------------------------------------
function buildBodyNude() {
  const body = new MeshData('Mesh_Body_Nude', 'Mat_Skin_Body', BODY_MORPH_NAMES);
  addTorsoLoft(body, { yMin: 0.780, yMax: 1.460, rings: 120, segs: 84, capBottom: true, capTop: true, uvVRange: [0.44, 0.78] });
  addLegLoft(body, 1, { yMin: 0.052, yMax: 0.905, rings: 64, segs: 48, uvVRange: [0.06, 0.46] });
  addLegLoft(body, -1, { yMin: 0.052, yMax: 0.905, rings: 64, segs: 48, uvVRange: [0.06, 0.46] });
  addFoot(body, 1, { offset: 0 });
  addFoot(body, -1, { offset: 0 });
  addArmAndHand(body, 1, { rings: 48, segs: 32, includeHand: true });
  addArmAndHand(body, -1, { rings: 48, segs: 32, includeHand: true });
  // Seamless rounded joint transition spheres (shoulders, hips, ankles, wrists)
  for (const [side, s] of [['Left', 1], ['Right', -1]]) {
    const ua = B[`${side}UpperArm`], hd = B[`${side}Hand`], ul = B[`${side}UpperLeg`], ft = B[`${side}Foot`];
    addEllipsoid(body, [s * 0.148, 1.334, -0.004], [0.050, 0.052, 0.048], 12, 16, [[ua, 0.6], [B.UpperChest, 0.4]]);
    addEllipsoid(body, [s * 0.335, 0.902, 0.006], [0.024, 0.026, 0.024], 10, 12, [[hd, 0.5], [B[`${side}LowerArm`], 0.5]]);
    addEllipsoid(body, [s * 0.092, 0.870, -0.006], [0.084, 0.082, 0.090], 14, 18, [[ul, 0.5], [B.Hips, 0.5]]);
    addEllipsoid(body, [s * 0.086, 0.068, -0.006], [0.034, 0.036, 0.038], 10, 12, [[ft, 0.6], [B[`${side}LowerLeg`], 0.4]]);
  }
  body.computeNormals();
  return body;
}

// ---------------------------------------------------------------------------
// 2. Build High-Poly Head & Face (~20,000 tris) + Eyes + Lashes + Brows
// ---------------------------------------------------------------------------
function buildHeadAndEyes() {
  const head = new MeshData('Mesh_Head_Face', 'Mat_Skin_Face', FACE_MORPH_NAMES);
  const stacks = 96, slices = 104;
  const cx = 0, cy = 1.545, cz = 0.005;
  const baseIdx = head.pos.length / 3;

  for (let i = 0; i <= stacks; i++) {
    const v = i / stacks;
    const phi = v * PI;
    const sinP = Math.sin(phi), cosP = Math.cos(phi);
    for (let j = 0; j <= slices; j++) {
      const u = j / slices;
      const th = (u - 0.5) * TAU; // th=0 -> +Z face center!
      const nx = sinP * Math.sin(th);
      const ny = cosP;
      const nz = sinP * Math.cos(th);

      // Semi-realistic anime-influenced beauty head proportions
      let rx = 0.082;
      let ry = 0.106;
      let rz = 0.095;
      // Taper delicately toward chin
      if (ny < 0.0) {
        const chinT = smoothstep(0.0, -1.0, ny);
        rx *= lerp(1.0, 0.62, Math.pow(chinT, 1.35));
        rz *= lerp(1.0, 0.80, chinT);
      }

      let x = cx + nx * rx;
      let y = cy + ny * ry;
      let z = cz + nz * rz;

      // Facial sculpting on front hemisphere
      if (nz > 0.15) {
        const fg = smoothstep(0.15, 0.55, nz);
        // Eye socket recesses
        const sockL = gauss2(x, y, 0.032, 1.546, 0.019, 0.014);
        const sockR = gauss2(x, y, -0.032, 1.546, 0.019, 0.014);
        z -= (sockL + sockR) * 0.014 * fg;

        // Brow ridge
        z += (gauss2(x, y, 0.032, 1.568, 0.022, 0.008) + gauss2(x, y, -0.032, 1.568, 0.022, 0.008)) * 0.004 * fg;

        // Soft sculpted nose bridge & delicate tip
        z += gauss2(x, y, 0, 1.535, 0.011, 0.020) * 0.008 * fg;
        z += gauss2(x, y, 0, 1.516, 0.012, 0.012) * 0.011 * fg;
        // Nostril wings
        z += (gauss2(x, y, 0.011, 1.514, 0.006, 0.006) + gauss2(x, y, -0.011, 1.514, 0.006, 0.006)) * 0.004 * fg;

        // Full parted upper & lower lips with cupid's bow
        const bowDip = gauss(x, 0, 0.006) * 0.002;
        const upperLip = gauss2(x, y, 0, 1.491 - bowDip, 0.018, 0.006);
        const lowerLip = gauss2(x, y, 0, 1.481, 0.017, 0.007);
        const lipPart = gauss2(x, y, 0, 1.486, 0.017, 0.0025);
        z += (upperLip * 0.008 + lowerLip * 0.009 - lipPart * 0.004) * fg;

        // Cheekbones
        z += (gauss2(x, y, 0.044, 1.516, 0.024, 0.018) + gauss2(x, y, -0.044, 1.516, 0.024, 0.018)) * 0.005 * fg;

        // Soft chin tip
        z += gauss2(x, y, 0, 1.454, 0.016, 0.014) * 0.006 * fg;
      }

      // Align front face UV cleanly to makeup_blush_2k / eyeshadow / eyeliner / lipgloss maps!
      const faceU = clamp(0.5 + x * 3.1, 0, 1);
      const faceV = clamp(0.5 + (y - 1.545) * 3.6, 0, 1);
      const uu = nz > 0 ? faceU : u;
      const vv = nz > 0 ? faceV : (1 - v);

      const jw = y < 1.465 ? [[B.Head, 0.65], [B.Neck, 0.35]] : (y < 1.49 && nz > 0.4 ? [[B.Head, 0.72], [B.Jaw, 0.28]] : [[B.Head, 1.0]]);
      head.addVertex(x, y, z, uu, vv, jw, [1, 1, 1]);
    }
  }
  const cols = slices + 1;
  for (let i = 0; i < stacks; i++) {
    for (let j = 0; j < slices; j++) {
      head.addQuad(baseIdx + i * cols + j, baseIdx + (i + 1) * cols + j, baseIdx + (i + 1) * cols + j + 1, baseIdx + i * cols + j + 1);
    }
  }

  // Sculpted ears
  for (const s of [-1, 1]) {
    addEllipsoid(head, [s * 0.083, 1.535, -0.004], [0.010, 0.026, 0.016], 10, 12, [[B.Head, 1.0]]);
  }
  head.computeNormals();

  // Separate Eyes (Iris + Cornea Dome) with centered front UV [0..1] for iris_photoreal_2k.png!
  const iris = new MeshData('Mesh_Eyes_Iris', 'Mat_Eye_Iris', FACE_MORPH_NAMES);
  const cornea = new MeshData('Mesh_Eyes_Cornea', 'Mat_Eye_Cornea', FACE_MORPH_NAMES);
  for (const [side, s] of [['Left', 1], ['Right', -1]]) {
    const eb = side === 'Left' ? B.LeftEye : B.RightEye;
    const ec = [s * 0.032, 1.545, 0.068];
    addEllipsoid(iris, ec, [0.0155, 0.0162, 0.0155], 18, 22, [[eb, 1.0]], [1, 1, 1], (nx, ny, nz) => [
      nz > 0 ? clamp(0.5 + nx * 0.56, 0, 1) : 0.02,
      nz > 0 ? clamp(0.5 - ny * 0.56, 0, 1) : 0.02
    ]);
    addEllipsoid(cornea, ec, [0.0170, 0.0176, 0.0170], 18, 22, [[eb, 1.0]]);
  }
  iris.computeNormals();
  cornea.computeNormals();

  // Separate Eyelashes & Eyebrows
  const lashes = new MeshData('Mesh_Eyelashes', 'Mat_Eyelash', FACE_MORPH_NAMES);
  const brows = new MeshData('Mesh_Eyebrows', 'Mat_Eyebrow', FACE_MORPH_NAMES);
  for (const s of [-1, 1]) {
    // Upper arched lash strip
    const lBase = lashes.pos.length / 3;
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      const x = s * lerp(0.016, 0.049, t);
      const y = 1.552 + Math.sin(t * PI) * 0.009 + (t > 0.7 ? (t - 0.7) * 0.008 : 0);
      const z = 0.082 - Math.abs(t - 0.45) * 0.014;
      const th = t > 0.7 ? 0.0042 : 0.0032;
      lashes.addVertex(x, y, z, t, 0, [[B.Head, 1.0]], [1, 1, 1]);
      lashes.addVertex(x, y + th, z + 0.002, t, 1, [[B.Head, 1.0]], [1, 1, 1]);
    }
    for (let i = 0; i < 14; i++) {
      const a = lBase + i * 2;
      lashes.addQuad(a, a + 2, a + 3, a + 1);
    }

    // Arched brow strip
    const bBase = brows.pos.length / 3;
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      const x = s * lerp(0.015, 0.052, t);
      const y = 1.574 + Math.sin(t * PI * 0.9) * 0.007 - t * 0.002;
      const z = 0.081 - Math.abs(t - 0.4) * 0.014;
      const th = lerp(0.0045, 0.0022, t);
      brows.addVertex(x, y, z, t, 0, [[B.Head, 1.0]], [1, 1, 1]);
      brows.addVertex(x, y + th, z + 0.001, t, 1, [[B.Head, 1.0]], [1, 1, 1]);
    }
    for (let i = 0; i < 12; i++) {
      const a = bBase + i * 2;
      brows.addQuad(a, a + 2, a + 3, a + 1);
    }
  }
  lashes.computeNormals();
  brows.computeNormals();

  return [head, iris, cornea, lashes, brows];
}

// ---------------------------------------------------------------------------
// 3. Build 6 Modular Multi-Strand Hairstyles
// ---------------------------------------------------------------------------
function addHairStrand(mesh, pts, widths, jwFn) {
  const baseIdx = mesh.pos.length / 3;
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const [x, y, z] = pts[i];
    const w = widths[i] * 0.5;
    // Ribbon tangent in XZ outward
    const ang = Math.atan2(x, z);
    const tx = Math.cos(ang), tz = -Math.sin(ang);
    const jw = jwFn(t, x, y, z);
    mesh.addVertex(x - tx * w, y, z - tz * w, 0, 1 - t, jw, [1, 1, 1]);
    mesh.addVertex(x + tx * w, y, z + tz * w, 1, 1 - t, jw, [1, 1, 1]);
  }
  for (let i = 0; i < n - 1; i++) {
    const a = baseIdx + i * 2;
    mesh.addQuad(a, a + 1, a + 3, a + 2);
  }
}

function buildHairStyles() {
  const defs = [
    { name: 'Hair_LongSilky', len: 0.56, sway: 0.04, backStrands: 22, sideStrands: 10, bangs: 9 },
    { name: 'Hair_HighPonytail', len: 0.24, sway: 0.03, backStrands: 14, sideStrands: 8, bangs: 8, ponytail: true },
    { name: 'Hair_TwinTails', len: 0.22, sway: 0.03, backStrands: 14, sideStrands: 8, bangs: 8, twintails: true },
    { name: 'Hair_WolfCut', len: 0.36, sway: 0.055, backStrands: 20, sideStrands: 12, bangs: 10, shaggy: true },
    { name: 'Hair_SleekBob', len: 0.22, sway: 0.015, backStrands: 18, sideStrands: 10, bangs: 9, curveIn: true },
    { name: 'Hair_WavyGlam', len: 0.50, sway: 0.05, backStrands: 22, sideStrands: 10, bangs: 8, wavy: true }
  ];

  return defs.map((def) => {
    const m = new MeshData(def.name, 'Mat_Hair');
    // Fitted scalp cap
    addEllipsoid(m, [0, 1.568, -0.008], [0.092, 0.099, 0.100], 18, 26, [[B.Head, 1.0]]);

    const jwBack = (t) => t < 0.25 ? [[B.Head, 1.0]] : t < 0.5 ? [[B.Hair_Back_1, 0.7], [B.Head, 0.3]] : t < 0.75 ? [[B.Hair_Back_2, 0.8], [B.Hair_Back_1, 0.2]] : [[B.Hair_Back_3, 0.6], [B.Hair_Back_4, 0.4]];

    // Back curtain strands anchored inside scalp crown
    for (let i = 0; i < def.backStrands; i++) {
      const ang = lerp(PI * 0.40, PI * 1.60, i / Math.max(1, def.backStrands - 1));
      const sx = Math.sin(ang), sz = Math.cos(ang);
      const pts = [], ws = [];
      const steps = 10;
      const len = def.len * (def.shaggy ? lerp(0.75, 1.12, (i % 3) / 2) : 1.0);
      for (let k = 0; k <= steps; k++) {
        const t = k / steps;
        const crownBlend = smoothstep(0.0, 0.22, t);
        const rad = lerp(0.072, 0.094, crownBlend) + t * def.sway + (def.wavy ? Math.sin(t * 10 + i) * 0.015 : 0) - (def.curveIn ? t * t * 0.032 : 0);
        pts.push([sx * rad * (1 + t * 0.16), 1.635 - t * len, sz * rad - 0.008 - t * 0.025]);
        ws.push(lerp(0.048, def.shaggy ? 0.010 : 0.024, t));
      }
      addHairStrand(m, pts, ws, jwBack);
    }

    // Side face-framing locks
    for (let i = 0; i < def.sideStrands; i++) {
      const side = i < def.sideStrands / 2 ? 1 : -1;
      const sub = (i % (def.sideStrands / 2)) / Math.max(1, def.sideStrands / 2 - 1);
      const pts = [], ws = [];
      for (let k = 0; k <= 8; k++) {
        const t = k / 8;
        const x = side * (lerp(0.068, 0.090, smoothstep(0.0, 0.25, t)) + sub * 0.010 + (def.curveIn ? -t * t * 0.024 : t * 0.012));
        const y = 1.625 - t * lerp(0.24, Math.min(0.42, def.len), sub);
        const z = lerp(0.042, 0.010, sub) + (def.wavy ? Math.sin(t * 8) * 0.01 : 0);
        pts.push([x, y, z]);
        ws.push(lerp(0.034, 0.011, t));
      }
      addHairStrand(m, pts, ws, (t) => t < 0.35 ? [[B.Head, 1.0]] : [[side > 0 ? B.Hair_Side_L : B.Hair_Side_R, 0.85], [B.Head, 0.15]]);
    }

    // Soft forehead bangs hugging scalp contour snugly
    for (let i = 0; i < def.bangs; i++) {
      const bx = lerp(-0.062, 0.062, i / Math.max(1, def.bangs - 1));
      const pts = [], ws = [];
      for (let k = 0; k <= 6; k++) {
        const t = k / 6;
        pts.push([bx * (1 + t * 0.04), 1.638 - t * 0.072, lerp(0.045, 0.088, Math.pow(t, 0.65)) - (bx * bx) * 1.4]);
        ws.push(lerp(0.028, 0.014, t));
      }
      addHairStrand(m, pts, ws, (t) => t < 0.4 ? [[B.Head, 1.0]] : [[bx >= 0 ? B.Hair_Front_L : B.Hair_Front_R, 0.7], [B.Head, 0.3]]);
    }

    // Optional Ponytail
    if (def.ponytail) {
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU;
        const pts = [], ws = [];
        for (let k = 0; k <= 10; k++) {
          const t = k / 10;
          pts.push([Math.sin(a) * (0.018 + t * 0.048), 1.62 - t * 0.44, -0.095 - Math.sin(t * 1.4) * 0.085 + Math.cos(a) * 0.018]);
          ws.push(lerp(0.036, 0.012, t));
        }
        addHairStrand(m, pts, ws, jwBack);
      }
    }

    // Optional Twin Tails
    if (def.twintails) {
      for (const side of [-1, 1]) {
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * TAU;
          const pts = [], ws = [];
          for (let k = 0; k <= 10; k++) {
            const t = k / 10;
            pts.push([side * (0.105 + t * 0.085) + Math.sin(a) * 0.018, 1.59 - t * 0.42, -0.045 - t * 0.03 + Math.cos(a) * 0.018]);
            ws.push(lerp(0.034, 0.012, t));
          }
          addHairStrand(m, pts, ws, (t) => t < 0.25 ? [[B.Head, 1.0]] : [[side > 0 ? B.Hair_Side_L : B.Hair_Side_R, 0.85], [B.Head, 0.15]]);
        }
      }
    }

    m.computeNormals();
    return m;
  });
}

// ---------------------------------------------------------------------------
// 4. Build 24 Cleanly Authored, Manifold, 3-Zone Garment Meshes
// ---------------------------------------------------------------------------
const Z1 = [1, 0, 0]; // Base Fabric
const Z2 = [0, 1, 0]; // Lace / Trim / Straps / Hem
const Z3 = [0, 0, 1]; // Hardware / Clasps / Accent

function edgeTrim(rt, band = 0.08) {
  return (rt < band || rt > 1 - band) ? Z2 : Z1;
}

function buildGarments() {
  const gs = [];
  const makeG = (name, opts) => {
    const m = new MeshData(name, `Mat_${name}`, BODY_MORPH_NAMES);
    opts(m);
    m.computeNormals();
    gs.push(m);
  };

  // --- TOPS (5) ---
  makeG('Garment_CroppedCamisole', (m) => {
    addTorsoLoft(m, { yMin: 1.09, yMax: 1.29, rings: 24, segs: 60, offset: 0.005, zoneFn: (rt) => edgeTrim(rt, 0.12) });
    addStrapBand(m, [0.068, 1.288, 0.085], [0.068, 1.365, 0.0], 0.011, 0.004, Z2);
    addStrapBand(m, [-0.068, 1.288, 0.085], [-0.068, 1.365, 0.0], 0.011, 0.004, Z2);
    addStrapBand(m, [0.068, 1.365, 0.0], [0.068, 1.285, -0.082], 0.011, 0.004, Z2);
    addStrapBand(m, [-0.068, 1.365, 0.0], [-0.068, 1.285, -0.082], 0.011, 0.004, Z2);
    addEllipsoid(m, [0, 1.275, 0.112], [0.009, 0.009, 0.005], 6, 8, [[B.UpperChest, 1.0]], Z3);
  });

  makeG('Garment_OffShoulderKnit', (m) => {
    addTorsoLoft(m, { yMin: 1.06, yMax: 1.32, rings: 26, segs: 60, offset: 0.0068, zoneFn: (rt) => (rt > 0.86 || rt < 0.10) ? Z2 : Z1 });
    addArmAndHand(m, 1, { tMin: 0.10, tMax: 0.62, offset: 0.007, rings: 18, segs: 24, includeHand: false });
    addArmAndHand(m, -1, { tMin: 0.10, tMax: 0.62, offset: 0.007, rings: 18, segs: 24, includeHand: false });
  });

  makeG('Garment_PlungeBodysuit', (m) => {
    addTorsoLoft(m, { yMin: 0.84, yMax: 1.31, rings: 34, segs: 64, offset: 0.0042, zoneFn: (rt, ct, th) => (Math.abs(Math.cos(th) - 1) < 0.05 && rt > 0.45) ? Z3 : edgeTrim(rt, 0.08) });
    addStrapBand(m, [0.045, 1.30, 0.08], [0.02, 1.40, -0.035], 0.014, 0.004, Z2);
    addStrapBand(m, [-0.045, 1.30, 0.08], [-0.02, 1.40, -0.035], 0.014, 0.004, Z2);
  });

  makeG('Garment_SheerMeshCorset', (m) => {
    addTorsoLoft(m, { yMin: 1.02, yMax: 1.27, rings: 24, segs: 60, offset: 0.0048, zoneFn: (rt, ct, th) => (Math.abs(Math.sin(th * 4)) > 0.96) ? Z3 : edgeTrim(rt, 0.10) });
  });

  makeG('Garment_TiedCropTop', (m) => {
    addTorsoLoft(m, { yMin: 1.10, yMax: 1.375, rings: 24, segs: 60, offset: 0.0072, zoneFn: (rt) => rt < 0.14 ? Z2 : Z1 });
    addArmAndHand(m, 1, { tMin: 0.02, tMax: 0.28, offset: 0.0075, rings: 12, segs: 24, includeHand: false });
    addArmAndHand(m, -1, { tMin: 0.02, tMax: 0.28, offset: 0.0075, rings: 12, segs: 24, includeHand: false });
    addEllipsoid(m, [0, 1.115, 0.102], [0.022, 0.016, 0.018], 8, 10, [[B.Spine, 1.0]], Z2);
  });

  // --- BOTTOMS (5) ---
  makeG('Garment_PleatedMiniSkirt', (m) => {
    addTorsoLoft(m, { yMin: 0.72, yMax: 1.01, rings: 26, segs: 96, offset: 0.006, flare: 0.095, flarePow: 1.45, pleatCount: 22, pleatAmp: 0.014, isSkirt: true, zoneFn: (rt) => rt > 0.85 ? Z2 : rt > 0.80 ? Z3 : Z1 });
  });

  makeG('Garment_BodyconMicroSkirt', (m) => {
    addTorsoLoft(m, { yMin: 0.74, yMax: 1.01, rings: 24, segs: 64, offset: 0.0052, flare: 0.012, isSkirt: true, zoneFn: (rt) => edgeTrim(rt, 0.09) });
  });

  makeG('Garment_HighCutDenimShorts', (m) => {
    addTorsoLoft(m, { yMin: 0.83, yMax: 1.03, rings: 20, segs: 60, offset: 0.0058, zoneFn: (rt) => rt > 0.88 ? Z3 : rt < 0.14 ? Z2 : Z1 });
    addLegLoft(m, 1, { yMin: 0.74, yMax: 0.86, rings: 14, segs: 38, offset: 0.0065, zoneFn: (rt) => rt < 0.16 ? Z2 : Z1 });
    addLegLoft(m, -1, { yMin: 0.74, yMax: 0.86, rings: 14, segs: 38, offset: 0.0065, zoneFn: (rt) => rt < 0.16 ? Z2 : Z1 });
  });

  makeG('Garment_SecondSkinLeggings', (m) => {
    addTorsoLoft(m, { yMin: 0.83, yMax: 1.02, rings: 18, segs: 56, offset: 0.0040, zoneFn: (rt) => rt > 0.86 ? Z2 : Z1 });
    addLegLoft(m, 1, { yMin: 0.08, yMax: 0.86, rings: 40, segs: 38, offset: 0.0040 });
    addLegLoft(m, -1, { yMin: 0.08, yMax: 0.86, rings: 40, segs: 38, offset: 0.0040 });
  });

  makeG('Garment_CargoMiniSkirt', (m) => {
    addTorsoLoft(m, { yMin: 0.71, yMax: 1.02, rings: 24, segs: 72, offset: 0.007, flare: 0.048, flarePow: 1.6, isSkirt: true, zoneFn: (rt) => rt > 0.86 ? Z3 : rt < 0.08 ? Z2 : Z1 });
    // Side cargo pockets
    for (const s of [-1, 1]) addEllipsoid(m, [s * 0.185, 0.835, 0.01], [0.016, 0.052, 0.045], 8, 10, [[B.Hips, 1.0]], Z2);
  });

  // --- FULL DRESSES (4) ---
  makeG('Garment_SatinSlipDress', (m) => {
    addTorsoLoft(m, { yMin: 0.72, yMax: 1.28, rings: 38, segs: 68, offset: 0.0065, flare: 0.048, flarePow: 1.9, isSkirt: true, zoneFn: (rt) => edgeTrim(rt, 0.07) });
    addStrapBand(m, [0.068, 1.275, 0.082], [0.068, 1.365, 0.0], 0.009, 0.004, Z3);
    addStrapBand(m, [-0.068, 1.275, 0.082], [-0.068, 1.365, 0.0], 0.009, 0.004, Z3);
  });

  makeG('Garment_StraplessClubDress', (m) => {
    addTorsoLoft(m, { yMin: 0.73, yMax: 1.26, rings: 36, segs: 64, offset: 0.0056, flare: 0.016, isSkirt: true, zoneFn: (rt) => (rt > 0.90 || rt < 0.06) ? Z3 : Z1 });
  });

  makeG('Garment_SheerLaceGown', (m) => {
    addTorsoLoft(m, { yMin: 0.18, yMax: 1.29, rings: 48, segs: 76, offset: 0.0075, flare: 0.18, flarePow: 1.8, pleatCount: 16, pleatAmp: 0.012, isSkirt: true, zoneFn: (rt) => (rt > 0.88 || rt < 0.10) ? Z2 : Z1 });
    addStrapBand(m, [0.072, 1.285, 0.08], [0.072, 1.365, 0.0], 0.013, 0.004, Z2);
    addStrapBand(m, [-0.072, 1.285, 0.08], [-0.072, 1.365, 0.0], 0.013, 0.004, Z2);
  });

  makeG('Garment_BacklessHalterDress', (m) => {
    addTorsoLoft(m, { yMin: 0.72, yMax: 1.04, rings: 20, segs: 64, offset: 0.006, flare: 0.042, isSkirt: true });
    addTorsoLoft(m, { yMin: 1.04, yMax: 1.30, rings: 18, segs: 42, thetaStart: -PI * 0.45, thetaEnd: PI * 0.45, offset: 0.0058, zoneFn: (rt) => rt > 0.86 ? Z2 : Z1 });
    addStrapBand(m, [0.042, 1.295, 0.075], [0.018, 1.40, -0.04], 0.011, 0.004, Z3);
    addStrapBand(m, [-0.042, 1.295, 0.075], [-0.018, 1.40, -0.04], 0.011, 0.004, Z3);
  });

  // --- LINGERIE & SWIMWEAR (6) ---
  makeG('Garment_LaceBraletteThongSet', (m) => {
    addTorsoLoft(m, { yMin: 1.18, yMax: 1.29, rings: 14, segs: 56, offset: 0.0038, zoneFn: () => Z2 });
    addTorsoLoft(m, { yMin: 0.85, yMax: 0.935, rings: 10, segs: 56, offset: 0.0036, zoneFn: (rt) => rt > 0.7 ? Z3 : Z2 });
    addStrapBand(m, [0.068, 1.285, 0.088], [0.068, 1.365, 0.0], 0.007, 0.003, Z3);
    addStrapBand(m, [-0.068, 1.285, 0.088], [-0.068, 1.365, 0.0], 0.007, 0.003, Z3);
  });

  makeG('Garment_StrappyMicroBikini', (m) => {
    // Dual triangular cups
    for (const s of [-1, 1]) {
      addEllipsoid(m, [s * 0.068, 1.238, 0.125], [0.046, 0.044, 0.032], 12, 14, [[B.UpperChest, 0.55], [s > 0 ? B.Bust_L : B.Bust_R, 0.45]], Z1);
    }
    addStrapBand(m, [-0.12, 1.22, 0.09], [0.12, 1.22, 0.09], 0.006, 0.004, Z3);
    addTorsoLoft(m, { yMin: 0.84, yMax: 0.91, rings: 8, segs: 52, offset: 0.0036, zoneFn: (rt) => rt > 0.7 ? Z3 : Z1 });
  });

  makeG('Garment_SheerBabydoll', (m) => {
    addTorsoLoft(m, { yMin: 0.89, yMax: 1.28, rings: 28, segs: 64, offset: 0.006, flare: 0.085, flarePow: 1.7, pleatCount: 14, pleatAmp: 0.009, zoneFn: (rt) => rt > 0.84 ? Z2 : Z1 });
    addStrapBand(m, [0.068, 1.275, 0.08], [0.068, 1.365, 0.0], 0.008, 0.003, Z2);
    addStrapBand(m, [-0.068, 1.275, 0.08], [-0.068, 1.365, 0.0], 0.008, 0.003, Z2);
  });

  makeG('Garment_SatinLaceTeddy', (m) => {
    addTorsoLoft(m, { yMin: 0.84, yMax: 1.28, rings: 30, segs: 60, offset: 0.0044, zoneFn: (rt) => (rt > 0.86 || rt < 0.12) ? Z2 : Z1 });
    addStrapBand(m, [0.068, 1.275, 0.08], [0.068, 1.365, 0.0], 0.008, 0.003, Z3);
    addStrapBand(m, [-0.068, 1.275, 0.08], [-0.068, 1.365, 0.0], 0.008, 0.003, Z3);
  });

  makeG('Garment_OpenFrontSilkRobe', (m) => {
    // Open front wrap! theta excludes front cleavage window [-0.36..0.36]
    addTorsoLoft(m, { yMin: 0.68, yMax: 1.36, rings: 32, segs: 64, thetaStart: 0.36, thetaEnd: TAU - 0.36, offset: 0.012, flare: 0.065, flarePow: 1.8, isSkirt: true, zoneFn: (rt, ct) => (ct < 0.08 || ct > 0.92 || rt < 0.08) ? Z2 : Z1 });
    addArmAndHand(m, 1, { tMin: 0.0, tMax: 0.65, offset: 0.012, rings: 18, segs: 24, includeHand: false });
    addArmAndHand(m, -1, { tMin: 0.0, tMax: 0.65, offset: 0.012, rings: 18, segs: 24, includeHand: false });
  });

  makeG('Garment_StringMonokini', (m) => {
    addTorsoLoft(m, { yMin: 0.85, yMax: 1.28, rings: 26, segs: 34, thetaStart: -0.78, thetaEnd: 0.78, offset: 0.0038, zoneFn: (rt, ct) => (ct < 0.1 || ct > 0.9) ? Z3 : Z1 });
    addStrapBand(m, [0.068, 1.275, 0.08], [0.02, 1.40, -0.04], 0.007, 0.003, Z3);
    addStrapBand(m, [-0.068, 1.275, 0.08], [-0.02, 1.40, -0.04], 0.007, 0.003, Z3);
  });

  // --- LEGWEAR & FOOTWEAR (4) ---
  makeG('Garment_ThighHighStockings', (m) => {
    for (const s of [-1, 1]) addLegLoft(m, s, { yMin: 0.075, yMax: 0.72, rings: 32, segs: 38, offset: 0.0030, zoneFn: (rt) => rt > 0.90 ? Z2 : Z1 });
  });

  makeG('Garment_LaceFishnets', (m) => {
    for (const s of [-1, 1]) addLegLoft(m, s, { yMin: 0.075, yMax: 0.78, rings: 32, segs: 38, offset: 0.0032, zoneFn: (rt) => rt > 0.90 ? Z2 : Z1 });
  });

  makeG('Garment_GarterBeltStockings', (m) => {
    addTorsoLoft(m, { yMin: 0.93, yMax: 0.985, rings: 8, segs: 56, offset: 0.0038, zoneFn: () => Z2 });
    for (const s of [-1, 1]) {
      addLegLoft(m, s, { yMin: 0.075, yMax: 0.72, rings: 30, segs: 38, offset: 0.0030, zoneFn: (rt) => rt > 0.90 ? Z2 : Z1 });
      addStrapBand(m, [s * 0.09, 0.93, 0.092], [s * 0.09, 0.72, 0.076], 0.007, 0.003, Z3);
      addStrapBand(m, [s * 0.09, 0.93, -0.088], [s * 0.09, 0.72, -0.078], 0.007, 0.003, Z3);
    }
  });

  makeG('Garment_PlatformStilettoHeels', (m) => {
    for (const s of [-1, 1]) {
      addFoot(m, s, { offset: 0.0055, heelHeight: 0.068, isShoe: true, zoneFn: (rt) => rt < 0.25 ? Z3 : Z1 });
      addLegLoft(m, s, { yMin: 0.07, yMax: 0.14, rings: 8, segs: 28, offset: 0.0055, zoneFn: () => Z3 });
    }
  });

  return gs;
}

// ---------------------------------------------------------------------------
// 5. Real GPU Morph Target Generators (18 Body + 29 Face = 47 Morph Targets!)
// ---------------------------------------------------------------------------
const BODY_MORPH_NAMES = [
  'bustSize', 'bustFullness', 'bustSpacing', 'bustLift',
  'nippleProjection', 'areolaPuffiness',
  'waistTaper', 'stomachTone',
  'hipCurve', 'gluteProjection', 'gluteLift',
  'thighFullness', 'calfTone',
  'shoulderWidth', 'armSlenderness', 'neckLength',
  'pelvicContour', 'bodyHeight'
];

const FACE_MORPH_NAMES = [
  'eyeSize', 'eyeAlmondTilt', 'eyeSpacing', 'irisScale', 'pupilSize',
  'browArch', 'browHeight',
  'noseBridge', 'noseTip', 'noseWidth',
  'lipFullness', 'cupidsBow', 'cornerSmile',
  'cheekFullness', 'jawTaper', 'chinSoftness', 'faceWidth', 'eyelashLength',
  'blinkLeft', 'blinkRight', 'happy', 'surprised', 'angry', 'sad',
  'aa', 'ih', 'ou', 'ee', 'oh'
];

function computeBodyMorphDeltas(mesh) {
  const count = mesh.pos.length / 3;
  const targets = [];

  for (const name of BODY_MORPH_NAMES) {
    const dp = new Float32Array(count * 3);
    const dn = new Float32Array(count * 3);

    for (let i = 0; i < count; i++) {
      const x = mesh.pos[i * 3], y = mesh.pos[i * 3 + 1], z = mesh.pos[i * 3 + 2];
      const nx = mesh.norm[i * 3], ny = mesh.norm[i * 3 + 1], nz = mesh.norm[i * 3 + 2];
      let dx = 0, dy = 0, dz = 0;
      const sx = x >= 0 ? 1 : -1;

      const fGate = smoothstep(-0.01, 0.06, z);
      const bGate = smoothstep(0.01, -0.06, z);
      const bustW = (gauss2(x, y, 0.072, 1.242, 0.072, 0.074) + gauss2(x, y, -0.072, 1.242, 0.072, 0.074)) * fGate;
      const apexW = (gauss2(x, y, 0.072, 1.240, 0.018, 0.018) + gauss2(x, y, -0.072, 1.240, 0.018, 0.018)) * fGate;
      const areolaW = (gauss2(x, y, 0.072, 1.240, 0.032, 0.032) + gauss2(x, y, -0.072, 1.240, 0.032, 0.032)) * fGate;
      const gluteW = (gauss2(x, y, 0.072, 0.86, 0.082, 0.082) + gauss2(x, y, -0.072, 0.86, 0.082, 0.082)) * bGate;

      if (name === 'bustSize') {
        dz = bustW * 0.068;
        dx = sx * bustW * 0.022;
        dy = -bustW * 0.016; // Gravity teardrop curve
      } else if (name === 'bustFullness') {
        const upper = smoothstep(1.22, 1.30, y);
        dz = bustW * (0.012 + upper * 0.026);
        dy = bustW * upper * 0.010;
      } else if (name === 'bustSpacing') {
        dx = sx * bustW * 0.022;
      } else if (name === 'bustLift') {
        dy = bustW * 0.028;
        dz = bustW * 0.006;
      } else if (name === 'nippleProjection') {
        dz = apexW * 0.0085;
      } else if (name === 'areolaPuffiness') {
        dz = areolaW * 0.0045;
      } else if (name === 'waistTaper') {
        const w = gauss(y, 1.03, 0.095) * smoothstep(0.24, 0.12, Math.abs(x));
        dx = -x * w * 0.24;
        dz = -z * w * 0.16;
      } else if (name === 'stomachTone') {
        const w = gauss2(x, y, 0, 0.99, 0.095, 0.075) * fGate;
        dz = -w * 0.018;
      } else if (name === 'hipCurve') {
        const w = gauss(y, 0.895, 0.095);
        dx = x * w * 0.26;
        dz = z * w * 0.10;
      } else if (name === 'gluteProjection') {
        dz = -gluteW * 0.065;
        dx = sx * gluteW * 0.012;
      } else if (name === 'gluteLift') {
        dy = gluteW * 0.032;
      } else if (name === 'thighFullness') {
        const w = gauss(y, 0.66, 0.145) * smoothstep(0.03, 0.07, Math.abs(x));
        const cx = sx * 0.092;
        dx = (x - cx) * w * 0.28;
        dz = z * w * 0.26;
      } else if (name === 'calfTone') {
        const w = gauss(y, 0.305, 0.085);
        const cx = sx * 0.088;
        dx = (x - cx) * w * 0.22;
        dz = z * w * 0.26;
      } else if (name === 'shoulderWidth') {
        const w = gauss(y, 1.34, 0.085) * smoothstep(0.05, 0.15, Math.abs(x));
        dx = sx * w * 0.042;
      } else if (name === 'armSlenderness') {
        const w = smoothstep(0.15, 0.26, Math.abs(x));
        dx = -nx * w * 0.008;
        dz = -nz * w * 0.008;
      } else if (name === 'neckLength') {
        const w = smoothstep(1.36, 1.44, y);
        dy = w * 0.028;
      } else if (name === 'pelvicContour') {
        const w = gauss2(x, y, 0, 0.835, 0.045, 0.042) * fGate;
        const center = gauss(x, 0, 0.012);
        dz = -w * center * 0.0038;
      } else if (name === 'bodyHeight') {
        dy = y * 0.12;
      }

      dp[i * 3] = assertFinite(dx, `${mesh.name}.${name}.dx`);
      dp[i * 3 + 1] = assertFinite(dy, `${mesh.name}.${name}.dy`);
      dp[i * 3 + 2] = assertFinite(dz, `${mesh.name}.${name}.dz`);

      // Subtle smooth normal perturbation proportional to radial push
      const dMag = Math.hypot(dx, dy, dz);
      if (dMag > 1e-6) {
        dn[i * 3] = (dx / dMag) * 0.04;
        dn[i * 3 + 1] = (dy / dMag) * 0.04;
        dn[i * 3 + 2] = (dz / dMag) * 0.04;
      }
      void ny;
    }
    targets.push({ name, dp, dn });
  }
  return targets;
}

function computeFaceMorphDeltas(mesh) {
  const count = mesh.pos.length / 3;
  const targets = [];

  for (const name of FACE_MORPH_NAMES) {
    const dp = new Float32Array(count * 3);
    const dn = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const x = mesh.pos[i * 3], y = mesh.pos[i * 3 + 1], z = mesh.pos[i * 3 + 2];
      const sx = x >= 0 ? 1 : -1;
      const fg = smoothstep(0.01, 0.075, z);
      const eyeL = gauss2(x, y, 0.032, 1.546, 0.022, 0.018) * fg;
      const eyeR = gauss2(x, y, -0.032, 1.546, 0.022, 0.018) * fg;
      const eyeW = eyeL + eyeR;
      const browW = (gauss2(x, y, 0.032, 1.574, 0.025, 0.014) + gauss2(x, y, -0.032, 1.574, 0.025, 0.014)) * fg;
      const lipW = gauss2(x, y, 0, 1.486, 0.024, 0.016) * fg;
      let dx = 0, dy = 0, dz = 0;

      if (name === 'eyeSize') { dy = (y - 1.546) * eyeW * 0.38; dx = (x - sx * 0.032) * eyeW * 0.25; }
      else if (name === 'eyeAlmondTilt') { dy = (Math.abs(x) - 0.032) * eyeW * 0.36; }
      else if (name === 'eyeSpacing') { dx = sx * eyeW * 0.008; }
      else if (name === 'irisScale' && mesh.name === 'Mesh_Eyes_Iris') { dx = (x - sx * 0.032) * 0.25; dy = (y - 1.545) * 0.25; }
      else if (name === 'pupilSize' && mesh.name === 'Mesh_Eyes_Iris') { dz = fg * 0.002; }
      else if (name === 'browArch') { dy = browW * gauss(Math.abs(x), 0.036, 0.014) * 0.012; }
      else if (name === 'browHeight') { dy = browW * 0.012; }
      else if (name === 'noseBridge') { dz = gauss2(x, y, 0, 1.535, 0.012, 0.022) * fg * 0.009; }
      else if (name === 'noseTip') { dz = gauss2(x, y, 0, 1.514, 0.012, 0.012) * fg * 0.010; }
      else if (name === 'noseWidth') { dx = sx * gauss2(x, y, sx * 0.011, 1.512, 0.008, 0.009) * fg * 0.006; }
      else if (name === 'lipFullness') { dz = lipW * 0.008; dy = (y - 1.486) * lipW * 0.35; }
      else if (name === 'cupidsBow') { dy = gauss2(x, y, 0, 1.492, 0.009, 0.008) * fg * 0.004; }
      else if (name === 'cornerSmile') { dy = gauss2(Math.abs(x), y, 0.020, 1.486, 0.010, 0.009) * fg * 0.008; }
      else if (name === 'cheekFullness') {
        const w = (gauss2(x, y, 0.044, 1.516, 0.028, 0.022) + gauss2(x, y, -0.044, 1.516, 0.028, 0.022)) * fg;
        dx = sx * w * 0.011; dz = w * 0.006;
      } else if (name === 'jawTaper') {
        const w = gauss(y, 1.472, 0.032) * smoothstep(0.015, 0.05, Math.abs(x));
        dx = -x * w * 0.24;
      } else if (name === 'chinSoftness') {
        const w = gauss2(x, y, 0, 1.450, 0.022, 0.018) * fg;
        dy = w * 0.008; dz = -w * 0.005;
      } else if (name === 'faceWidth') {
        dx = x * gauss(y, 1.53, 0.075) * 0.14;
      } else if (name === 'eyelashLength' && mesh.name === 'Mesh_Eyelashes') {
        dz = 0.004; dy = 0.003;
      } else if (name === 'blinkLeft') { dy = -(y - 1.540) * eyeL * 0.85; }
      else if (name === 'blinkRight') { dy = -(y - 1.540) * eyeR * 0.85; }
      else if (name === 'happy') {
        dy = gauss2(Math.abs(x), y, 0.020, 1.486, 0.014, 0.012) * fg * 0.010;
        if (y > 1.535 && y < 1.552) dy += eyeW * 0.003;
      } else if (name === 'surprised') { dy = browW * 0.011 - gauss2(x, y, 0, 1.478, 0.018, 0.012) * fg * 0.012; }
      else if (name === 'angry') { dy = -browW * gauss(Math.abs(x), 0.018, 0.016) * 0.011; }
      else if (name === 'sad') { dy = browW * gauss(Math.abs(x), 0.018, 0.016) * 0.008 - gauss2(Math.abs(x), y, 0.020, 1.486, 0.012, 0.010) * fg * 0.007; }
      else if (name === 'aa') { dy = -gauss2(x, y, 0, 1.477, 0.020, 0.014) * fg * 0.018; }
      else if (name === 'ih') { dx = sx * gauss2(Math.abs(x), y, 0.020, 1.486, 0.012, 0.010) * fg * 0.007; }
      else if (name === 'ou') { dx = -x * lipW * 0.35; dz = lipW * 0.006; }
      else if (name === 'ee') { dx = sx * gauss2(Math.abs(x), y, 0.020, 1.486, 0.012, 0.010) * fg * 0.009; }
      else if (name === 'oh') { dy = -gauss2(x, y, 0, 1.476, 0.016, 0.013) * fg * 0.014; dz = lipW * 0.005; }

      dp[i * 3] = assertFinite(dx, `${mesh.name}.${name}.dx`);
      dp[i * 3 + 1] = assertFinite(dy, `${mesh.name}.${name}.dy`);
      dp[i * 3 + 2] = assertFinite(dz, `${mesh.name}.${name}.dz`);
    }
    targets.push({ name, dp, dn });
  }
  return targets;
}

// ---------------------------------------------------------------------------
// Direct GLB 2.0 Binary Serializer
// ---------------------------------------------------------------------------
function buildGLB(allMeshes) {
  const binChunks = [];
  let binOffset = 0;

  const bufferViews = [];
  const accessors = [];

  const pad4 = (n) => (4 - (n % 4)) % 4;
  const pushBytes = (typedArr, target) => {
    const raw = Buffer.from(typedArr.buffer, typedArr.byteOffset, typedArr.byteLength);
    const pad = pad4(raw.length);
    const bvIdx = bufferViews.length;
    bufferViews.push({
      buffer: 0,
      byteOffset: binOffset,
      byteLength: raw.length,
      ...(target ? { target } : {})
    });
    binChunks.push(raw);
    if (pad) binChunks.push(Buffer.alloc(pad));
    binOffset += raw.length + pad;
    return bvIdx;
  };

  const addAccessor = (typedArr, type, componentType, target, calcMinMax = false) => {
    const comps = type === 'SCALAR' ? 1 : type === 'VEC2' ? 2 : type === 'VEC3' ? 3 : type === 'VEC4' ? 4 : 16;
    const count = typedArr.length / comps;
    const bvIdx = pushBytes(typedArr, target);
    const acc = { bufferView: bvIdx, componentType, count, type };
    if (calcMinMax) {
      const min = new Array(comps).fill(Infinity);
      const max = new Array(comps).fill(-Infinity);
      for (let i = 0; i < count; i++) {
        for (let k = 0; k < comps; k++) {
          const val = typedArr[i * comps + k];
          if (val < min[k]) min[k] = val;
          if (val > max[k]) max[k] = val;
        }
      }
      acc.min = min;
      acc.max = max;
    }
    const idx = accessors.length;
    accessors.push(acc);
    return idx;
  };

  // Inverse Bind Matrices (72 bones, translation-only rest pose)
  const ibmArr = new Float32Array(SKEL.bones.length * 16);
  for (let i = 0; i < SKEL.bones.length; i++) {
    const [wx, wy, wz] = SKEL.bones[i].world;
    const o = i * 16;
    ibmArr[o] = 1; ibmArr[o + 5] = 1; ibmArr[o + 10] = 1; ibmArr[o + 15] = 1;
    ibmArr[o + 12] = -wx; ibmArr[o + 13] = -wy; ibmArr[o + 14] = -wz;
  }
  const ibmAccessor = addAccessor(ibmArr, 'MAT4', 5126, 0, false);

  // Build unique material list
  const matNames = [...new Set(allMeshes.map((m) => m.materialName))];
  const matIdx = Object.fromEntries(matNames.map((n, i) => [n, i]));
  const materials = matNames.map((n) => ({
    name: n,
    pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.5 },
    doubleSided: n.startsWith('Mat_Garment_') || n === 'Mat_Hair' || n === 'Mat_Eyelash' || n === 'Mat_Eyebrow'
  }));

  // Scene nodes: 0..71 are bones, 72.. are skinned mesh nodes
  const nodes = SKEL.bones.map((b) => ({
    name: b.name,
    translation: b.local,
    children: SKEL.bones.filter((c) => c.parent === b.idx).map((c) => c.idx)
  }));
  nodes.forEach((n) => { if (!n.children.length) delete n.children; });

  const gltfMeshes = [];
  const meshNodeIndices = [];
  let totalTris = 0;

  for (const m of allMeshes) {
    const posArr = new Float32Array(m.pos);
    const normArr = new Float32Array(m.norm);
    const uvArr = new Float32Array(m.uv);
    const colArr = new Float32Array(m.col);
    const jntArr = new Uint16Array(m.joints);
    const wgtArr = new Float32Array(m.weights);
    const idxArr = posArr.length / 3 > 65535 ? new Uint32Array(m.indices) : new Uint16Array(m.indices);
    totalTris += m.indices.length / 3;

    const attributes = {
      POSITION: addAccessor(posArr, 'VEC3', 5126, 34962, true),
      NORMAL: addAccessor(normArr, 'VEC3', 5126, 34962, false),
      TEXCOORD_0: addAccessor(uvArr, 'VEC2', 5126, 34962, false),
      COLOR_0: addAccessor(colArr, 'VEC3', 5126, 34962, false),
      JOINTS_0: addAccessor(jntArr, 'VEC4', 5123, 34962, false),
      WEIGHTS_0: addAccessor(wgtArr, 'VEC4', 5126, 34962, false)
    };
    const indicesAcc = addAccessor(idxArr, 'SCALAR', idxArr instanceof Uint32Array ? 5125 : 5123, 34963, false);

    // Bake real GPU morph targets!
    let targets = undefined;
    let extras = undefined;
    if (m.targetNames && m.targetNames.length) {
      const targetList = m.targetNames === BODY_MORPH_NAMES
        ? computeBodyMorphDeltas(m)
        : computeFaceMorphDeltas(m);
      targets = targetList.map((t) => ({
        POSITION: addAccessor(t.dp, 'VEC3', 5126, 34962, true),
        NORMAL: addAccessor(t.dn, 'VEC3', 5126, 34962, false)
      }));
      extras = { targetNames: targetList.map((t) => t.name) };
    }

    const meshIdx = gltfMeshes.length;
    const prim = { attributes, indices: indicesAcc, material: matIdx[m.materialName] };
    if (targets) prim.targets = targets;
    gltfMeshes.push({
      name: m.name,
      primitives: [prim],
      ...(extras ? { extras } : {})
    });

    const nodeIdx = nodes.length;
    nodes.push({ name: m.name, mesh: meshIdx, skin: 0 });
    meshNodeIndices.push(nodeIdx);
  }

  const gltf = {
    asset: { version: '2.0', generator: 'Avatar Studio Pro Modular Rig Compiler' },
    scene: 0,
    scenes: [{ name: 'StudioBaseScene', nodes: [0, ...meshNodeIndices] }],
    nodes,
    skins: [{
      name: 'Studio72BoneSkeleton',
      inverseBindMatrices: ibmAccessor,
      joints: SKEL.bones.map((b) => b.idx),
      skeleton: 0
    }],
    materials,
    meshes: gltfMeshes,
    bufferViews,
    accessors,
    buffers: [{ byteLength: binOffset }]
  };

  const jsonRaw = Buffer.from(JSON.stringify(gltf), 'utf8');
  const jsonPad = pad4(jsonRaw.length);
  const jsonChunk = jsonPad ? Buffer.concat([jsonRaw, Buffer.alloc(jsonPad, 0x20)]) : jsonRaw;
  const binChunk = Buffer.concat(binChunks);
  const totalLen = 12 + 8 + jsonChunk.length + 8 + binChunk.length;

  const header = Buffer.allocUnsafe(12);
  header.writeUInt32LE(0x46546c67, 0); // 'glTF'
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(totalLen, 8);

  const jsonHdr = Buffer.allocUnsafe(8);
  jsonHdr.writeUInt32LE(jsonChunk.length, 0);
  jsonHdr.writeUInt32LE(0x4e4f534a, 4); // 'JSON'

  const binHdr = Buffer.allocUnsafe(8);
  binHdr.writeUInt32LE(binChunk.length, 0);
  binHdr.writeUInt32LE(0x004e4942, 4); // 'BIN\0'

  const out = Buffer.concat([header, jsonHdr, jsonChunk, binHdr, binChunk]);
  fs.writeFileSync(OUT_FILE, out);
  return { bytes: out.length, totalTris, meshCount: allMeshes.length };
}

// ---------------------------------------------------------------------------
// Main Execution
// ---------------------------------------------------------------------------
const t0 = Date.now();
console.log('Compiling modular 72-bone studio_base_character.glb...');
const bodyMesh = buildBodyNude();
const headMeshes = buildHeadAndEyes();
const hairMeshes = buildHairStyles();
const garmentMeshes = buildGarments();
const allMeshes = [bodyMesh, ...headMeshes, ...hairMeshes, ...garmentMeshes];
const stats = buildGLB(allMeshes);

console.log(`  ✓ Bones:              ${SKEL.bones.length}`);
console.log(`  ✓ Mesh_Body_Nude:     ${(bodyMesh.indices.length / 3).toLocaleString()} tris (${BODY_MORPH_NAMES.length} body/anatomy morphs)`);
console.log(`  ✓ Mesh_Head_Face:     ${(headMeshes[0].indices.length / 3).toLocaleString()} tris (${FACE_MORPH_NAMES.length} face/expr morphs)`);
console.log(`  ✓ Modular Hairstyles: ${hairMeshes.length}`);
console.log(`  ✓ Rigged Garments:    ${garmentMeshes.length} (each with ${BODY_MORPH_NAMES.length} synced morphs!)`);
console.log(`  ✓ Total Meshes:       ${stats.meshCount} (${stats.totalTris.toLocaleString()} tris total)`);
console.log(`  ✓ Output GLB:         ${OUT_FILE} (${(stats.bytes / 1024 / 1024).toFixed(2)} MB) in ${((Date.now() - t0) / 1000).toFixed(2)}s.`);
