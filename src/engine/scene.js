import * as THREE from 'three';

export const LIGHTING_MOODS = {
  softBeauty: {
    label: 'Soft Beauty',
    bgTop: '#24212e',
    bgBottom: '#101017',
    exposure: 1.08,
    key: { color: 0xfff5ec, intensity: 2.35, pos: [2.2, 3.4, 3.2] },
    fill: { color: 0xcfe2ff, intensity: 1.05, pos: [-2.6, 2.0, 2.4] },
    rim: { color: 0xffcce2, intensity: 1.35, pos: [0.0, 2.8, -3.1] },
    hemi: { sky: 0xffeef6, ground: 0x2f2a38, intensity: 0.72 },
    envColors: ['#fff4ed', '#ffe0ee', '#d7e7ff', '#3a3248']
  },
  warmGolden: {
    label: 'Warm Golden',
    bgTop: '#2d201a',
    bgBottom: '#140f0e',
    exposure: 1.1,
    key: { color: 0xffcfa0, intensity: 2.75, pos: [3.2, 2.4, 2.2] },
    fill: { color: 0xffe7cf, intensity: 0.8, pos: [-2.5, 1.8, 2.6] },
    rim: { color: 0xff9f5a, intensity: 1.85, pos: [-1.4, 2.5, -2.9] },
    hemi: { sky: 0xffdfba, ground: 0x3b261d, intensity: 0.68 },
    envColors: ['#ffd49c', '#ff9f66', '#6e473b', '#2b1b15']
  },
  cyberpunkNeon: {
    label: 'Cyberpunk Neon',
    bgTop: '#15102b',
    bgBottom: '#070812',
    exposure: 1.12,
    key: { color: 0x7ef7ff, intensity: 2.2, pos: [2.8, 2.6, 2.6] },
    fill: { color: 0xff4fd8, intensity: 1.65, pos: [-2.8, 1.9, 2.0] },
    rim: { color: 0x8f6bff, intensity: 2.1, pos: [0.0, 3.0, -2.8] },
    hemi: { sky: 0x7f70ff, ground: 0x160a24, intensity: 0.55 },
    envColors: ['#5ff0ff', '#ff47cf', '#5a4bff', '#0a091a']
  },
  dramaticRim: {
    label: 'Dramatic Rim',
    bgTop: '#15171d',
    bgBottom: '#07080a',
    exposure: 1.05,
    key: { color: 0xffffff, intensity: 2.6, pos: [3.0, 3.6, 1.5] },
    fill: { color: 0x8090b0, intensity: 0.35, pos: [-3.0, 1.4, 2.0] },
    rim: { color: 0xffffff, intensity: 2.6, pos: [-0.8, 3.2, -3.2] },
    hemi: { sky: 0x9aa4b8, ground: 0x101218, intensity: 0.35 },
    envColors: ['#ffffff', '#c5d0e6', '#282d38', '#08090d']
  }
};

function createProceduralHDRI(pmremGenerator, mood) {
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
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 sideColor;
      uniform vec3 bottomColor;
      varying vec3 vWorldPos;
      void main() {
        vec3 n = normalize(vWorldPos);
        float h = n.y * 0.5 + 0.5;
        vec3 col = mix(bottomColor, sideColor, smoothstep(0.0, 0.45, h));
        col = mix(col, midColor, smoothstep(0.35, 0.72, h));
        col = mix(col, topColor, smoothstep(0.68, 1.0, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  envScene.add(new THREE.Mesh(domeGeo, domeMat));

  const softboxConfigs = [
    { pos: [6, 7, 7], scale: [6, 4, 1], color: c1, intensity: 3.2 },
    { pos: [-7, 4, 5], scale: [4, 6, 1], color: c2, intensity: 2.2 },
    { pos: [0, 6, -8], scale: [9, 3, 1], color: c3, intensity: 2.8 }
  ];
  const cardGeo = new THREE.PlaneGeometry(1, 1);
  for (const box of softboxConfigs) {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(box.color).multiplyScalar(box.intensity),
      side: THREE.DoubleSide
    });
    const card = new THREE.Mesh(cardGeo, mat);
    card.position.set(...box.pos);
    card.scale.set(...box.scale);
    card.lookAt(0, 1.2, 0);
    envScene.add(card);
  }

  const rt = pmremGenerator.fromScene(envScene, 0.04);
  domeGeo.dispose();
  domeMat.dispose();
  cardGeo.dispose();
  return rt;
}

export class StudioScene {
  constructor(canvas) {
    this.canvas = canvas;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(34, window.innerWidth / window.innerHeight, 0.05, 60);

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.pmremGenerator.compileEquirectangularShader();
    this.envRenderTarget = null;
    this.shadowResolution = 2048;
    this.customBgTexture = null;

    this.hemiLight = new THREE.HemisphereLight(0xffeef6, 0x2f2a38, 0.72);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff5ec, 2.35);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(this.shadowResolution, this.shadowResolution);
    this.keyLight.shadow.camera.near = 0.5;
    this.keyLight.shadow.camera.far = 14;
    const s = 2.0;
    this.keyLight.shadow.camera.left = -s;
    this.keyLight.shadow.camera.right = s;
    this.keyLight.shadow.camera.top = s * 1.4;
    this.keyLight.shadow.camera.bottom = -s * 0.6;
    this.keyLight.shadow.bias = -0.0003;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    this.fillLight = new THREE.DirectionalLight(0xcfe2ff, 1.05);
    this.scene.add(this.fillLight);

    this.rimLight = new THREE.DirectionalLight(0xffcce2, 1.35);
    this.scene.add(this.rimLight);

    this.buildFloor();

    this.target = new THREE.Vector3(0, 0.96, 0);
    this.spherical = { theta: 0.14, phi: Math.PI / 2 - 0.04, radius: 3.15 };
    this.targetSpherical = { ...this.spherical };
    this.targetPan = new THREE.Vector3(0, 0.96, 0);

    this.drawerFraction = 0.38;
    this.currentDrawerFraction = 0.38;
    this.focalLengthMm = 50;

    this.applyLightingMood('softBeauty');
    this.bindTouchControls();
    this.onResize();
    window.addEventListener('resize', () => this.onResize());
  }

  buildFloor() {
    const geo = new THREE.CircleGeometry(6.5, 64);
    const mat = new THREE.MeshStandardMaterial({
      color: 0x1a1c26,
      roughness: 0.62,
      metalness: 0.12
    });
    this.floor = new THREE.Mesh(geo, mat);
    this.floor.rotation.x = -Math.PI / 2;
    this.floor.receiveShadow = true;
    this.scene.add(this.floor);

    const ringGeo = new THREE.RingGeometry(0.62, 0.65, 64);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide
    });
    this.floorRing = new THREE.Mesh(ringGeo, ringMat);
    this.floorRing.rotation.x = -Math.PI / 2;
    this.floorRing.position.y = 0.002;
    this.scene.add(this.floorRing);
  }

  setBackdropGradient(topHex, bottomHex) {
    if (this.customBgTexture) {
      this.scene.background = this.customBgTexture;
      return;
    }
    const c = document.createElement('canvas');
    c.width = 4;
    c.height = 256;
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
    if (this.customBgTexture) this.customBgTexture.dispose();
    if (!imgElement) {
      this.customBgTexture = null;
      this.applyLightingMood(this.currentMoodKey || 'softBeauty');
      return;
    }
    const tex = new THREE.Texture(imgElement);
    tex.needsUpdate = true;
    tex.colorSpace = THREE.SRGBColorSpace;
    this.customBgTexture = tex;
    this.scene.background = tex;
  }

  applyLightingMood(key) {
    const mood = LIGHTING_MOODS[key] || LIGHTING_MOODS.softBeauty;
    this.currentMoodKey = key;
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

    if (this.envRenderTarget) this.envRenderTarget.dispose();
    this.envRenderTarget = createProceduralHDRI(this.pmremGenerator, mood);
    this.scene.environment = this.envRenderTarget.texture;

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
    const sensorHeight = 24;
    const fovRad = 2 * Math.atan(sensorHeight / (2 * mm));
    this.camera.fov = THREE.MathUtils.radToDeg(fovRad);
    this.camera.updateProjectionMatrix();
  }

  setDrawerFraction(fraction) {
    this.drawerFraction = THREE.MathUtils.clamp(fraction, 0, 0.68);
  }

  resetCamera() {
    this.targetSpherical = { theta: 0.14, phi: Math.PI / 2 - 0.04, radius: 3.15 };
    this.targetPan.set(0, 0.96, 0);
  }

  focusPreset(preset) {
    if (preset === 'face') {
      this.targetSpherical = { theta: 0.08, phi: Math.PI / 2 - 0.02, radius: 0.98 };
      this.targetPan.set(0, 1.56, 0);
    } else if (preset === 'bust') {
      this.targetSpherical = { theta: 0.18, phi: Math.PI / 2 - 0.04, radius: 1.55 };
      this.targetPan.set(0, 1.24, 0);
    } else {
      this.resetCamera();
    }
  }

  bindTouchControls() {
    const pointers = new Map();
    let lastPinchDist = 0;
    let lastTapTime = 0;
    let lastMid = { x: 0, y: 0 };

    this.canvas.addEventListener('pointerdown', (e) => {
      this.canvas.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      const now = performance.now();
      if (pointers.size === 1 && now - lastTapTime < 280) {
        this.resetCamera();
      }
      if (pointers.size === 1) lastTapTime = now;

      if (pointers.size === 2) {
        const pts = [...pointers.values()];
        lastPinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        lastMid = { x: (pts[0].x + pts[1].x) * 0.5, y: (pts[0].y + pts[1].y) * 0.5 };
      }
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (!pointers.has(e.pointerId)) return;
      const prev = pointers.get(e.pointerId);
      const curr = { x: e.clientX, y: e.clientY };
      pointers.set(e.pointerId, curr);

      if (pointers.size === 1) {
        const dx = curr.x - prev.x;
        const dy = curr.y - prev.y;
        this.targetSpherical.theta -= dx * 0.008;
        this.targetSpherical.phi = THREE.MathUtils.clamp(
          this.targetSpherical.phi - dy * 0.006,
          0.35,
          Math.PI / 2 + 0.25
        );
      } else if (pointers.size === 2) {
        const pts = [...pointers.values()];
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        const mid = { x: (pts[0].x + pts[1].x) * 0.5, y: (pts[0].y + pts[1].y) * 0.5 };

        if (lastPinchDist > 0) {
          const delta = (lastPinchDist - dist) * 0.008;
          this.targetSpherical.radius = THREE.MathUtils.clamp(this.targetSpherical.radius + delta, 0.72, 5.4);
        }
        const panScale = this.targetSpherical.radius * 0.0014;
        this.targetPan.y = THREE.MathUtils.clamp(this.targetPan.y + (mid.y - lastMid.y) * panScale, 0.2, 1.8);
        this.targetPan.x = THREE.MathUtils.clamp(this.targetPan.x - (mid.x - lastMid.x) * panScale, -0.8, 0.8);

        lastPinchDist = dist;
        lastMid = mid;
      }
    });

    const release = (e) => {
      pointers.delete(e.pointerId);
      if (pointers.size < 2) lastPinchDist = 0;
    };
    this.canvas.addEventListener('pointerup', release);
    this.canvas.addEventListener('pointercancel', release);

    this.canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.targetSpherical.radius = THREE.MathUtils.clamp(
        this.targetSpherical.radius + e.deltaY * 0.002,
        0.72,
        5.4
      );
    }, { passive: false });
  }

  onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.applyViewOffset();
  }

  applyViewOffset() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const offsetY = Math.round(h * this.currentDrawerFraction * 0.48);
    if (offsetY > 1) {
      this.camera.setViewOffset(w, h, 0, offsetY, w, h);
    } else {
      this.camera.clearViewOffset();
    }
    this.camera.updateProjectionMatrix();
  }

  update(dt) {
    const damp = 1 - Math.exp(-dt * 10);
    this.spherical.theta += (this.targetSpherical.theta - this.spherical.theta) * damp;
    this.spherical.phi += (this.targetSpherical.phi - this.spherical.phi) * damp;
    this.spherical.radius += (this.targetSpherical.radius - this.spherical.radius) * damp;
    this.target.lerp(this.targetPan, damp);

    const prevOffset = this.currentDrawerFraction;
    this.currentDrawerFraction += (this.drawerFraction - this.currentDrawerFraction) * (1 - Math.exp(-dt * 9));
    if (Math.abs(this.currentDrawerFraction - prevOffset) > 0.0004) {
      this.applyViewOffset();
    }

    const r = this.spherical.radius;
    const sinPhi = Math.sin(this.spherical.phi);
    this.camera.position.set(
      this.target.x + r * sinPhi * Math.sin(this.spherical.theta),
      this.target.y + r * Math.cos(this.spherical.phi),
      this.target.z + r * sinPhi * Math.cos(this.spherical.theta)
    );
    this.camera.lookAt(this.target);
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }
}