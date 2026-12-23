import * as THREE from 'three';

function createMicroPoreNormalTexture(size = 256) {
  const canvas = document.createElement('canvas'); canvas.width = size; canvas.height = size;
  const ctx = canvas.getContext('2d'); const img = ctx.createImageData(size, size); const d = img.data;
  const rand = (x, y) => { const n = Math.sin((x % size) * 127.1 + (y % size) * 311.7) * 43758.5453; return n - Math.floor(n); };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      d[i] = Math.round(((rand(x - 1, y) - rand(x + 1, y)) * 0.42 + 0.5) * 255);
      d[i + 1] = Math.round(((rand(x, y - 1) - rand(x, y + 1)) * 0.42 + 0.5) * 255);
      d[i + 2] = 248; d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(8, 8);
  return tex;
}

function classifyMaterial(meshName, matName) {
  const s = `${meshName || ''} ${matName || ''}`.toLowerCase();
  if (/(eye|iris|pupil|cornea|eyeball|highlight)/.test(s) && !/(brow|lash|lid|shadow|line)/.test(s)) return 'eye';
  if (/(hair|bang|ponytail|braid|strand)/.test(s)) return 'hair';
  if (/(lip|mouth)/.test(s)) return 'lip';
  if (/(brow|lash|eyeliner)/.test(s)) return 'lash';
  if (/(skin|face|body|head|neck|arm|leg|hand|foot)/.test(s)) return 'skin';
  return 'cloth';
}

export class MaterialLibrary {
  constructor() {
    this.poreNormal = createMicroPoreNormalTexture(256);
    this.state = { skinTone: '#ffffff', subsurfaceGlow: 0.52, skinDew: 0.24, cheekBlush: 0.30, lipGloss: 0.65, eyeMakeup: 0.45, hairRoot: '#ffffff', hairOmbre: '#e5a8d2', irisTint: '#ffffff' };
    this.skinUniforms = { uSssColor: { value: new THREE.Color('#ff7a68') }, uSssStrength: { value: this.state.subsurfaceGlow }, uBlush: { value: this.state.cheekBlush } };
    this.hairUniforms = { uRootColor: { value: new THREE.Color(this.state.hairRoot) }, uOmbreColor: { value: new THREE.Color(this.state.hairOmbre) } };
    this.upgraded = { skin: [], hair: [], eye: [], lip: [], lash: [], cloth: [] };
  }

  upgradeModelMaterials(root) {
    Object.values(this.upgraded).forEach((arr) => { arr.length = 0; });
    root.traverse((obj) => {
      if (!obj.isMesh) return;
      obj.castShadow = true; obj.receiveShadow = true;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      const nextMats = mats.map((orig) => {
        if (!orig) return orig;
        const kind = classifyMaterial(obj.name, orig.name);
        const map = orig.map || orig.uniforms?.map?.value || null;
        const baseColor = orig.color ? orig.color.clone() : (orig.uniforms?.litFactor?.value?.clone?.() || new THREE.Color(0xffffff));
        const isAlpha = Boolean(orig.transparent || orig.alphaTest > 0 || (orig.name || '').toLowerCase().includes('lash'));
        const phys = new THREE.MeshPhysicalMaterial({
          name: orig.name || kind, color: baseColor, map,
          normalMap: orig.normalMap || (kind === 'skin' ? this.poreNormal : null),
          normalScale: kind === 'skin' ? new THREE.Vector2(0.16, 0.16) : new THREE.Vector2(1, 1),
          transparent: isAlpha, alphaTest: orig.alphaTest > 0 ? orig.alphaTest : 0,
          side: orig.side !== undefined ? orig.side : THREE.FrontSide,
          roughness: kind === 'skin' ? 0.42 : kind === 'eye' ? 0.02 : kind === 'hair' ? 0.34 : 0.52,
          metalness: kind === 'hair' ? 0.08 : 0.0,
          clearcoat: kind === 'eye' ? 1.0 : kind === 'lip' ? 0.65 : kind === 'skin' ? 0.14 : kind === 'hair' ? 0.35 : 0.08,
          clearcoatRoughness: kind === 'eye' ? 0.02 : kind === 'skin' ? 0.46 : 0.25,
          ior: kind === 'eye' ? 1.376 : 1.45,
          sheen: kind === 'skin' ? 0.35 : kind === 'hair' ? 0.55 : 0.2,
          sheenColor: new THREE.Color(kind === 'skin' ? '#ffd5c9' : '#f7d8ed'), sheenRoughness: 0.55
        });

        if (kind === 'skin') {
          phys.onBeforeCompile = (shader) => {
            shader.uniforms.uSssColor = this.skinUniforms.uSssColor;
            shader.uniforms.uSssStrength = this.skinUniforms.uSssStrength;
            shader.uniforms.uBlush = this.skinUniforms.uBlush;
            shader.fragmentShader = shader.fragmentShader
              .replace('#include <common>', '#include <common>\nuniform vec3 uSssColor;\nuniform float uSssStrength;\nuniform float uBlush;')
              .replace('#include <dithering_fragment>', 'float fres = pow(1.0 - max(dot(normalize(vNormal), normalize(vViewPosition)), 0.0), 2.2);\nfloat wrapGlow = smoothstep(-0.2, 0.7, 1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))));\ngl_FragColor.rgb += uSssColor * (fres * 0.26 + wrapGlow * 0.06) * uSssStrength;\ngl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * vec3(1.05, 0.94, 0.95), uBlush * 0.25);\n#include <dithering_fragment>');
          };
          phys.customProgramCacheKey = () => 'asp-vrm-sss-skin-v2';
          this.upgraded.skin.push(phys);
        } else if (kind === 'hair') {
          phys.onBeforeCompile = (shader) => {
            shader.uniforms.uRootColor = this.hairUniforms.uRootColor;
            shader.uniforms.uOmbreColor = this.hairUniforms.uOmbreColor;
            shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying float vHairY;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHairY = clamp(position.y, 0.0, 1.5);');
            shader.fragmentShader = shader.fragmentShader
              .replace('#include <common>', '#include <common>\nuniform vec3 uRootColor;\nuniform vec3 uOmbreColor;\nvarying float vHairY;')
              .replace('#include <color_fragment>', '#include <color_fragment>\nfloat om = smoothstep(0.0, 0.9, 1.0 - clamp(vHairY / 1.5, 0.0, 1.0));\ndiffuseColor.rgb *= mix(uRootColor, uOmbreColor, om * 0.45);\nfloat halo1 = exp(-pow((vHairY - 1.15) * 6.0, 2.0));\nfloat halo2 = exp(-pow((vHairY - 0.85) * 9.0, 2.0));\ndiffuseColor.rgb += vec3(0.22, 0.2, 0.24) * (halo1 * 0.35 + halo2 * 0.16);');
          };
          phys.customProgramCacheKey = () => 'asp-vrm-hair-v2';
          this.upgraded.hair.push(phys);
        } else {
          this.upgraded[kind].push(phys);
        }
        return phys;
      });
      obj.material = Array.isArray(obj.material) ? nextMats : nextMats[0];
    });
  }

  update(partial) {
    Object.assign(this.state, partial);
    if (partial.skinTone) this.upgraded.skin.forEach((m) => m.color.set(partial.skinTone));
    if (partial.subsurfaceGlow !== undefined) this.skinUniforms.uSssStrength.value = partial.subsurfaceGlow;
    if (partial.skinDew !== undefined) {
      const r = THREE.MathUtils.lerp(0.62, 0.18, partial.skinDew), cc = THREE.MathUtils.lerp(0.06, 0.68, partial.skinDew);
      this.upgraded.skin.forEach((m) => { m.roughness = r; m.clearcoat = cc; });
    }
    if (partial.cheekBlush !== undefined) this.skinUniforms.uBlush.value = partial.cheekBlush;
    if (partial.lipGloss !== undefined) this.upgraded.lip.forEach((m) => { m.clearcoat = partial.lipGloss; m.roughness = THREE.MathUtils.lerp(0.42, 0.08, partial.lipGloss); });
    if (partial.eyeMakeup !== undefined) this.upgraded.lash.forEach((m) => { m.opacity = Math.max(0.2, partial.eyeMakeup); m.transparent = true; });
    if (partial.irisTint) this.upgraded.eye.forEach((m) => m.color.set(partial.irisTint));
    if (partial.hairRoot) this.hairUniforms.uRootColor.value.set(partial.hairRoot);
    if (partial.hairOmbre) this.hairUniforms.uOmbreColor.value.set(partial.hairOmbre);
  }
}