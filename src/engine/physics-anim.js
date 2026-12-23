export const POSES = [
  { id: 'casualHip', label: 'Casual Hip-Shift' },
  { id: 'runway', label: 'Runway Stance' },
  { id: 'overShoulder', label: 'Over-Shoulder' },
  { id: 'seated', label: 'Seated Relaxed' },
  { id: 'kneeling', label: 'Kneeling Grace' },
  { id: 'archStretch', label: 'Arch Stretch' },
  { id: 'glamour', label: 'Glamour Pin-up' },
  { id: 'handsOnHips', label: 'Hands-on-Hips' },
  { id: 'aPose', label: 'Studio A-Pose' },
  { id: 'tPose', label: 'T-Pose' },
  { id: 'shyWave', label: 'Shy Wave' },
  { id: 'confident', label: 'Confident Lean' }
];

export const ANIMATIONS = [
  { id: 'idleBreathing', label: 'Idle Breathing' },
  { id: 'runwayCatwalk', label: 'Runway Catwalk' },
  { id: 'hipSway', label: 'Hip Sway' },
  { id: 'playfulTurn', label: 'Playful Turn' },
  { id: 'danceGroove', label: 'Dance Groove' },
  { id: 'turntable', label: '360° Turntable' }
];

const POSE_ANGLES = {
  casualHip: { hipsZ: 0.06, spineZ: -0.05, chestZ: -0.03, headY: 0.14, lShZ: -0.18, rShZ: 0.24, lElX: -0.25, rElX: -0.35, lHipZ: -0.08, rHipZ: 0.04, lKneeX: 0.05, rKneeX: 0.12 },
  runway: { hipsZ: -0.07, spineZ: 0.06, chestY: -0.16, headY: 0.18, lShZ: -0.28, rShZ: 0.22, lElX: -0.18, rElX: -0.55, lHipX: -0.16, rHipX: 0.12, lKneeX: 0.1, rKneeX: 0.06 },
  overShoulder: { hipsY: -0.45, spineY: 0.35, chestY: 0.3, headY: 0.52, lShZ: -0.18, rShZ: 0.18, lElX: -0.2, rElX: -0.42 },
  seated: { hipsY: 0.0, hipsPosY: 0.56, lHipX: -1.35, rHipX: -1.35, lKneeX: 1.42, rKneeX: 1.42, lShZ: -0.18, rShZ: 0.18, lElX: -0.65, rElX: -0.65 },
  kneeling: { hipsPosY: 0.52, lHipX: -0.55, rHipX: -0.95, lKneeX: 1.85, rKneeX: 1.55, spineX: -0.08, headX: -0.06, lShZ: -0.22, rShZ: 0.22 },
  archStretch: { spineX: -0.18, chestX: -0.16, headX: -0.12, lShZ: -2.4, rShZ: 2.4, lElX: -0.3, rElX: -0.3 },
  glamour: { hipsZ: 0.09, spineZ: -0.08, chestY: 0.22, headY: -0.18, headZ: 0.08, lShZ: -0.32, rShZ: 0.48, rElX: -0.85, lElX: -0.2 },
  handsOnHips: { hipsZ: 0.04, spineZ: -0.04, lShZ: -0.68, rShZ: 0.68, lElX: -1.1, rElX: -1.1, lElZ: 0.42, rElZ: -0.42 },
  aPose: { lShZ: -0.28, rShZ: 0.28 },
  tPose: { lShZ: -1.52, rShZ: 1.52 },
  shyWave: { hipsZ: -0.05, headZ: 0.1, lShZ: -0.16, rShZ: 1.85, rElX: -0.95 },
  confident: { hipsZ: 0.06, spineX: -0.06, headY: 0.08, lShZ: -0.35, rShZ: 0.22, lElX: -0.6, rElX: -0.2 }
};

export class PhysicsAnimEngine {
  constructor(character) {
    this.character = character;
    this.poseId = 'casualHip';
    this.animId = 'idleBreathing';
    this.physicsIntensity = 0.65;
    this.time = 0;

    this.hairSpring = { x: 0, vx: 0, z: 0, vz: 0 };
    this.bounceSpring = { y: 0, vy: 0 };
  }

  setPose(poseId) {
    this.poseId = poseId;
  }

  setAnimation(animId) {
    this.animId = animId;
  }

  setPhysicsIntensity(val) {
    this.physicsIntensity = Math.max(0, Math.min(1, val));
  }

  update(dt) {
    this.time += dt;
    const t = this.time;
    const b = this.character.bones;
    if (!b.hips) return;

    const p = POSE_ANGLES[this.poseId] || POSE_ANGLES.casualHip;
    const lerp = (curr, target, rate = 8) => curr + (target - curr) * (1 - Math.exp(-dt * rate));

    let animHipsY = 0;
    let animHipsPosY = 0;
    let animHipsZ = 0;
    let animSpineX = 0;
    let animRootY = 0;
    let animLegWalk = 0;

    switch (this.animId) {
      case 'idleBreathing':
        animSpineX = Math.sin(t * 1.9) * 0.025;
        animHipsPosY = Math.sin(t * 1.9) * 0.008;
        break;
      case 'runwayCatwalk':
        animLegWalk = Math.sin(t * 3.8) * 0.34;
        animHipsZ = Math.sin(t * 3.8) * 0.085;
        animHipsPosY = Math.abs(Math.sin(t * 3.8)) * 0.022;
        animSpineX = Math.sin(t * 7.6) * 0.02;
        break;
      case 'hipSway':
        animHipsZ = Math.sin(t * 2.4) * 0.11;
        animHipsY = Math.sin(t * 1.2) * 0.16;
        animSpineX = Math.sin(t * 2.4) * 0.03;
        break;
      case 'playfulTurn':
        animRootY = Math.sin(t * 1.35) * 0.65;
        animHipsZ = Math.sin(t * 2.7) * 0.06;
        break;
      case 'danceGroove':
        animHipsPosY = Math.abs(Math.sin(t * 5.2)) * 0.035;
        animHipsZ = Math.sin(t * 2.6) * 0.1;
        animSpineX = Math.sin(t * 5.2) * 0.055;
        animRootY = Math.sin(t * 1.3) * 0.25;
        break;
      case 'turntable':
        animRootY = (t * 0.68) % (Math.PI * 2);
        break;
      default:
        break;
    }

    const baseHeight = p.hipsPosY !== undefined ? p.hipsPosY : 0.94;
    b.hips.position.y = lerp(b.hips.position.y, baseHeight + animHipsPosY);
    b.hips.rotation.y = lerp(b.hips.rotation.y, (p.hipsY || 0) + animHipsY);
    b.hips.rotation.z = lerp(b.hips.rotation.z, (p.hipsZ || 0) + animHipsZ);

    b.spine.rotation.x = lerp(b.spine.rotation.x, (p.spineX || 0) + animSpineX);
    b.spine.rotation.y = lerp(b.spine.rotation.y, p.spineY || 0);
    b.spine.rotation.z = lerp(b.spine.rotation.z, (p.spineZ || 0) - animHipsZ * 0.6);

    b.chest.rotation.x = lerp(b.chest.rotation.x, p.chestX || 0);
    b.chest.rotation.y = lerp(b.chest.rotation.y, p.chestY || 0);
    b.chest.rotation.z = lerp(b.chest.rotation.z, p.chestZ || 0);

    b.head.rotation.x = lerp(b.head.rotation.x, p.headX || 0);
    b.head.rotation.y = lerp(b.head.rotation.y, p.headY || 0);
    b.head.rotation.z = lerp(b.head.rotation.z, p.headZ || 0);

    b.leftShoulder.rotation.z = lerp(b.leftShoulder.rotation.z, p.lShZ || -0.22);
    b.rightShoulder.rotation.z = lerp(b.rightShoulder.rotation.z, p.rShZ || 0.22);
    b.leftElbow.rotation.x = lerp(b.leftElbow.rotation.x, p.lElX || -0.18);
    b.rightElbow.rotation.x = lerp(b.rightElbow.rotation.x, p.rElX || -0.18);
    b.leftElbow.rotation.z = lerp(b.leftElbow.rotation.z, p.lElZ || 0);
    b.rightElbow.rotation.z = lerp(b.rightElbow.rotation.z, p.rElZ || 0);

    b.leftHip.rotation.x = lerp(b.leftHip.rotation.x, (p.lHipX || 0) + animLegWalk);
    b.rightHip.rotation.x = lerp(b.rightHip.rotation.x, (p.rHipX || 0) - animLegWalk);
    b.leftHip.rotation.z = lerp(b.leftHip.rotation.z, p.lHipZ || 0);
    b.rightHip.rotation.z = lerp(b.rightHip.rotation.z, p.rHipZ || 0);
    b.leftKnee.rotation.x = lerp(b.leftKnee.rotation.x, p.lKneeX || 0);
    b.rightKnee.rotation.x = lerp(b.rightKnee.rotation.x, p.rKneeX || 0);

    this.character.root.rotation.y = this.animId === 'turntable'
      ? animRootY
      : lerp(this.character.root.rotation.y, animRootY, 6);

    const stiffness = 28;
    const damping = 5.5;
    const driveZ = (-animHipsZ * 1.4 - animLegWalk * 0.25) * this.physicsIntensity;
    const driveX = (animSpineX * 1.8) * this.physicsIntensity;

    const ax = (driveX - this.hairSpring.x) * stiffness - this.hairSpring.vx * damping;
    const az = (driveZ - this.hairSpring.z) * stiffness - this.hairSpring.vz * damping;
    this.hairSpring.vx += ax * dt;
    this.hairSpring.vz += az * dt;
    this.hairSpring.x += this.hairSpring.vx * dt;
    this.hairSpring.z += this.hairSpring.vz * dt;

    if (this.character.hairGroup) {
      this.character.hairGroup.rotation.x = this.hairSpring.x;
      this.character.hairGroup.rotation.z = this.hairSpring.z;
    }
  }
}