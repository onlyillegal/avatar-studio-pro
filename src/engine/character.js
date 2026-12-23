import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { VRMLoaderPlugin } from '@pixiv/three-vrm';

export const FACE_MORPH_DEFS = [
  { key: 'eyeSize', label: 'Eye Size', default: 0.5 },
  { key: 'eyeAlmondTilt', label: 'Eye Almond Tilt', default: 0.45 },
  { key: 'irisScale', label: 'Iris Scale', default: 0.55 },
  { key: 'pupilSize', label: 'Pupil Size', default: 0.45 },
  { key: 'browArch', label: 'Brow Arch', default: 0.5 },
  { key: 'browHeight', label: 'Brow Height', default: 0.5 },
  { key: 'noseBridge', label: 'Nose Bridge', default: 0.5 },
  { key: 'noseTip', label: 'Nose Tip', default: 0.5 },
  { key: 'lipFullness', label: 'Lip Fullness', default: 0.55 },
  { key: 'cupidsBow', label: "Cupid's Bow", default: 0.5 },
  { key: 'cornerSmile', label: 'Corner Smile', default: 0.45 },
  { key: 'cheekFullness', label: 'Cheek Fullness', default: 0.5 },
  { key: 'jawlineTaper', label: 'Jawline Taper', default: 0.55 },
  { key: 'chinSoftness', label: 'Chin Softness', default: 0.55 },
  { key: 'faceWidth', label: 'Face Width', default: 0.45 },
  { key: 'eyelashLength', label: 'Eyelash Length', default: 0.6 }
];

export const BODY_MORPH_DEFS = [
  { key: 'height', label: 'Height', default: 0.5 },
  { key: 'proportions', label: 'Proportions', default: 0.5 },
  { key: 'bustSize', label: 'Bust Size', default: 0.5 },
  { key: 'bustFullness', label: 'Bust Fullness', default: 0.55 },
  { key: 'bustSpacing', label: 'Bust Spacing', default: 0.45 },
  { key: 'waistTaper', label: 'Waist Taper', default: 0.6 },
  { key: 'hipCurve', label: 'Hip Curve', default: 0.55 },
  { key: 'gluteProjection', label: 'Glute Projection', default: 0.5 },
  { key: 'gluteLift', label: 'Glute Lift', default: 0.55 },
  { key: 'thighFullness', label: 'Thigh Fullness', default: 0.52 },
  { key: 'shoulderWidth', label: 'Shoulder Width', default: 0.45 }
];

export const HAIR_STYLES = [
  { id: 'longSilky', label: 'Long Silky' },
  { id: 'twinTails', label: 'Twin Tails' },
  { id: 'highPonytail', label: 'High Ponytail' },
  { id: 'wavyBob', label: 'Wavy Bob' },
  { id: 'sideBangs', label: 'Side-Swept' }
];

function buildLoftedSurface(profiles, radialSegments = 36, deformFn = null) {
  const rings = profiles.length;
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i < rings; i++) {
    const p = profiles[i];
    const v = i / (rings - 1);
    for (let j = 0; j <= radialSegments; j++) {
      const u = j / radialSegments;
      const theta = u * Math.PI * 2;
      let x = Math.cos(theta) * p.rx + (p.ox || 0);
      let z = Math.sin(theta) * p.rz + (p.oz || 0);
      let y = p.y;
      if (deformFn) {
        const out = deformFn({ x, y, z, theta, u, v, ring: i });
        x = out.x; y = out.y; z = out.z;
      }
      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  const stride = radialSegments + 1;
  for (let i = 0; i < rings - 1; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = (i + 1) * stride + j;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createSubdividedSphere(radius, widthSeg = 48, heightSeg = 36) {
  return new THREE.SphereGeometry(radius, widthSeg, heightSeg);
}

export class CharacterRig {
  constructor(materials) {
    this.materials = materials;
    this.root = new THREE.Group();
    this.root.name = 'AvatarRoot';
    this.customVRM = null;
    this.customGLTF = null;
    this.anatomicalDetail = 'natural';
    this.hairStyle = 'longSilky';

    this.faceMorphs = {};
    for (const d of FACE_MORPH_DEFS) this.faceMorphs[d.key] = d.default;
    this.bodyMorphs = {};
    for (const d of BODY_MORPH_DEFS) this.bodyMorphs[d.key] = d.default;

    this.bones = {};
    this.springChains = [];
    this.gltfLoader = new GLTFLoader();
    this.gltfLoader.register((parser) => new VRMLoaderPlugin(parser));

    this.buildDefaultHumanoid();
    this.applyAllMorphs();
  }

  buildDefaultHumanoid() {
    this.defaultGroup = new THREE.Group();
    this.defaultGroup.name = 'DefaultHumanoidRig';

    this.bones.hips = new THREE.Group();
    this.bones.hips.position.set(0, 0.94, 0);
    this.defaultGroup.add(this.bones.hips);

    this.bones.spine = new THREE.Group();
    this.bones.spine.position.set(0, 0.14, 0);
    this.bones.hips.add(this.bones.spine);

    this.bones.chest = new THREE.Group();
    this.bones.chest.position.set(0, 0.22, 0);
    this.bones.spine.add(this.bones.chest);

    this.bones.neck = new THREE.Group();
    this.bones.neck.position.set(0, 0.20, 0);
    this.bones.chest.add(this.bones.neck);

    this.bones.head = new THREE.Group();
    this.bones.head.position.set(0, 0.09, 0);
    this.bones.neck.add(this.bones.head);

    const torsoProfiles = [
      { y: -0.11, rx: 0.132, rz: 0.096, oz: -0.008 },
      { y: -0.06, rx: 0.162, rz: 0.116, oz: -0.012 },
      { y: 0.00, rx: 0.166, rz: 0.112, oz: -0.006 },
      { y: 0.08, rx: 0.134, rz: 0.092, oz: 0.002 },
      { y: 0.16, rx: 0.112, rz: 0.082, oz: 0.004 },
      { y: 0.24, rx: 0.122, rz: 0.090, oz: 0.006 },
      { y: 0.34, rx: 0.142, rz: 0.098, oz: 0.008 },
      { y: 0.43, rx: 0.156, rz: 0.096, oz: 0.002 },
      { y: 0.50, rx: 0.162, rz: 0.088, oz: -0.004 },
      { y: 0.56, rx: 0.104, rz: 0.072, oz: -0.004 },
      { y: 0.61, rx: 0.056, rz: 0.054, oz: 0.000 },
      { y: 0.67, rx: 0.050, rz: 0.049, oz: 0.002 }
    ];

    this.torsoBaseGeo = buildLoftedSurface(torsoProfiles, 44);
    this.torsoBasePositions = Float32Array.from(this.torsoBaseGeo.attributes.position.array);
    this.torsoMesh = new THREE.Mesh(this.torsoBaseGeo, this.materials.skinMaterial);
    this.torsoMesh.castShadow = true;
    this.torsoMesh.receiveShadow = true;
    this.torsoMesh.position.set(0, -0.02, 0);
    this.bones.hips.add(this.torsoMesh);

    const headGeo = createSubdividedSphere(0.112, 48, 36);
    this.headBasePositions = Float32Array.from(headGeo.attributes.position.array);
    this.headMesh = new THREE.Mesh(headGeo, this.materials.skinMaterial);
    this.headMesh.position.set(0, 0.115, 0.008);
    this.headMesh.castShadow = true;
    this.headMesh.receiveShadow = true;
    this.bones.head.add(this.headMesh);

    this.buildEyes();
    this.buildFacialFeatures();
    this.buildLimbs();
    this.buildHairStyles();

    this.root.add(this.defaultGroup);
  }

  buildEyes() {
    this.eyesGroup = new THREE.Group();
    this.eyesGroup.position.set(0, 0.115, 0.095);
    this.bones.head.add(this.eyesGroup);

    const makeEye = (side) => {
      const g = new THREE.Group();
      g.position.set(side * 0.036, 0.004, 0.002);
      const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.019, 28, 22), this.materials.scleraMaterial);
      sclera.scale.set(1.08, 0.92, 0.68);
      g.add(sclera);
      const iris = new THREE.Mesh(new THREE.CircleGeometry(0.0125, 32), this.materials.irisMaterial);
      iris.position.set(0, 0, 0.0122);
      g.add(iris);
      const cornea = new THREE.Mesh(new THREE.SphereGeometry(0.0196, 28, 22), this.materials.corneaMaterial);
      cornea.scale.set(1.08, 0.92, 0.76);
      g.add(cornea);
      const lashCurve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(-0.018 * side, 0.004, 0.009),
        new THREE.Vector3(0.0, 0.016, 0.015),
        new THREE.Vector3(0.019 * side, 0.006, 0.008)
      );
      const lash = new THREE.Mesh(new THREE.TubeGeometry(lashCurve, 20, 0.0022, 8, false), this.materials.eyelinerMaterial);
      g.add(lash);
      return { group: g, iris, cornea, lash };
    };

    this.leftEye = makeEye(-1);
    this.rightEye = makeEye(1);
    this.eyesGroup.add(this.leftEye.group, this.rightEye.group);
  }

  buildFacialFeatures() {
    const makeBrow = (side) => {
      const curve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(side * 0.016, 0.146, 0.098),
        new THREE.Vector3(side * 0.038, 0.153, 0.095),
        new THREE.Vector3(side * 0.060, 0.145, 0.082)
      );
      return new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.0028, 8, false), this.materials.hairMaterial);
    };
    this.leftBrow = makeBrow(-1);
    this.rightBrow = makeBrow(1);
    this.bones.head.add(this.leftBrow, this.rightBrow);

    const lipCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-0.020, 0.062, 0.097),
      new THREE.Vector3(0.0, 0.064, 0.105),
      new THREE.Vector3(0.020, 0.062, 0.097)
    );
    const upperLip = new THREE.Mesh(new THREE.TubeGeometry(lipCurve, 20, 0.0052, 12, false), this.materials.lipMaterial);
    const lowerLip = new THREE.Mesh(new THREE.TubeGeometry(lipCurve, 20, 0.0058, 12, false), this.materials.lipMaterial);
    lowerLip.position.y = -0.007;
    this.lipsGroup = new THREE.Group();
    this.lipsGroup.add(upperLip, lowerLip);
    this.bones.head.add(this.lipsGroup);

    const blushGeo = new THREE.CircleGeometry(0.022, 24);
    this.leftBlush = new THREE.Mesh(blushGeo, this.materials.blushMaterial);
    this.leftBlush.position.set(-0.048, 0.088, 0.088);
    this.leftBlush.rotation.y = -0.45;
    this.rightBlush = new THREE.Mesh(blushGeo, this.materials.blushMaterial);
    this.rightBlush.position.set(0.048, 0.088, 0.088);
    this.rightBlush.rotation.y = 0.45;
    this.bones.head.add(this.leftBlush, this.rightBlush);
  }

  buildLimbs() {
    const makeArm = (side) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.168, 0.16, -0.004);
      this.bones.chest.add(shoulder);
      const upperMesh = new THREE.Mesh(buildLoftedSurface([
        { y: 0.02, rx: 0.046, rz: 0.046 },
        { y: -0.08, rx: 0.041, rz: 0.040 },
        { y: -0.22, rx: 0.036, rz: 0.035 },
        { y: -0.28, rx: 0.033, rz: 0.033 }
      ], 24), this.materials.skinMaterial);
      upperMesh.castShadow = true;
      upperMesh.receiveShadow = true;
      shoulder.add(upperMesh);

      const elbow = new THREE.Group();
      elbow.position.set(0, -0.27, 0);
      shoulder.add(elbow);
      const foreMesh = new THREE.Mesh(buildLoftedSurface([
        { y: 0.01, rx: 0.033, rz: 0.032 },
        { y: -0.10, rx: 0.031, rz: 0.029 },
        { y: -0.24, rx: 0.022, rz: 0.020 },
        { y: -0.28, rx: 0.024, rz: 0.016 }
      ], 24), this.materials.skinMaterial);
      foreMesh.castShadow = true;
      foreMesh.receiveShadow = true;
      elbow.add(foreMesh);

      const hand = new THREE.Mesh(createSubdividedSphere(0.026, 20, 16), this.materials.skinMaterial);
      hand.scale.set(0.85, 1.55, 0.42);
      hand.position.set(0, -0.31, 0.004);
      elbow.add(hand);
      return { shoulder, elbow, hand };
    };

    this.leftArm = makeArm(-1);
    this.rightArm = makeArm(1);
    this.bones.leftShoulder = this.leftArm.shoulder;
    this.bones.leftElbow = this.leftArm.elbow;
    this.bones.rightShoulder = this.rightArm.shoulder;
    this.bones.rightElbow = this.rightArm.elbow;

    const makeLeg = (side) => {
      const hip = new THREE.Group();
      hip.position.set(side * 0.088, -0.04, 0);
      this.bones.hips.add(hip);
      const thighMesh = new THREE.Mesh(buildLoftedSurface([
        { y: 0.04, rx: 0.086, rz: 0.086 },
        { y: -0.10, rx: 0.082, rz: 0.082 },
        { y: -0.26, rx: 0.068, rz: 0.068 },
        { y: -0.42, rx: 0.054, rz: 0.055 }
      ], 30), this.materials.skinMaterial);
      thighMesh.castShadow = true;
      thighMesh.receiveShadow = true;
      hip.add(thighMesh);

      const knee = new THREE.Group();
      knee.position.set(0, -0.42, 0);
      hip.add(knee);
      const calfMesh = new THREE.Mesh(buildLoftedSurface([
        { y: 0.02, rx: 0.053, rz: 0.054 },
        { y: -0.12, rx: 0.058, rz: 0.060, oz: -0.006 },
        { y: -0.28, rx: 0.040, rz: 0.042 },
        { y: -0.42, rx: 0.032, rz: 0.033 },
        { y: -0.46, rx: 0.035, rz: 0.036 }
      ], 28), this.materials.skinMaterial);
      calfMesh.castShadow = true;
      calfMesh.receiveShadow = true;
      knee.add(calfMesh);

      const foot = new THREE.Mesh(createSubdividedSphere(0.038, 22, 16), this.materials.skinMaterial);
      foot.scale.set(0.88, 0.56, 2.2);
      foot.position.set(0, -0.465, 0.052);
      foot.castShadow = true;
      foot.receiveShadow = true;
      knee.add(foot);
      return { hip, knee, thighMesh, calfMesh, foot };
    };

    this.leftLeg = makeLeg(-1);
    this.rightLeg = makeLeg(1);
    this.bones.leftHip = this.leftLeg.hip;
    this.bones.leftKnee = this.leftLeg.knee;
    this.bones.rightHip = this.rightLeg.hip;
    this.bones.rightKnee = this.rightLeg.knee;
  }

  buildHairStyles() {
    this.hairGroup = new THREE.Group();
    this.hairGroup.name = 'HairGroup';
    this.bones.head.add(this.hairGroup);

    const crown = new THREE.Mesh(
      new THREE.SphereGeometry(0.119, 36, 26, 0, Math.PI * 2, 0, Math.PI * 0.62),
      this.materials.hairMaterial
    );
    crown.position.set(0, 0.125, -0.002);
    crown.castShadow = true;
    this.hairGroup.add(crown);

    const bangCurve = (ox, oz, len) => new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(ox, 0.21, 0.045),
      new THREE.Vector3(ox * 1.15, 0.17, 0.115 + oz),
      new THREE.Vector3(ox * 1.05, 0.145 - len, 0.108 + oz)
    );
    this.bangsGroup = new THREE.Group();
    [-0.055, -0.028, 0, 0.028, 0.055].forEach((ox, idx) => {
      const mesh = new THREE.Mesh(
        new THREE.TubeGeometry(bangCurve(ox, idx % 2 === 0 ? 0.004 : 0, idx === 2 ? 0.01 : 0.02), 14, 0.017, 10, false),
        this.materials.hairMaterial
      );
      mesh.castShadow = true;
      this.bangsGroup.add(mesh);
    });
    this.hairGroup.add(this.bangsGroup);

    this.hairVariantGroups = {};
    const makeStrand = (pts, radius = 0.028) => {
      const mesh = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, radius, 12, false), this.materials.hairMaterial);
      mesh.castShadow = true;
      return mesh;
    };

    const longSilky = new THREE.Group();
    for (let i = -3; i <= 3; i++) {
      const x = i * 0.032;
      const zBack = -0.095 - Math.cos(i * 0.45) * 0.022;
      longSilky.add(makeStrand([new THREE.Vector3(x, 0.18, -0.04), new THREE.Vector3(x * 1.1, 0.02, zBack), new THREE.Vector3(x * 1.18, -0.22, zBack - 0.02), new THREE.Vector3(x * 1.15, -0.46, zBack - 0.01)], 0.028));
    }
    this.hairVariantGroups.longSilky = longSilky;

    const twinTails = new THREE.Group();
    [-1, 1].forEach((side) => {
      twinTails.add(makeStrand([new THREE.Vector3(side * 0.11, 0.19, -0.03), new THREE.Vector3(side * 0.19, 0.06, -0.06), new THREE.Vector3(side * 0.22, -0.18, -0.08), new THREE.Vector3(side * 0.18, -0.42, -0.05)], 0.036));
    });
    this.hairVariantGroups.twinTails = twinTails;

    const highPonytail = new THREE.Group();
    highPonytail.add(makeStrand([new THREE.Vector3(0, 0.21, -0.09), new THREE.Vector3(0, 0.24, -0.18), new THREE.Vector3(0, 0.02, -0.22), new THREE.Vector3(0, -0.34, -0.19)], 0.042));
    this.hairVariantGroups.highPonytail = highPonytail;

    const wavyBob = new THREE.Group();
    for (let i = -3; i <= 3; i++) {
      const x = i * 0.034;
      wavyBob.add(makeStrand([new THREE.Vector3(x, 0.18, -0.04), new THREE.Vector3(x * 1.2, 0.07, -0.09), new THREE.Vector3(x * 1.04, -0.04, -0.06)], 0.032));
    }
    this.hairVariantGroups.wavyBob = wavyBob;

    const sideBangs = new THREE.Group();
    sideBangs.add(makeStrand([new THREE.Vector3(-0.07, 0.18, 0.04), new THREE.Vector3(0.03, 0.14, 0.11), new THREE.Vector3(0.11, 0.06, 0.06), new THREE.Vector3(0.12, -0.20, -0.04)], 0.030));
    for (let i = -2; i <= 2; i++) {
      sideBangs.add(makeStrand([new THREE.Vector3(i * 0.036, 0.18, -0.05), new THREE.Vector3(i * 0.042, -0.02, -0.105), new THREE.Vector3(i * 0.046, -0.24, -0.095)], 0.028));
    }
    this.hairVariantGroups.sideBangs = sideBangs;

    Object.entries(this.hairVariantGroups).forEach(([k, g]) => {
      g.visible = k === this.hairStyle;
      this.hairGroup.add(g);
    });
    this.springChains.push(this.hairGroup);
  }

  setHairStyle(styleId) {
    this.hairStyle = styleId;
    Object.entries(this.hairVariantGroups).forEach(([k, g]) => { g.visible = k === styleId; });
  }

  setAnatomicalDetail(mode) { this.anatomicalDetail = mode; this.applyBodyMorphs(); }
  setFaceMorph(key, value) { this.faceMorphs[key] = THREE.MathUtils.clamp(value, 0, 1); this.applyFaceMorphs(); }
  setBodyMorph(key, value) { this.bodyMorphs[key] = THREE.MathUtils.clamp(value, 0, 1); this.applyBodyMorphs(); }
  applyAllMorphs() { this.applyFaceMorphs(); this.applyBodyMorphs(); }

  applyFaceMorphs() {
    const f = this.faceMorphs;
    if (!this.headMesh) return;
    const pos = this.headMesh.geometry.attributes.position;
    const base = this.headBasePositions;
    const cheek = (f.cheekFullness - 0.5) * 0.026;
    const jaw = (f.jawlineTaper - 0.5) * 0.024;
    const chin = (f.chinSoftness - 0.5) * 0.014;
    const width = (f.faceWidth - 0.5) * 0.022;
    const noseBridge = (f.noseBridge - 0.5) * 0.012;
    const noseTip = (f.noseTip - 0.5) * 0.012;

    for (let i = 0; i < pos.count; i++) {
      let x = base[i * 3], y = base[i * 3 + 1] * 1.16, z = base[i * 3 + 2] * 1.03;
      x *= 1 + width * 1.4;
      if (y < 0.01 && y > -0.06 && z > 0.02) {
        const w = Math.exp(-Math.pow((y + 0.022) * 28, 2));
        x *= 1 + cheek * 2.2 * w; z += cheek * 0.35 * w;
      }
      if (y < -0.04) {
        const t = THREE.MathUtils.clamp((-0.04 - y) / 0.08, 0, 1);
        x *= 1 - t * (0.28 + jaw * 1.6); z *= 1 - t * 0.14; y -= t * chin * 0.35;
      }
      if (Math.abs(x) < 0.022 && y > -0.035 && y < 0.025 && z > 0.06) {
        z += Math.exp(-Math.pow(x * 75, 2)) * Math.exp(-Math.pow((y + 0.008) * 40, 2)) * (0.014 + noseBridge * 0.5 + noseTip * 0.5);
      }
      pos.setXYZ(i, x, y, z);
    }
    pos.needsUpdate = true;
    this.headMesh.geometry.computeVertexNormals();

    const eyeS = 0.8 + f.eyeSize * 0.42, tilt = (f.eyeAlmondTilt - 0.5) * 0.32;
    const irisS = 0.72 + f.irisScale * 0.55, lashS = 0.7 + f.eyelashLength * 0.75;
    this.leftEye.group.scale.setScalar(eyeS); this.rightEye.group.scale.setScalar(eyeS);
    this.leftEye.group.rotation.z = -tilt; this.rightEye.group.rotation.z = tilt;
    this.leftEye.iris.scale.set(irisS, irisS, 1); this.rightEye.iris.scale.set(irisS, irisS, 1);
    this.leftEye.lash.scale.set(1, lashS, 1); this.rightEye.lash.scale.set(1, lashS, 1);

    const browY = (f.browHeight - 0.5) * 0.018, browTilt = (f.browArch - 0.5) * 0.16;
    this.leftBrow.position.y = browY; this.rightBrow.position.y = browY;
    this.leftBrow.rotation.z = -browTilt; this.rightBrow.rotation.z = browTilt;

    const lipScale = 0.78 + f.lipFullness * 0.48;
    this.lipsGroup.scale.set(0.9 + f.cupidsBow * 0.22, lipScale, lipScale);
    this.lipsGroup.rotation.x = -(f.cornerSmile - 0.5) * 0.048;
  }

  applyBodyMorphs() {
    const b = this.bodyMorphs;
    if (!this.torsoMesh) return;
    const pos = this.torsoMesh.geometry.attributes.position;
    const base = this.torsoBasePositions;
    const bustAmt = (b.bustSize - 0.25) * 0.065, bustFull = 0.8 + b.bustFullness * 0.45;
    const bustSpace = 0.056 + b.bustSpacing * 0.032, waist = 1 - (b.waistTaper - 0.3) * 0.28;
    const hip = 1 + (b.hipCurve - 0.3) * 0.32, gluteProj = (b.gluteProjection - 0.2) * 0.068;
    const gluteLift = (b.gluteLift - 0.5) * 0.04, shoulder = 1 + (b.shoulderWidth - 0.5) * 0.24;
    const detailFactor = this.anatomicalDetail === 'detailed' ? 1.18 : this.anatomicalDetail === 'natural' ? 1.0 : 0.65;

    for (let i = 0; i < pos.count; i++) {
      let x = base[i * 3], y = base[i * 3 + 1], z = base[i * 3 + 2];
      const waistMask = Math.exp(-Math.pow((y - 0.16) * 8.5, 2));
      x *= THREE.MathUtils.lerp(1, waist, waistMask); z *= THREE.MathUtils.lerp(1, 0.94 + waist * 0.08, waistMask);
      x *= THREE.MathUtils.lerp(1, hip, Math.exp(-Math.pow((y + 0.02) * 9.0, 2)));
      x *= THREE.MathUtils.lerp(1, shoulder, Math.exp(-Math.pow((y - 0.48) * 11.0, 2)));
      if (z > 0.01 && y > 0.24 && y < 0.46) {
        const dy = y - 0.355;
        const vertG = dy < 0 ? Math.exp(-Math.pow(dy * 15.0 / bustFull, 2)) : Math.exp(-Math.pow(dy * 22.0, 2));
        const bustPush = (Math.exp(-Math.pow((x + bustSpace) * 17.5, 2)) + Math.exp(-Math.pow((x - bustSpace) * 17.5, 2))) * vertG * Math.max(0.01, bustAmt) * detailFactor;
        z += bustPush; y -= bustPush * 0.12;
      }
      if (z < -0.01 && y > -0.11 && y < 0.06) {
        const gMask = Math.exp(-Math.pow((y + 0.03 - gluteLift) * 15.0, 2)) * (Math.exp(-Math.pow((x + 0.065) * 14.0, 2)) + Math.exp(-Math.pow((x - 0.065) * 14.0, 2)));
        z -= gMask * Math.max(0.0, gluteProj) * detailFactor;
      }
      pos.setXYZ(i, x, y, z);
    }
    pos.needsUpdate = true;
    this.torsoMesh.geometry.computeVertexNormals();

    const thighScale = 0.86 + b.thighFullness * 0.34;
    this.leftLeg.thighMesh.scale.set(thighScale, 1, thighScale);
    this.rightLeg.thighMesh.scale.set(thighScale, 1, thighScale);
    this.defaultGroup.scale.setScalar(0.88 + b.height * 0.24);
    const legRatio = 0.94 + b.proportions * 0.14;
    this.leftLeg.hip.scale.y = legRatio; this.rightLeg.hip.scale.y = legRatio;
  }

  getMorphSnapshot() {
    return { face: { ...this.faceMorphs }, body: { ...this.bodyMorphs }, hairStyle: this.hairStyle, anatomicalDetail: this.anatomicalDetail };
  }
  restoreMorphSnapshot(snap) {
    if (!snap) return;
    this.faceMorphs = { ...snap.face }; this.bodyMorphs = { ...snap.body };
    this.hairStyle = snap.hairStyle; this.anatomicalDetail = snap.anatomicalDetail;
    this.setHairStyle(this.hairStyle); this.applyAllMorphs();
  }
  resetAllMorphs() {
    for (const d of FACE_MORPH_DEFS) this.faceMorphs[d.key] = d.default;
    for (const d of BODY_MORPH_DEFS) this.bodyMorphs[d.key] = d.default;
    this.applyAllMorphs();
  }

  async loadCustomModelFromFile(file) {
    const url = URL.createObjectURL(file);
    try {
      const gltf = await this.gltfLoader.loadAsync(url);
      if (this.customVRM) { this.root.remove(this.customVRM.scene); this.customVRM = null; }
      if (this.customGLTF) { this.root.remove(this.customGLTF); this.customGLTF = null; }
      const vrm = gltf.userData.vrm;
      if (vrm) { this.customVRM = vrm; vrm.scene.rotation.y = Math.PI; this.root.add(vrm.scene); }
      else { this.customGLTF = gltf.scene; this.root.add(gltf.scene); }
      this.defaultGroup.visible = false;
      return { type: vrm ? 'VRM' : 'GLB', name: file.name };
    } finally { URL.revokeObjectURL(url); }
  }

  useDefaultCharacter() {
    if (this.customVRM) { this.root.remove(this.customVRM.scene); this.customVRM = null; }
    if (this.customGLTF) { this.root.remove(this.customGLTF); this.customGLTF = null; }
    this.defaultGroup.visible = true;
  }
}