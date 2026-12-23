import * as THREE from 'three';

export const POSES = [
  { id: 'hipShift', label: 'Hip-Shift Casual' }, { id: 'runway', label: 'Runway Stance' },
  { id: 'overShoulder', label: 'Over-Shoulder' }, { id: 'seated', label: 'Seated Relaxed' },
  { id: 'kneeling', label: 'Kneeling Grace' }, { id: 'archStretch', label: 'Arch Stretch' },
  { id: 'glamour', label: 'Glamour Pin-up' }, { id: 'handsOnHips', label: 'Hands-on-Hips' },
  { id: 'aPose', label: 'Studio A-Pose' }, { id: 'tPose', label: 'T-Pose' },
  { id: 'shyWave', label: 'Shy Wave' }, { id: 'confident', label: 'Confident Lean' }
];

export const ANIMATIONS = [
  { id: 'idleBreathing', label: 'Idle Breathing' }, { id: 'runwayCatwalk', label: 'Runway Catwalk' },
  { id: 'hipSway', label: 'Hip Sway' }, { id: 'playfulTurn', label: 'Playful Turn' },
  { id: 'danceGroove', label: 'Dance Groove' }, { id: 'turntable', label: '360° Turntable' }
];

const POSE_DEFS = {
  hipShift: { hips: [0, 0, 0.06], spine: [0, 0, -0.05], chest: [0, 0.05, -0.03], head: [0, -0.1, 0.03], lArm: [0, 0, 1.25], rArm: [0, 0, -1.18], lLowArm: [0, 0.25, 0], rLowArm: [0, -0.35, 0] },
  runway: { hips: [0, -0.08, -0.08], spine: [0.02, 0.12, 0.06], chest: [0, -0.16, 0.02], head: [0, 0.18, 0], lArm: [0, 0, 1.22], rArm: [0, 0, -1.12], lLeg: [-0.16, 0, 0.03], rLeg: [0.14, 0, -0.04] },
  overShoulder: { hips: [0, -0.5, 0.04], spine: [0, 0.34, 0], chest: [0, 0.28, 0], head: [0, 0.56, 0.05], lArm: [0, 0, 1.25], rArm: [0, 0, -1.25] },
  seated: { hips: [0, 0, 0], lLeg: [-1.35, 0, 0], rLeg: [-1.35, 0, 0], lKnee: [1.4, 0, 0], rKnee: [1.4, 0, 0], lArm: [0, 0, 1.2], rArm: [0, 0, -1.2] },
  kneeling: { spine: [-0.08, 0, 0], lLeg: [-0.5, 0, 0], rLeg: [-0.95, 0, 0], lKnee: [1.8, 0, 0], rKnee: [1.5, 0, 0], lArm: [0, 0, 1.18], rArm: [0, 0, -1.18] },
  archStretch: { spine: [-0.18, 0, 0], chest: [-0.16, 0, 0], head: [-0.12, 0, 0], lArm: [0, 0, -0.8], rArm: [0, 0, 0.8] },
  glamour: { hips: [0, 0.1, 0.09], spine: [0, -0.1, -0.07], chest: [0, 0.2, 0], head: [0, -0.18, 0.08], lArm: [0, 0, 1.1], rArm: [0, 0, -0.8], rLowArm: [0, -0.9, 0] },
  handsOnHips: { hips: [0, 0, 0.04], spine: [0, 0, -0.03], lArm: [0, 0.2, 0.72], rArm: [0, -0.2, -0.72], lLowArm: [0, 1.25, 0], rLowArm: [0, -1.25, 0] },
  aPose: { lArm: [0, 0, 1.15], rArm: [0, 0, -1.15] },
  tPose: {},
  shyWave: { hips: [0, 0, -0.05], head: [0, 0, 0.1], lArm: [0, 0, 1.25], rArm: [0, 0, 0.45], rLowArm: [0, -0.95, 0] },
  confident: { hips: [0, 0, 0.06], spine: [-0.06, 0, -0.04], head: [0, 0.1, 0], lArm: [0, 0, 0.92], rArm: [0, 0, -1.18], lLowArm: [0, 0.8, 0] }
};

export class PhysicsAnimEngine {
  constructor(character, studioScene) {
    this.character = character; this.studioScene = studioScene;
    this.poseId = 'hipShift'; this.animId = 'idleBreathing';
    this.clothPhysics = 0.72; this.hairBounce = 0.68; this.softBodyJiggle = 0.55; this.windBreeze = 0.18;
    this.time = 0;
    this.jiggle = { chestY: 0, chestVy: 0, chestX: 0, chestVx: 0 };
    this.activeSituationClip = null; this.situationTime = 0;
  }

  setPose(id) { this.poseId = id; this.activeSituationClip = null; }
  setAnimation(id) { this.animId = id; this.activeSituationClip = null; }
  playSituationClip(clip) { this.activeSituationClip = clip; this.situationTime = 0; }
  stopSituationClip() { this.activeSituationClip = null; }

  lerpBoneEuler(bone, target, rate, dt) {
    if (!bone) return;
    const t = 1 - Math.exp(-dt * rate);
    bone.rotation.x += ((target[0] || 0) - bone.rotation.x) * t;
    bone.rotation.y += ((target[1] || 0) - bone.rotation.y) * t;
    bone.rotation.z += ((target[2] || 0) - bone.rotation.z) * t;
  }

  update(dt) {
    const vrm = this.character.vrm; if (!vrm) return;
    this.time += dt; const t = this.time;
    const spinVel = THREE.MathUtils.clamp(this.studioScene?.angularVelocity || 0, -6, 6);

    if (this.activeSituationClip && this.activeSituationClip.frames?.length) {
      const clip = this.activeSituationClip;
      this.situationTime = (this.situationTime + dt) % Math.max(0.1, clip.duration || 1);
      const idx = Math.min(clip.frames.length - 1, Math.floor(this.situationTime * (clip.fps || 30)));
      this.applyMocapFrame(clip.frames[idx], dt);
    } else {
      const p = POSE_DEFS[this.poseId] || POSE_DEFS.hipShift;
      let animHipZ = 0, animSpineX = 0, animWalk = 0, rootY = 0;
      if (this.animId === 'idleBreathing') animSpineX = Math.sin(t * 1.9) * 0.025;
      else if (this.animId === 'runwayCatwalk') { animWalk = Math.sin(t * 3.8) * 0.34; animHipZ = Math.sin(t * 3.8) * 0.08; animSpineX = Math.sin(t * 7.6) * 0.02; }
      else if (this.animId === 'hipSway') { animHipZ = Math.sin(t * 2.5) * 0.12; animSpineX = Math.sin(t * 2.5) * 0.03; }
      else if (this.animId === 'playfulTurn') { rootY = Math.sin(t * 1.35) * 0.65; animHipZ = Math.sin(t * 2.7) * 0.06; }
      else if (this.animId === 'danceGroove') { animHipZ = Math.sin(t * 2.8) * 0.11; animSpineX = Math.sin(t * 5.6) * 0.05; rootY = Math.sin(t * 1.4) * 0.25; }
      else if (this.animId === 'turntable') rootY = (t * 0.72) % (Math.PI * 2);

      const b = (n) => this.character.getBone(n);
      this.lerpBoneEuler(b('hips'), [p.hips?.[0] || 0, p.hips?.[1] || 0, (p.hips?.[2] || 0) + animHipZ], 8, dt);
      this.lerpBoneEuler(b('spine'), [(p.spine?.[0] || 0) + animSpineX, p.spine?.[1] || 0, (p.spine?.[2] || 0) - animHipZ * 0.55], 8, dt);
      this.lerpBoneEuler(b('chest'), p.chest || [0, 0, 0], 8, dt);
      this.lerpBoneEuler(b('head'), p.head || [0, 0, 0], 8, dt);
      this.lerpBoneEuler(b('leftUpperArm'), p.lArm || [0, 0, 1.15], 8, dt);
      this.lerpBoneEuler(b('rightUpperArm'), p.rArm || [0, 0, -1.15], 8, dt);
      this.lerpBoneEuler(b('leftLowerArm'), p.lLowArm || [0, 0.15, 0], 8, dt);
      this.lerpBoneEuler(b('rightLowerArm'), p.rLowArm || [0, -0.15, 0], 8, dt);
      this.lerpBoneEuler(b('leftUpperLeg'), [(p.lLeg?.[0] || 0) + animWalk, 0, p.lLeg?.[2] || 0], 8, dt);
      this.lerpBoneEuler(b('rightUpperLeg'), [(p.rLeg?.[0] || 0) - animWalk, 0, p.rLeg?.[2] || 0], 8, dt);
      this.lerpBoneEuler(b('leftLowerLeg'), p.lKnee || [0, 0, 0], 8, dt);
      this.lerpBoneEuler(b('rightLowerLeg'), p.rKnee || [0, 0, 0], 8, dt);

      if (this.animId === 'turntable') this.character.root.rotation.y = rootY;
      else this.character.root.rotation.y += (rootY - this.character.root.rotation.y) * (1 - Math.exp(-dt * 6));

      const k = 36, c = 6.2;
      this.jiggle.chestVy += (((animSpineX * 2.2 + Math.abs(animWalk) * 0.4) * this.softBodyJiggle - this.jiggle.chestY) * k - this.jiggle.chestVy * c) * dt;
      this.jiggle.chestY = THREE.MathUtils.clamp(this.jiggle.chestY + this.jiggle.chestVy * dt, -0.12, 0.12);
      this.jiggle.chestVx += (((spinVel * 0.14 + animHipZ * 1.6) * this.softBodyJiggle - this.jiggle.chestX) * k - this.jiggle.chestVx * c) * dt;
      this.jiggle.chestX = THREE.MathUtils.clamp(this.jiggle.chestX + this.jiggle.chestVx * dt, -0.12, 0.12);
      const upperChest = b('upperChest') || b('chest');
      if (upperChest && this.softBodyJiggle > 0.01) {
        upperChest.rotation.x += this.jiggle.chestY * 0.4;
        upperChest.rotation.z += this.jiggle.chestX * 0.28;
      }
    }

    if (vrm.springBoneManager) {
      const windX = Math.sin(t * 1.7) * 0.35 * this.windBreeze + spinVel * 0.22 * this.clothPhysics;
      const windZ = Math.cos(t * 1.3) * 0.25 * this.windBreeze + Math.abs(spinVel) * 0.16 * this.clothPhysics;
      vrm.springBoneManager.joints.forEach((joint) => {
        if (joint.settings) {
          joint.settings.gravityDir.set(windX, -1.0, windZ).normalize();
          const isHair = /hair|bang|tail|ribbon/i.test(joint.bone?.name || '');
          joint.settings.gravityPower = 0.25 + (isHair ? this.hairBounce : this.clothPhysics) * 0.9;
        }
      });
    }
    vrm.update(dt);
  }

  applyMocapFrame(frame, dt) {
    if (!frame) return;
    const b = (n) => this.character.getBone(n);
    if (frame.bones) Object.entries(frame.bones).forEach(([k, e]) => this.lerpBoneEuler(b(k), e, 14, dt));
    if (frame.expressions && this.character.vrm?.expressionManager) {
      const expr = this.character.vrm.expressionManager;
      Object.entries(frame.expressions).forEach(([k, v]) => { try { expr.setValue(k, v); } catch {} });
      expr.update();
    }
  }
}