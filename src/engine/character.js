import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm';
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import JSZip from 'jszip';

export const BUNDLED_CHARACTERS = [
  { id: 'AvatarSample_A', label: 'Sample A (VRoid)', path: './models/AvatarSample_A.vrm' },
  { id: 'AvatarSample_B', label: 'Sample B (VRoid)', path: './models/AvatarSample_B.vrm' },
  { id: 'VRM1_Twist_Sample', label: 'VRM 1.0 Twist Rig', path: './models/VRM1_Twist_Sample.vrm' }
];

export const FACE_SCULPT_DEFS = [
  { key: 'happy', label: 'Happy / Smile', default: 0.1 }, { key: 'relaxed', label: 'Soft Relaxed', default: 0.0 },
  { key: 'surprised', label: 'Surprised Eyes', default: 0.0 }, { key: 'angry', label: 'Fierce Brow', default: 0.0 },
  { key: 'sad', label: 'Gentle Sad', default: 0.0 }, { key: 'blinkLeft', label: 'Wink Left', default: 0.0 },
  { key: 'blinkRight', label: 'Wink Right', default: 0.0 }, { key: 'aa', label: 'Mouth Open (AA)', default: 0.0 },
  { key: 'ih', label: 'Wide Smile (IH)', default: 0.0 }, { key: 'ou', label: 'Pout (OU)', default: 0.0 },
  { key: 'ee', label: 'Teeth (EE)', default: 0.0 }, { key: 'oh', label: 'Round (OH)', default: 0.0 },
  { key: 'headScale', label: 'Head Proportion', default: 0.5 }, { key: 'eyeGazeX', label: 'Eye Gaze X', default: 0.5 },
  { key: 'eyeGazeY', label: 'Eye Gaze Y', default: 0.5 }, { key: 'jawTilt', label: 'Chin Tilt', default: 0.5 }
];

export const BODY_SCULPT_DEFS = [
  { key: 'height', label: 'Height', default: 0.5 }, { key: 'headRatio', label: 'Head-to-Body Ratio', default: 0.5 },
  { key: 'bustSize', label: 'Bust Size', default: 0.5 }, { key: 'bustFullness', label: 'Bust Fullness', default: 0.5 },
  { key: 'bustSpacing', label: 'Bust Spacing', default: 0.5 }, { key: 'waistTaper', label: 'Waist Taper', default: 0.5 },
  { key: 'hipCurve', label: 'Hip Curve', default: 0.5 }, { key: 'gluteProjection', label: 'Glute Projection', default: 0.5 },
  { key: 'thighFullness', label: 'Thigh Fullness', default: 0.5 }, { key: 'shoulderWidth', label: 'Shoulder Width', default: 0.5 },
  { key: 'anatomicalDetail', label: 'Anatomical Detail Level', default: 0.5 }
];

const PACKS_DIR = 'AvatarStudioPacks';

export class CharacterRig {
  constructor(materials) {
    this.materials = materials;
    this.root = new THREE.Group(); this.root.name = 'AvatarStudioRoot';
    this.vrm = null; this.activeModelId = null;
    this.faceState = {}; FACE_SCULPT_DEFS.forEach((d) => { this.faceState[d.key] = d.default; });
    this.bodyState = {}; BODY_SCULPT_DEFS.forEach((d) => { this.bodyState[d.key] = d.default; });
    this.cachedRestPositions = new WeakMap();
    this.localPacks = [];
    this.gltfLoader = new GLTFLoader();
    this.gltfLoader.register((parser) => new VRMLoaderPlugin(parser));
    this.initPackDirectory();
  }

  async initPackDirectory() {
    if (!Capacitor.isNativePlatform()) return;
    try { await Filesystem.mkdir({ path: PACKS_DIR, directory: Directory.Data, recursive: true }); await this.refreshLocalPackIndex(); } catch {}
  }

  async refreshLocalPackIndex() {
    if (!Capacitor.isNativePlatform()) return this.localPacks;
    try {
      const res = await Filesystem.readdir({ path: PACKS_DIR, directory: Directory.Data });
      this.localPacks = res.files.filter((f) => /\.(vrm|glb|gltf|hdr)$/i.test(f.name)).map((f) => ({ id: f.name, name: f.name, uri: f.uri }));
    } catch { this.localPacks = []; }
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
          await Filesystem.writeFile({ path: `${PACKS_DIR}/${cleanName}`, data: await this.blobToBase64(blob), directory: Directory.Data });
        }
        imported.push({ name: cleanName, blob });
      }
      await this.refreshLocalPackIndex();
      return { type: 'ZIP', count: imported.length, first: imported[0] || null };
    }
    if (Capacitor.isNativePlatform()) {
      await Filesystem.writeFile({ path: `${PACKS_DIR}/${file.name}`, data: await this.blobToBase64(file), directory: Directory.Data });
      await this.refreshLocalPackIndex();
    }
    return { type: lower.split('.').pop().toUpperCase(), name: file.name, blob: file };
  }

  blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(String(reader.result).split(',')[1] || '');
      reader.onerror = reject; reader.readAsDataURL(blob);
    });
  }

  async loadVRMFromURL(url, label = 'Character') {
    const gltf = await this.gltfLoader.loadAsync(url);
    const vrm = gltf.userData.vrm;
    if (!vrm) throw new Error('Selected file does not contain a valid VRM humanoid rig.');
    if (this.vrm) { this.root.remove(this.vrm.scene); VRMUtils.deepDispose(this.vrm.scene); this.vrm = null; }
    VRMUtils.removeUnnecessaryVertices(gltf.scene);
    VRMUtils.combineSkeletons(gltf.scene);
    VRMUtils.rotateVRM0(vrm);
    this.vrm = vrm; this.activeModelId = label; this.root.add(vrm.scene);
    this.materials.upgradeModelMaterials(vrm.scene);
    vrm.scene.traverse((obj) => {
      if (obj.isSkinnedMesh && obj.geometry?.attributes?.position) {
        this.cachedRestPositions.set(obj, Float32Array.from(obj.geometry.attributes.position.array));
      }
    });
    this.applyFaceState(); this.applyBodyState();
    return vrm;
  }

  async loadVRMFromFile(file) {
    const url = URL.createObjectURL(file);
    try { return await this.loadVRMFromURL(url, file.name); } finally { URL.revokeObjectURL(url); }
  }

  getBone(name) { return this.vrm?.humanoid?.getNormalizedBoneNode(name) || null; }
  setFaceControl(key, val) { this.faceState[key] = THREE.MathUtils.clamp(val, 0, 1); this.applyFaceState(); }
  setBodyControl(key, val) { this.bodyState[key] = THREE.MathUtils.clamp(val, 0, 1); this.applyBodyState(); }

  applyFaceState() {
    if (!this.vrm) return;
    const expr = this.vrm.expressionManager;
    if (expr) {
      ['happy', 'relaxed', 'surprised', 'angry', 'sad', 'blinkLeft', 'blinkRight', 'aa', 'ih', 'ou', 'ee', 'oh'].forEach((k) => {
        try { expr.setValue(k, this.faceState[k] ?? 0); } catch {}
      });
      expr.update();
    }
    const head = this.getBone('head'); if (head) head.scale.setScalar(0.86 + this.faceState.headScale * 0.28);
    const gx = (this.faceState.eyeGazeX - 0.5) * 0.28, gy = (this.faceState.eyeGazeY - 0.5) * 0.22;
    const lE = this.getBone('leftEye'), rE = this.getBone('rightEye');
    if (lE) lE.rotation.set(gy, gx, 0); if (rE) rE.rotation.set(gy, gx, 0);
  }

  applyBodyState() {
    if (!this.vrm) return;
    const b = this.bodyState;
    this.vrm.scene.scale.setScalar(0.86 + b.height * 0.28);
    const head = this.getBone('head'); if (head) head.scale.setScalar(0.82 + b.headRatio * 0.36);
    const spine = this.getBone('spine'), chest = this.getBone('chest') || this.getBone('upperChest'), hips = this.getBone('hips');
    if (spine) spine.scale.set(THREE.MathUtils.lerp(1.16, 0.84, b.waistTaper), 1, THREE.MathUtils.lerp(1.1, 0.9, b.waistTaper));
    if (chest) chest.scale.set(0.88 + b.shoulderWidth * 0.26, 1, 1 + (b.bustSize - 0.5) * 0.14);
    if (hips) hips.scale.set(0.88 + b.hipCurve * 0.28, 1, 0.92 + b.gluteProjection * 0.24);
    const thighS = 0.88 + b.thighFullness * 0.28;
    const lLeg = this.getBone('leftUpperLeg'), rLeg = this.getBone('rightUpperLeg');
    if (lLeg) lLeg.scale.set(thighS, 1, thighS); if (rLeg) rLeg.scale.set(thighS, 1, thighS);

    const bustPush = (b.bustSize - 0.5) * 0.048 * (0.7 + b.anatomicalDetail * 0.6);
    const bustFull = 0.8 + b.bustFullness * 0.45, bustSpace = 0.055 + b.bustSpacing * 0.03;
    const glutePush = (b.gluteProjection - 0.5) * 0.052 * (0.7 + b.anatomicalDetail * 0.6);
    if (Math.abs(bustPush) > 0.001 || Math.abs(glutePush) > 0.001) {
      this.vrm.scene.traverse((obj) => {
        if (!obj.isSkinnedMesh) return;
        const rest = this.cachedRestPositions.get(obj);
        if (!rest || /(hair|eye|face|head|lash)/.test((obj.name || '').toLowerCase())) return;
        const pos = obj.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          let x = rest[i * 3], y = rest[i * 3 + 1], z = rest[i * 3 + 2];
          if (y > 1.08 && y < 1.36 && z > 0.01) z += bustPush * Math.exp(-Math.pow((Math.abs(x) - bustSpace) * 18, 2)) * Math.exp(-Math.pow((y - 1.22) * 14 / bustFull, 2));
          if (y > 0.76 && y < 0.98 && z < -0.01) z -= glutePush * Math.exp(-Math.pow((Math.abs(x) - 0.07) * 14, 2)) * Math.exp(-Math.pow((y - 0.86) * 14, 2));
          pos.setXYZ(i, x, y, z);
        }
        pos.needsUpdate = true; obj.geometry.computeVertexNormals();
      });
    }
  }

  getSnapshot() { return { face: { ...this.faceState }, body: { ...this.bodyState } }; }
  restoreSnapshot(snap) { if (!snap) return; this.faceState = { ...snap.face }; this.bodyState = { ...snap.body }; this.applyFaceState(); this.applyBodyState(); }
  resetFace() { FACE_SCULPT_DEFS.forEach((d) => { this.faceState[d.key] = d.default; }); this.applyFaceState(); }
  resetBody() { BODY_SCULPT_DEFS.forEach((d) => { this.bodyState[d.key] = d.default; }); this.applyBodyState(); }
}