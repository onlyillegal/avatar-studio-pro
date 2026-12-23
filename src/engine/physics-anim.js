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

// Normalized VRM bone Euler target poses (converted to Quaternions and slerped)
const POSE_DEFS = {
  aPose: {
    leftUpperArm: [0, 0, 1.15],
    rightUpperArm: [0, 0, -1.15]
  },
  hipShift: {
    hips: [0.02, -0.06, 0.08],
    spine: [-0.02, 0.04, -0.06],
    chest: [0, 0.06, -0.04],
    head: [0, -0.10, 0.04],
    leftUpperArm: [0, 0.08, 1.24],
    rightUpperArm: [0, -0.10, -1.08],
    leftLowerArm: [0, 0.28, 0],
    rightLowerArm: [0, -0.45, 0],
    leftUpperLeg: [-0.04, 0, -0.04],
    rightUpperLeg: [0.06, 0, 0.04]
  },
  runway: {
    hips: [0, -0.10, -0.09],
    spine: [0.02, 0.14, 0.07],
    chest: [0, -0.18, 0.02],
    head: [0, 0.16, 0],
    leftUpperArm: [0.08, 0, 1.20],
    rightUpperArm: [-0.08, 0, -1.16],
    leftLowerArm: [0, 0.22, 0],
    rightLowerArm: [0, -0.22, 0],
    leftUpperLeg: [-0.18, 0, 0.04],
    rightUpperLeg: [0.16, 0, -0.04],
    leftLowerLeg: [0.12, 0, 0]
  },
  overShoulder: {
    hips: [0, -0.52, 0.05],
    spine: [-0.04, 0.34, 0],
    chest: [-0.02, 0.30, 0],
    head: [0, 0.56, 0.05],
    leftUpperArm: [0, 0, 1.25],
    rightUpperArm: [0, 0, -1.20],
    leftLowerArm: [0, 0.20, 0],
    rightLowerArm: [0, -0.30, 0]
  },
  handsOnHips: {
    hips: [0, 0, 0.06],
    spine: [-0.03, 0, -0.04],
    chest: [0, 0, -0.02],
    head: [0, 0.06, 0.02],
    leftUpperArm: [0.05, 0.24, 0.72],
    rightUpperArm: [0.05, -0.24, -0.72],
    leftLowerArm: [0, 1.28, 0.12],
    rightLowerArm: [0, -1.28, -0.12]
  },
  alluringArch: {
    hips: [-0.14, 0.04, 0.06],
    spine: [-0.16, 0, -0.04],
    chest: [-0.16, -0.06, 0],
    head: [-0.06, 0.10, 0.05],
    leftUpperArm: [-0.10, 0, 1.18],
    rightUpperArm: [-0.15, 0, -0.95],
    leftLowerArm: [0, 0.35, 0],
    rightLowerArm: [0, -0.82, 0],
    leftUpperLeg: [0.12, 0, -0.04],
    rightUpperLeg: [-0.08, 0, 0.04]
  },
  seated: {
    hips: [0.06, 0, 0],
    spine: [-0.06, 0, 0],
    leftUpperLeg: [-1.36, -0.08, 0],
    rightUpperLeg: [-1.36, 0.08, 0],
    leftLowerLeg: [1.42, 0, 0],
    rightLowerLeg: [1.42, 0, 0],
    leftUpperArm: [0.15, 0, 1.18],
    rightUpperArm: [0.15, 0, -1.18],
    leftLowerArm: [0, 0.45, 0],
    rightLowerArm: [0, -0.45, 0]
  },
  kneeling: {
    hips: [0.05, 0, 0],
    spine: [-0.08, 0, 0],
    chest: [-0.04, 0, 0],
    leftUpperLeg: [-0.48, 0, -0.04],
    rightUpperLeg: [-0.96, 0, 0.04],
    leftLowerLeg: [1.82, 0, 0],
    rightLowerLeg: [1.54, 0, 0],
    leftUpperArm: [0, 0, 1.16],
    rightUpperArm: [0, 0, -1.16]
  },
  pinUp: {
    hips: [0.04, 0.12, 0.10],
    spine: [-0.05, -0.10, -0.08],
    chest: [-0.04, 0.18, 0],
    head: [0, -0.18, 0.08],
    leftUpperArm: [0, 0, 1.12],
    rightUpperArm: [-0.15, -0.25, -0.74],
    leftLowerArm: [0, 0.40, 0],
    rightLowerArm: [0, -1.05, 0],
    leftUpperLeg: [-0.06, 0, -0.03],
    rightUpperLeg: [-0.18, 0.12, 0.08],
    rightLowerLeg: [0.42, 0, 0]
  },
  armsOverhead: {
    hips: [-0.04, 0, 0.04],
    spine: [-0.10, 0, -0.03],
    chest: [-0.10, 0, 0],
    head: [-0.08, 0, 0.03],
    leftUpperArm: [0, 0, -0.68],
    rightUpperArm: [0, 0, 0.68],
    leftLowerArm: [0, -0.42, 0],
    rightLowerArm: [0, 0.42, 0]
  },
  leanForward: {
    hips: [0.16, 0, 0.04],
    spine: [0.18, 0, -0.02],
    chest: [0.12, 0, 0],
    head: [-0.26, 0.08, 0.04],
    leftUpperArm: [0.12, 0, 1.16],
    rightUpperArm: [0.12, 0, -1.16],
    leftLowerArm: [0, 0.55, 0],
    rightLowerArm: [0, -0.55, 0]
  },
  playfulWink: {
    hips: [0, -0.06, -0.06],
    spine: [0, 0.06, 0.05],
    head: [0, -0.10, 0.12],
    leftUpperArm: [0, 0, 1.24],
    rightUpperArm: [-0.20, -0.35, -0.58],
    rightLowerArm: [0, -1.25, 0],
    leftLowerArm: [0, 0.25, 0],
    wink: true
  }
};

const BONE_NAMES = [
  'hips', 'spine', 'chest', 'upperChest', 'neck', 'head',
  'leftUpperArm', 'rightUpperArm', 'leftLowerArm', 'rightLowerArm',
  'leftUpperLeg', 'rightUpperLeg', 'leftLowerLeg', 'rightLowerLeg',
  'leftFoot', 'rightFoot'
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

    // Calibrated harmonic spring-damper solver (omega=14, zeta=0.42, clamped ±0.022m)
    this.jiggle = {
      bx: 0, bvx: 0,
      by: 0, bvy: 0,
      bz: 0, bvz: 0,
      gx: 0, gvx: 0,
      gy: 0, gvy: 0
    };
    this._prevHipZ = 0;
    this._prevSpineX = 0;

    this.activeSituationClip = null;
    this.situationTime = 0;
    this.isPlayingClip = false;

    this._tmpEuler = new THREE.Euler();
    this._tmpQuat = new THREE.Quaternion();
    this._initializedVRM = null;
  }

  setPose(id) {
    this.poseId = id;
    this.activeSituationClip = null;
    this.isPlayingClip = false;
    if (this.character?.vrm?.expressionManager) {
      if (id === 'playfulWink') {
        try {
          this.character.vrm.expressionManager.setValue('blinkRight', 0.95);
          this.character.vrm.expressionManager.setValue('happy', 0.65);
          this.character.vrm.expressionManager.update();
        } catch {}
      } else {
        this.character.applyFaceState();
      }
    }
  }

  setAnimation(id) {
    this.animId = id;
    this.activeSituationClip = null;
    this.isPlayingClip = false;
  }

  playSituationClip(clip) {
    this.activeSituationClip = clip;
    this.situationTime = 0;
    this.isPlayingClip = true;
  }

  pauseSituationClip() { this.isPlayingClip = false; }
  resumeSituationClip() { if (this.activeSituationClip) this.isPlayingClip = true; }
  toggleClipPlayback() { this.isPlayingClip = !this.isPlayingClip; return this.isPlayingClip; }

  seekSituationClip(ratio) {
    if (!this.activeSituationClip) return;
    const dur = Math.max(0.1, this.activeSituationClip.duration || 1);
    this.situationTime = THREE.MathUtils.clamp(ratio, 0, 1) * dur;
  }

  getSituationProgress() {
    if (!this.activeSituationClip) return 0;
    return THREE.MathUtils.clamp(this.situationTime / Math.max(0.1, this.activeSituationClip.duration || 1), 0, 1);
  }

  stopSituationClip() {
    this.activeSituationClip = null;
    this.isPlayingClip = false;
  }

  settlePhysics() {
    Object.keys(this.jiggle).forEach((k) => { this.jiggle[k] = 0; });
    this.character?.setJiggleDisplacement(0, 0, 0, 0, 0);
    const vrm = this.character?.vrm;
    if (vrm?.springBoneManager?.reset) {
      try { vrm.springBoneManager.reset(); } catch {}
    }
  }

  _configureSpringBones(vrm) {
    if (!vrm?.springBoneManager) return;
    this._initializedVRM = vrm;
    // Normalize damping & stiffness so hair/cloth never explode across any VRM
    vrm.springBoneManager.joints.forEach((joint) => {
      if (joint.settings) {
        joint.settings.dragForce = Math.max(0.45, Math.min(0.92, joint.settings.dragForce ?? 0.55));
        joint.settings.stiffness = Math.min(1.2, Math.max(0.25, joint.settings.stiffness ?? 0.8));
        if ('stiffnessForce' in joint.settings) {
          joint.settings.stiffnessForce = Math.min(1.2, Math.max(0.25, joint.settings.stiffnessForce ?? 0.8));
        }
      }
    });
  }

  _slerpBoneEuler(bone, targetEuler, alpha = 0.14) {
    if (!bone) return;
    this._tmpEuler.set(targetEuler[0] || 0, targetEuler[1] || 0, targetEuler[2] || 0, 'XYZ');
    this._tmpQuat.setFromEuler(this._tmpEuler);
    bone.quaternion.slerp(this._tmpQuat, alpha);
  }

  update(rawDelta) {
    const vrm = this.character?.vrm;
    if (!vrm) return;

    // Strictly clamp delta time to prevent physics spikes
    const dt = Math.min(Math.max(rawDelta, 0.0001), 1 / 30);
    if (this._initializedVRM !== vrm) {
      this._configureSpringBones(vrm);
    }

    this.time += dt;
    const t = this.time;
    const camWind = THREE.MathUtils.clamp(this.studioScene?.cameraWindImpulse || 0, -0.25, 0.25);

    let animHipZ = 0;
    let animSpineX = 0;
    let animWalk = 0;
    let rootY = 0;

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
        animSpineX = Math.sin(t * 1.9) * 0.025;
      } else if (this.animId === 'runwayCatwalk') {
        animWalk = Math.sin(t * 3.8) * 0.34;
        animHipZ = Math.sin(t * 3.8) * 0.085;
        animSpineX = Math.sin(t * 7.6) * 0.024;
      } else if (this.animId === 'hipSway') {
        animHipZ = Math.sin(t * 2.5) * 0.13;
        animSpineX = Math.sin(t * 2.5) * 0.032;
      } else if (this.animId === 'playfulTurn') {
        rootY = Math.sin(t * 1.35) * 0.65;
        animHipZ = Math.sin(t * 2.7) * 0.065;
      } else if (this.animId === 'danceGroove') {
        animHipZ = Math.sin(t * 2.8) * 0.12;
        animSpineX = Math.sin(t * 5.6) * 0.055;
        rootY = Math.sin(t * 1.4) * 0.25;
      } else if (this.animId === 'turntable') {
        rootY = (t * 0.72) % (Math.PI * 2);
      }

      const slerpAlpha = 1 - Math.pow(1 - 0.14, dt * 60);
      const b = (n) => this.character.getBone(n);

      for (const name of BONE_NAMES) {
        const node = b(name);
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
        } else if (name === 'leftUpperArm' && !p.leftUpperArm) {
          this._slerpBoneEuler(node, [0, 0, 1.15], slerpAlpha);
        } else if (name === 'rightUpperArm' && !p.rightUpperArm) {
          this._slerpBoneEuler(node, [0, 0, -1.15], slerpAlpha);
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

    // Harmonic spring-damper soft-body jiggle (omega = 14.0, zeta = 0.42, clamp ±0.022m)
    const omega = 14.0;
    const zeta = 0.42;
    const k = omega * omega;
    const c = 2.0 * zeta * omega;
    const maxDisp = 0.022;

    const accHip = (animHipZ - this._prevHipZ) / dt;
    const accSpine = (animSpineX - this._prevSpineX) / dt;
    this._prevHipZ = animHipZ;
    this._prevSpineX = animSpineX;

    const gain = this.softBodyJiggle;
    const driveY = THREE.MathUtils.clamp((accSpine * 0.055 + Math.abs(animWalk) * 0.028) * gain, -0.8, 0.8);
    const driveX = THREE.MathUtils.clamp((accHip * 0.045 + camWind * 0.65) * gain, -0.8, 0.8);
    const driveZ = THREE.MathUtils.clamp((accSpine * 0.04 + Math.sin(t * 3.8) * Math.abs(animWalk) * 0.022) * gain, -0.8, 0.8);

    const stepSpring = (pos, vel, target) => {
      const a = (target - pos) * k - vel * c;
      const nv = vel + a * dt;
      const np = THREE.MathUtils.clamp(pos + nv * dt, -maxDisp, maxDisp);
      return [np, nv];
    };

    [this.jiggle.bx, this.jiggle.bvx] = stepSpring(this.jiggle.bx, this.jiggle.bvx, driveX * 0.025);
    [this.jiggle.by, this.jiggle.bvy] = stepSpring(this.jiggle.by, this.jiggle.bvy, driveY * 0.025);
    [this.jiggle.bz, this.jiggle.bvz] = stepSpring(this.jiggle.bz, this.jiggle.bvz, driveZ * 0.020);
    [this.jiggle.gx, this.jiggle.gvx] = stepSpring(this.jiggle.gx, this.jiggle.gvx, driveX * 0.022);
    [this.jiggle.gy, this.jiggle.gvy] = stepSpring(this.jiggle.gy, this.jiggle.gvy, driveY * 0.020);

    if (this.softBodyJiggle > 0.01) {
      this.character.setJiggleDisplacement(
        this.jiggle.bx,
        this.jiggle.by,
        this.jiggle.bz,
        this.jiggle.gx,
        this.jiggle.gy
      );
    }

    // Update spring bones with strictly clamped camera wind + gentle breeze
    if (vrm.springBoneManager) {
      const windX = Math.sin(t * 1.7) * 0.28 * this.windBreeze + camWind * this.clothPhysics;
      const windZ = Math.cos(t * 1.3) * 0.20 * this.windBreeze + Math.abs(camWind) * 0.45 * this.clothPhysics;
      vrm.springBoneManager.joints.forEach((joint) => {
        if (joint.settings) {
          joint.settings.gravityDir.set(windX, -1.0, windZ).normalize();
          const isHair = /hair|bang|tail|ribbon|ahoge/i.test(joint.bone?.name || '');
          joint.settings.gravityPower = 0.22 + (isHair ? this.hairBounce : this.clothPhysics) * 0.85;
          joint.settings.dragForce = Math.max(0.45, Math.min(0.92, joint.settings.dragForce ?? 0.55));
        }
      });
    }

    vrm.update(dt);
  }

  applyMocapFrame(frame, dt = 1 / 60) {
    if (!frame) return;
    const b = (n) => this.character.getBone(n);
    const alpha = 1 - Math.pow(1 - 0.24, Math.min(dt, 1 / 30) * 60);

    if (frame.quats) {
      Object.entries(frame.quats).forEach(([k, qArr]) => {
        const node = b(k);
        if (!node || !qArr) return;
        this._tmpQuat.set(qArr[0], qArr[1], qArr[2], qArr[3]).normalize();
        node.quaternion.slerp(this._tmpQuat, alpha);
      });
    } else if (frame.bones) {
      Object.entries(frame.bones).forEach(([k, e]) => {
        this._slerpBoneEuler(b(k), e, alpha);
      });
    }

    if (frame.hipsPos) {
      const hips = b('hips');
      if (hips) {
        hips.position.x = THREE.MathUtils.lerp(hips.position.x, frame.hipsPos[0], alpha);
        hips.position.z = THREE.MathUtils.lerp(hips.position.z, frame.hipsPos[2], alpha);
      }
    }

    if (frame.expressions && this.character.vrm?.expressionManager) {
      const expr = this.character.vrm.expressionManager;
      Object.entries(frame.expressions).forEach(([k, v]) => {
        try { expr.setValue(k, v); } catch {}
      });
      expr.update();
    }
  }
}