import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';

export const LIGHTING_MOODS = {
  softBeauty: {
    label: 'Soft Beauty Ring',
    hdri: './textures/studio_hdri_beauty.hdr',
    bgTop: '#2a2436',
    bgBottom: '#111018',
    exposure: 1.04,
    key: { color: 0xfff6ee, intensity: 2.35, pos: [1.8, 3.2, 3.4] },
    fill: { color: 0xd4e6ff, intensity: 1.15, pos: [-2.8, 2.0, 2.5] },
    rim: { color: 0xffd1e5, intensity: 1.45, pos: [0.0, 2.8, -3.2] },
    hemi: { sky: 0xfff0f7, ground: 0x2f2a38, intensity: 0.78 },
    envColors: ['#fff6f0', '#ffe3f0', '#d9e8ff', '#352e42'],
    floorColor: 0x1b1724
  },
  goldenHour: {
    label: 'Golden Hour Warm',
    hdri: './textures/studio_hdri_golden.hdr',
    bgTop: '#362319',
    bgBottom: '#140e0b',
    exposure: 1.06,
    key: { color: 0xffcb96, intensity: 2.8, pos: [3.4, 2.2, 2.1] },
    fill: { color: 0xffe8d2, intensity: 0.82, pos: [-2.5, 1.8, 2.6] },
    rim: { color: 0xff9b54, intensity: 1.95, pos: [-1.4, 2.4, -2.9] },
    hemi: { sky: 0xffdfb8, ground: 0x3b261d, intensity: 0.68 },
    envColors: ['#ffd396', '#ff9b60', '#6d4436', '#281812'],
    floorColor: 0x221712
  },
  editorialRim: {
    label: 'Editorial Rim',
    hdri: './textures/studio_hdri_editorial.hdr',
    bgTop: '#191c25',
    bgBottom: '#07080b',
    exposure: 1.04,
    key: { color: 0xffffff, intensity: 2.45, pos: [3.0, 3.5, 1.4] },
    fill: { color: 0x8a9ab8, intensity: 0.45, pos: [-3.0, 1.4, 2.0] },
    rim: { color: 0xffffff, intensity: 2.65, pos: [-0.8, 3.2, -3.2] },
    hemi: { sky: 0x9aa4b8, ground: 0x101218, intensity: 0.42 },
    envColors: ['#ffffff', '#c5d0e6', '#282d38', '#08090d'],
    floorColor: 0x0e1016
  },
  neonCyberpunk: {
    label: 'Neon Cyberpunk',
    hdri: './textures/studio_hdri_neon.hdr',
    bgTop: '#171033',
    bgBottom: '#070813',
    exposure: 1.08,
    key: { color: 0x76f7ff, intensity: 2.25, pos: [2.8, 2.6, 2.6] },
    fill: { color: 0xff4bd8, intensity: 1.75, pos: [-2.8, 1.9, 2.0] },
    rim: { color: 0x926bff, intensity: 2.2, pos: [0.0, 3.0, -2.8] },
    hemi: { sky: 0x8070ff, ground: 0x170a24, intensity: 0.56 },
    envColors: ['#5ff0ff', '#ff47cf', '#5a4bff', '#0a091a'],
    floorColor: 0x100b22
  }
};

function createProceduralFallbackEnv(pmremGenerator, mood) {
  const envScene = new THREE.Scene();
  const [c1, c2, c3, c4] = mood.envColors;
  const domeGeo = new THREE.SphereGeometry(20, 32, 24);
  const domeMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: {
      topColor: { value: new THREE.Color(c1) },
      midColor: { value: new THREE.Color(c2) },
      sideColor: { value: new THREE.Color(c3) },
      bottomColor: { value: new THREE.Color(c4) }
    },
    vertexShader: `varying vec3 vWorldPos; void main() { vec4 wp = modelMatrix * vec4(position, 1.0); vWorldPos = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: `uniform vec3 topColor, midColor, sideColor, bottomColor; varying vec3 vWorldPos; void main() { float h = normalize(vWorldPos).y * 0.5 + 0.5; vec3 col = mix(bottomColor, sideColor, smoothstep(0.0, 0.45, h)); col = mix(col, midColor, smoothstep(0.35, 0.72, h)); gl_FragColor = vec4(mix(col, topColor, smoothstep(0.68, 1.0, h)), 1.0); }`
  });
  envScene.add(new THREE.Mesh(domeGeo, domeMat));
  const ringGeo = new THREE.RingGeometry(0.9, 1.6, 36);
  const ringMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(c1).multiplyScalar(3.4), side: THREE.DoubleSide });
  const ringLight = new THREE.Mesh(ringGeo, ringMat);
  ringLight.position.set(0, 2.8, 7.5);
  ringLight.lookAt(0, 1.45, 0);
  envScene.add(ringLight);
  const rt = pmremGenerator.fromScene(envScene, 0.035);
  domeGeo.dispose(); domeMat.dispose(); ringGeo.dispose(); ringMat.dispose();
  return rt;
}

function wrapAngleDiff(delta) {
  let d = delta;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export class StudioScene {
  constructor(canvas) {
    this.canvas = canvas;
    this.scene = new THREE.Scene();

    const width = Math.max(1, window.innerWidth);
    const height = Math.max(1, window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(32, width / height, 0.05, 60);
    this.camera.position.set(0.28, 1.12, 2.95);

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.pmremGenerator.compileEquirectangularShader();
    this.hdrLoader = new HDRLoader();
    this.envCache = new Map();
    this.envRenderTarget = null;
    this.shadowResolution = 2048;
    this.customBgTexture = null;
    this.gradientBgTexture = null;
    this.currentMoodKey = 'softBeauty';

    // Studio 3-point + hemisphere rig
    this.hemiLight = new THREE.HemisphereLight(0xfff0f7, 0x2f2a38, 0.78);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff6ee, 2.35);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(this.shadowResolution, this.shadowResolution);
    this.keyLight.shadow.camera.near = 0.5;
    this.keyLight.shadow.camera.far = 14;
    const s = 1.9;
    Object.assign(this.keyLight.shadow.camera, { left: -s, right: s, top: s * 1.4, bottom: -s * 0.6 });
    this.keyLight.shadow.bias = -0.0003;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    this.fillLight = new THREE.DirectionalLight(0xd4e6ff, 1.15);
    this.scene.add(this.fillLight);

    this.rimLight = new THREE.DirectionalLight(0xffd1e5, 1.45);
    this.scene.add(this.rimLight);

    // Subtle studio stage pedestal + shadow catcher
    this.stageMat = new THREE.MeshStandardMaterial({
      color: 0x1b1724,
      roughness: 0.72,
      metalness: 0.08,
      transparent: true,
      opacity: 0.48
    });
    const stageDisc = new THREE.Mesh(new THREE.CircleGeometry(2.6, 64), this.stageMat);
    stageDisc.rotation.x = -Math.PI / 2;
    stageDisc.position.y = -0.002;
    stageDisc.receiveShadow = true;
    this.scene.add(stageDisc);

    const shadowCatcher = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 14),
      new THREE.ShadowMaterial({ opacity: 0.36 })
    );
    shadowCatcher.rotation.x = -Math.PI / 2;
    shadowCatcher.receiveShadow = true;
    this.scene.add(shadowCatcher);

    // Explosion-proof OrbitControls (never rotates character root!)
    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.target.set(0, 0.95, 0);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 0.45;
    this.controls.maxDistance = 4.2;
    this.controls.minPolarAngle = 0.14;
    this.controls.maxPolarAngle = Math.PI * 0.56;
    this.controls.enablePan = true;
    this.controls.screenSpacePanning = true;
    this.controls.rotateSpeed = 0.75;
    this.controls.zoomSpeed = 0.85;
    this.controls.panSpeed = 0.65;
    this.controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_PAN
    };
    this.controls.update();

    // Smooth camera preset transition state
    this._lerpGoal = null;
    this._prevAzimuth = this.controls.getAzimuthalAngle();
    this.cameraWindImpulse = 0;
    this.angularVelocity = 0;

    // Cancel camera tween if user grabs controls
    this.controls.addEventListener('start', () => {
      this._lerpGoal = null;
    });

    // Double-tap / double-click resets view
    let lastTap = 0;
    this.canvas.addEventListener('pointerdown', (e) => {
      if (e.isPrimary) {
        const now = performance.now();
        if (now - lastTap < 270) this.resetCamera();
        lastTap = now;
      }
    });

    this.drawerFraction = 0.38;
    this.currentDrawerFraction = 0.38;
    this.focalLengthMm = 50;

    this.applyLightingMood('softBeauty');
    this.onResize();
    window.addEventListener('resize', () => this.onResize());
  }

  setBackdropGradient(topHex, bottomHex) {
    if (this.customBgTexture) {
      this.scene.background = this.customBgTexture;
      return;
    }
    const c = document.createElement('canvas');
    c.width = 4; c.height = 256;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, topHex);
    g.addColorStop(1, bottomHex);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 4, 256);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    if (this.gradientBgTexture) this.gradientBgTexture.dispose();
    this.gradientBgTexture = tex;
    this.scene.background = tex;
  }

  setCustomBackgroundImage(imgElement) {
    if (this.customBgTexture) {
      this.customBgTexture.dispose();
      this.customBgTexture = null;
    }
    if (!imgElement) {
      this.applyLightingMood(this.currentMoodKey || 'softBeauty');
      return;
    }
    const tex = new THREE.Texture(imgElement);
    tex.needsUpdate = true;
    tex.colorSpace = THREE.SRGBColorSpace;
    this.customBgTexture = tex;
    this.scene.background = tex;
  }

  async loadHDRIForMood(moodKey, mood) {
    if (this.envCache.has(moodKey)) {
      if (this.currentMoodKey === moodKey) {
        this.scene.environment = this.envCache.get(moodKey).texture;
      }
      return;
    }
    try {
      const hdrTex = await this.hdrLoader.loadAsync(mood.hdri);
      hdrTex.mapping = THREE.EquirectangularReflectionMapping;
      const pmremRT = this.pmremGenerator.fromEquirectangular(hdrTex);
      hdrTex.dispose();
      this.envCache.set(moodKey, pmremRT);
      if (this.currentMoodKey === moodKey) {
        this.scene.environment = pmremRT.texture;
      }
    } catch {
      // Fallback already active
    }
  }

  applyLightingMood(key) {
    const mood = LIGHTING_MOODS[key] || LIGHTING_MOODS.softBeauty;
    this.currentMoodKey = key in LIGHTING_MOODS ? key : 'softBeauty';
    this.renderer.toneMappingExposure = mood.exposure;
    this.keyLight.color.setHex(mood.key.color);
    this.keyLight.intensity = mood.key.intensity;
    this.keyLight.position.set(...mood.key.pos);
    this.fillLight.color.setHex(mood.fill.color);
    this.fillLight.intensity = mood.fill.intensity;
    this.fillLight.position.set(...mood.fill.pos);
    this.rimLight.color.setHex(mood.rim.color);
    this.rimLight.intensity = mood.rim.intensity;
    this.rimLight.position.set(...mood.rim.pos);
    this.hemiLight.color.setHex(mood.hemi.sky);
    this.hemiLight.groundColor.setHex(mood.hemi.ground);
    this.hemiLight.intensity = mood.hemi.intensity;
    this.stageMat.color.setHex(mood.floorColor);

    if (this.envCache.has(this.currentMoodKey)) {
      this.scene.environment = this.envCache.get(this.currentMoodKey).texture;
    } else {
      if (!this.envRenderTarget) {
        this.envRenderTarget = createProceduralFallbackEnv(this.pmremGenerator, mood);
      }
      this.scene.environment = this.envRenderTarget.texture;
      this.loadHDRIForMood(this.currentMoodKey, mood);
    }

    this.setBackdropGradient(mood.bgTop, mood.bgBottom);
  }

  setShadowQuality(resolution) {
    const res = resolution === 4096 ? 4096 : 2048;
    if (this.shadowResolution === res) return;
    this.shadowResolution = res;
    if (this.keyLight.shadow.map) {
      this.keyLight.shadow.map.dispose();
      this.keyLight.shadow.map = null;
    }
    this.keyLight.shadow.mapSize.set(res, res);
  }

  setFocalLength(mm) {
    this.focalLengthMm = mm;
    this.camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(24 / (2 * mm)));
    this.camera.updateProjectionMatrix();
  }

  setDrawerFraction(fraction) {
    this.drawerFraction = THREE.MathUtils.clamp(fraction, 0, 0.68);
  }

  _tweenTo(pos, target) {
    this._lerpGoal = {
      pos: new THREE.Vector3(...pos),
      target: new THREE.Vector3(...target)
    };
  }

  resetCamera() {
    this._tweenTo([0.22, 1.05, 3.65], [0, 0.88, 0]);
  }

  focusPreset(preset) {
    if (preset === 'face') {
      this._tweenTo([0.04, 1.46, 0.92], [0, 1.42, 0]);
    } else if (preset === 'bust') {
      this._tweenTo([0.18, 1.24, 1.55], [0, 1.18, 0]);
    } else if (preset === 'legs') {
      this._tweenTo([0.28, 0.65, 2.2], [0, 0.52, 0]);
    } else {
      this.resetCamera();
    }
  }

  onResize() {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.applyViewOffset();
  }

  applyViewOffset() {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    const offsetY = Math.round(h * this.currentDrawerFraction * 0.36);
    if (offsetY > 1) {
      this.camera.setViewOffset(w, h, 0, offsetY, w, h);
    } else {
      this.camera.clearViewOffset();
    }
    this.camera.updateProjectionMatrix();
  }

  update(dt) {
    const clampedDt = Math.min(Math.max(dt, 0.0001), 1 / 30);

    if (this._lerpGoal) {
      const alpha = 1 - Math.exp(-clampedDt * 8.5);
      this.camera.position.lerp(this._lerpGoal.pos, alpha);
      this.controls.target.lerp(this._lerpGoal.target, alpha);
      if (
        this.camera.position.distanceTo(this._lerpGoal.pos) < 0.005 &&
        this.controls.target.distanceTo(this._lerpGoal.target) < 0.005
      ) {
        this._lerpGoal = null;
      }
    }

    this.controls.update();

    // Compute strictly clamped camera-pan wind impulse without spinning character root
    const az = this.controls.getAzimuthalAngle();
    const deltaAzimuth = wrapAngleDiff(az - this._prevAzimuth);
    this._prevAzimuth = az;
    const rawImpulse = THREE.MathUtils.clamp(deltaAzimuth * 0.4, -0.25, 0.25);
    this.cameraWindImpulse += (rawImpulse - this.cameraWindImpulse) * (1 - Math.exp(-clampedDt * 12));
    this.angularVelocity = THREE.MathUtils.clamp(deltaAzimuth / clampedDt, -4, 4);

    // Smooth camera view offset for bottom drawer
    const prevOffset = this.currentDrawerFraction;
    this.currentDrawerFraction += (this.drawerFraction - this.currentDrawerFraction) * (1 - Math.exp(-clampedDt * 9));
    if (Math.abs(this.currentDrawerFraction - prevOffset) > 0.0004) {
      this.applyViewOffset();
    }
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }
}