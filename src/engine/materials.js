import * as THREE from 'three';

function createMicroPoreNormalTexture(size = 256) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const d = img.data;

  const rand = (x, y) => {
    const n = Math.sin((x % size) * 127.1 + (y % size) * 311.7) * 43758.5453;
    return n - Math.floor(n);
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const hL = rand(x - 1, y);
      const hR = rand(x + 1, y);
      const hD = rand(x, y - 1);
      const hU = rand(x, y + 1);
      const nx = (hL - hR) * 0.45 + 0.5;
      const ny = (hD - hU) * 0.45 + 0.5;
      const i = (y * size + x) * 4;
      d[i] = Math.round(nx * 255);
      d[i + 1] = Math.round(ny * 255);
      d[i + 2] = 248;
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  return tex;
}

function createIrisTexture(irisHex = '#5d86b8', rimHex = '#1b2638') {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const c = size / 2;

  ctx.fillStyle = rimHex;
  ctx.fillRect(0, 0, size, size);

  const grad = ctx.createRadialGradient(c, c, size * 0.08, c, c, size * 0.48);
  grad.addColorStop(0.0, '#09090d');
  grad.addColorStop(0.24, '#09090d');
  grad.addColorStop(0.29, irisHex);
  grad.addColorStop(0.76, irisHex);
  grad.addColorStop(0.92, rimHex);
  grad.addColorStop(1.0, '#0d1018');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(c, c, size * 0.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(c, c);
  for (let i = 0; i < 120; i++) {
    ctx.rotate((Math.PI * 2) / 120);
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.18)';
    ctx.lineWidth = i % 3 === 0 ? 1.6 : 0.8;
    ctx.beginPath();
    ctx.moveTo(size * 0.14, 0);
    ctx.lineTo(size * (0.36 + (i % 5) * 0.02), 0);
    ctx.stroke();
  }
  ctx.restore();

  const glow = ctx.createRadialGradient(c, c + size * 0.2, 2, c, c + size * 0.2, size * 0.24);
  glow.addColorStop(0, 'rgba(255,255,255,0.34)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(c, c, size * 0.44, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class MaterialLibrary {
  constructor() {
    this.poreNormal = createMicroPoreNormalTexture(256);

    this.skinState = {
      tone: '#f2cbb6',
      subsurfaceGlow: 0.48,
      oilGloss: 0.28,
      cheekBlush: 0.35,
      lipGloss: 0.65,
      eyeliner: 0.55,
      irisColor: '#5d86b8',
      hairPrimary: '#2f2432',
      hairOmbre: '#b97ea3'
    };

    this.skinUniforms = {
      uSssColor: { value: new THREE.Color('#ff8d7f') },
      uSssStrength: { value: this.skinState.subsurfaceGlow },
      uCavityStrength: { value: 0.26 }
    };

    this.skinMaterial = this.createSubsurfaceSkinMaterial();
    this.lipMaterial = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#d96f82'),
      roughness: 0.24,
      metalness: 0.0,
      clearcoat: this.skinState.lipGloss,
      clearcoatRoughness: 0.14
    });
    this.blushMaterial = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#ff7b93'),
      transparent: true,
      opacity: this.skinState.cheekBlush * 0.42,
      depthWrite: false
    });
    this.eyelinerMaterial = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#1c151c'),
      roughness: 0.35,
      metalness: 0.05,
      transparent: true,
      opacity: Math.max(0.18, this.skinState.eyeliner)
    });

    this.irisTexture = createIrisTexture(this.skinState.irisColor);
    this.irisMaterial = new THREE.MeshStandardMaterial({
      map: this.irisTexture,
      roughness: 0.28,
      metalness: 0.02
    });
    this.corneaMaterial = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.24,
      roughness: 0.02,
      metalness: 0.0,
      ior: 1.376,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      depthWrite: false
    });
    this.scleraMaterial = new THREE.MeshStandardMaterial({
      color: 0xf7f5f2,
      roughness: 0.16,
      metalness: 0.0
    });

    this.hairUniforms = {
      uPrimary: { value: new THREE.Color(this.skinState.hairPrimary) },
      uOmbre: { value: new THREE.Color(this.skinState.hairOmbre) }
    };
    this.hairMaterial = this.createAnisotropicHairMaterial();
  }

  createSubsurfaceSkinMaterial() {
    const mat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(this.skinState.tone),
      roughness: 0.46,
      metalness: 0.0,
      normalMap: this.poreNormal,
      normalScale: new THREE.Vector2(0.22, 0.22),
      clearcoat: 0.12,
      clearcoatRoughness: 0.48,
      sheen: 0.22,
      sheenColor: new THREE.Color('#ffd3c7'),
      sheenRoughness: 0.65
    });

    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uSssColor = this.skinUniforms.uSssColor;
      shader.uniforms.uSssStrength = this.skinUniforms.uSssStrength;
      shader.uniforms.uCavityStrength = this.skinUniforms.uCavityStrength;

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `
          #include <common>
          uniform vec3 uSssColor;
          uniform float uSssStrength;
          uniform float uCavityStrength;
          `
        )
        .replace(
          '#include <dithering_fragment>',
          `
          float fresnelTerm = pow(1.0 - max(dot(normalize(vNormal), normalize(vViewPosition)), 0.0), 2.3);
          float softAO = mix(1.0 - uCavityStrength * 0.45, 1.0, smoothstep(-0.35, 0.6, vNormal.y));
          gl_FragColor.rgb = gl_FragColor.rgb * softAO + uSssColor * fresnelTerm * uSssStrength * 0.28;
          #include <dithering_fragment>
          `
        );
    };
    mat.customProgramCacheKey = () => 'avatar-studio-sss-skin-v1';
    return mat;
  }

  createAnisotropicHairMaterial() {
    const mat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(this.skinState.hairPrimary),
      roughness: 0.34,
      metalness: 0.08,
      clearcoat: 0.45,
      clearcoatRoughness: 0.28,
      sheen: 0.55,
      sheenColor: new THREE.Color('#f7d7eb'),
      sheenRoughness: 0.35
    });

    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uPrimary = this.hairUniforms.uPrimary;
      shader.uniforms.uOmbre = this.hairUniforms.uOmbre;

      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying float vHairHeight;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHairHeight = clamp(position.y, 0.0, 1.0);');

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `
          #include <common>
          uniform vec3 uPrimary;
          uniform vec3 uOmbre;
          varying float vHairHeight;
          `
        )
        .replace(
          '#include <color_fragment>',
          `
          #include <color_fragment>
          float ombreT = smoothstep(0.05, 0.72, 1.0 - vHairHeight);
          diffuseColor.rgb = mix(uPrimary, uOmbre, ombreT * 0.62);
          float specBand = exp(-pow((vHairHeight - 0.58) * 6.5, 2.0));
          diffuseColor.rgb += vec3(0.22, 0.2, 0.24) * specBand;
          `
        );
    };
    mat.customProgramCacheKey = () => 'avatar-studio-hair-v1';
    return mat;
  }

  updateSkin(partial) {
    Object.assign(this.skinState, partial);
    if (partial.tone) this.skinMaterial.color.set(partial.tone);
    if (partial.subsurfaceGlow !== undefined) this.skinUniforms.uSssStrength.value = partial.subsurfaceGlow;
    if (partial.oilGloss !== undefined) {
      this.skinMaterial.roughness = THREE.MathUtils.lerp(0.62, 0.22, partial.oilGloss);
      this.skinMaterial.clearcoat = THREE.MathUtils.lerp(0.05, 0.65, partial.oilGloss);
    }
    if (partial.cheekBlush !== undefined) this.blushMaterial.opacity = partial.cheekBlush * 0.45;
    if (partial.lipGloss !== undefined) {
      this.lipMaterial.clearcoat = partial.lipGloss;
      this.lipMaterial.roughness = THREE.MathUtils.lerp(0.45, 0.1, partial.lipGloss);
    }
    if (partial.eyeliner !== undefined) this.eyelinerMaterial.opacity = Math.max(0.12, partial.eyeliner);
    if (partial.irisColor) {
      const next = createIrisTexture(partial.irisColor);
      this.irisMaterial.map = next;
      this.irisMaterial.needsUpdate = true;
      if (this.irisTexture) this.irisTexture.dispose();
      this.irisTexture = next;
    }
    if (partial.hairPrimary) {
      this.hairUniforms.uPrimary.value.set(partial.hairPrimary);
      this.hairMaterial.color.set(partial.hairPrimary);
    }
    if (partial.hairOmbre) this.hairUniforms.uOmbre.value.set(partial.hairOmbre);
  }
}