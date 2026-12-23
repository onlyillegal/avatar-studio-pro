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

// Normalized humanoid poses (quaternion-slerped on both modular GLB & VRM rigs)
const POSE_DEFS = {
  aPose: { leftUpperArm: [0, 0, 0.08], rightUpperArm: [0, 0, -0.08] },
  hipShift: {
    hips: [0.02, -0.06, 0.08], spine: [-0.02, 0.04, -0.06], chest: [0, 0.06, -0.04], head: [0, -0.10, 0.04],
    leftUpperArm: [0, 0.05, 0.06], rightUpperArm: [0, -0.05, -0.12], leftLowerArm: [0, 0, 0.14], rightLowerArm: [0, 0, -0.22]
  },
  runway: {
    hips: [0, -0.10, -0.08], spine: [0.02, 0.12, 0.06], chest: [0, -0.14, 0.02], head: [0, 0.14, 0],
    leftUpperLeg: [-0.14, 0, 0.03], rightUpperLeg: [0.12, 0, -0.03], leftLowerLeg: [0.10, 0, 0]
  },
  overShoulder: {
    hips: [0, -0.46, 0.04], spine: [-0.04, 0.30, 0], chest: [-0.02, 0.28, 0], head: [0, 0.50, 0.04]
  },
  handsOnHips: {
    hips: [0, 0, 0.05], spine: [-0.02, 0, -0.04],
    leftUpperArm: [0.08, 0.18, 0.35], rightUpperArm: [0.08, -0.18, -0.35],
    leftLowerArm: [-0.25, 0, -0.68], rightLowerArm: [-0.25, 0, 0.68]
  },
  alluringArch: {
    hips: [-0.12, 0.04, 0.05], spine: [-0.14, 0, -0.04], chest: [-0.12, -0.05, 0], head: [-0.06, 0.10, 0.05]
  },
  seated: {
    hips: [0.06, 0, 0], spine: [-0.06, 0, 0],
    leftUpperLeg: [-1.25, -0.06, 0], rightUpperLeg: [-1.25, 0.06, 0],
    leftLowerLeg: [1.30, 0, 0], rightLowerLeg: [1.30, 0, 0]
  },
  kneeling: {
    spine: [-0.08, 0, 0], leftUpperLeg: [-0.45, 0, -0.03], rightUpperLeg: [-0.90, 0, 0.03],
    leftLowerLeg: [1.72, 0, 0], rightLowerLeg: [1.46, 0, 0]
  },
  pinUp: {
    hips: [0.04, 0.10, 0.08], spine: [-0.05, -0.08, -0.07], chest: [-0.04, 0.15, 0], head: [0, -0.16, 0.07],
    rightUpperLeg: [-0.16, 0.10, 0.06], rightLowerLeg: [0.36, 0, 0]
  },
  armsOverhead: {
    spine: [-0.08, 0, -0.02], chest: [-0.08, 0, 0],
    leftUpperArm: [0, 0, -2.4], rightUpperArm: [0, 0, 2.4]
  },
  leanForward: {
    hips: [0.14, 0, 0.03], spine: [0.15, 0, -0.02], chest: [0.10, 0, 0], head: [-0.22, 0.06, 0.03]
  },
  playfulWink: {
    hips: [0, -0.05, -0.05], spine: [0, 0.05, 0.04], head: [0, -0.08, 0.10], wink: true
  }
};

const CORE_BONES = [
  'hips', 'spine', 'chest', 'upperChest', 'neck', 'head',
  'leftUpperArm', 'rightUpperArm', 'leftLowerArm', 'rightLowerArm',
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
  constructor(character, studioScene) {
    this.character = character;
    this.studioScene = studioScene;
    this.poseId = 'hipShift';
    this.animId = 'idleBreathing';

    this.clothPhysics = 0.72;
    this.hairBounce = 0.68;
    this.softBodyJiggle = 0.55;
    this.windBreeze = 0.18;
    this.time = 0;

    // Critically damped harmonic oscillator state per spring bone (omega=13.5, zeta=0.44, clamped ±0.022m)
    this.springState = new Map();
    SPRING_BONE_NAMES.forEach((n) => {
      this.springState.set(n, { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 });
    });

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

  setPose(id) {
    this.poseId = id;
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
    if (this.character.vrm?.springBoneManager?.reset) {
      try { this.character.vrm.springBoneManager.reset(); } catch {}
    }
  }

  getMaxSpringDisplacement() {
    let maxD = 0;
    for (const st of this.springState.values()) {
      const d = Math.hypot(st.x, st.y, st.z);
      if (d > maxD) maxD = d;
    }
    return maxD;
  }

  _slerpBoneEuler(bone, targetEuler, alpha) {
    if (!bone) return;
    this._tmpEuler.set(targetEuler[0] || 0, targetEuler[1] || 0, targetEuler[2] || 0, 'XYZ');
    this._tmpDeltaQ.setFromEuler(this._tmpEuler);

    const restLocal = this.character.boneRestQuat?.get(bone.name);
    const restWorld = this.character.boneWorldRestQuat?.get(bone.name);
    if (restLocal && restWorld && this.character.isModularRig) {
      // Conjugate world/character-space delta into the bone's local rest frame:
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

    let animHipZ = 0, animSpineX = 0, animWalk = 0, rootY = 0;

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
    } else {
      const p = POSE_DEFS[this.poseId] || POSE_DEFS.hipShift;
      if (this.animId === 'idleBreathing') {
        animSpineX = Math.sin(t * 1.9) * 0.022;
      } else if (this.animId === 'runwayCatwalk') {
        animWalk = Math.sin(t * 3.8) * 0.30;
        animHipZ = Math.sin(t * 3.8) * 0.075;
        animSpineX = Math.sin(t * 7.6) * 0.020;
      } else if (this.animId === 'hipSway') {
        animHipZ = Math.sin(t * 2.5) * 0.11;
        animSpineX = Math.sin(t * 2.5) * 0.028;
      } else if (this.animId === 'playfulTurn') {
        rootY = Math.sin(t * 1.35) * 0.65;
        animHipZ = Math.sin(t * 2.7) * 0.055;
      } else if (this.animId === 'danceGroove') {
        animHipZ = Math.sin(t * 2.8) * 0.10;
        animSpineX = Math.sin(t * 5.6) * 0.045;
        rootY = Math.sin(t * 1.4) * 0.22;
      } else if (this.animId === 'turntable') {
        rootY = (t * 0.72) % (Math.PI * 2);
      }

      const slerpAlpha = 1 - Math.pow(1 - 0.14, dt * 60);
      for (const name of CORE_BONES) {
        const node = this.character.getBone(name);
        if (!node) continue;
        const base = p[name] || [0, 0, 0];
        if (name === 'hips') {
          this._slerpBoneEuler(node, [base[0], base[1], base[2] + animHipZ], slerpAlpha);
        } else if (name === 'spine') {
          this._slerpBoneEuler(node, [base[0] + animSpineX, base[1], base[2] - animHipZ * 0.55], slerpAlpha);
        } else if (name === 'leftUpperLeg') {
          this._slerpBoneEuler(node, [base[0] + animWalk, base[1], base[2]], slerpAlpha);
        } else if (name === 'rightUpperLeg') {
          this._slerpBoneEuler(node, [base[0] - animWalk, base[1], base[2]], slerpAlpha);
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

    // Critically damped harmonic oscillator for all 16 spring bones (omega=13.5, zeta=0.44, max ±0.022m)
    const omega = 13.5;
    const zeta = 0.44;
    const k = omega * omega;
    const c = 2.0 * zeta * omega;
    const maxDisp = 0.022;

    const accHip = THREE.MathUtils.clamp((animHipZ - this._prevHipZ) / dt, -2.5, 2.5);
    const accSpine = THREE.MathUtils.clamp((animSpineX - this._prevSpineX) / dt, -2.5, 2.5);
    this._prevHipZ = animHipZ;
    this._prevSpineX = animSpineX;

    const step = (pos, vel, target) => {
      const a = (target - pos) * k - vel * c;
      let nv = vel + a * dt;
      if (!Number.isFinite(nv)) nv = 0;
      let np = THREE.MathUtils.clamp(pos + nv * dt, -maxDisp, maxDisp);
      if (!Number.isFinite(np)) np = 0;
      return [np, nv];
    };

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

    // Update VRM spring bones safely if a VRM is active
    if (this.character.vrm) {
      if (this.character.vrm.springBoneManager) {
        const windX = Math.sin(t * 1.7) * 0.25 * this.windBreeze + camWind * this.clothPhysics;
        const windZ = Math.cos(t * 1.3) * 0.18 * this.windBreeze + Math.abs(camWind) * 0.4 * this.clothPhysics;
        this.character.vrm.springBoneManager.joints.forEach((joint) => {
          if (joint.settings) {
            joint.settings.gravityDir.set(windX, -1.0, windZ).normalize();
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