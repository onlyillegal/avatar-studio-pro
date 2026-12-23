import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm';
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import JSZip from 'jszip';

export const BUNDLED_CHARACTERS = [
  { id: 'AvatarSample_A', label: 'Sample A (VRoid)', path: './models/AvatarSample_A.vrm' },
  { id: 'AvatarSample_B', label: 'Sample B (VRoid)', path: './models/AvatarSample_B.vrm' },
  { id: 'AvatarSample_C', label: 'Sample C (VRoid)', path: './models/AvatarSample_C.vrm' },
  { id: 'VRM1_Twist_Sample', label: 'VRM 1.0 Twist Rig', path: './models/VRM1_Twist_Sample.vrm' },
  { id: 'AliciaSolid', label: 'Alicia Solid', path: './models/AliciaSolid.vrm' }
];

// 16 Face Sculpt & Landmark Controls
export const FACE_SCULPT_DEFS = [
  { key: 'eyeSize', label: 'Eye Size', min: 0.5, max: 1.5, step: 0.05, default: 1.0 },
  { key: 'eyeTilt', label: 'Eye Tilt', min: -1.0, max: 1.0, step: 0.05, default: 0.0 },
  { key: 'browArch', label: 'Brow Arch', min: -1.0, max: 1.0, step: 0.05, default: 0.0 },
  { key: 'noseBridge', label: 'Nose Bridge', min: -1.0, max: 1.0, step: 0.05, default: 0.0 },
  { key: 'noseTip', label: 'Nose Tip', min: -1.0, max: 1.0, step: 0.05, default: 0.0 },
  { key: 'lipFullness', label: 'Lip Fullness', min: 0.5, max: 1.6, step: 0.05, default: 1.0 },
  { key: 'cheekFullness', label: 'Cheek Fullness', min: 0.5, max: 1.5, step: 0.05, default: 1.0 },
  { key: 'jawTaper', label: 'Jaw Taper', min: 0.6, max: 1.4, step: 0.05, default: 1.0 },
  { key: 'chinSoftness', label: 'Chin Softness', min: -1.0, max: 1.0, step: 0.05, default: 0.0 },
  { key: 'faceWidth', label: 'Face Width', min: 0.8, max: 1.2, step: 0.02, default: 1.0 },
  { key: 'happy', label: 'Smile (Happy)', min: 0, max: 1, step: 0.05, default: 0.0 },
  { key: 'relaxed', label: 'Soft Relaxed', min: 0, max: 1, step: 0.05, default: 0.0 },
  { key: 'surprised', label: 'Surprised', min: 0, max: 1, step: 0.05, default: 0.0 },
  { key: 'angry', label: 'Fierce Brow', min: 0, max: 1, step: 0.05, default: 0.0 },
  { key: 'blinkLeft', label: 'Wink Left', min: 0, max: 1, step: 0.05, default: 0.0 },
  { key: 'blinkRight', label: 'Wink Right', min: 0, max: 1, step: 0.05, default: 0.0 }
];

export const FACE_EXPRESSION_KEYS = [
  'happy', 'angry', 'sad', 'relaxed', 'surprised',
  'blinkLeft', 'blinkRight', 'aa', 'ih', 'ou', 'ee', 'oh'
];

// True Vertex-Level Body Sculpt Controls
export const BODY_SCULPT_DEFS = [
  { key: 'bustSize', label: 'Bust Size', min: 0.0, max: 2.0, step: 0.05, default: 1.0 },
  { key: 'bustFullness', label: 'Bust Fullness', min: 0.0, max: 1.5, step: 0.05, default: 0.75 },
  { key: 'bustSpacing', label: 'Bust Spacing', min: -1.0, max: 1.0, step: 0.05, default: 0.0 },
  { key: 'waistTaper', label: 'Waist Taper', min: 0.5, max: 1.5, step: 0.05, default: 1.0 },
  { key: 'hipCurve', label: 'Hip Curve', min: 0.6, max: 1.6, step: 0.05, default: 1.0 },
  { key: 'gluteProjection', label: 'Glute Projection', min: 0.5, max: 1.8, step: 0.05, default: 1.0 },
  { key: 'gluteLift', label: 'Glute Lift', min: -1.0, max: 1.0, step: 0.05, default: 0.0 },
  { key: 'thighFullness', label: 'Thigh Fullness', min: 0.6, max: 1.5, step: 0.05, default: 1.0 },
  { key: 'shoulderWidth', label: 'Shoulder Width', min: 0.7, max: 1.3, step: 0.02, default: 1.0 },
  { key: 'height', label: 'Height', min: 0.85, max: 1.15, step: 0.01, default: 1.0 },
  { key: 'headRatio', label: 'Head Ratio', min: 0.8, max: 1.2, step: 0.02, default: 1.0 }
];

const PACKS_DIR = 'AvatarStudioPacks';

function gaussian2(dx, dy, dz, sx, sy, sz) {
  return Math.exp(-((dx / sx) ** 2 + (dy / sy) ** 2 + (dz / sz) ** 2));
}

function pointToSegmentDistSq(px, py, pz, ax, ay, az, bx, by, bz) {
  const abx = bx - ax, aby = by - ay, abz = bz - az;
  const apx = px - ax, apy = py - ay, apz = pz - az;
  const lenSq = abx * abx + aby * aby + abz * abz;
  const t = lenSq > 1e-6 ? THREE.MathUtils.clamp((apx * abx + apy * aby + apz * abz) / lenSq, 0, 1) : 0;
  const cx = ax + abx * t, cy = ay + aby * t, cz = az + abz * t;
  return {
    t,
    cx, cy, cz,
    distSq: (px - cx) ** 2 + (py - cy) ** 2 + (pz - cz) ** 2
  };
}

export class CharacterRig {
  constructor(materials) {
    this.materials = materials;
    this.root = new THREE.Group();
    this.root.name = 'AvatarStudioRoot';
    this.vrm = null;
    this.activeModelId = null;

    this.faceState = {};
    FACE_SCULPT_DEFS.forEach((d) => { this.faceState[d.key] = d.default; });
    FACE_EXPRESSION_KEYS.forEach((k) => { if (!(k in this.faceState)) this.faceState[k] = 0.0; });

    this.bodyState = {
      anatomicalMode: 'natural', // 'off' | 'natural' | 'detailed'
      nippleSize: 0.45
    };
    BODY_SCULPT_DEFS.forEach((d) => { this.bodyState[d.key] = d.default; });

    this.morphEntries = []; // { mesh, basePositions, masks, isFace, isBody }
    this.morphListeners = new Set();
    this.jiggleOffset = { bx: 0, by: 0, bz: 0, gx: 0, gy: 0 };
    this._needsMeshMorph = false;
    this._baseFootOffset = 0;

    this.localPacks = [];
    this.thumbnails = new Map();
    this.gltfLoader = new GLTFLoader();
    this.gltfLoader.register((parser) => new VRMLoaderPlugin(parser));
    this.initPackDirectory();
  }

  registerMorphListener(fn) {
    this.morphListeners.add(fn);
    return () => this.morphListeners.delete(fn);
  }

  async initPackDirectory() {
    if (!Capacitor.isNativePlatform()) return;
    try {
      await Filesystem.mkdir({ path: PACKS_DIR, directory: Directory.Data, recursive: true });
      await this.refreshLocalPackIndex();
    } catch {
      // Non-native fallback
    }
  }

  async refreshLocalPackIndex() {
    if (!Capacitor.isNativePlatform()) return this.localPacks;
    try {
      const res = await Filesystem.readdir({ path: PACKS_DIR, directory: Directory.Data });
      this.localPacks = res.files
        .filter((f) => /\.(vrm|glb|gltf|hdr)$/i.test(f.name))
        .map((f) => ({ id: f.name, name: f.name, uri: f.uri }));
    } catch {
      this.localPacks = [];
    }
    return this.localPacks;
  }

  async importExternalPackFile(file) {
    const lower = file.name.toLowerCase();
    if (lower.endsWith('.zip')) {
      const zip = await JSZip.loadAsync(file);
      const imported = [];
      for (const [entryName, entry] of Object.entries(zip.files)) {
        if (entry.dir || !/\.(vrm|glb|gltf|hdr)$/i.test(entryName)) continue;
        const cleanName = entryName.split('/').pop();
        const blob = await entry.async('blob');
        if (Capacitor.isNativePlatform()) {
          await Filesystem.writeFile({
            path: `${PACKS_DIR}/${cleanName}`,
            data: await this.blobToBase64(blob),
            directory: Directory.Data
          });
        }
        imported.push({ name: cleanName, blob });
      }
      await this.refreshLocalPackIndex();
      return { type: 'ZIP', count: imported.length, first: imported[0] || null, items: imported };
    }
    if (Capacitor.isNativePlatform()) {
      await Filesystem.writeFile({
        path: `${PACKS_DIR}/${file.name}`,
        data: await this.blobToBase64(file),
        directory: Directory.Data
      });
      await this.refreshLocalPackIndex();
    }
    return { type: lower.split('.').pop().toUpperCase(), name: file.name, blob: file };
  }

  async loadLocalPack(pack) {
    if (!pack?.name) return;
    if (Capacitor.isNativePlatform()) {
      const res = await Filesystem.readFile({ path: `${PACKS_DIR}/${pack.name}`, directory: Directory.Data });
      const binStr = atob(res.data);
      const bytes = new Uint8Array(binStr.length);
      for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);
      const blob = new Blob([bytes]);
      const url = URL.createObjectURL(blob);
      try {
        return await this.loadVRMFromURL(url, pack.name);
      } finally {
        URL.revokeObjectURL(url);
      }
    }
    if (pack.uri) return this.loadVRMFromURL(pack.uri, pack.name);
  }

  captureThumbnail(renderer, modelId = this.activeModelId) {
    if (!renderer?.domElement || !modelId) return null;
    try {
      const src = renderer.domElement;
      const thumb = document.createElement('canvas');
      thumb.width = 96;
      thumb.height = 128;
      const ctx = thumb.getContext('2d');
      const sw = Math.min(src.width, src.height * 0.75);
      const sx = (src.width - sw) * 0.5;
      ctx.drawImage(src, sx, 0, sw, src.height * 0.78, 0, 0, 96, 128);
      const url = thumb.toDataURL('image/jpeg', 0.72);
      this.thumbnails.set(modelId, url);
      return url;
    } catch {
      return null;
    }
  }

  blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(String(reader.result).split(',')[1] || '');
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }

  async loadVRMFromURL(url, label = 'Character') {
    const gltf = await this.gltfLoader.loadAsync(url);
    const vrm = gltf.userData.vrm;
    if (!vrm) throw new Error('Selected file does not contain a valid VRM humanoid rig.');

    if (this.vrm) {
      this.root.remove(this.vrm.scene);
      VRMUtils.deepDispose(this.vrm.scene);
      this.vrm = null;
      this.morphEntries = [];
    }

    VRMUtils.removeUnnecessaryVertices(gltf.scene);
    VRMUtils.combineSkeletons(gltf.scene);
    VRMUtils.rotateVRM0(vrm);

    this.vrm = vrm;
    this.activeModelId = label;
    this.root.add(vrm.scene);
    vrm.scene.updateMatrixWorld(true);

    // Measure ground offset so feet rest cleanly on y = 0
    const bbox = new THREE.Box3().setFromObject(vrm.scene);
    this._baseFootOffset = isFinite(bbox.min.y) ? -bbox.min.y : 0;
    vrm.scene.position.y = this._baseFootOffset;
    vrm.scene.updateMatrixWorld(true);

    this.materials.upgradeModelMaterials(vrm.scene);
    this._buildMorphMasks(vrm);
    this.applyFaceState();
    this.applyBodyState();

    // Sync anatomical detail level into materials
    this.setAnatomicalMode(this.bodyState.anatomicalMode);
    this._notifyMorphListeners(true);
    return vrm;
  }

  async loadVRMFromFile(file) {
    const url = URL.createObjectURL(file);
    try {
      return await this.loadVRMFromURL(url, file.name);
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  getBone(name) {
    return this.vrm?.humanoid?.getNormalizedBoneNode(name) || null;
  }

  _getBoneWorldPos(name, fallback) {
    const node = this.getBone(name);
    if (!node) return fallback.clone();
    const out = new THREE.Vector3();
    node.getWorldPosition(out);
    return out;
  }

  _buildMorphMasks(vrm) {
    this.morphEntries = [];
    vrm.scene.updateMatrixWorld(true);

    // Collect world-space normalized humanoid bone landmarks
    const wp = {
      hips: this._getBoneWorldPos('hips', new THREE.Vector3(0, 0.90, 0)),
      spine: this._getBoneWorldPos('spine', new THREE.Vector3(0, 1.04, 0)),
      chest: this._getBoneWorldPos('chest', new THREE.Vector3(0, 1.18, 0)),
      upperChest: this._getBoneWorldPos('upperChest', new THREE.Vector3(0, 1.28, 0)),
      neck: this._getBoneWorldPos('neck', new THREE.Vector3(0, 1.40, 0)),
      head: this._getBoneWorldPos('head', new THREE.Vector3(0, 1.48, 0)),
      lShoulder: this._getBoneWorldPos('leftShoulder', new THREE.Vector3(0.11, 1.34, 0)),
      rShoulder: this._getBoneWorldPos('rightShoulder', new THREE.Vector3(-0.11, 1.34, 0)),
      lUpperLeg: this._getBoneWorldPos('leftUpperLeg', new THREE.Vector3(0.085, 0.86, 0)),
      rUpperLeg: this._getBoneWorldPos('rightUpperLeg', new THREE.Vector3(-0.085, 0.86, 0)),
      lLowerLeg: this._getBoneWorldPos('leftLowerLeg', new THREE.Vector3(0.085, 0.45, 0)),
      rLowerLeg: this._getBoneWorldPos('rightLowerLeg', new THREE.Vector3(-0.085, 0.45, 0))
    };

    const torsoCenterY = wp.upperChest.y * 0.65 + wp.chest.y * 0.35;
    const torsoH = Math.max(0.28, wp.neck.y - wp.hips.y);
    const bustY = torsoCenterY - torsoH * 0.08;
    const bustX = Math.max(0.068, Math.abs(wp.lShoulder.x - wp.rShoulder.x) * 0.33);
    const waistY = wp.spine.y * 0.55 + (wp.hips.y + wp.chest.y) * 0.225;
    const gluteY = wp.hips.y - torsoH * 0.09;

    // Pass bust landmarks to material shader for subtle anatomical shading
    this.materials?.setBustLandmarks?.(bustX, bustY, wp.upperChest.z + 0.085);
    this.landmarks = { ...wp, bustX, bustY, waistY, gluteY, torsoH };

    const seenGeos = new Set();

    vrm.scene.traverse((obj) => {
      if (!obj.isSkinnedMesh || !obj.geometry?.attributes?.position) return;
      const lowerName = (obj.name || '').toLowerCase();
      const matNames = (Array.isArray(obj.material) ? obj.material : [obj.material])
        .map((m) => (m?.name || '').toLowerCase())
        .join(' ');
      if (/(hair|lash|brow|eyewhite|eyeiris|eyehighlight|eyeextra|teeth|tongue|shoes|footwear)/.test(matNames || lowerName)) return;
      if (!matNames && /(hair|lash|brow|eye|teeth|tongue)/.test(lowerName)) return;

      // Clone geometry if shared so morphs never double-apply
      if (seenGeos.has(obj.geometry)) {
        obj.geometry = obj.geometry.clone();
      }
      seenGeos.add(obj.geometry);

      const posAttr = obj.geometry.attributes.position;
      const basePositions = new Float32Array(posAttr.array);
      const count = posAttr.count;
      const isFaceMesh = /(face_00_skin|face)/.test(matNames) || (/(face|head)/.test(lowerName) && !/(body|skin)/.test(lowerName));
      const isBodySkin = /(body_00_skin|_skin|skin)/.test(matNames) && !isFaceMesh && !/(cloth|tops|bottoms|shoes|dress)/.test(matNames);
      const isBodyMesh = !isFaceMesh;

      // Transform landmarks into this mesh's exact local bind coordinate space
      const toLocal = (v) => obj.worldToLocal(v.clone());
      const lHips = toLocal(wp.hips);
      const lSpine = toLocal(wp.spine);
      const lChest = toLocal(wp.chest);
      const lUpperChest = toLocal(wp.upperChest);
      const lHead = toLocal(wp.head);
      const lBustCenterL = toLocal(new THREE.Vector3(bustX, bustY, wp.upperChest.z + 0.072));
      const lBustCenterR = toLocal(new THREE.Vector3(-bustX, bustY, wp.upperChest.z + 0.072));
      const lGluteCenterL = toLocal(new THREE.Vector3(0.078, gluteY, wp.hips.z - 0.075));
      const lGluteCenterR = toLocal(new THREE.Vector3(-0.078, gluteY, wp.hips.z - 0.075));
      const lWaist = toLocal(new THREE.Vector3(0, waistY, wp.spine.z));
      const lLU = toLocal(wp.lUpperLeg);
      const lRU = toLocal(wp.rUpperLeg);
      const lLL = toLocal(wp.lLowerLeg);
      const lRL = toLocal(wp.rLowerLeg);

      const masks = {};

      if (isBodyMesh) {
        masks.bustL = new Float32Array(count);
        masks.bustR = new Float32Array(count);
        masks.bustApexL = new Float32Array(count);
        masks.bustApexR = new Float32Array(count);
        masks.waist = new Float32Array(count);
        masks.hip = new Float32Array(count);
        masks.gluteL = new Float32Array(count);
        masks.gluteR = new Float32Array(count);
        masks.pelvisDetail = new Float32Array(count);
        masks.thighL = new Float32Array(count);
        masks.thighR = new Float32Array(count);
        masks.shoulder = new Float32Array(count);

        for (let i = 0; i < count; i++) {
          const x = basePositions[i * 3];
          const y = basePositions[i * 3 + 1];
          const z = basePositions[i * 3 + 2];

          // Dual pectoral Gaussian envelopes (strictly anterior vertices)
          const frontGate = THREE.MathUtils.smoothstep(z - (lUpperChest.z - 0.025), -0.02, 0.045);
          if (frontGate > 0.001) {
            const bL = gaussian2(x - lBustCenterL.x, y - lBustCenterL.y, z - lBustCenterL.z, 0.088, 0.095, 0.11) * frontGate;
            const bR = gaussian2(x - lBustCenterR.x, y - lBustCenterR.y, z - lBustCenterR.z, 0.088, 0.095, 0.11) * frontGate;
            masks.bustL[i] = bL;
            masks.bustR[i] = bR;

            // Smooth anatomical apex relief
            masks.bustApexL[i] = gaussian2(x - lBustCenterL.x, y - lBustCenterL.y, z - (lBustCenterL.z + 0.03), 0.022, 0.022, 0.045) * frontGate;
            masks.bustApexR[i] = gaussian2(x - lBustCenterR.x, y - lBustCenterR.y, z - (lBustCenterR.z + 0.03), 0.022, 0.022, 0.045) * frontGate;
          }

          // Cylindrical waist taper around spine midpoint
          const dyW = (y - lWaist.y) / (torsoH * 0.24);
          if (Math.abs(dyW) < 2.2) {
            masks.waist[i] = Math.exp(-(dyW * dyW)) * THREE.MathUtils.smoothstep(0.24 - Math.abs(x), 0.0, 0.08);
          }

          // Pelvis / hip lateral & anterior-posterior curve
          const dyH = (y - lHips.y) / 0.125;
          if (Math.abs(dyH) < 2.4) {
            masks.hip[i] = Math.exp(-(dyH * dyH));
          }

          // Glute dual posterior hemispheres (strictly posterior)
          const backGate = THREE.MathUtils.smoothstep((lHips.z + 0.015) - z, -0.02, 0.055);
          if (backGate > 0.001) {
            masks.gluteL[i] = gaussian2(x - lGluteCenterL.x, y - lGluteCenterL.y, z - lGluteCenterL.z, 0.095, 0.105, 0.11) * backGate;
            masks.gluteR[i] = gaussian2(x - lGluteCenterR.x, y - lGluteCenterR.y, z - lGluteCenterR.z, 0.095, 0.105, 0.11) * backGate;
          }

          // Subtle anterior pelvic contour crease mask
          const pelvFront = THREE.MathUtils.smoothstep(z - (lHips.z - 0.01), -0.01, 0.04);
          if (pelvFront > 0.001 && Math.abs(y - (lHips.y - 0.06)) < 0.09) {
            masks.pelvisDetail[i] = gaussian2(x, y - (lHips.y - 0.065), z - (lHips.z + 0.05), 0.055, 0.05, 0.07) * pelvFront;
          }

          // Thigh circumference envelopes around upper->lower leg segments
          const segL = pointToSegmentDistSq(x, y, z, lLU.x, lLU.y, lLU.z, lLL.x, lLL.y, lLL.z);
          if (segL.distSq < 0.032 && segL.t > 0.02 && segL.t < 0.92) {
            masks.thighL[i] = Math.sin(segL.t * Math.PI) * THREE.MathUtils.smoothstep(0.032 - segL.distSq, 0.0, 0.015);
          }
          const segR = pointToSegmentDistSq(x, y, z, lRU.x, lRU.y, lRU.z, lRL.x, lRL.y, lRL.z);
          if (segR.distSq < 0.032 && segR.t > 0.02 && segR.t < 0.92) {
            masks.thighR[i] = Math.sin(segR.t * Math.PI) * THREE.MathUtils.smoothstep(0.032 - segR.distSq, 0.0, 0.015);
          }

          // Shoulder width lateral mask
          const dyS = (y - lChest.y - 0.12) / 0.11;
          if (Math.abs(dyS) < 2.2) {
            masks.shoulder[i] = Math.exp(-(dyS * dyS)) * THREE.MathUtils.smoothstep(Math.abs(x), 0.04, 0.16);
          }
        }
      }

      // Face landmark sculpting masks (apply on head/face meshes or body meshes containing head vertices)
      const headHeight = lHead.y + 0.06;
      const headZ = lHead.z + 0.085;
      masks.eyeL = new Float32Array(count);
      masks.eyeR = new Float32Array(count);
      masks.brow = new Float32Array(count);
      masks.noseBridge = new Float32Array(count);
      masks.noseTip = new Float32Array(count);
      masks.lip = new Float32Array(count);
      masks.cheek = new Float32Array(count);
      masks.jaw = new Float32Array(count);
      masks.chin = new Float32Array(count);
      masks.faceWidth = new Float32Array(count);
      let hasFaceVerts = false;

      for (let i = 0; i < count; i++) {
        const x = basePositions[i * 3];
        const y = basePositions[i * 3 + 1];
        const z = basePositions[i * 3 + 2];
        if (Math.abs(y - headHeight) > 0.19 || z < lHead.z - 0.05) continue;
        hasFaceVerts = true;
        masks.eyeL[i] = gaussian2(x - 0.036, y - (headHeight + 0.012), z - headZ, 0.025, 0.022, 0.045);
        masks.eyeR[i] = gaussian2(x + 0.036, y - (headHeight + 0.012), z - headZ, 0.025, 0.022, 0.045);
        masks.brow[i] = gaussian2(Math.abs(x) - 0.036, y - (headHeight + 0.038), z - headZ, 0.032, 0.016, 0.045);
        masks.noseBridge[i] = gaussian2(x, y - (headHeight + 0.008), z - (headZ + 0.015), 0.014, 0.028, 0.045);
        masks.noseTip[i] = gaussian2(x, y - (headHeight - 0.018), z - (headZ + 0.025), 0.014, 0.016, 0.045);
        masks.lip[i] = gaussian2(x, y - (headHeight - 0.048), z - (headZ + 0.01), 0.028, 0.016, 0.045);
        masks.cheek[i] = gaussian2(Math.abs(x) - 0.052, y - (headHeight - 0.025), z - (headZ - 0.015), 0.034, 0.028, 0.055);
        masks.jaw[i] = gaussian2(Math.abs(x) - 0.048, y - (headHeight - 0.068), z - (headZ - 0.03), 0.036, 0.035, 0.065);
        masks.chin[i] = gaussian2(x, y - (headHeight - 0.092), z - (headZ - 0.01), 0.028, 0.022, 0.055);
        masks.faceWidth[i] = gaussian2(Math.abs(x) - 0.055, y - (headHeight - 0.01), z - (lHead.z + 0.03), 0.055, 0.085, 0.11);
      }

      this.morphEntries.push({
        mesh: obj,
        basePositions,
        masks,
        isBodyMesh,
        isBodySkin,
        hasFaceVerts,
        lWaist,
        lHips,
        lLU,
        lRU,
        lLL,
        lRL,
        lHead
      });
    });
  }

  setFaceControl(key, val) {
    const def = FACE_SCULPT_DEFS.find((d) => d.key === key);
    const min = def ? def.min : 0;
    const max = def ? def.max : 1;
    this.faceState[key] = THREE.MathUtils.clamp(val, min, max);
    this.applyFaceState();
    this.applyAllVertexMorphs();
  }

  setBodyControl(key, val) {
    if (key === 'anatomicalMode') {
      this.setAnatomicalMode(val);
      return;
    }
    const def = BODY_SCULPT_DEFS.find((d) => d.key === key);
    const min = def ? def.min : 0;
    const max = def ? def.max : 1;
    this.bodyState[key] = THREE.MathUtils.clamp(val, min, max);
    this.applyBodyState();
  }

  setAnatomicalMode(mode) {
    const valid = ['off', 'natural', 'detailed'].includes(mode) ? mode : 'natural';
    this.bodyState.anatomicalMode = valid;
    const strength = valid === 'detailed' ? 1.0 : valid === 'natural' ? 0.5 : 0.0;
    this.materials?.update?.({ anatomicalDetail: strength });
    this.applyAllVertexMorphs();
  }

  setJiggleDisplacement(bx, by, bz, gx = 0, gy = 0) {
    const prev = this.jiggleOffset;
    const delta =
      Math.abs(bx - prev.bx) +
      Math.abs(by - prev.by) +
      Math.abs(bz - prev.bz) +
      Math.abs(gx - prev.gx) +
      Math.abs(gy - prev.gy);
    if (delta < 0.00015) return;
    prev.bx = bx;
    prev.by = by;
    prev.bz = bz;
    prev.gx = gx;
    prev.gy = gy;
    this.applyAllVertexMorphs(false); // Skip normal recompute every sub-frame for mobile smoothness
    this._notifyMorphListeners(false);
  }

  applyFaceState() {
    if (!this.vrm) return;
    const expr = this.vrm.expressionManager;
    if (expr) {
      FACE_EXPRESSION_KEYS.forEach((k) => {
        try {
          expr.setValue(k, THREE.MathUtils.clamp(this.faceState[k] ?? 0, 0, 1));
        } catch {
          // Expression not present on this VRM
        }
      });
      expr.update();
    }
  }

  applyBodyState() {
    if (!this.vrm) return;
    const b = this.bodyState;

    // Grounded root height scaling (feet stay planted on y = 0)
    const hScale = b.height ?? 1.0;
    this.vrm.scene.scale.setScalar(hScale);
    this.vrm.scene.position.y = this._baseFootOffset * hScale;

    // Clean head ratio scaling
    const head = this.getBone('head');
    if (head) head.scale.setScalar(b.headRatio ?? 1.0);

    // Shoulder bone subtle lateral spread
    const shDelta = ((b.shoulderWidth ?? 1.0) - 1.0) * 0.45;
    const chest = this.getBone('chest') || this.getBone('upperChest');
    if (chest) chest.scale.set(1.0 + shDelta * 0.35, 1.0, 1.0);

    this.applyAllVertexMorphs(true);
    this._notifyMorphListeners(true);
  }

  applyAllVertexMorphs(recomputeNormals = true) {
    if (!this.morphEntries.length) return;
    const b = this.bodyState;
    const f = this.faceState;
    const jig = this.jiggleOffset;

    const bustAmt = (b.bustSize - 1.0) * 0.056;
    const bustFull = (b.bustFullness - 0.75) * 0.028;
    const bustSpace = b.bustSpacing * 0.022;
    const bustDroop = b.bustSize > 0.6 ? -Math.pow(b.bustSize, 1.4) * 0.011 + 0.011 : 0;

    const waistScale = (b.waistTaper - 1.0) * 0.24;
    const hipScale = (b.hipCurve - 1.0) * 0.28;
    const gluteAmt = (b.gluteProjection - 1.0) * 0.058;
    const gluteLiftAmt = b.gluteLift * 0.028;
    const thighScale = (b.thighFullness - 1.0) * 0.28;
    const shoulderX = (b.shoulderWidth - 1.0) * 0.068;

    const anatStrength = b.anatomicalMode === 'detailed' ? 1.0 : b.anatomicalMode === 'natural' ? 0.5 : 0.0;
    const nipProj = anatStrength * (0.002 + (b.nippleSize ?? 0.45) * 0.0065);

    const eyeSizeD = (f.eyeSize - 1.0) * 0.009;
    const eyeTiltD = f.eyeTilt * 0.007;
    const browArchD = f.browArch * 0.010;
    const noseBridgeD = f.noseBridge * 0.008;
    const noseTipD = f.noseTip * 0.009;
    const lipFullD = (f.lipFullness - 1.0) * 0.008;
    const cheekFullD = (f.cheekFullness - 1.0) * 0.011;
    const jawTaperD = (f.jawTaper - 1.0) * 0.014;
    const chinSoftD = f.chinSoftness * 0.008;
    const faceWidthD = (f.faceWidth - 1.0) * 0.015;

    for (const entry of this.morphEntries) {
      const pos = entry.mesh.geometry.attributes.position;
      const arr = pos.array;
      const base = entry.basePositions;
      const m = entry.masks;
      const count = pos.count;

      for (let i = 0; i < count; i++) {
        const i3 = i * 3;
        let x = base[i3];
        let y = base[i3 + 1];
        let z = base[i3 + 2];

        if (entry.isBodyMesh) {
          const bL = m.bustL[i];
          const bR = m.bustR[i];
          const bSum = bL + bR;
          if (bSum > 0.0005) {
            const sign = bL >= bR ? 1 : -1;
            const fullnessBoost = bSum * (bustAmt + bustFull);
            z += fullnessBoost + bSum * jig.bz;
            x += sign * (bSum * (bustAmt * 0.42 + bustSpace) + bSum * jig.bx);
            y += bSum * bustDroop + bSum * jig.by;
          }

          if (nipProj > 0.0001) {
            const apex = m.bustApexL[i] + m.bustApexR[i];
            if (apex > 0.001) z += apex * nipProj;
          }

          const wm = m.waist[i];
          if (wm > 0.001) {
            const radial = 1.0 + wm * waistScale;
            x = entry.lWaist.x + (x - entry.lWaist.x) * radial;
            z = entry.lWaist.z + (z - entry.lWaist.z) * (1.0 + wm * waistScale * 0.72);
          }

          const hm = m.hip[i];
          if (hm > 0.001) {
            x = entry.lHips.x + (x - entry.lHips.x) * (1.0 + hm * hipScale);
            z = entry.lHips.z + (z - entry.lHips.z) * (1.0 + hm * hipScale * 0.55);
          }

          const gSum = m.gluteL[i] + m.gluteR[i];
          if (gSum > 0.0005) {
            z -= gSum * (gluteAmt + jig.gx * 0.5);
            y += gSum * (gluteLiftAmt + jig.gy * 0.4);
          }

          if (anatStrength > 0.05 && m.pelvisDetail[i] > 0.001) {
            const centerLine = Math.exp(-((x * 48) ** 2));
            z -= m.pelvisDetail[i] * centerLine * 0.0032 * anatStrength;
          }

          const tL = m.thighL[i];
          if (tL > 0.001) {
            x = entry.lLU.x + (x - entry.lLU.x) * (1.0 + tL * thighScale);
            z = entry.lLU.z + (z - entry.lLU.z) * (1.0 + tL * thighScale);
          }
          const tR = m.thighR[i];
          if (tR > 0.001) {
            x = entry.lRU.x + (x - entry.lRU.x) * (1.0 + tR * thighScale);
            z = entry.lRU.z + (z - entry.lRU.z) * (1.0 + tR * thighScale);
          }

          const sm = m.shoulder[i];
          if (sm > 0.001) {
            x += Math.sign(x || 1) * sm * shoulderX;
          }
        }

        if (entry.hasFaceVerts) {
          const eL = m.eyeL[i], eR = m.eyeR[i];
          if (eL > 0.001 || eR > 0.001) {
            y += (eL + eR) * eyeSizeD * 0.65;
            z += (eL + eR) * eyeSizeD * 0.35;
            y += (eL - eR) * eyeTiltD * (x > 0 ? 1 : -1);
          }
          const bm = m.brow[i];
          if (bm > 0.001) y += bm * browArchD;
          const nb = m.noseBridge[i];
          if (nb > 0.001) z += nb * noseBridgeD;
          const nt = m.noseTip[i];
          if (nt > 0.001) { z += nt * noseTipD; y += nt * noseTipD * 0.25; }
          const lm = m.lip[i];
          if (lm > 0.001) { z += lm * lipFullD; y -= lm * lipFullD * 0.12; }
          const cm = m.cheek[i];
          if (cm > 0.001) {
            x += Math.sign(x || 1) * cm * cheekFullD;
            z += cm * cheekFullD * 0.5;
          }
          const jm = m.jaw[i];
          if (jm > 0.001) x += Math.sign(x || 1) * jm * jawTaperD;
          const chm = m.chin[i];
          if (chm > 0.001) { z += chm * chinSoftD * 0.4; y += chm * chinSoftD * 0.5; }
          const fw = m.faceWidth[i];
          if (fw > 0.001) x += Math.sign(x || 1) * fw * faceWidthD;
        }

        arr[i3] = x;
        arr[i3 + 1] = y;
        arr[i3 + 2] = z;
      }

      pos.needsUpdate = true;
      if (recomputeNormals) {
        entry.mesh.geometry.computeVertexNormals();
      }
    }
  }

  _notifyMorphListeners(recomputeNormals) {
    for (const fn of this.morphListeners) {
      try {
        fn(this, recomputeNormals);
      } catch {
        // Guard listener errors
      }
    }
  }

  getSnapshot() {
    return {
      face: { ...this.faceState },
      body: { ...this.bodyState }
    };
  }

  restoreSnapshot(snap) {
    if (!snap) return;
    this.faceState = { ...snap.face };
    this.bodyState = { ...snap.body };
    this.applyFaceState();
    this.applyBodyState();
    this.setAnatomicalMode(this.bodyState.anatomicalMode || 'natural');
  }

  resetFace() {
    FACE_SCULPT_DEFS.forEach((d) => { this.faceState[d.key] = d.default; });
    FACE_EXPRESSION_KEYS.forEach((k) => { if (!(k in this.faceState)) this.faceState[k] = 0.0; });
    this.applyFaceState();
    this.applyAllVertexMorphs(true);
  }

  resetBody() {
    BODY_SCULPT_DEFS.forEach((d) => { this.bodyState[d.key] = d.default; });
    this.bodyState.anatomicalMode = 'natural';
    this.bodyState.nippleSize = 0.45;
    this.applyBodyState();
    this.setAnatomicalMode('natural');
  }
}