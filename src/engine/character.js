import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm';
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import JSZip from 'jszip';

export const BUNDLED_CHARACTERS = [
  { id: 'studio_base_character', label: 'Studio Modular Base', path: './models/studio_base_character.glb', type: 'modular' },
  { id: 'AvatarSample_A', label: 'Sample A (VRM)', path: './models/AvatarSample_A.vrm', type: 'vrm' },
  { id: 'AvatarSample_B', label: 'Sample B (VRM)', path: './models/AvatarSample_B.vrm', type: 'vrm' },
  { id: 'AliciaSolid', label: 'Alicia Solid (VRM)', path: './models/AliciaSolid.vrm', type: 'vrm' }
];

export const HAIR_STYLES = [
  { id: 'Hair_LongSilky', label: 'Long Silky' },
  { id: 'Hair_HighPonytail', label: 'High Ponytail' },
  { id: 'Hair_TwinTails', label: 'Twin Tails' },
  { id: 'Hair_WolfCut', label: 'Wolf Cut' },
  { id: 'Hair_SleekBob', label: 'Sleek Bob' },
  { id: 'Hair_WavyGlam', label: 'Wavy Glam' }
];

// 18 Body & Anatomy Morph Controls
export const BODY_SCULPT_DEFS = [
  { key: 'bustSize', label: 'Bust Size', min: 0.0, max: 2.0, step: 0.05, default: 1.0, neutral: 1.0 },
  { key: 'bustFullness', label: 'Bust Fullness', min: -1.0, max: 1.0, step: 0.05, default: 0.0, neutral: 0.0 },
  { key: 'bustSpacing', label: 'Bust Spacing', min: -1.0, max: 1.0, step: 0.05, default: 0.0, neutral: 0.0 },
  { key: 'bustLift', label: 'Bust Lift', min: -1.0, max: 1.0, step: 0.05, default: 0.0, neutral: 0.0 },
  { key: 'nippleProjection', label: 'Nipple Size', min: 0.0, max: 1.5, step: 0.05, default: 0.45, neutral: 0.0 },
  { key: 'areolaPuffiness', label: 'Areola Puffiness', min: 0.0, max: 1.0, step: 0.05, default: 0.35, neutral: 0.0 },
  { key: 'waistTaper', label: 'Waist Taper', min: -1.0, max: 1.0, step: 0.05, default: 0.0, neutral: 0.0 },
  { key: 'stomachTone', label: 'Stomach Tone', min: -1.0, max: 1.0, step: 0.05, default: 0.0, neutral: 0.0 },
  { key: 'hipCurve', label: 'Hip Curve', min: -1.0, max: 1.0, step: 0.05, default: 0.0, neutral: 0.0 },
  { key: 'gluteProjection', label: 'Glute Projection', min: 0.0, max: 2.0, step: 0.05, default: 1.0, neutral: 1.0 },
  { key: 'gluteLift', label: 'Glute Lift', min: -1.0, max: 1.0, step: 0.05, default: 0.0, neutral: 0.0 },
  { key: 'thighFullness', label: 'Thigh Fullness', min: -1.0, max: 1.0, step: 0.05, default: 0.0, neutral: 0.0 },
  { key: 'calfTone', label: 'Calf Tone', min: -1.0, max: 1.0, step: 0.05, default: 0.0, neutral: 0.0 },
  { key: 'shoulderWidth', label: 'Shoulder Width', min: -1.0, max: 1.0, step: 0.05, default: 0.0, neutral: 0.0 },
  { key: 'armSlenderness', label: 'Arm Slenderness', min: -1.0, max: 1.0, step: 0.05, default: 0.0, neutral: 0.0 },
  { key: 'neckLength', label: 'Neck Length', min: -1.0, max: 1.0, step: 0.05, default: 0.0, neutral: 0.0 },
  { key: 'pelvicContour', label: 'Pelvic Contour', min: 0.0, max: 1.5, step: 0.05, default: 0.45, neutral: 0.0 },
  { key: 'bodyHeight', label: 'Height', min: 0.85, max: 1.15, step: 0.01, default: 1.0, neutral: 1.0 }
];

// 18 Face Sculpt + 11 Expression & Lip-Sync Controls
export const FACE_SCULPT_DEFS = [
  { key: 'eyeSize', label: 'Eye Size', min: -1.0, max: 1.0, step: 0.05, default: 0.0 },
  { key: 'eyeAlmondTilt', label: 'Eye Almond Tilt', min: -1.0, max: 1.0, step: 0.05, default: 0.0 },
  { key: 'eyeSpacing', label: 'Eye Spacing', min: -1.0, max: 1.0, step: 0.05, default: 0.0 },
  { key: 'irisScale', label: 'Iris Scale', min: -1.0, max: 1.0, step: 0.05, default: 0.0 },
  { key: 'pupilSize', label: 'Pupil Size', min: 0.0, max: 1.0, step: 0.05, default: 0.5 },
  { key: 'browArch', label: 'Brow Arch', min: -1.0, max: 1.0, step: 0.05, default: 0.0 },
  { key: 'browHeight', label: 'Brow Height', min: -1.0, max: 1.0, step: 0.05, default: 0.0 },
  { key: 'noseBridge', label: 'Nose Bridge', min: -1.0, max: 1.0, step: 0.05, default: 0.0 },
  { key: 'noseTip', label: 'Nose Tip', min: -1.0, max: 1.0, step: 0.05, default: 0.0 },
  { key: 'noseWidth', label: 'Nose Width', min: -1.0, max: 1.0, step: 0.05, default: 0.0 },
  { key: 'lipFullness', label: 'Lip Fullness', min: -1.0, max: 1.0, step: 0.05, default: 0.0 },
  { key: 'cupidsBow', label: "Cupid's Bow", min: -1.0, max: 1.0, step: 0.05, default: 0.0 },
  { key: 'cornerSmile', label: 'Corner Smile', min: -1.0, max: 1.0, step: 0.05, default: 0.0 },
  { key: 'cheekFullness', label: 'Cheek Fullness', min: -1.0, max: 1.0, step: 0.05, default: 0.0 },
  { key: 'jawTaper', label: 'Jaw Taper', min: -1.0, max: 1.0, step: 0.05, default: 0.0 },
  { key: 'chinSoftness', label: 'Chin Softness', min: -1.0, max: 1.0, step: 0.05, default: 0.0 },
  { key: 'faceWidth', label: 'Face Width', min: -1.0, max: 1.0, step: 0.05, default: 0.0 },
  { key: 'eyelashLength', label: 'Eyelash Length', min: 0.0, max: 1.0, step: 0.05, default: 0.2 }
];

export const EXPRESSION_DEFS = [
  { key: 'blinkLeft', label: 'Wink Left', min: 0, max: 1, step: 0.05, default: 0.0 },
  { key: 'blinkRight', label: 'Wink Right', min: 0, max: 1, step: 0.05, default: 0.0 },
  { key: 'happy', label: 'Happy', min: 0, max: 1, step: 0.05, default: 0.0 },
  { key: 'surprised', label: 'Surprised', min: 0, max: 1, step: 0.05, default: 0.0 },
  { key: 'angry', label: 'Angry', min: 0, max: 1, step: 0.05, default: 0.0 },
  { key: 'sad', label: 'Sad', min: 0, max: 1, step: 0.05, default: 0.0 },
  { key: 'aa', label: 'Mouth AA', min: 0, max: 1, step: 0.05, default: 0.0 },
  { key: 'ih', label: 'Mouth IH', min: 0, max: 1, step: 0.05, default: 0.0 },
  { key: 'ou', label: 'Mouth OU', min: 0, max: 1, step: 0.05, default: 0.0 },
  { key: 'ee', label: 'Mouth EE', min: 0, max: 1, step: 0.05, default: 0.0 },
  { key: 'oh', label: 'Mouth OH', min: 0, max: 1, step: 0.05, default: 0.0 }
];

// Normalized VRM humanoid -> modular GLB / MPFB2 game_engine bone name map
const BONE_ALIASES = {
  hips: ['Hips', 'hips', 'pelvis'],
  spine: ['Spine', 'spine', 'spine_01'],
  chest: ['Chest', 'chest', 'spine_02'],
  upperChest: ['UpperChest', 'upperChest', 'spine_03'],
  neck: ['Neck', 'neck', 'neck_01'],
  head: ['Head', 'head'],
  jaw: ['Jaw', 'jaw'],
  leftEye: ['LeftEye', 'leftEye'],
  rightEye: ['RightEye', 'rightEye'],
  leftShoulder: ['LeftShoulder', 'leftShoulder', 'clavicle_l'],
  rightShoulder: ['RightShoulder', 'rightShoulder', 'clavicle_r'],
  leftUpperArm: ['LeftUpperArm', 'leftUpperArm', 'upperarm_l'],
  rightUpperArm: ['RightUpperArm', 'rightUpperArm', 'upperarm_r'],
  leftLowerArm: ['LeftLowerArm', 'leftLowerArm', 'lowerarm_l'],
  rightLowerArm: ['RightLowerArm', 'rightLowerArm', 'lowerarm_r'],
  leftHand: ['LeftHand', 'leftHand', 'hand_l'],
  rightHand: ['RightHand', 'rightHand', 'hand_r'],
  leftUpperLeg: ['LeftUpperLeg', 'leftUpperLeg', 'thigh_l'],
  rightUpperLeg: ['RightUpperLeg', 'rightUpperLeg', 'thigh_r'],
  leftLowerLeg: ['LeftLowerLeg', 'leftLowerLeg', 'calf_l'],
  rightLowerLeg: ['RightLowerLeg', 'rightLowerLeg', 'calf_r'],
  leftFoot: ['LeftFoot', 'leftFoot', 'foot_l'],
  rightFoot: ['RightFoot', 'rightFoot', 'foot_r'],
  leftToes: ['LeftToes', 'leftToes', 'ball_l'],
  rightToes: ['RightToes', 'rightToes', 'ball_r']
};

const PACKS_DIR = 'AvatarStudioPacks';

export class CharacterRig {
  constructor(materials) {
    this.materials = materials;
    this.root = new THREE.Group();
    this.root.name = 'AvatarStudioRoot';
    this.modelScene = null;
    this.vrm = null;
    this.isModularRig = false;
    this.activeModelId = null;
    this.activeHairId = 'Hair_LongSilky';

    this.bones = new Map(); // name -> THREE.Bone
    this.boneRestPos = new Map(); // name -> Vector3
    this.boneRestQuat = new Map(); // name -> Quaternion (local rest)
    this.boneWorldRestQuat = new Map(); // name -> Quaternion (world rest at load)
    this.bodyMeshes = []; // Mesh_Body_Nude + Garment_*
    this.faceMeshes = []; // Mesh_Head_Face + Eyes + Lashes + Brows
    this.hairMeshes = new Map(); // Hair_* -> Mesh
    this.garmentMeshes = new Map(); // Garment_* -> Mesh
    this.primaryBodyMesh = null;
    this.primaryHeadMesh = null;

    this.bodyState = { anatomicalMode: 'natural', areolaSize: 0.5 };
    BODY_SCULPT_DEFS.forEach((d) => { this.bodyState[d.key] = d.default; });

    this.faceState = {};
    FACE_SCULPT_DEFS.forEach((d) => { this.faceState[d.key] = d.default; });
    EXPRESSION_DEFS.forEach((d) => { this.faceState[d.key] = d.default; });

    this.localPacks = [];
    this.thumbnails = new Map();
    this._onLoadedCallbacks = new Set();
    this._baseFootOffset = 0;

    this.gltfLoader = new GLTFLoader();
    this.gltfLoader.register((parser) => new VRMLoaderPlugin(parser));
    this.initPackDirectory();
  }

  onModelLoaded(fn) {
    this._onLoadedCallbacks.add(fn);
    return () => this._onLoadedCallbacks.delete(fn);
  }

  async initPackDirectory() {
    if (!Capacitor.isNativePlatform()) return;
    try {
      await Filesystem.mkdir({ path: PACKS_DIR, directory: Directory.Data, recursive: true });
      await this.refreshLocalPackIndex();
    } catch {}
  }

  async refreshLocalPackIndex() {
    if (!Capacitor.isNativePlatform()) return this.localPacks;
    try {
      const res = await Filesystem.readdir({ path: PACKS_DIR, directory: Directory.Data });
      this.localPacks = res.files
        .filter((f) => /\.(vrm|glb|gltf|hdr)$/i.test(f.name))
        .map((f) => ({ id: f.name, name: f.name, uri: f.uri }));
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
          await Filesystem.writeFile({
            path: `${PACKS_DIR}/${cleanName}`,
            data: await this.blobToBase64(blob),
            directory: Directory.Data
          });
        }
        imported.push({ name: cleanName, blob });
      }
      await this.refreshLocalPackIndex();
      return { type: 'ZIP', count: imported.length, first: imported[0] || null };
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
      const bin = atob(res.data);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const url = URL.createObjectURL(new Blob([bytes]));
      try { return await this.loadCharacterFromURL(url, pack.name); }
      finally { URL.revokeObjectURL(url); }
    }
    if (pack.uri) return this.loadCharacterFromURL(pack.uri, pack.name);
  }

  blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(String(reader.result).split(',')[1] || '');
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }

  _clearCurrentModel() {
    if (this.modelScene) {
      this.root.remove(this.modelScene);
      if (this.vrm) {
        try { VRMUtils.deepDispose(this.vrm.scene); } catch {}
      }
      this.modelScene = null;
      this.vrm = null;
    }
    this.bones.clear();
    this.boneRestPos.clear();
    this.boneRestQuat.clear();
    this.boneWorldRestQuat.clear();
    this.bodyMeshes = [];
    this.faceMeshes = [];
    this.hairMeshes.clear();
    this.garmentMeshes.clear();
    this.primaryBodyMesh = null;
    this.primaryHeadMesh = null;
    this.isModularRig = false;
  }

  async loadCharacterFromURL(url, id = 'Character') {
    const gltf = await this.gltfLoader.loadAsync(url);
    this._clearCurrentModel();

    const vrm = gltf.userData?.vrm || null;
    if (vrm) {
      VRMUtils.removeUnnecessaryVertices(gltf.scene);
      VRMUtils.combineSkeletons(gltf.scene);
      VRMUtils.rotateVRM0(vrm);
      this.vrm = vrm;
      this.modelScene = vrm.scene;
      this.isModularRig = false;
    } else {
      this.modelScene = gltf.scene;
      this.isModularRig = Boolean(gltf.scene.getObjectByName('Mesh_Body_Nude'));
    }

    this.activeModelId = id;
    this.root.add(this.modelScene);
    this.modelScene.updateMatrixWorld(true);

    // Ground character soles cleanly at y = 0
    const bbox = new THREE.Box3().setFromObject(this.modelScene);
    this._baseFootOffset = isFinite(bbox.min.y) ? -bbox.min.y : 0;
    if (Math.abs(this._baseFootOffset) < 0.25) {
      this.modelScene.position.y = this._baseFootOffset;
    }

    // Index all bones & rest transforms for spring physics and retargeting
    this.modelScene.updateMatrixWorld(true);
    this.modelScene.traverse((obj) => {
      if (obj.isBone) {
        this.bones.set(obj.name, obj);
        this.boneRestPos.set(obj.name, obj.position.clone());
        this.boneRestQuat.set(obj.name, obj.quaternion.clone());
        const wq = new THREE.Quaternion();
        obj.getWorldQuaternion(wq);
        this.boneWorldRestQuat.set(obj.name, wq);
      }
      if (!obj.isMesh) return;
      obj.frustumCulled = false;

      if (obj.name === 'Mesh_Body_Nude') {
        this.primaryBodyMesh = obj;
        this.bodyMeshes.push(obj);
      } else if (/^Garment_/i.test(obj.name)) {
        this.garmentMeshes.set(obj.name, obj);
        this.bodyMeshes.push(obj);
      } else if (/^Hair_/i.test(obj.name)) {
        this.hairMeshes.set(obj.name, obj);
      } else if (obj.name === 'Mesh_Head_Face') {
        this.primaryHeadMesh = obj;
        this.faceMeshes.push(obj);
      } else if (/^Mesh_(Eyes|Eyelashes|Eyebrows|Teeth|Tongue)/i.test(obj.name)) {
        this.faceMeshes.push(obj);
      }
    });

    // Continuous MPFB2 topology carries head + face shape keys directly on Mesh_Body_Nude
    if (!this.primaryHeadMesh && this.primaryBodyMesh) {
      this.primaryHeadMesh = this.primaryBodyMesh;
      if (!this.faceMeshes.includes(this.primaryBodyMesh)) {
        this.faceMeshes.push(this.primaryBodyMesh);
      }
    }

    // Ensure morph targets are initialized on all meshes carrying targetNames
    new Set([...this.bodyMeshes, ...this.faceMeshes]).forEach((m) => {
      if (m.geometry?.morphAttributes?.position?.length && !m.morphTargetInfluences?.length) {
        m.updateMorphTargets();
      }
    });

    this.materials.upgradeModelMaterials(this.modelScene, { isModularRig: this.isModularRig });

    if (this.isModularRig) {
      const targetHair = this.hairMeshes.has(this.activeHairId)
        ? this.activeHairId
        : (this.hairMeshes.keys().next().value || this.activeHairId);
      this.setHairStyle(targetHair);
    }

    this.applyBodyMorphs();
    this.applyFaceMorphs();
    this.setAnatomyMode(this.bodyState.anatomicalMode || 'natural');

    for (const fn of this._onLoadedCallbacks) {
      try { fn(this); } catch {}
    }
    return this;
  }

  async loadVRMFromURL(url, id = 'Character') {
    return this.loadCharacterFromURL(url, id);
  }

  async loadVRMFromFile(file) {
    const url = URL.createObjectURL(file);
    try { return await this.loadCharacterFromURL(url, file.name); }
    finally { URL.revokeObjectURL(url); }
  }

  getBone(name) {
    if (this.vrm?.humanoid) {
      const n = this.vrm.humanoid.getNormalizedBoneNode(name);
      if (n) return n;
    }
    if (this.bones.has(name)) return this.bones.get(name);
    const aliases = BONE_ALIASES[name];
    if (aliases) {
      for (const a of aliases) {
        if (this.bones.has(a)) return this.bones.get(a);
      }
    }
    return null;
  }

  setHairStyle(hairId) {
    this.activeHairId = hairId;
    if (!this.hairMeshes.size) return;
    for (const [id, mesh] of this.hairMeshes.entries()) {
      mesh.visible = id === hairId;
    }
  }

  _setMorphOnMesh(mesh, targetName, value) {
    if (!mesh?.morphTargetDictionary || !mesh?.morphTargetInfluences) return;
    const idx = mesh.morphTargetDictionary[targetName];
    if (idx === undefined) return;
    mesh.morphTargetInfluences[idx] = Number.isFinite(value) ? value : 0;
  }

  setBodyControl(key, val) {
    if (key === 'anatomicalMode') { this.setAnatomyMode(val); return; }
    const def = BODY_SCULPT_DEFS.find((d) => d.key === key);
    this.bodyState[key] = def ? THREE.MathUtils.clamp(val, def.min, def.max) : val;
    this.applyBodyMorphs();
  }

  setAnatomyMode(mode) {
    const valid = ['off', 'natural', 'detailed'].includes(mode) ? mode : 'natural';
    this.bodyState.anatomicalMode = valid;
    if (valid === 'off') {
      this.bodyState.nippleProjection = 0.0;
      this.bodyState.areolaPuffiness = 0.0;
      this.bodyState.pelvicContour = 0.0;
      this.materials?.update?.({ anatomyDetail: 0.0 });
    } else if (valid === 'natural') {
      this.bodyState.nippleProjection = 0.45;
      this.bodyState.areolaPuffiness = 0.35;
      this.bodyState.pelvicContour = 0.45;
      this.materials?.update?.({ anatomyDetail: 0.55 });
    } else {
      this.bodyState.nippleProjection = 0.95;
      this.bodyState.areolaPuffiness = 0.75;
      this.bodyState.pelvicContour = 0.95;
      this.materials?.update?.({ anatomyDetail: 1.0 });
    }
    this.applyBodyMorphs();
  }

  applyBodyMorphs() {
    if (!this.modelScene) return;
    const b = this.bodyState;

    // Grounded overall height scaling (keeps feet on y = 0)
    const h = b.bodyHeight ?? 1.0;
    this.modelScene.scale.setScalar(h);
    this.modelScene.position.y = this._baseFootOffset * h;

    for (const def of BODY_SCULPT_DEFS) {
      if (def.key === 'bodyHeight') continue;
      const raw = b[def.key] ?? def.default;
      const infl = raw - (def.neutral ?? 0);
      for (const mesh of this.bodyMeshes) {
        this._setMorphOnMesh(mesh, def.key, infl);
      }
    }
    // Never double-scale: height is handled solely via uniform modelScene.scale
    for (const mesh of this.bodyMeshes) {
      this._setMorphOnMesh(mesh, 'bodyHeight', 0);
    }

    // Fallback bone scaling for imported VRMs without morph targets
    if (!this.isModularRig && this.vrm) {
      const chest = this.getBone('chest'), hips = this.getBone('hips'), spine = this.getBone('spine');
      if (spine) spine.scale.set(1 - (b.waistTaper || 0) * 0.14, 1, 1 - (b.waistTaper || 0) * 0.08);
      if (chest) chest.scale.set(1 + (b.shoulderWidth || 0) * 0.15, 1, 1 + ((b.bustSize ?? 1) - 1) * 0.12);
      if (hips) hips.scale.set(1 + (b.hipCurve || 0) * 0.16, 1, 1 + ((b.gluteProjection ?? 1) - 1) * 0.14);
    }
  }

  setFaceControl(key, val) {
    const def = [...FACE_SCULPT_DEFS, ...EXPRESSION_DEFS].find((d) => d.key === key);
    this.faceState[key] = def ? THREE.MathUtils.clamp(val, def.min, def.max) : val;
    if (key === 'pupilSize') this.materials?.update?.({ pupilSize: this.faceState.pupilSize });
    this.applyFaceMorphs();
  }

  applyFaceMorphs() {
    if (!this.modelScene) return;
    if (this.isModularRig) {
      for (const def of [...FACE_SCULPT_DEFS, ...EXPRESSION_DEFS]) {
        const val = this.faceState[def.key] ?? def.default;
        for (const mesh of this.faceMeshes) {
          this._setMorphOnMesh(mesh, def.key, val);
        }
      }
    } else if (this.vrm?.expressionManager) {
      EXPRESSION_DEFS.forEach((d) => {
        try { this.vrm.expressionManager.setValue(d.key, THREE.MathUtils.clamp(this.faceState[d.key] ?? 0, 0, 1)); } catch {}
      });
      this.vrm.expressionManager.update();
    }
  }

  captureThumbnail(renderer, modelId = this.activeModelId) {
    if (!renderer?.domElement || !modelId) return null;
    try {
      const src = renderer.domElement;
      const thumb = document.createElement('canvas');
      thumb.width = 96; thumb.height = 128;
      const ctx = thumb.getContext('2d');
      const sw = Math.min(src.width, src.height * 0.75);
      ctx.drawImage(src, (src.width - sw) * 0.5, 0, sw, src.height * 0.85, 0, 0, 96, 128);
      const url = thumb.toDataURL('image/jpeg', 0.72);
      this.thumbnails.set(modelId, url);
      return url;
    } catch { return null; }
  }

  getSnapshot() { return { face: { ...this.faceState }, body: { ...this.bodyState }, hair: this.activeHairId }; }
  restoreSnapshot(snap) {
    if (!snap) return;
    this.faceState = { ...snap.face };
    this.bodyState = { ...snap.body };
    if (snap.hair) this.setHairStyle(snap.hair);
    this.applyFaceMorphs();
    this.applyBodyMorphs();
    this.setAnatomyMode(this.bodyState.anatomicalMode || 'natural');
  }
  resetFace() {
    [...FACE_SCULPT_DEFS, ...EXPRESSION_DEFS].forEach((d) => { this.faceState[d.key] = d.default; });
    this.applyFaceMorphs();
  }
  resetBody() {
    BODY_SCULPT_DEFS.forEach((d) => { this.bodyState[d.key] = d.default; });
    this.bodyState.anatomicalMode = 'natural';
    this.bodyState.areolaSize = 0.5;
    this.setAnatomyMode('natural');
  }
}