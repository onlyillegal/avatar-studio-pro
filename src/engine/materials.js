import * as THREE from 'three';

// 16 Realistic & Fantasy Skin Tone Swatches
export const SKIN_TONE_SWATCHES = [
  { id: 'porcelain', label: 'Porcelain Ivory', hex: '#fdeee7' },
  { id: 'alabaster', label: 'Alabaster', hex: '#f8e2d6' },
  { id: 'peach', label: 'Fair Peach', hex: '#f5cbb7' },
  { id: 'roseBeige', label: 'Rose Beige', hex: '#ecc0b2' },
  { id: 'warmSand', label: 'Warm Sand', hex: '#e5b999' },
  { id: 'oliveHoney', label: 'Olive Honey', hex: '#d3a27a' },
  { id: 'sunKissed', label: 'Sun-Kissed Tan', hex: '#c88d63' },
  { id: 'goldenBronze', label: 'Golden Bronze', hex: '#b67b50' },
  { id: 'terracotta', label: 'Terracotta', hex: '#aa6d4a' },
  { id: 'caramel', label: 'Caramel', hex: '#9c633f' },
  { id: 'warmChestnut', label: 'Warm Chestnut', hex: '#895335' },
  { id: 'richMocha', label: 'Rich Mocha', hex: '#71432a' },
  { id: 'deepEspresso', label: 'Deep Espresso', hex: '#52301f' },
  { id: 'obsidian', label: 'Obsidian Ebony', hex: '#382117' },
  { id: 'fantasyPale', label: 'Fantasy Pale', hex: '#ece3f2' },
  { id: 'fantasyOlive', label: 'Fantasy Olive', hex: '#b5b89e' }
];

export const HAIR_COLOR_SWATCHES = [
  { label: 'Jet Black', hex: '#1d1b22' },
  { label: 'Espresso', hex: '#3a261d' },
  { label: 'Chestnut', hex: '#6c422c' },
  { label: 'Honey Blonde', hex: '#d6a96b' },
  { label: 'Platinum', hex: '#ece3d5' },
  { label: 'Silver Ice', hex: '#b8c4d8' },
  { label: 'Rose Pink', hex: '#e68fb2' },
  { label: 'Lavender', hex: '#a98fe8' },
  { label: 'Crimson', hex: '#9e263a' },
  { label: 'Emerald', hex: '#287a6a' }
];

export const IRIS_COLOR_SWATCHES = [
  { label: 'Deep Hazel', hex: '#7a5a3a' },
  { label: 'Ocean Blue', hex: '#3d82d6' },
  { label: 'Emerald Green', hex: '#2f9e6b' },
  { label: 'Amber Gold', hex: '#c98838' },
  { label: 'Violet', hex: '#8662d9' },
  { label: 'Rose Quartz', hex: '#d66d98' },
  { label: 'Ice Gray', hex: '#8fa4ba' },
  { label: 'Obsidian', hex: '#26242d' }
];

export const SHADING_TONE_SWATCHES = [
  { label: 'Soft Rose', hex: '#cf7d82' },
  { label: 'Warm Peach', hex: '#c88872' },
  { label: 'Dusty Berry', hex: '#a65e6a' },
  { label: 'Soft Cocoa', hex: '#8f5a4a' },
  { label: 'Rich Umber', hex: '#693c31' },
  { label: 'Deep Espresso', hex: '#482820' }
];

function createFallbackTexture(r = 128, g = 128, b = 255, a = 255) {
  const data = new Uint8Array([r, g, b, a]);
  const tex = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
  tex.needsUpdate = true;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function classifyMaterial(meshName, matName) {
  const m = (matName || '').toLowerCase();
  const s = `${matName || ''} ${meshName || ''}`.toLowerCase();

  if (m === 'mat_skin_body' || meshName === 'Mesh_Body_Nude') return 'bodySkin';
  if (m === 'mat_skin_face' || meshName === 'Mesh_Head_Face') return 'faceSkin';
  if (m === 'mat_eye_iris' || /^mesh_eyes(?!_cornea)/i.test(meshName || '')) return 'eye';
  if (m === 'mat_eye_cornea' || meshName === 'Mesh_Eyes_Cornea') return 'cornea';
  if (m === 'mat_eyelash' || /^mesh_eyelash/i.test(meshName || '')) return 'lash';
  if (m === 'mat_eyebrow' || /^mesh_eyebrow/i.test(meshName || '')) return 'brow';
  if (/^mesh_(teeth|tongue)/i.test(meshName || '')) return 'lip';
  if (m === 'mat_hair' || /^hair_/i.test(meshName || '')) return 'hair';
  if (/^garment_/i.test(meshName || '') || m.startsWith('mat_garment_')) return 'cloth';

  // VRM compatibility fallback (material name first)
  if (/(eyehighlight|eye_highlight|eyeextra|eye_extra|cornea)/.test(m)) return 'cornea';
  if (/(eyewhite|eye_white|sclera)/.test(m)) return 'sclera';
  if (/(eyeiris|eye_iris|iris|pupil|eyeball)/.test(m)) return 'eye';
  if (/(eyeline|eyelash|brow|lash)/.test(m)) return 'lash';
  if (/(facemouth|mouth|lip|tongue|teeth)/.test(m)) return 'lip';
  if (/(cloth|tops|bottoms|skirt|dress|onepiece|gown|shirt|jacket|coat|sweater|bra|bikini|lingerie|sock|stocking|shoe|boot|heel|sandal|sneaker|footwear|accessory|ribbon|tie|belt)/.test(m)) return 'cloth';
  if (/(hair|bang|ponytail|braid|strand|ahoge|twintail)/.test(m)) return 'hair';
  if (/(face_00_skin|face)/.test(m) && !/(hair|eye|lash|brow|mouth|teeth)/.test(m)) return 'faceSkin';
  if (/(body_00_skin|_skin|skin)/.test(m)) return 'bodySkin';
  if (/(hair|bang|ponytail)/.test(s)) return 'hair';
  if (/(skin|body|face|head)/.test(s)) return 'bodySkin';
  return 'cloth';
}

export class MaterialLibrary {
  constructor() {
    this.loader = new THREE.TextureLoader();
    this.loadedFlags = new Set();

    // Safe fallbacks before async 4K/2K/1K textures resolve
    this.textures = {
      skinAlbedoBase: createFallbackTexture(245, 203, 183, 255),
      skinPoresNormal: createFallbackTexture(128, 128, 255, 255),
      skinRoughness: createFallbackTexture(102, 102, 102, 255),
      skinSSS: createFallbackTexture(160, 160, 160, 255),
      anatomyOverlay: createFallbackTexture(200, 175, 170, 0),
      irisPhotoreal: createFallbackTexture(210, 210, 210, 255),
      makeupBlush: createFallbackTexture(248, 116, 136, 0),
      makeupEyeshadow: createFallbackTexture(180, 108, 136, 0),
      makeupEyeliner: createFallbackTexture(16, 14, 20, 0),
      makeupLipgloss: createFallbackTexture(220, 86, 114, 0),
      fabricSatinNormal: createFallbackTexture(128, 128, 255, 255),
      fabricLaceAlpha: createFallbackTexture(220, 220, 220, 255),
      fabricFishnetAlpha: createFallbackTexture(180, 180, 180, 255),
      fabricDenimNormal: createFallbackTexture(128, 128, 255, 255),
      fabricLeatherNormal: createFallbackTexture(128, 128, 255, 255),
      fabricKnitNormal: createFallbackTexture(128, 128, 255, 255)
    };

    this.state = {
      skinTone: '#e8baa2',
      skinTintStrength: 0.45,
      subsurfaceGlow: 0.38,
      skinDew: 0.25,
      cheekBlush: 0.30,
      eyeshadow: 0.28,
      eyeliner: 0.50,
      lipGloss: 0.65,
      eyeMakeup: 0.50,
      irisTint: '#4f86d6',
      irisGradient: '#203b6b',
      limbalRing: 0.65,
      pupilSize: 0.50,
      hairRoot: '#3a261d',
      hairOmbre: '#5e3b2a',
      hairGloss: 0.45,
      anatomyDetail: 0.55,
      areolaColor: '#c88872',
      areolaSize: 0.50,
      styleBlend: 0.0
    };

    this.skinUniforms = {
      uSkinTone: { value: new THREE.Color(this.state.skinTone) },
      uSkinTintStrength: { value: this.state.skinTintStrength },
      uSssColor: { value: new THREE.Color('#ff6e5a') },
      uSssStrength: { value: this.state.subsurfaceGlow },
      uSssMap: { value: this.textures.skinSSS },
      uAnatomyMap: { value: this.textures.anatomyOverlay },
      uAnatomyDetail: { value: this.state.anatomyDetail },
      uAreolaColor: { value: new THREE.Color(this.state.areolaColor) },
      uAreolaSize: { value: this.state.areolaSize },
      uBlushMap: { value: this.textures.makeupBlush },
      uEyeshadowMap: { value: this.textures.makeupEyeshadow },
      uEyelinerMap: { value: this.textures.makeupEyeliner },
      uLipMap: { value: this.textures.makeupLipgloss },
      uBlush: { value: this.state.cheekBlush },
      uEyeshadow: { value: this.state.eyeshadow },
      uEyeliner: { value: this.state.eyeliner },
      uLipGloss: { value: this.state.lipGloss },
      uStyleBlend: { value: this.state.styleBlend }
    };

    this.eyeUniforms = {
      uIrisTex: { value: this.textures.irisPhotoreal },
      uIrisPrimary: { value: new THREE.Color(this.state.irisTint) },
      uIrisGradient: { value: new THREE.Color(this.state.irisGradient) },
      uLimbalRing: { value: this.state.limbalRing },
      uPupilSize: { value: this.state.pupilSize },
      uStyleBlend: { value: this.state.styleBlend }
    };

    this.hairUniforms = {
      uRootColor: { value: new THREE.Color(this.state.hairRoot) },
      uOmbreColor: { value: new THREE.Color(this.state.hairOmbre) },
      uHairGloss: { value: this.state.hairGloss },
      uStyleBlend: { value: this.state.styleBlend },
      uHairSway: { value: new THREE.Vector3(0, 0, 0) },
      uHairTime: { value: 0 },
      uHairGain: { value: 0.68 }
    };

    this.upgraded = {
      faceSkin: [], bodySkin: [], hair: [], eye: [], sclera: [], cornea: [], lip: [], lash: [], brow: [], cloth: []
    };

    this.textureReadyPromise = this._loadGeneratedTextures();
  }

  _loadGeneratedTextures() {
    const specs = [
      { key: 'skinAlbedoBase', path: './textures/skin_albedo_base_4k.png', repeat: [1, 1], srgb: true },
      { key: 'skinPoresNormal', path: './textures/skin_pores_normal_4k.png', repeat: [8, 8], srgb: false },
      { key: 'skinRoughness', path: './textures/skin_roughness_2k.png', repeat: [2, 2], srgb: false },
      { key: 'skinSSS', path: './textures/skin_sss_thickness_2k.png', repeat: [1, 1], srgb: false },
      { key: 'anatomyOverlay', path: './textures/anatomy_detail_overlay_2k.png', repeat: [1, 1], srgb: true },
      { key: 'irisPhotoreal', path: './textures/iris_photoreal_2k.png', repeat: [1, 1], srgb: true },
      { key: 'makeupBlush', path: './textures/makeup_blush_2k.png', repeat: [1, 1], srgb: true },
      { key: 'makeupEyeshadow', path: './textures/makeup_eyeshadow_2k.png', repeat: [1, 1], srgb: true },
      { key: 'makeupEyeliner', path: './textures/makeup_eyeliner_2k.png', repeat: [1, 1], srgb: true },
      { key: 'makeupLipgloss', path: './textures/makeup_lipgloss_2k.png', repeat: [1, 1], srgb: true },
      { key: 'fabricSatinNormal', path: './textures/fabric_satin_normal_1k.png', repeat: [4, 4], srgb: false },
      { key: 'fabricLaceAlpha', path: './textures/fabric_lace_alpha_1k.png', repeat: [4, 4], srgb: false },
      { key: 'fabricFishnetAlpha', path: './textures/fabric_fishnet_alpha_1k.png', repeat: [6, 6], srgb: false },
      { key: 'fabricDenimNormal', path: './textures/fabric_denim_normal_1k.png', repeat: [4, 4], srgb: false },
      { key: 'fabricLeatherNormal', path: './textures/fabric_leather_normal_1k.png', repeat: [3, 3], srgb: false },
      { key: 'fabricKnitNormal', path: './textures/fabric_knit_normal_1k.png', repeat: [4, 4], srgb: false }
    ];

    return Promise.all(specs.map(({ key, path, repeat, srgb }) => new Promise((resolve) => {
      this.loader.load(
        path,
        (tex) => {
          tex.wrapS = THREE.RepeatWrapping;
          tex.wrapT = THREE.RepeatWrapping;
          tex.repeat.set(repeat[0], repeat[1]);
          tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
          tex.flipY = false;
          tex.anisotropy = 4;
          tex.needsUpdate = true;

          const old = this.textures[key];
          this.textures[key] = tex;
          this.loadedFlags.add(key);
          if (old && old.isDataTexture) old.dispose();

          if (key === 'skinSSS') this.skinUniforms.uSssMap.value = tex;
          if (key === 'anatomyOverlay') this.skinUniforms.uAnatomyMap.value = tex;
          if (key === 'makeupBlush') this.skinUniforms.uBlushMap.value = tex;
          if (key === 'makeupEyeshadow') this.skinUniforms.uEyeshadowMap.value = tex;
          if (key === 'makeupEyeliner') this.skinUniforms.uEyelinerMap.value = tex;
          if (key === 'makeupLipgloss') this.skinUniforms.uLipMap.value = tex;
          if (key === 'irisPhotoreal') this.eyeUniforms.uIrisTex.value = tex;

          if (key === 'skinAlbedoBase') {
            [...this.upgraded.faceSkin, ...this.upgraded.bodySkin].forEach((m) => {
              if (m.userData.useBaseAlbedo) { m.map = tex; m.needsUpdate = true; }
            });
          }
          if (key === 'skinPoresNormal') {
            [...this.upgraded.faceSkin, ...this.upgraded.bodySkin].forEach((m) => {
              const s = m.userData.isModularRig ? 0.18 : 0.34;
              m.normalMap = tex; m.normalScale.set(s, s); m.needsUpdate = true;
            });
          }
          if (key === 'skinRoughness') {
            [...this.upgraded.faceSkin, ...this.upgraded.bodySkin].forEach((m) => {
              if (!m.userData.isModularRig) { m.roughnessMap = tex; m.needsUpdate = true; }
            });
          }
          if (key === 'irisPhotoreal') {
            this.upgraded.eye.forEach((m) => {
              if (m.userData.useBaseIris) { m.map = tex; m.needsUpdate = true; }
            });
          }
          resolve(true);
        },
        undefined,
        () => resolve(false)
      );
    })));
  }

  upgradeModelMaterials(root, { isModularRig = false } = {}) {
    Object.values(this.upgraded).forEach((arr) => { arr.length = 0; });

    root.traverse((obj) => {
      if (!obj.isMesh) return;
      if (/^Garment_/i.test(obj.name || '')) return; // Styled directly by WardrobeSystem

      obj.castShadow = obj.name !== 'Mesh_Eyes_Cornea';
      obj.receiveShadow = obj.name !== 'Mesh_Eyes_Cornea';

      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      const nextMats = mats.map((orig) => {
        if (!orig) return orig;
        const kind = classifyMaterial(obj.name, orig.name);
        const origMap = orig.map || orig.uniforms?.map?.value || orig.uniforms?.mainTex?.value || null;
        const isSkin = kind === 'faceSkin' || kind === 'bodySkin';

        if (kind === 'cornea') {
          const corneaMat = new THREE.MeshPhysicalMaterial({
            name: orig.name || 'Mat_Eye_Cornea',
            color: 0xffffff,
            map: isModularRig ? null : origMap,
            transparent: true,
            opacity: isModularRig ? 0.14 : 0.9,
            depthWrite: false,
            roughness: 0.015,
            metalness: 0.0,
            ior: 1.376,
            clearcoat: 1.0,
            clearcoatRoughness: 0.015,
            side: isModularRig ? THREE.FrontSide : THREE.DoubleSide
          });
          obj.renderOrder = Math.max(obj.renderOrder || 0, 3);
          this.upgraded.cornea.push(corneaMat);
          return corneaMat;
        }

        if (kind === 'brow' || kind === 'lash') {
          const hasEmbeddedTex = Boolean(origMap);
          const mat = new THREE.MeshPhysicalMaterial({
            name: orig.name || kind,
            color: hasEmbeddedTex
              ? new THREE.Color(0xffffff)
              : (isModularRig ? new THREE.Color(this.state.hairRoot).multiplyScalar(0.75) : (orig.color?.clone?.() || 0x1c181d)),
            map: hasEmbeddedTex ? origMap : null,
            transparent: hasEmbeddedTex || !isModularRig,
            alphaTest: hasEmbeddedTex ? 0.08 : 0,
            depthWrite: false,
            roughness: 0.62,
            metalness: 0.0,
            side: THREE.DoubleSide
          });
          obj.renderOrder = Math.max(obj.renderOrder || 0, 4);
          this.upgraded[kind].push(mat);
          return mat;
        }

        const hasOrigMap = Boolean(origMap);
        const phys = new THREE.MeshPhysicalMaterial({
          name: orig.name || kind,
          color: isSkin ? new THREE.Color(0xffffff) : (orig.color?.clone?.() || new THREE.Color(0xffffff)),
          map: isSkin
            ? (hasOrigMap ? origMap : (isModularRig ? null : this.textures.skinAlbedoBase))
            : (kind === 'eye' && isModularRig && !hasOrigMap ? this.textures.irisPhotoreal : origMap),
          normalMap: isSkin ? this.textures.skinPoresNormal : (orig.normalMap || null),
          normalScale: isSkin ? new THREE.Vector2(isModularRig ? 0.18 : 0.34, isModularRig ? 0.18 : 0.34) : new THREE.Vector2(1, 1),
          roughnessMap: isSkin && !isModularRig ? this.textures.skinRoughness : null,
          transparent: !isSkin && kind !== 'sclera' && kind !== 'eye' && Boolean(orig.transparent || (kind === 'hair' && hasOrigMap)),
          alphaTest: kind === 'eye'
            ? (isModularRig ? (hasOrigMap ? 0.25 : 0) : (orig.alphaTest > 0 ? orig.alphaTest : 0.45))
            : (kind === 'hair' && hasOrigMap ? (orig.alphaTest > 0 ? orig.alphaTest : 0.25) : (orig.alphaTest > 0 ? orig.alphaTest : 0)),
          side: (kind === 'hair') ? THREE.DoubleSide : (orig.side ?? THREE.FrontSide),
          roughness: isSkin
            ? THREE.MathUtils.lerp(0.58, 0.38, this.state.skinDew)
            : kind === 'eye' ? 0.08 : kind === 'sclera' ? 0.42 : kind === 'hair' ? 0.62 : 0.50,
          metalness: kind === 'hair' ? 0.02 : 0.0,
          clearcoat: isSkin ? THREE.MathUtils.lerp(0.0, 0.35, this.state.skinDew) : kind === 'eye' ? 0.95 : kind === 'hair' ? this.state.hairGloss * 0.14 : 0.06,
          clearcoatRoughness: isSkin ? 0.28 : kind === 'eye' ? 0.03 : 0.38,
          ior: kind === 'eye' ? 1.376 : 1.44,
          sheen: isSkin ? 0.24 : kind === 'hair' ? 0.14 : 0.18,
          sheenColor: new THREE.Color(isSkin ? '#ff9482' : '#d8c2b6'),
          sheenRoughness: 0.62
        });

        phys.userData.aspKind = kind;
        phys.userData.isModularRig = isModularRig;
        phys.userData.useBaseAlbedo = isSkin && !hasOrigMap && !isModularRig;
        phys.userData.useBaseIris = kind === 'eye' && isModularRig && !hasOrigMap;
        phys.userData.hasEmbeddedIris = kind === 'eye' && isModularRig && hasOrigMap;

        if (kind === 'sclera') obj.renderOrder = Math.max(obj.renderOrder || 0, 1);
        else if (kind === 'eye') obj.renderOrder = Math.max(obj.renderOrder || 0, 2);

        if (kind === 'faceSkin' || kind === 'bodySkin') {
          const isFace = kind === 'faceSkin';
          const applyLegacyOverlays = !isModularRig;
          phys.onBeforeCompile = (shader) => {
            Object.assign(shader.uniforms, this.skinUniforms);
            shader.vertexShader = shader.vertexShader
              .replace('#include <common>', '#include <common>\nvarying vec2 vAspUv;')
              .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAspUv = uv;');
            shader.fragmentShader = shader.fragmentShader
              .replace(
                '#include <common>',
                `#include <common>
                varying vec2 vAspUv;
                uniform vec3 uSkinTone;
                uniform float uSkinTintStrength;
                uniform vec3 uSssColor;
                uniform float uSssStrength;
                uniform sampler2D uSssMap;
                uniform sampler2D uAnatomyMap;
                uniform float uAnatomyDetail;
                uniform vec3 uAreolaColor;
                uniform float uAreolaSize;
                uniform sampler2D uBlushMap;
                uniform sampler2D uEyeshadowMap;
                uniform sampler2D uEyelinerMap;
                uniform sampler2D uLipMap;
                uniform float uBlush;
                uniform float uEyeshadow;
                uniform float uEyeliner;
                uniform float uLipGloss;
                uniform float uStyleBlend;`
              )
              .replace(
                '#include <map_fragment>',
                `#include <map_fragment>
                ${isModularRig ? (hasOrigMap ? `
                // Clean luminance-preserving PBR tint over MPFB2 UV-aligned skin albedo
                vec3 baseRgb = diffuseColor.rgb;
                float lum = dot(baseRgb, vec3(0.299, 0.587, 0.114));
                vec3 tinted = uSkinTone * clamp(lum * 1.15 + 0.08, 0.22, 1.05);
                diffuseColor.rgb = mix(baseRgb, tinted, uSkinTintStrength * 0.78);
                // Anime Hybrid gentle porcelain smoothing & warm midtone lift (no UV-mismatched overlays)
                vec3 hybridSkin = mix(diffuseColor.rgb, uSkinTone * 1.06, 0.28);
                diffuseColor.rgb = mix(diffuseColor.rgb, hybridSkin, uStyleBlend);
                ` : `
                // Clean flat PBR skin tone (no mismatched UV overlays)
                diffuseColor.rgb = uSkinTone;
                `) : `
                // True multiplicative + luminance-preserving Skin Tone tinting
                vec3 baseRgb = diffuseColor.rgb;
                float lum = dot(baseRgb, vec3(0.299, 0.587, 0.114));
                vec3 tinted = uSkinTone * (0.45 + lum * 0.78);
                diffuseColor.rgb = mix(baseRgb, tinted, uSkinTintStrength);
                ${applyLegacyOverlays && isFace ? `
                vec4 bTex = texture2D(uBlushMap, vAspUv);
                diffuseColor.rgb = mix(diffuseColor.rgb, bTex.rgb, bTex.a * uBlush * 0.65);
                vec4 esTex = texture2D(uEyeshadowMap, vAspUv);
                diffuseColor.rgb = mix(diffuseColor.rgb, esTex.rgb, esTex.a * uEyeshadow * 0.60);
                vec4 elTex = texture2D(uEyelinerMap, vAspUv);
                diffuseColor.rgb = mix(diffuseColor.rgb, elTex.rgb, elTex.a * uEyeliner * 0.75);
                vec4 lpTex = texture2D(uLipMap, vAspUv);
                diffuseColor.rgb = mix(diffuseColor.rgb, lpTex.rgb, lpTex.a * uLipGloss * 0.62);
                ` : applyLegacyOverlays ? `
                if (uAnatomyDetail > 0.01) {
                  vec4 anat = texture2D(uAnatomyMap, vAspUv);
                  vec3 aTint = mix(diffuseColor.rgb, anat.rgb * uAreolaColor * 1.15, 0.85);
                  diffuseColor.rgb = mix(diffuseColor.rgb, aTint, anat.a * uAnatomyDetail * (0.55 + uAreolaSize * 0.45));
                }
                ` : ''}`}`
              )
              .replace(
                '#include <dithering_fragment>',
                `vec3 nV = normalize(vViewPosition);
                vec3 nS = normalize(normal);
                float ndotv = clamp(dot(nS, nV), 0.0, 1.0);
                float fres = pow(1.0 - ndotv, mix(2.5, 1.85, uStyleBlend));
                float wrapGlow = smoothstep(-0.1, 0.78, 1.0 - abs(ndotv));
                float sssMask = ${isModularRig ? '1.0' : 'mix(0.6, 1.4, texture2D(uSssMap, vAspUv).r)'};
                vec3 sssTint = mix(uSssColor, vec3(1.0, 0.72, 0.66), uStyleBlend * 0.75);
                float styleLift = 1.0 + uStyleBlend * 0.95;
                gl_FragColor.rgb += sssTint * (fres * 0.11 + wrapGlow * 0.03) * uSssStrength * sssMask * styleLift;
                // Gentle highlight roll-off in Anime Hybrid mode
                vec3 rolled = gl_FragColor.rgb / (vec3(1.0) + max(vec3(0.0), gl_FragColor.rgb - 0.82) * 0.35);
                gl_FragColor.rgb = mix(gl_FragColor.rgb, rolled, uStyleBlend * 0.65);
                #include <dithering_fragment>`
              );
          };
          phys.customProgramCacheKey = () => (isModularRig
            ? (hasOrigMap ? 'asp-mpfb-skin-tex-v8' : 'asp-mpfb-skin-clean-v8')
            : (isFace ? 'asp-4k-face-skin-v5' : 'asp-4k-body-skin-v5'));
          this.upgraded[kind].push(phys);
        } else if (kind === 'eye') {
          phys.onBeforeCompile = (shader) => {
            Object.assign(shader.uniforms, this.eyeUniforms);
            shader.vertexShader = shader.vertexShader
              .replace('#include <common>', '#include <common>\nvarying vec2 vEyeUv;')
              .replace('#include <begin_vertex>', '#include <begin_vertex>\nvEyeUv = uv;');
            shader.fragmentShader = shader.fragmentShader
              .replace(
                '#include <common>',
                `#include <common>
                varying vec2 vEyeUv;
                uniform vec3 uIrisPrimary;
                uniform vec3 uIrisGradient;
                uniform float uLimbalRing;
                uniform float uPupilSize;
                uniform float uStyleBlend;`
              )
              .replace(
                '#include <map_fragment>',
                `#include <map_fragment>
                float eyeLum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
                vec3 iCol = mix(uIrisPrimary, uIrisGradient, clamp(1.0 - eyeLum, 0.0, 1.0));
                ${isModularRig && !hasOrigMap ? `
                float er = length((vEyeUv - 0.5) * 2.0);
                float pupilR = mix(0.14, 0.34, uPupilSize);
                float pupilM = 1.0 - smoothstep(pupilR * 0.72, pupilR, er);
                float limbalM = smoothstep(0.70, 0.96, er) * uLimbalRing;
                vec3 irisCol = iCol * (0.35 + eyeLum * 1.45);
                irisCol = mix(irisCol, vec3(0.02, 0.02, 0.03), max(pupilM, limbalM * 0.85));
                diffuseColor.rgb = er > 0.96 ? vec3(0.95, 0.95, 0.97) : irisCol;
                ` : `
                // Preserve real sclera & iris detail on MPFB2/VRM eyes; subtly tint iris hues only
                float sat = length(diffuseColor.rgb - vec3(eyeLum));
                float irisDepth = smoothstep(0.06, 0.25, sat);
                diffuseColor.rgb = mix(diffuseColor.rgb, iCol * (0.45 + eyeLum * 1.25), irisDepth * mix(0.38, 0.62, uStyleBlend));
                // Boost crisp anime iris vibrance & subtle sparkle glints when Style Blend > 0
                vec3 vibrant = mix(vec3(eyeLum), diffuseColor.rgb, 1.0 + uStyleBlend * 0.45);
                diffuseColor.rgb = mix(diffuseColor.rgb, vibrant, irisDepth);
                `}`
              );
          };
          phys.customProgramCacheKey = () => (isModularRig && !hasOrigMap ? 'asp-mod-iris-v5' : 'asp-mpfb-eye-v8');
          this.upgraded.eye.push(phys);
        } else if (kind === 'hair') {
          // Compute crown Y so hair roots stay locked to the scalp while mid-lengths & tips sway freely
          let hairMinY = 1.0, hairMaxY = 1.65;
          const hPos = obj?.geometry?.attributes?.position;
          if (hPos) {
            hairMinY = Infinity; hairMaxY = -Infinity;
            for (let i = 0; i < hPos.count; i++) {
              const y = hPos.getY(i);
              if (y < hairMinY) hairMinY = y;
              if (y > hairMaxY) hairMaxY = y;
            }
            if (!isFinite(hairMinY) || hairMaxY <= hairMinY) { hairMinY = 1.0; hairMaxY = 1.65; }
          }
          phys.userData.uHairCrownY = { value: hairMaxY };
          phys.userData.uHairBotY = { value: hairMinY };
          phys.onBeforeCompile = (shader) => {
            Object.assign(shader.uniforms, this.hairUniforms);
            shader.uniforms.uHairCrownY = phys.userData.uHairCrownY;
            shader.uniforms.uHairBotY = phys.userData.uHairBotY;
            shader.vertexShader = shader.vertexShader
              .replace(
                '#include <common>',
                `#include <common>
                varying vec2 vHairUv;
                uniform vec3 uHairSway;
                uniform float uHairTime;
                uniform float uHairGain;
                uniform float uHairCrownY;
                uniform float uHairBotY;`
              )
              .replace(
                '#include <begin_vertex>',
                `#include <begin_vertex>
                vHairUv = uv;
                float hSpan = max(0.08, uHairCrownY - uHairBotY);
                float hWeight = clamp((uHairCrownY - transformed.y) / hSpan, 0.0, 1.0);
                hWeight = hWeight * hWeight;
                float wave = sin(uHairTime * 2.8 + transformed.y * 6.5 + transformed.x * 5.0);
                float waveZ = cos(uHairTime * 2.2 + transformed.y * 5.5 + transformed.z * 4.0);
                transformed.x += (uHairSway.x + wave * 0.018) * hWeight * uHairGain;
                transformed.z += (uHairSway.z + waveZ * 0.012) * hWeight * uHairGain;`
              );
            shader.fragmentShader = shader.fragmentShader
              .replace(
                '#include <common>',
                `#include <common>
                uniform vec3 uRootColor;
                uniform vec3 uOmbreColor;
                uniform float uHairGloss;
                uniform float uStyleBlend;
                varying vec2 vHairUv;`
              )
              .replace(
                '#include <color_fragment>',
                `#include <color_fragment>
                float om = smoothstep(0.0, 0.85, 1.0 - clamp(vHairUv.y, 0.0, 1.0));
                vec3 hTint = mix(uRootColor, uOmbreColor, om * 0.25);
                float hLum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
                diffuseColor.rgb = mix(diffuseColor.rgb, hTint * (0.45 + hLum * 1.15), ${hasOrigMap ? '0.72' : '0.82'});
                float halo1 = exp(-pow((vHairUv.y - 0.68) * 10.0, 2.0));
                float animeBand = exp(-pow((vHairUv.y - 0.62) * 16.0, 2.0)) * uStyleBlend * 0.24;
                diffuseColor.rgb += mix(vec3(0.14, 0.11, 0.10), uOmbreColor, 0.12) * halo1 * 0.08 * uHairGloss + vec3(0.95, 0.90, 0.86) * animeBand;`
              );
          };
          phys.customProgramCacheKey = () => (hasOrigMap ? 'asp-hair-tex-sway-v9' : 'asp-hair-aniso-sway-v9');
          this.upgraded.hair.push(phys);
        } else {
          this.upgraded[kind].push(phys);
        }
        return phys;
      });

      obj.material = Array.isArray(obj.material) ? nextMats : nextMats[0];
    });
  }

  getPrimarySkinMaterial() {
    return this.upgraded.bodySkin[0] || this.upgraded.faceSkin[0] || null;
  }

  updateHairSway(vec, time, gain) {
    this.hairUniforms.uHairSway.value.set(vec.x || 0, vec.y || 0, vec.z || 0);
    this.hairUniforms.uHairTime.value = time;
    this.hairUniforms.uHairGain.value = gain;
  }

  update(partial) {
    Object.assign(this.state, partial);
    if (partial.skinTone !== undefined) this.skinUniforms.uSkinTone.value.set(partial.skinTone);
    if (partial.skinTintStrength !== undefined) this.skinUniforms.uSkinTintStrength.value = partial.skinTintStrength;
    if (partial.subsurfaceGlow !== undefined) this.skinUniforms.uSssStrength.value = partial.subsurfaceGlow;
    if (partial.styleBlend !== undefined) {
      const sb = THREE.MathUtils.clamp(partial.styleBlend, 0, 1);
      this.skinUniforms.uStyleBlend.value = sb;
      this.eyeUniforms.uStyleBlend.value = sb;
      this.hairUniforms.uStyleBlend.value = sb;
      [...this.upgraded.faceSkin, ...this.upgraded.bodySkin].forEach((m) => {
        if (m.userData.isModularRig && m.normalScale) {
          const ns = THREE.MathUtils.lerp(0.18, 0.055, sb);
          m.normalScale.set(ns, ns);
        }
      });
    }
    if (partial.skinDew !== undefined) {
      const r = THREE.MathUtils.lerp(0.58, 0.38, partial.skinDew);
      const cc = THREE.MathUtils.lerp(0.0, 0.35, partial.skinDew);
      [...this.upgraded.faceSkin, ...this.upgraded.bodySkin].forEach((m) => {
        m.roughness = r; m.clearcoat = cc; m.clearcoatRoughness = 0.28;
      });
    }
    if (partial.cheekBlush !== undefined) this.skinUniforms.uBlush.value = partial.cheekBlush;
    if (partial.eyeshadow !== undefined) this.skinUniforms.uEyeshadow.value = partial.eyeshadow;
    if (partial.eyeliner !== undefined) this.skinUniforms.uEyeliner.value = partial.eyeliner;
    if (partial.eyeMakeup !== undefined) {
      this.skinUniforms.uEyeliner.value = partial.eyeMakeup;
      this.upgraded.lash.forEach((m) => { m.opacity = Math.max(0.25, partial.eyeMakeup); });
    }
    if (partial.lipGloss !== undefined) this.skinUniforms.uLipGloss.value = partial.lipGloss;
    if (partial.irisTint !== undefined) this.eyeUniforms.uIrisPrimary.value.set(partial.irisTint);
    if (partial.irisGradient !== undefined) this.eyeUniforms.uIrisGradient.value.set(partial.irisGradient);
    if (partial.limbalRing !== undefined) this.eyeUniforms.uLimbalRing.value = partial.limbalRing;
    if (partial.pupilSize !== undefined) this.eyeUniforms.uPupilSize.value = partial.pupilSize;
    if (partial.hairRoot !== undefined) {
      this.hairUniforms.uRootColor.value.set(partial.hairRoot);
      this.upgraded.brow.forEach((m) => m.color.set(partial.hairRoot).multiplyScalar(0.75));
    }
    if (partial.hairOmbre !== undefined) this.hairUniforms.uOmbreColor.value.set(partial.hairOmbre);
    if (partial.hairGloss !== undefined) {
      this.hairUniforms.uHairGloss.value = partial.hairGloss;
      this.upgraded.hair.forEach((m) => { m.clearcoat = partial.hairGloss * 0.25; });
    }
    if (partial.anatomyDetail !== undefined) this.skinUniforms.uAnatomyDetail.value = partial.anatomyDetail;
    if (partial.areolaColor !== undefined) this.skinUniforms.uAreolaColor.value.set(partial.areolaColor);
    if (partial.areolaSize !== undefined) this.skinUniforms.uAreolaSize.value = partial.areolaSize;
  }
}