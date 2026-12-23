import * as THREE from 'three';

export const SKIN_TONE_SWATCHES = [
  { id: 'porcelain', label: 'Porcelain Ivory', hex: '#fdebe2' },
  { id: 'alabaster', label: 'Light Alabaster', hex: '#f8dfd2' },
  { id: 'peach', label: 'Fair Peach', hex: '#f5ceb9' },
  { id: 'beige', label: 'Warm Beige', hex: '#eac0a4' },
  { id: 'softHoney', label: 'Soft Honey', hex: '#e0ae8a' },
  { id: 'olive', label: 'Olive Honey', hex: '#d39f78' },
  { id: 'tan', label: 'Sun-Kissed Tan', hex: '#c68d65' },
  { id: 'bronze', label: 'Golden Bronze', hex: '#b57b52' },
  { id: 'caramel', label: 'Warm Caramel', hex: '#9f6642' },
  { id: 'mocha', label: 'Rich Mocha', hex: '#7f4d31' },
  { id: 'espresso', label: 'Deep Espresso', hex: '#5c3623' },
  { id: 'ebony', label: 'Obsidian Ebony', hex: '#3d2419' },
  { id: 'pastelRose', label: 'Pastel Rose', hex: '#f6d1dc' },
  { id: 'moonLilac', label: 'Moonlight Lilac', hex: '#e1d3ee' }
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
  { label: 'Soft Rose', hex: '#c97e7e' },
  { label: 'Warm Peach', hex: '#c88872' },
  { label: 'Dusty Berry', hex: '#a9626c' },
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

  // Check material name FIRST (VRoid combines clothing primitives under Body.baked!)
  if (/(eyehighlight|eye_highlight|eyeextra|eye_extra|cornea)/.test(m)) return 'cornea';
  if (/(eyewhite|eye_white|sclera)/.test(m)) return 'sclera';
  if (/(eyeiris|eye_iris|iris|pupil|eyeball)/.test(m)) return 'eye';
  if (/(eyeline|eyelash|brow|lash)/.test(m)) return 'lash';
  if (/(facemouth|mouth|lip|tongue|teeth)/.test(m)) return 'lip';
  if (/(cloth|tops|bottoms|skirt|dress|onepiece|gown|shirt|jacket|coat|sweater|bra|bikini|lingerie|sock|stocking|shoe|boot|heel|sandal|sneaker|footwear|accessory|ribbon|tie|belt|hat|glass)/.test(m)) return 'cloth';
  if (/(hair|bang|ponytail|braid|strand|ahoge|twintail)/.test(m)) return 'hair';
  if (/(face_00_skin|face)/.test(m) && !/(hair|eye|lash|brow|mouth|teeth)/.test(m)) return 'faceSkin';
  if (/(body_00_skin|_skin|skin)/.test(m)) return 'bodySkin';

  // Fallback to combined mesh + material name
  if (/(eyehighlight|eyeextra|cornea)/.test(s)) return 'cornea';
  if (/(eyewhite|sclera)/.test(s)) return 'sclera';
  if (/(eyeiris|iris|pupil|eyeball)/.test(s) && !/(brow|lash|lid|shadow|line)/.test(s)) return 'eye';
  if (/(hair|bang|ponytail|braid|strand|ahoge|twintail)/.test(s)) return 'hair';
  if (/(brow|lash|eyeline)/.test(s)) return 'lash';
  if (/(lip|mouth|tongue)/.test(s) && !/(teeth)/.test(s)) return 'lip';
  if (/(face|head)/.test(s) && !/(hair|eye|lash|brow|teeth|cloth)/.test(s)) return 'faceSkin';
  if (/(skin|body|neck|arm|leg|hand|foot|torso|chest|bust|hip|thigh)/.test(s)) return 'bodySkin';
  return 'cloth';
}

export class MaterialLibrary {
  constructor() {
    this.loader = new THREE.TextureLoader();

    // Immediate safe fallbacks so materials render cleanly before async 2K PNGs finish
    this.textures = {
      skinPoresNormal: createFallbackTexture(128, 128, 255, 255),
      skinRoughness: createFallbackTexture(110, 110, 110, 255),
      skinSSS: createFallbackTexture(180, 90, 76, 255),
      irisPhotoreal: createFallbackTexture(220, 220, 220, 255),
      makeupBlush: createFallbackTexture(248, 112, 132, 0),
      makeupEyeshadow: createFallbackTexture(180, 108, 136, 0),
      makeupEyeliner: createFallbackTexture(18, 14, 20, 0),
      makeupLipgloss: createFallbackTexture(220, 86, 114, 0),
      fabricSatinNormal: createFallbackTexture(128, 128, 255, 255),
      fabricLaceAlpha: createFallbackTexture(220, 220, 220, 255),
      fabricMeshAlpha: createFallbackTexture(180, 180, 180, 255),
      fabricLeatherNormal: createFallbackTexture(128, 128, 255, 255),
      fabricDenimNormal: createFallbackTexture(128, 128, 255, 255)
    };

    this.state = {
      skinTone: '#f5ceb9',
      skinTintStrength: 0.55,
      subsurfaceGlow: 0.52,
      skinDew: 0.24,
      cheekBlush: 0.30,
      eyeshadow: 0.25,
      eyeliner: 0.45,
      lipGloss: 0.65,
      eyeMakeup: 0.45,
      irisTint: '#5c91db',
      irisGradient: '#284578',
      pupilSize: 0.50,
      hairRoot: '#3a261d',
      hairOmbre: '#d898be',
      hairGloss: 0.55,
      anatomicalDetail: 0.50,
      areolaTone: '#c88872'
    };

    this.skinUniforms = {
      uSkinTone: { value: new THREE.Color(this.state.skinTone) },
      uSkinTintStrength: { value: this.state.skinTintStrength },
      uSssColor: { value: new THREE.Color('#ff7462') },
      uSssStrength: { value: this.state.subsurfaceGlow },
      uSssMap: { value: this.textures.skinSSS },
      uBlushMap: { value: this.textures.makeupBlush },
      uEyeshadowMap: { value: this.textures.makeupEyeshadow },
      uEyelinerMap: { value: this.textures.makeupEyeliner },
      uLipMap: { value: this.textures.makeupLipgloss },
      uBlush: { value: this.state.cheekBlush },
      uEyeshadow: { value: this.state.eyeshadow },
      uEyeliner: { value: this.state.eyeliner },
      uLipGloss: { value: this.state.lipGloss },
      uAnatDetail: { value: this.state.anatomicalDetail },
      uAreolaTone: { value: new THREE.Color(this.state.areolaTone) },
      uBustApexY: { value: 1.24 },
      uBustApexX: { value: 0.088 },
      uBustApexZ: { value: 0.08 }
    };

    this.eyeUniforms = {
      uIrisTex: { value: this.textures.irisPhotoreal },
      uIrisPrimary: { value: new THREE.Color(this.state.irisTint) },
      uIrisGradient: { value: new THREE.Color(this.state.irisGradient) },
      uPupilSize: { value: this.state.pupilSize }
    };

    this.hairUniforms = {
      uRootColor: { value: new THREE.Color(this.state.hairRoot) },
      uOmbreColor: { value: new THREE.Color(this.state.hairOmbre) },
      uHairGloss: { value: this.state.hairGloss }
    };

    this.upgraded = {
      faceSkin: [],
      bodySkin: [],
      hair: [],
      eye: [],
      sclera: [],
      cornea: [],
      lip: [],
      lash: [],
      cloth: []
    };

    this._loadGeneratedTextures();
  }

  _loadGeneratedTextures() {
    const specs = [
      { key: 'skinPoresNormal', path: './textures/skin_pores_normal_2k.png', repeat: [6, 6], srgb: false },
      { key: 'skinRoughness', path: './textures/skin_roughness_2k.png', repeat: [6, 6], srgb: false },
      { key: 'skinSSS', path: './textures/skin_sss_thickness_2k.png', repeat: [1, 1], srgb: false },
      { key: 'irisPhotoreal', path: './textures/iris_photoreal_2k.png', repeat: [1, 1], srgb: true },
      { key: 'makeupBlush', path: './textures/makeup_blush_2k.png', repeat: [1, 1], srgb: true },
      { key: 'makeupEyeshadow', path: './textures/makeup_eyeshadow_2k.png', repeat: [1, 1], srgb: true },
      { key: 'makeupEyeliner', path: './textures/makeup_eyeliner_2k.png', repeat: [1, 1], srgb: true },
      { key: 'makeupLipgloss', path: './textures/makeup_lipgloss_2k.png', repeat: [1, 1], srgb: true },
      { key: 'fabricSatinNormal', path: './textures/fabric_satin_normal_1k.png', repeat: [4, 4], srgb: false },
      { key: 'fabricLaceAlpha', path: './textures/fabric_lace_alpha_1k.png', repeat: [3, 3], srgb: false },
      { key: 'fabricMeshAlpha', path: './textures/fabric_mesh_alpha_1k.png', repeat: [6, 6], srgb: false },
      { key: 'fabricLeatherNormal', path: './textures/fabric_leather_normal_1k.png', repeat: [3, 3], srgb: false },
      { key: 'fabricDenimNormal', path: './textures/fabric_denim_normal_1k.png', repeat: [4, 4], srgb: false }
    ];

    specs.forEach(({ key, path, repeat, srgb }) => {
      this.loader.load(
        path,
        (tex) => {
          tex.wrapS = THREE.RepeatWrapping;
          tex.wrapT = THREE.RepeatWrapping;
          tex.repeat.set(repeat[0], repeat[1]);
          tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
          tex.flipY = key.startsWith('makeup') ? false : true;
          tex.anisotropy = 4;
          tex.needsUpdate = true;

          const old = this.textures[key];
          this.textures[key] = tex;
          if (old && old.isDataTexture) old.dispose();

          // Patch live uniforms & materials immediately
          if (key === 'skinSSS') this.skinUniforms.uSssMap.value = tex;
          if (key === 'makeupBlush') this.skinUniforms.uBlushMap.value = tex;
          if (key === 'makeupEyeshadow') this.skinUniforms.uEyeshadowMap.value = tex;
          if (key === 'makeupEyeliner') this.skinUniforms.uEyelinerMap.value = tex;
          if (key === 'makeupLipgloss') this.skinUniforms.uLipMap.value = tex;
          if (key === 'irisPhotoreal') this.eyeUniforms.uIrisTex.value = tex;

          if (key === 'skinPoresNormal') {
            [...this.upgraded.faceSkin, ...this.upgraded.bodySkin].forEach((m) => {
              m.normalMap = tex;
              m.normalScale.set(0.35, 0.35);
              m.needsUpdate = true;
            });
          }
          if (key === 'skinRoughness') {
            [...this.upgraded.faceSkin, ...this.upgraded.bodySkin].forEach((m) => {
              m.roughnessMap = tex;
              m.needsUpdate = true;
            });
          }
        },
        undefined,
        () => {
          // Keep safe fallback silently
        }
      );
    });
  }

  setBustLandmarks(x, y, z) {
    this.skinUniforms.uBustApexX.value = x;
    this.skinUniforms.uBustApexY.value = y;
    this.skinUniforms.uBustApexZ.value = z;
  }

  upgradeModelMaterials(root) {
    Object.values(this.upgraded).forEach((arr) => { arr.length = 0; });

    root.traverse((obj) => {
      if (!obj.isMesh) return;
      obj.castShadow = true;
      obj.receiveShadow = true;

      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      const nextMats = mats.map((orig) => {
        if (!orig) return orig;
        const kind = classifyMaterial(obj.name, orig.name);
        const map = orig.map || orig.uniforms?.map?.value || orig.uniforms?.mainTex?.value || null;
        const alphaMap = orig.alphaMap || null;
        const isAlpha = Boolean(
          orig.transparent ||
          orig.alphaTest > 0 ||
          /(lash|brow|hair|alpha|lace|mesh)/i.test(orig.name || '')
        );
        const baseColor = orig.color
          ? orig.color.clone()
          : (orig.uniforms?.litFactor?.value?.clone?.() || new THREE.Color(0xffffff));

        const isSkin = kind === 'faceSkin' || kind === 'bodySkin';
        const isTransparentOverlay = kind === 'cornea' || kind === 'lash' || (isAlpha && !isSkin && kind !== 'sclera' && kind !== 'eye');
        const phys = new THREE.MeshPhysicalMaterial({
          name: orig.name || kind,
          color: isSkin ? new THREE.Color(0xffffff) : baseColor,
          map,
          alphaMap,
          normalMap: orig.normalMap || (isSkin ? this.textures.skinPoresNormal : null),
          normalScale: isSkin ? new THREE.Vector2(0.35, 0.35) : new THREE.Vector2(1, 1),
          roughnessMap: isSkin ? this.textures.skinRoughness : null,
          transparent: isTransparentOverlay,
          depthWrite: (kind === 'cornea' || kind === 'lash') ? false : true,
          alphaTest: (kind === 'cornea' || kind === 'lash')
            ? 0
            : kind === 'eye'
              ? (orig.alphaTest > 0 ? orig.alphaTest : 0.45)
              : (orig.alphaTest > 0 ? orig.alphaTest : (kind === 'hair' ? 0.08 : 0)),
          polygonOffset: kind === 'eye' || kind === 'cornea' || kind === 'lash',
          polygonOffsetFactor: kind === 'lash' ? -3 : kind === 'cornea' ? -2 : kind === 'eye' ? -1 : 0,
          polygonOffsetUnits: kind === 'lash' ? -3 : kind === 'cornea' ? -2 : kind === 'eye' ? -1 : 0,
          side: orig.side !== undefined ? orig.side : ((kind === 'hair' || kind === 'lash' || kind === 'cornea') ? THREE.DoubleSide : THREE.FrontSide),
          roughness: isSkin
            ? THREE.MathUtils.lerp(0.56, 0.24, this.state.skinDew)
            : kind === 'eye'
              ? 0.08
              : kind === 'cornea'
                ? 0.04
                : kind === 'sclera'
                  ? 0.55
                  : kind === 'lip'
                    ? THREE.MathUtils.lerp(0.42, 0.08, this.state.lipGloss)
                    : kind === 'hair'
                      ? 0.34
                      : 0.52,
          metalness: kind === 'hair' ? 0.08 : 0.0,
          clearcoat: kind === 'eye'
            ? 0.45
            : kind === 'cornea'
              ? 0.2
              : kind === 'sclera'
                ? 0.0
                : kind === 'lip'
                  ? this.state.lipGloss
                  : isSkin
                    ? THREE.MathUtils.lerp(0.0, 0.85, this.state.skinDew)
                    : kind === 'hair'
                      ? this.state.hairGloss * 0.65
                      : 0.06,
          clearcoatRoughness: (kind === 'eye' || kind === 'cornea')
            ? 0.05
            : isSkin
              ? 0.18
              : 0.25,
          ior: kind === 'eye' || kind === 'cornea' ? 1.376 : 1.45,
          sheen: isSkin ? 0.38 : kind === 'hair' ? 0.55 : (kind === 'cloth' ? 0.22 : 0.0),
          sheenColor: new THREE.Color(isSkin ? '#ffd5c9' : '#f7d8ed'),
          sheenRoughness: 0.52
        });

        // Explicit draw order for VRoid layered face/eye geometry
        if (kind === 'sclera') obj.renderOrder = Math.max(obj.renderOrder || 0, 1);
        else if (kind === 'eye') obj.renderOrder = Math.max(obj.renderOrder || 0, 2);
        else if (kind === 'cornea') obj.renderOrder = Math.max(obj.renderOrder || 0, 3);
        else if (kind === 'lash') obj.renderOrder = Math.max(obj.renderOrder || 0, 4);

        phys.userData.aspKind = kind;
        phys.userData.baseColorHex = `#${baseColor.getHexString()}`;

        if (kind === 'faceSkin' || kind === 'bodySkin') {
          const isFace = kind === 'faceSkin';
          phys.onBeforeCompile = (shader) => {
            Object.assign(shader.uniforms, this.skinUniforms);
            shader.vertexShader = shader.vertexShader
              .replace(
                '#include <common>',
                `#include <common>
                varying vec2 vAspUv;
                varying vec3 vAspLocalPos;`
              )
              .replace(
                '#include <begin_vertex>',
                `#include <begin_vertex>
                vAspUv = uv;
                vAspLocalPos = transformed;`
              );

            shader.fragmentShader = shader.fragmentShader
              .replace(
                '#include <common>',
                `#include <common>
                varying vec2 vAspUv;
                varying vec3 vAspLocalPos;
                uniform vec3 uSkinTone;
                uniform float uSkinTintStrength;
                uniform vec3 uSssColor;
                uniform float uSssStrength;
                uniform sampler2D uSssMap;
                uniform sampler2D uBlushMap;
                uniform sampler2D uEyeshadowMap;
                uniform sampler2D uEyelinerMap;
                uniform sampler2D uLipMap;
                uniform float uBlush;
                uniform float uEyeshadow;
                uniform float uEyeliner;
                uniform float uLipGloss;
                uniform float uAnatDetail;
                uniform vec3 uAreolaTone;
                uniform float uBustApexX;
                uniform float uBustApexY;
                uniform float uBustApexZ;`
              )
              .replace(
                '#include <map_fragment>',
                `#include <map_fragment>
                // Skin tone tinting: luminance-preserving multiply + subtle chromatic shift
                vec3 origRgb = diffuseColor.rgb;
                float origLum = dot(origRgb, vec3(0.299, 0.587, 0.114));
                vec3 targetTinted = uSkinTone * (0.48 + origLum * 0.72);
                diffuseColor.rgb = mix(origRgb, targetTinted, uSkinTintStrength);
                ${isFace ? `
                // 2K makeup overlay blending (face UVs)
                vec4 bTex = texture2D(uBlushMap, vAspUv);
                diffuseColor.rgb = mix(diffuseColor.rgb, bTex.rgb, bTex.a * uBlush * 0.40);
                vec4 esTex = texture2D(uEyeshadowMap, vAspUv);
                diffuseColor.rgb = mix(diffuseColor.rgb, esTex.rgb, esTex.a * uEyeshadow * 0.35);
                vec4 elTex = texture2D(uEyelinerMap, vAspUv);
                diffuseColor.rgb = mix(diffuseColor.rgb, elTex.rgb, elTex.a * uEyeliner * 0.45);
                vec4 lpTex = texture2D(uLipMap, vAspUv);
                diffuseColor.rgb = mix(diffuseColor.rgb, lpTex.rgb, lpTex.a * uLipGloss * 0.35);
                ` : `
                // Subtle anatomical contour & tone shading (Natural/Detailed sculpting modes)
                if (uAnatDetail > 0.05 && vAspLocalPos.z > 0.0) {
                  float dxB = abs(vAspLocalPos.x) - uBustApexX;
                  float dyB = vAspLocalPos.y - uBustApexY;
                  float dApex = length(vec2(dxB, dyB));
                  float collarMask = smoothstep(0.032, 0.008, dApex) * step(0.02, vAspLocalPos.z - (uBustApexZ - 0.06));
                  float innerMask = smoothstep(0.014, 0.002, dApex);
                  vec3 blendedTone = mix(diffuseColor.rgb, uAreolaTone, 0.68);
                  diffuseColor.rgb = mix(diffuseColor.rgb, blendedTone, clamp((collarMask * 0.55 + innerMask * 0.35) * uAnatDetail, 0.0, 0.85));
                  // Soft sternum/cleavage crevice depth
                  float sternum = exp(-pow(vAspLocalPos.x * 38.0, 2.0)) * exp(-pow((vAspLocalPos.y - (uBustApexY + 0.01)) * 12.0, 2.0));
                  diffuseColor.rgb *= (1.0 - sternum * 0.14 * uAnatDetail);
                }
                `}`
              )
              .replace(
                '#include <dithering_fragment>',
                `vec3 nView = normalize(vViewPosition);
                vec3 nSurf = normalize(normal);
                float ndotv = clamp(dot(nSurf, nView), 0.0, 1.0);
                float fres = pow(1.0 - ndotv, 2.2);
                float wrapGlow = smoothstep(-0.2, 0.72, 1.0 - abs(ndotv));
                float sssMask = mix(0.65, 1.35, texture2D(uSssMap, vAspUv).r);
                gl_FragColor.rgb += uSssColor * (fres * 0.24 + wrapGlow * 0.07) * uSssStrength * sssMask;
                gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * vec3(1.06, 0.94, 0.95), uBlush * ${isFace ? '0.20' : '0.06'});
                #include <dithering_fragment>`
              );
          };
          phys.customProgramCacheKey = () => (isFace ? 'asp-vrm-face-skin-v4' : 'asp-vrm-body-skin-v4');
          this.upgraded[kind].push(phys);
        } else if (kind === 'eye') {
          phys.onBeforeCompile = (shader) => {
            Object.assign(shader.uniforms, this.eyeUniforms);
            shader.fragmentShader = shader.fragmentShader
              .replace(
                '#include <common>',
                `#include <common>
                uniform vec3 uIrisPrimary;
                uniform vec3 uIrisGradient;
                uniform float uPupilSize;`
              )
              .replace(
                '#include <map_fragment>',
                `#include <map_fragment>
                // Preserve original VRoid iris/pupil/catchlight artwork while applying live color tint & contrast
                float eyeLum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
                vec3 irisTint = mix(uIrisPrimary, uIrisGradient, clamp(1.0 - eyeLum, 0.0, 1.0));
                float irisDepth = smoothstep(0.08, 0.55, eyeLum);
                vec3 tintedIris = irisTint * (0.45 + eyeLum * 1.15);
                diffuseColor.rgb = mix(diffuseColor.rgb, tintedIris, irisDepth * 0.42);
                float pupilDark = mix(0.88, 1.0, smoothstep(0.10, 0.26 + uPupilSize * 0.12, eyeLum));
                diffuseColor.rgb *= pupilDark;`
              );
          };
          phys.customProgramCacheKey = () => 'asp-vrm-eye-v4';
          this.upgraded.eye.push(phys);
        } else if (kind === 'hair') {
          phys.onBeforeCompile = (shader) => {
            Object.assign(shader.uniforms, this.hairUniforms);
            shader.vertexShader = shader.vertexShader
              .replace('#include <common>', '#include <common>\nvarying float vHairY;\nvarying vec2 vHairUv;')
              .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHairY = clamp(position.y, 0.0, 1.8);\nvHairUv = uv;');
            shader.fragmentShader = shader.fragmentShader
              .replace(
                '#include <common>',
                `#include <common>
                uniform vec3 uRootColor;
                uniform vec3 uOmbreColor;
                uniform float uHairGloss;
                varying float vHairY;
                varying vec2 vHairUv;`
              )
              .replace(
                '#include <color_fragment>',
                `#include <color_fragment>
                float om = smoothstep(0.0, 0.85, 1.0 - clamp(vHairUv.y, 0.0, 1.0));
                float origHLum = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
                vec3 hairTint = mix(uRootColor, uOmbreColor, om * 0.62);
                diffuseColor.rgb = mix(diffuseColor.rgb, hairTint * (0.65 + origHLum * 0.75), 0.72);
                // Dual-band anisotropic hair specular halo
                float halo1 = exp(-pow((vHairUv.y - 0.68) * 9.0, 2.0));
                float halo2 = exp(-pow((vHairUv.y - 0.42) * 14.0, 2.0));
                diffuseColor.rgb += mix(vec3(0.24, 0.22, 0.28), uOmbreColor, 0.25) * (halo1 * 0.36 + halo2 * 0.18) * uHairGloss;`
              );
          };
          phys.customProgramCacheKey = () => 'asp-vrm-hair-v3';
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
    if (partial.skinTone !== undefined) {
      this.skinUniforms.uSkinTone.value.set(partial.skinTone);
    }
    if (partial.skinTintStrength !== undefined) {
      this.skinUniforms.uSkinTintStrength.value = partial.skinTintStrength;
    }
    if (partial.subsurfaceGlow !== undefined) {
      this.skinUniforms.uSssStrength.value = partial.subsurfaceGlow;
    }
    if (partial.skinDew !== undefined) {
      const r = THREE.MathUtils.lerp(0.58, 0.22, partial.skinDew);
      const cc = THREE.MathUtils.lerp(0.0, 0.85, partial.skinDew);
      [...this.upgraded.faceSkin, ...this.upgraded.bodySkin].forEach((m) => {
        m.roughness = r;
        m.clearcoat = cc;
        m.clearcoatRoughness = 0.18;
      });
    }
    if (partial.cheekBlush !== undefined) this.skinUniforms.uBlush.value = partial.cheekBlush;
    if (partial.eyeshadow !== undefined) this.skinUniforms.uEyeshadow.value = partial.eyeshadow;
    if (partial.eyeliner !== undefined) this.skinUniforms.uEyeliner.value = partial.eyeliner;
    if (partial.eyeMakeup !== undefined) {
      this.skinUniforms.uEyeliner.value = partial.eyeMakeup;
      this.upgraded.lash.forEach((m) => {
        m.opacity = Math.max(0.2, partial.eyeMakeup);
        m.transparent = true;
      });
    }
    if (partial.lipGloss !== undefined) {
      this.skinUniforms.uLipGloss.value = partial.lipGloss;
      this.upgraded.lip.forEach((m) => {
        m.clearcoat = partial.lipGloss;
        m.roughness = THREE.MathUtils.lerp(0.42, 0.08, partial.lipGloss);
      });
    }
    if (partial.irisTint !== undefined) this.eyeUniforms.uIrisPrimary.value.set(partial.irisTint);
    if (partial.irisGradient !== undefined) this.eyeUniforms.uIrisGradient.value.set(partial.irisGradient);
    if (partial.pupilSize !== undefined) this.eyeUniforms.uPupilSize.value = partial.pupilSize;
    if (partial.hairRoot !== undefined) this.hairUniforms.uRootColor.value.set(partial.hairRoot);
    if (partial.hairOmbre !== undefined) this.hairUniforms.uOmbreColor.value.set(partial.hairOmbre);
    if (partial.hairGloss !== undefined) {
      this.hairUniforms.uHairGloss.value = partial.hairGloss;
      this.upgraded.hair.forEach((m) => { m.clearcoat = partial.hairGloss * 0.65; });
    }
    if (partial.anatomicalDetail !== undefined) this.skinUniforms.uAnatDetail.value = partial.anatomicalDetail;
    if (partial.areolaTone !== undefined) this.skinUniforms.uAreolaTone.value.set(partial.areolaTone);
  }
}