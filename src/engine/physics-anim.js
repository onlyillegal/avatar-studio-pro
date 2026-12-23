import * as THREE from 'three';

export const POSES = [
  { id: 'aPose', label: 'Studio A-Pose' },
  { id: 'hipShift', label: 'Casual Hip-Shift' },
  { id: 'runway', label: 'Runway Stance' },
  { id: 'overShoulder', label: 'Over-Shoulder Glance' },
  { id: 'handsOnHips', label: 'Hands on Hips' },
  { id: 'alluringArch', label: 'Alluring Arch' },
  { id: 'seated', label: 'Seated Relaxed' },
  { id: 'kneeling', label: 'Kneeling Grace' },
  { id: 'pinUp', label: 'Pin-Up Glamour' },
  { id: 'armsOverhead', label: 'Arms Overhead' },
  { id: 'leanForward', label: 'Lean Forward' },
  { id: 'playfulWink', label: 'Playful Wink' }
];

export const ANIMATIONS = [
  { id: 'idleBreathing', label: 'Idle Breathing' },
  { id: 'runwayCatwalk', label: 'Runway Catwalk' },
  { id: 'hipSway', label: 'Hip Sway' },
  { id: 'playfulTurn', label: 'Playful Turn' },
  { id: 'danceGroove', label: 'Dance Groove' },
  { id: 'turntable', label: '360° Turntable' }
];

export const CUSTOM_POSE_BONES = [
  { key: 'head', label: 'Head' },
  { key: 'neck', label: 'Neck' },
  { key: 'spine', label: 'Spine' },
  { key: 'chest', label: 'Chest' },
  { key: 'hips', label: 'Hips' },
  { key: 'leftShoulder', label: 'L Shoulder' },
  { key: 'rightShoulder', label: 'R Shoulder' },
  { key: 'leftUpperArm', label: 'L Upper Arm' },
  { key: 'rightUpperArm', label: 'R Upper Arm' },
  { key: 'leftLowerArm', label: 'L Forearm' },
  { key: 'rightLowerArm', label: 'R Forearm' },
  { key: 'leftHand', label: 'L Hand' },
  { key: 'rightHand', label: 'R Hand' },
  { key: 'leftUpperLeg', label: 'L Thigh' },
  { key: 'rightUpperLeg', label: 'R Thigh' },
  { key: 'leftLowerLeg', label: 'L Calf' },
  { key: 'rightLowerLeg', label: 'R Calf' },
  { key: 'leftFoot', label: 'L Foot' },
  { key: 'rightFoot', label: 'R Foot' }
];

const CUSTOM_POSE_STORAGE_KEY = 'asp_custom_pose_v1';

// Character-space Euler deltas [pitchX, yawY, rollZ] relative to MPFB2 relaxed A-pose
// Coordinate convention: +X = character LEFT, +Y = UP, +Z = FORWARD.
// -rx swings hanging limb FORWARD, +rz raises RIGHT arm / tilts torso LEFT, -rz lowers LEFT arm toward hip.
const POSE_DEFS = {
  aPose: {
    leftUpperArm: [0.02, 0, -0.10],
    rightUpperArm: [0.02, 0, 0.10]
  },
  hipShift: {
    hips: [0.02, -0.05, 0.055],
    spine: [-0.015, 0.025, -0.032],
    chest: [-0.01, 0.035, -0.025],
    upperChest: [0, 0.02, -0.015],
    neck: [0, -0.02, 0.015],
    head: [0.02, -0.07, 0.03],
    leftUpperArm: [0.04, 0.04, -0.22],
    rightUpperArm: [-0.04, -0.05, 0.24],
    leftLowerArm: [-0.14, 0, -0.06],
    rightLowerArm: [-0.22, 0, 0.08],
    leftUpperLeg: [0.04, 0.03, -0.04],
    rightUpperLeg: [-0.08, -0.05, 0.05],
    rightLowerLeg: [0.12, 0, 0]
  },
  runway: {
    hips: [0.02, -0.09, -0.05],
    spine: [-0.01, 0.05, 0.03],
    chest: [0, 0.06, 0.02],
    upperChest: [0, 0.04, 0],
    head: [0, -0.06, -0.02],
    leftUpperArm: [0.08, 0, -0.24],
    rightUpperArm: [-0.08, 0, 0.24],
    leftLowerArm: [-0.18, 0, 0],
    rightLowerArm: [-0.18, 0, 0],
    leftUpperLeg: [-0.14, 0, -0.02],
    rightUpperLeg: [0.12, 0, 0.02],
    leftLowerLeg: [0.14, 0, 0]
  },
  overShoulder: {
    hips: [0, -0.26, 0.03],
    spine: [-0.02, 0.14, -0.02],
    chest: [-0.02, 0.16, -0.015],
    upperChest: [0, 0.14, 0],
    neck: [0.02, 0.16, 0],
    head: [0.02, 0.24, 0.03],
    leftUpperArm: [0.04, 0, -0.26],
    rightUpperArm: [0.04, 0, 0.26]
  },
  handsOnHips: {
    hips: [0.01, 0, 0.04],
    spine: [-0.02, 0, -0.03],
    chest: [-0.02, 0, -0.015],
    leftUpperArm: [0.06, -0.18, 0.06],
    rightUpperArm: [0.06, 0.18, -0.06],
    leftLowerArm: [-0.30, 0.22, 0.92],
    rightLowerArm: [-0.30, -0.22, -0.92]
  },
  alluringArch: {
    hips: [-0.10, 0.04, 0.04],
    spine: [-0.08, -0.02, -0.03],
    chest: [-0.08, -0.03, -0.015],
    upperChest: [-0.04, 0, 0],
    neck: [0.05, 0.04, 0],
    head: [0.08, 0.08, 0.04],
    leftUpperArm: [0.08, 0, -0.22],
    rightUpperArm: [0.08, 0, 0.22]
  },
  seated: {
    hips: [0.05, 0, 0],
    spine: [-0.04, 0, 0],
    chest: [-0.03, 0, 0],
    leftUpperArm: [-0.16, 0, -0.22],
    rightUpperArm: [-0.16, 0, 0.22],
    leftLowerArm: [-0.42, 0, 0],
    rightLowerArm: [-0.42, 0, 0],
    leftUpperLeg: [-1.25, -0.05, 0],
    rightUpperLeg: [-1.25, 0.05, 0],
    leftLowerLeg: [1.30, 0, 0],
    rightLowerLeg: [1.30, 0, 0]
  },
  kneeling: {
    spine: [-0.05, 0, 0],
    chest: [-0.03, 0, 0],
    leftUpperArm: [0.04, 0, -0.22],
    rightUpperArm: [0.04, 0, 0.22],
    leftUpperLeg: [-0.45, 0, 0.03],
    rightUpperLeg: [-0.88, 0, -0.03],
    leftLowerLeg: [1.62, 0, 0],
    rightLowerLeg: [1.44, 0, 0]
  },
  pinUp: {
    hips: [0.03, 0.08, 0.06],
    spine: [-0.03, -0.05, -0.045],
    chest: [-0.03, -0.04, -0.025],
    head: [0.03, -0.14, 0.06],
    leftUpperArm: [0.05, 0, -0.24],
    rightUpperArm: [-0.08, 0, 0.34],
    rightLowerArm: [-0.28, 0, 0.14],
    rightUpperLeg: [-0.16, 0.08, -0.04],
    rightLowerLeg: [0.34, 0, 0]
  },
  armsOverhead: {
    spine: [-0.04, 0, -0.015],
    chest: [-0.04, 0, 0],
    leftUpperArm: [0, 0, 1.85],
    rightUpperArm: [0, 0, -1.85],
    leftLowerArm: [-0.18, 0, -0.15],
    rightLowerArm: [-0.18, 0, 0.15]
  },
  leanForward: {
    hips: [0.12, 0, 0.02],
    spine: [0.10, 0, -0.015],
    chest: [0.08, 0, 0],
    neck: [-0.10, 0.02, 0],
    head: [-0.14, 0.05, 0.02],
    leftUpperArm: [0.10, 0, -0.20],
    rightUpperArm: [0.10, 0, 0.20]
  },
  playfulWink: {
    hips: [0, -0.04, -0.04],
    spine: [0, 0.03, 0.025],
    chest: [0, 0.03, 0.02],
    head: [0.02, -0.08, 0.09],
    leftUpperArm: [0.05, 0, -0.22],
    rightUpperArm: [-0.06, 0, 0.24],
    rightLowerArm: [-0.24, 0, 0.10],
    wink: true
  }
};

const CORE_BONES = [
  'hips', 'spine', 'chest', 'upperChest', 'neck', 'head',
  'leftShoulder', 'rightShoulder',
  'leftUpperArm', 'rightUpperArm', 'leftLowerArm', 'rightLowerArm',
  'leftHand', 'rightHand',
  'leftUpperLeg', 'rightUpperLeg', 'leftLowerLeg', 'rightLowerLeg',
  'leftFoot', 'rightFoot'
];

const SPRING_BONE_NAMES = [
  'Bust_L', 'Bust_R', 'Glute_L', 'Glute_R',
  'Hair_Front_L', 'Hair_Front_R', 'Hair_Side_L', 'Hair_Side_R',
  'Hair_Back_1', 'Hair_Back_2', 'Hair_Back_3', 'Hair_Back_4',
  'Skirt_Front', 'Skirt_Back', 'Skirt_L', 'Skirt_R'
];

export class PhysicsAnimEngine {
  constructor(character, studioScene, wardrobe = null) {
    this.character = character;
    this.studioScene = studioScene;
    this.wardrobe = wardrobe;
    this.poseId = 'hipShift';
    this.animId = 'idleBreathing';

    this.clothPhysics = 0.72;
    this.hairBounce = 0.68;
    this.softBodyJiggle = 0.55;
    this.windBreeze = 0.18;
    this.time = 0;

    // Interactive Custom Pose Editor state
    this.customPoseMode = false;
    this.selectedCustomBone = 'leftUpperArm';
    this.customPoseDeg = {};
    CUSTOM_POSE_BONES.forEach((b) => { this.customPoseDeg[b.key] = [0, 0, 0]; });

    // Critically damped harmonic oscillator state for spring bones + GPU morph jiggle
    this.springState = new Map();
    SPRING_BONE_NAMES.forEach((n) => {
      this.springState.set(n, { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 });
    });

    // Dedicated GPU morph soft-body oscillators (work immediately with 0 extra bones)
    this.bustSpring = { y: 0, vy: 0, x: 0, vx: 0, z: 0, vz: 0 };
    this.gluteSpring = { y: 0, vy: 0, z: 0, vz: 0 };
    this.hairSway = { x: 0, vx: 0, z: 0, vz: 0 };
    this.clothSway = { x: 0, vx: 0, z: 0, vz: 0 };
    this.lastMorphDeltas = { bustLift: 0, bustSize: 0, bustSpacing: 0, gluteLift: 0, gluteProjection: 0 };

    this._prevHipZ = 0;
    this._prevSpineX = 0;

    this.activeSituationClip = null;
    this.situationTime = 0;
    this.isPlayingClip = false;

    this._tmpEuler = new THREE.Euler();
    this._tmpQuat = new THREE.Quaternion();
    this._tmpDeltaQ = new THREE.Quaternion();
    this._tmpTargetQ = new THREE.Quaternion();
    this._tmpInvWQ = new THREE.Quaternion();
  }

  setWardrobe(wardrobe) {
    this.wardrobe = wardrobe;
  }

  setPose(id) {
    this.poseId = id;
    this.customPoseMode = false;
    this.activeSituationClip = null;
    this.isPlayingClip = false;
    if (id === 'playfulWink') {
      this.character.setFaceControl('blinkRight', 0.95);
      this.character.setFaceControl('happy', 0.65);
    } else {
      this.character.setFaceControl('blinkRight', 0.0);
    }
  }

  setAnimation(id) {
    this.animId = id;
    this.activeSituationClip = null;
    this.isPlayingClip = false;
  }

  // ---- Interactive Custom Pose Editor API ----
  setCustomPoseMode(enabled) {
    this.customPoseMode = Boolean(enabled);
    if (this.customPoseMode) {
      this.activeSituationClip = null;
      this.isPlayingClip = false;
      this.applyCustomPoseImmediate(1.0);
    }
  }

  setCustomBoneAngle(boneKey, axisIdx, deg) {
    if (!this.customPoseDeg[boneKey]) this.customPoseDeg[boneKey] = [0, 0, 0];
    this.customPoseDeg[boneKey][axisIdx] = THREE.MathUtils.clamp(Number(deg) || 0, -135, 135);
    this.customPoseMode = true;
    this.activeSituationClip = null;
    this.isPlayingClip = false;
    this.applyCustomPoseImmediate(1.0);
  }

  getCustomBoneAngles(boneKey) {
    return this.customPoseDeg[boneKey] ? [...this.customPoseDeg[boneKey]] : [0, 0, 0];
  }

  resetCustomBone(boneKey) {
    this.customPoseDeg[boneKey] = [0, 0, 0];
    if (this.customPoseMode) this.applyCustomPoseImmediate(1.0);
  }

  resetAllCustomBones() {
    CUSTOM_POSE_BONES.forEach((b) => { this.customPoseDeg[b.key] = [0, 0, 0]; });
    if (this.customPoseMode) this.applyCustomPoseImmediate(1.0);
  }

  saveCustomPose(slot = 'default') {
    try {
      const payload = { version: 1, slot, angles: this.customPoseDeg };
      localStorage.setItem(`${CUSTOM_POSE_STORAGE_KEY}_${slot}`, JSON.stringify(payload));
      return true;
    } catch {
      return false;
    }
  }

  loadCustomPose(slot = 'default') {
    try {
      const raw = localStorage.getItem(`${CUSTOM_POSE_STORAGE_KEY}_${slot}`);
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      if (!parsed?.angles) return false;
      CUSTOM_POSE_BONES.forEach((b) => {
        const arr = parsed.angles[b.key];
        this.customPoseDeg[b.key] = Array.isArray(arr) && arr.length === 3
          ? [THREE.MathUtils.clamp(+arr[0] || 0, -135, 135), THREE.MathUtils.clamp(+arr[1] || 0, -135, 135), THREE.MathUtils.clamp(+arr[2] || 0, -135, 135)]
          : [0, 0, 0];
      });
      this.customPoseMode = true;
      this.applyCustomPoseImmediate(1.0);
      return true;
    } catch {
      return false;
    }
  }

  hasSavedCustomPose(slot = 'default') {
    try { return Boolean(localStorage.getItem(`${CUSTOM_POSE_STORAGE_KEY}_${slot}`)); } catch { return false; }
  }

  applyCustomPoseImmediate(alpha = 1.0) {
    const d2r = Math.PI / 180;
    for (const def of CUSTOM_POSE_BONES) {
      const bone = this.character.getBone(def.key);
      if (!bone) continue;
      const a = this.customPoseDeg[def.key] || [0, 0, 0];
      this._slerpBoneEuler(bone, [a[0] * d2r, a[1] * d2r, a[2] * d2r], alpha);
    }
  }

  playSituationClip(clip) { this.activeSituationClip = clip; this.situationTime = 0; this.isPlayingClip = true; }
  pauseSituationClip() { this.isPlayingClip = false; }
  resumeSituationClip() { if (this.activeSituationClip) this.isPlayingClip = true; }
  toggleClipPlayback() { this.isPlayingClip = !this.isPlayingClip; return this.isPlayingClip; }
  seekSituationClip(ratio) {
    if (!this.activeSituationClip) return;
    this.situationTime = THREE.MathUtils.clamp(ratio, 0, 1) * Math.max(0.1, this.activeSituationClip.duration || 1);
  }
  getSituationProgress() {
    if (!this.activeSituationClip) return 0;
    return THREE.MathUtils.clamp(this.situationTime / Math.max(0.1, this.activeSituationClip.duration || 1), 0, 1);
  }
  stopSituationClip() { this.activeSituationClip = null; this.isPlayingClip = false; }

  settlePhysics() {
    for (const [name, st] of this.springState.entries()) {
      st.x = st.y = st.z = st.vx = st.vy = st.vz = 0;
      const bone = this.character.bones.get(name);
      const rest = this.character.boneRestPos.get(name);
      const restQ = this.character.boneRestQuat?.get(name);
      if (bone && rest) bone.position.copy(rest);
      if (bone && restQ) bone.quaternion.copy(restQ);
      else if (bone) bone.rotation.set(0, 0, 0);
    }
    this.bustSpring = { y: 0, vy: 0, x: 0, vx: 0, z: 0, vz: 0 };
    this.gluteSpring = { y: 0, vy: 0, z: 0, vz: 0 };
    this.hairSway = { x: 0, vx: 0, z: 0, vz: 0 };
    this.clothSway = { x: 0, vx: 0, z: 0, vz: 0 };
    this.lastMorphDeltas = { bustLift: 0, bustSize: 0, bustSpacing: 0, gluteLift: 0, gluteProjection: 0 };
    this._applyJiggleMorphs(0, 0, 0, 0, 0);
    this.character?.materials?.updateHairSway?.({ x: 0, y: 0, z: 0 }, this.time, this.hairBounce);
    this.wardrobe?.updateClothSway?.({ x: 0, y: 0, z: 0 }, this.time, this.clothPhysics);
    if (this.character.vrm?.springBoneManager?.reset) {
      try { this.character.vrm.springBoneManager.reset(); } catch {}
    }
  }

  getMaxSpringDisplacement() {
    let maxD = Math.max(
      Math.hypot(this.bustSpring.x, this.bustSpring.y, this.bustSpring.z),
      Math.hypot(this.gluteSpring.y, this.gluteSpring.z),
      Math.hypot(this.hairSway.x, this.hairSway.z),
      Math.hypot(this.clothSway.x, this.clothSway.z)
    );
    for (const st of this.springState.values()) {
      const d = Math.hypot(st.x, st.y, st.z);
      if (d > maxD) maxD = d;
    }
    return maxD;
  }

  getSpringDebug() {
    return {
      morphDeltas: { ...this.lastMorphDeltas },
      hairSway: { x: this.hairSway.x, z: this.hairSway.z },
      clothSway: { x: this.clothSway.x, z: this.clothSway.z }
    };
  }

  _applyJiggleMorphs(dBustLift, dBustSize, dBustSpacing, dGluteLift, dGluteProj) {
    const ch = this.character;
    if (!ch?.bodyMeshes?.length || !ch.bodyState) return;
    const b = ch.bodyState;
    const apply = (key, neutral, delta) => {
      const base = (b[key] ?? neutral) - neutral;
      const val = base + delta;
      for (const mesh of ch.bodyMeshes) {
        ch._setMorphOnMesh(mesh, key, val);
      }
    };
    apply('bustLift', 0.0, dBustLift);
    apply('bustSize', 1.0, dBustSize);
    apply('bustSpacing', 0.0, dBustSpacing);
    apply('gluteLift', 0.0, dGluteLift);
    apply('gluteProjection', 1.0, dGluteProj);
  }

  _slerpBoneEuler(bone, targetEuler, alpha) {
    if (!bone) return;
    this._tmpEuler.set(targetEuler[0] || 0, targetEuler[1] || 0, targetEuler[2] || 0, 'XYZ');
    this._tmpDeltaQ.setFromEuler(this._tmpEuler);

    const restLocal = this.character.boneRestQuat?.get(bone.name);
    const restWorld = this.character.boneWorldRestQuat?.get(bone.name);
    if (restLocal && restWorld && this.character.isModularRig) {
      // Conjugate character-space delta into the bone's local rest frame:
      // targetLocal = restLocal * (restWorld^-1 * deltaWorld * restWorld)
      this._tmpInvWQ.copy(restWorld).invert();
      this._tmpQuat.copy(this._tmpInvWQ).multiply(this._tmpDeltaQ).multiply(restWorld);
      this._tmpTargetQ.copy(restLocal).multiply(this._tmpQuat);
      bone.quaternion.slerp(this._tmpTargetQ, alpha);
    } else if (restLocal) {
      this._tmpTargetQ.copy(restLocal).multiply(this._tmpDeltaQ);
      bone.quaternion.slerp(this._tmpTargetQ, alpha);
    } else {
      bone.quaternion.slerp(this._tmpDeltaQ, alpha);
    }
  }

  update(rawDelta) {
    if (!this.character?.modelScene) return;

    // Strictly clamp frame delta
    const dt = Math.min(Math.max(rawDelta, 0.0001), 1 / 30);
    this.time += dt;
    const t = this.time;
    const camWind = THREE.MathUtils.clamp(this.studioScene?.cameraWindImpulse || 0, -0.25, 0.25);

    let animHipZ = 0, animSpineX = 0, animChestY = 0, animWalk = 0, rootY = 0;

    if (this.activeSituationClip && this.activeSituationClip.frames?.length) {
      const clip = this.activeSituationClip;
      if (this.isPlayingClip) {
        this.situationTime = (this.situationTime + dt) % Math.max(0.1, clip.duration || 1);
      }
      const idx = Math.min(clip.frames.length - 1, Math.floor(this.situationTime * (clip.fps || 30)));
      const frame = clip.frames[idx];
      this.applyMocapFrame(frame, dt);
      animHipZ = frame?.bones?.hips?.[2] || 0;
      animSpineX = frame?.bones?.spine?.[0] || 0;
    } else if (this.customPoseMode) {
      const slerpAlpha = 1 - Math.pow(1 - 0.28, dt * 60);
      this.applyCustomPoseImmediate(slerpAlpha);
    } else {
      const p = POSE_DEFS[this.poseId] || POSE_DEFS.hipShift;
      let armSwing = 0;
      if (this.animId === 'idleBreathing') {
        animSpineX = Math.sin(t * 1.9) * 0.022;
        animHipZ = Math.sin(t * 0.95) * 0.012;
        animChestY = Math.sin(t * 0.95 + 0.6) * 0.014;
      } else if (this.animId === 'runwayCatwalk') {
        animWalk = Math.sin(t * 3.8) * 0.28;
        armSwing = Math.sin(t * 3.8) * 0.22;
        animHipZ = Math.sin(t * 3.8) * 0.06;
        animChestY = -Math.sin(t * 3.8) * 0.09;
        animSpineX = Math.sin(t * 7.6) * 0.022;
      } else if (this.animId === 'hipSway') {
        animHipZ = Math.sin(t * 2.5) * 0.085;
        animChestY = -Math.sin(t * 2.5 + 0.3) * 0.055;
        animSpineX = Math.sin(t * 2.5) * 0.024;
      } else if (this.animId === 'playfulTurn') {
        rootY = Math.sin(t * 1.35) * 0.65;
        animHipZ = Math.sin(t * 2.7) * 0.048;
        animChestY = -Math.sin(t * 2.7) * 0.05;
      } else if (this.animId === 'danceGroove') {
        animHipZ = Math.sin(t * 2.9) * 0.085;
        animSpineX = Math.sin(t * 5.8) * 0.042;
        animChestY = Math.sin(t * 2.9 + 0.5) * 0.09;
        armSwing = Math.sin(t * 2.9) * 0.16;
        rootY = Math.sin(t * 1.45) * 0.20;
      } else if (this.animId === 'turntable') {
        rootY = (t * 0.72) % (Math.PI * 2);
      }

      const slerpAlpha = 1 - Math.pow(1 - 0.14, dt * 60);
      for (const name of CORE_BONES) {
        const node = this.character.getBone(name);
        if (!node) continue;
        const base = p[name] || [0, 0, 0];
        if (name === 'hips') {
          this._slerpBoneEuler(node, [base[0], base[1] + animChestY * 0.45, base[2] + animHipZ], slerpAlpha);
        } else if (name === 'spine') {
          this._slerpBoneEuler(node, [base[0] + animSpineX, base[1] - animChestY * 0.35, base[2] - animHipZ * 0.55], slerpAlpha);
        } else if (name === 'chest') {
          this._slerpBoneEuler(node, [base[0] + animSpineX * 0.6, base[1] - animChestY * 0.45, base[2] - animHipZ * 0.35], slerpAlpha);
        } else if (name === 'head') {
          this._slerpBoneEuler(node, [base[0] - animSpineX * 0.5, base[1] + animChestY * 0.35, base[2] + animHipZ * 0.18], slerpAlpha);
        } else if (name === 'leftUpperArm') {
          this._slerpBoneEuler(node, [base[0] - armSwing, base[1], base[2]], slerpAlpha);
        } else if (name === 'rightUpperArm') {
          this._slerpBoneEuler(node, [base[0] + armSwing, base[1], base[2]], slerpAlpha);
        } else if (name === 'leftUpperLeg') {
          this._slerpBoneEuler(node, [base[0] + animWalk, base[1], base[2]], slerpAlpha);
        } else if (name === 'rightUpperLeg') {
          this._slerpBoneEuler(node, [base[0] - animWalk, base[1], base[2]], slerpAlpha);
        } else if (name === 'leftLowerLeg') {
          const bend = Math.max(0, animWalk) * 0.55;
          this._slerpBoneEuler(node, [base[0] + bend, base[1], base[2]], slerpAlpha);
        } else if (name === 'rightLowerLeg') {
          const bend = Math.max(0, -animWalk) * 0.55;
          this._slerpBoneEuler(node, [base[0] + bend, base[1], base[2]], slerpAlpha);
        } else {
          this._slerpBoneEuler(node, base, slerpAlpha);
        }
      }

      if (this.animId === 'turntable') {
        this.character.root.rotation.y = rootY;
      } else {
        this.character.root.rotation.y += (rootY - this.character.root.rotation.y) * (1 - Math.exp(-dt * 6));
      }
    }

    // Critically damped harmonic oscillator (omega=13.5, zeta=0.44)
    const omega = 13.5;
    const zeta = 0.44;
    const k = omega * omega;
    const c = 2.0 * zeta * omega;
    const maxDisp = 0.022;

    const accHip = THREE.MathUtils.clamp((animHipZ - this._prevHipZ) / dt, -2.5, 2.5);
    const accSpine = THREE.MathUtils.clamp((animSpineX - this._prevSpineX) / dt, -2.5, 2.5);
    this._prevHipZ = animHipZ;
    this._prevSpineX = animSpineX;

    const step = (pos, vel, target, limit = maxDisp) => {
      const a = (target - pos) * k - vel * c;
      let nv = vel + a * dt;
      if (!Number.isFinite(nv)) nv = 0;
      let np = THREE.MathUtils.clamp(pos + nv * dt, -limit, limit);
      if (!Number.isFinite(np)) np = 0;
      return [np, nv];
    };

    // 1. Update legacy/VRM spring bones if present
    for (const name of SPRING_BONE_NAMES) {
      const st = this.springState.get(name);
      const bone = this.character.bones.get(name);
      const rest = this.character.boneRestPos.get(name);
      if (!st || !bone || !rest) continue;

      const isBust = name.startsWith('Bust_');
      const isGlute = name.startsWith('Glute_');
      const isHair = name.startsWith('Hair_');
      const gain = isHair ? this.hairBounce : (isBust || isGlute ? this.softBodyJiggle : this.clothPhysics);

      const breezeX = Math.sin(t * 2.1 + name.length) * this.windBreeze * 0.012 + camWind * 0.032;
      const breezeZ = Math.cos(t * 1.6 + name.length) * this.windBreeze * 0.010;
      const tx = THREE.MathUtils.clamp((breezeX + (isBust || isGlute ? accHip * 0.008 : 0)) * gain, -maxDisp, maxDisp);
      const ty = THREE.MathUtils.clamp((accSpine * 0.012 + Math.abs(animWalk) * 0.010) * gain, -maxDisp, maxDisp);
      const tz = THREE.MathUtils.clamp((breezeZ + accSpine * 0.009) * gain, -maxDisp, maxDisp);

      [st.x, st.vx] = step(st.x, st.vx, tx);
      [st.y, st.vy] = step(st.y, st.vy, ty);
      [st.z, st.vz] = step(st.z, st.vz, tz);

      bone.position.set(rest.x + st.x, rest.y + st.y, rest.z + st.z);
    }

    // 2. Real GPU Morph Soft-Body Jiggle (works on MPFB2 53-bone skeleton with zero extra bones!)
    const jg = this.softBodyJiggle;
    const bounceTargetY = THREE.MathUtils.clamp((accSpine * 0.14 + Math.abs(animWalk) * 0.34 + Math.sin(t * 3.8) * 0.08 * (this.animId === 'none' ? 0 : 1)) * jg, -0.26, 0.26);
    const bounceTargetX = THREE.MathUtils.clamp((accHip * 0.12 + camWind * 0.32) * jg, -0.14, 0.14);
    const bounceTargetZ = THREE.MathUtils.clamp((accSpine * 0.10 + Math.cos(t * 2.6) * 0.05) * jg, -0.14, 0.14);

    [this.bustSpring.y, this.bustSpring.vy] = step(this.bustSpring.y, this.bustSpring.vy, bounceTargetY, 0.28);
    [this.bustSpring.x, this.bustSpring.vx] = step(this.bustSpring.x, this.bustSpring.vx, bounceTargetX, 0.16);
    [this.bustSpring.z, this.bustSpring.vz] = step(this.bustSpring.z, this.bustSpring.vz, bounceTargetZ, 0.16);

    [this.gluteSpring.y, this.gluteSpring.vy] = step(this.gluteSpring.y, this.gluteSpring.vy, -bounceTargetY * 0.85, 0.24);
    [this.gluteSpring.z, this.gluteSpring.vz] = step(this.gluteSpring.z, this.gluteSpring.vz, bounceTargetZ * 0.9, 0.16);

    if (this.character.isModularRig && jg > 0.001) {
      const dBustLift = THREE.MathUtils.clamp(this.bustSpring.y * 0.95, -0.22, 0.22);
      const dBustSize = THREE.MathUtils.clamp(this.bustSpring.z * 0.55, -0.10, 0.10);
      const dBustSpacing = THREE.MathUtils.clamp(this.bustSpring.x * 0.65, -0.12, 0.12);
      const dGluteLift = THREE.MathUtils.clamp(this.gluteSpring.y * 0.85, -0.20, 0.20);
      const dGluteProj = THREE.MathUtils.clamp(this.gluteSpring.z * 0.65, -0.12, 0.12);
      this.lastMorphDeltas = { bustLift: dBustLift, bustSize: dBustSize, bustSpacing: dBustSpacing, gluteLift: dGluteLift, gluteProjection: dGluteProj };
      this._applyJiggleMorphs(dBustLift, dBustSize, dBustSpacing, dGluteLift, dGluteProj);
    }

    // 3. GPU Hair & Cloth Vertex Sway Uniforms (smooth real-time sway during poses, loops & camera orbit)
    const windX = Math.sin(t * 2.15) * this.windBreeze * 0.06 + camWind * 0.14 + accHip * 0.03;
    const windZ = Math.cos(t * 1.65) * this.windBreeze * 0.04 + accSpine * 0.025;
    [this.hairSway.x, this.hairSway.vx] = step(this.hairSway.x, this.hairSway.vx, windX, 0.045);
    [this.hairSway.z, this.hairSway.vz] = step(this.hairSway.z, this.hairSway.vz, windZ, 0.035);
    [this.clothSway.x, this.clothSway.vx] = step(this.clothSway.x, this.clothSway.vx, windX * 0.8 + animHipZ * 0.14, 0.032);
    [this.clothSway.z, this.clothSway.vz] = step(this.clothSway.z, this.clothSway.vz, windZ * 0.8 + animWalk * 0.06, 0.028);

    this.character?.materials?.updateHairSway?.(this.hairSway, t, this.hairBounce);
    this.wardrobe?.updateClothSway?.(this.clothSway, t, this.clothPhysics);

    // Update VRM spring bones safely if a VRM is active
    if (this.character.vrm) {
      if (this.character.vrm.springBoneManager) {
        const vWindX = Math.sin(t * 1.7) * 0.25 * this.windBreeze + camWind * this.clothPhysics;
        const vWindZ = Math.cos(t * 1.3) * 0.18 * this.windBreeze + Math.abs(camWind) * 0.4 * this.clothPhysics;
        this.character.vrm.springBoneManager.joints.forEach((joint) => {
          if (joint.settings) {
            joint.settings.gravityDir.set(vWindX, -1.0, vWindZ).normalize();
            const isHair = /hair|bang|tail|ribbon/i.test(joint.bone?.name || '');
            joint.settings.gravityPower = 0.22 + (isHair ? this.hairBounce : this.clothPhysics) * 0.85;
            joint.settings.dragForce = Math.max(0.45, Math.min(0.92, joint.settings.dragForce ?? 0.55));
          }
        });
      }
      this.character.vrm.update(dt);
    }
  }

  applyMocapFrame(frame, dt = 1 / 60) {
    if (!frame) return;
    const alpha = 1 - Math.pow(1 - 0.24, Math.min(dt, 1 / 30) * 60);
    if (frame.quats) {
      Object.entries(frame.quats).forEach(([k, qArr]) => {
        const node = this.character.getBone(k);
        if (!node || !qArr) return;
        this._tmpQuat.set(qArr[0], qArr[1], qArr[2], qArr[3]).normalize();
        node.quaternion.slerp(this._tmpQuat, alpha);
      });
    } else if (frame.bones) {
      Object.entries(frame.bones).forEach(([k, e]) => this._slerpBoneEuler(this.character.getBone(k), e, alpha));
    }
    if (frame.expressions) {
      Object.entries(frame.expressions).forEach(([k, v]) => this.character.setFaceControl(k, v));
    }
  }
}