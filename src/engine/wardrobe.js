import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export const FABRIC_FINISHES = {
  matteCotton: { label: 'Matte Cotton', roughness: 0.88, metalness: 0.0, clearcoat: 0.0, opacity: 1.0, sheen: 0.25, normalKey: 'fabricDenimNormal', alphaKey: null, alphaTest: 0 },
  satinSilk: { label: 'Satin Silk', roughness: 0.24, metalness: 0.14, clearcoat: 0.42, opacity: 1.0, sheen: 0.88, normalKey: 'fabricSatinNormal', alphaKey: null, alphaTest: 0 },
  glossyLatex: { label: 'Glossy Latex', roughness: 0.07, metalness: 0.15, clearcoat: 1.0, opacity: 1.0, sheen: 0.0, normalKey: null, alphaKey: null, alphaTest: 0 },
  sheerMesh: { label: 'Sheer Mesh', roughness: 0.56, metalness: 0.02, clearcoat: 0.12, opacity: 0.52, sheen: 0.35, normalKey: 'fabricKnitNormal', alphaKey: 'fabricFishnetAlpha', alphaTest: 0.08 },
  laceCutout: { label: 'Lace Cutout', roughness: 0.72, metalness: 0.04, clearcoat: 0.05, opacity: 0.86, sheen: 0.42, normalKey: null, alphaKey: 'fabricLaceAlpha', alphaTest: 0.22 },
  fineLeather: { label: 'Fine Leather', roughness: 0.36, metalness: 0.18, clearcoat: 0.56, opacity: 1.0, sheen: 0.12, normalKey: 'fabricLeatherNormal', alphaKey: null, alphaTest: 0 }
};

export const WARDROBE_CATEGORIES = [
  { id: 'tops', label: 'Tops' },
  { id: 'bottoms', label: 'Bottoms' },
  { id: 'dresses', label: 'Dresses' },
  { id: 'lingerie', label: 'Lingerie & Swim' },
  { id: 'legwear', label: 'Legwear & Shoes' }
];

// Catalog of Rigged Garment Meshes inside studio_base_character.glb
export const GARMENT_CATALOG = [
  // Tops
  { id: 'Garment_CroppedCamisole', cat: 'tops', label: 'Camisole Top', finish: 'satinSilk', z1: '#f5c7d9', z2: '#ffffff', z3: '#e7c677' },
  { id: 'Garment_OffShoulderKnit', cat: 'tops', label: 'Off-Shoulder Knit', finish: 'matteCotton', z1: '#dcd3ec', z2: '#f5f0ff', z3: '#caa983' },
  { id: 'Garment_PlungeBodysuit', cat: 'tops', label: 'Halter Top', finish: 'satinSilk', z1: '#e4b8cf', z2: '#ff8fbe', z3: '#e7c677' },
  { id: 'Garment_SheerMeshCorset', cat: 'tops', label: 'Bodice Corset', finish: 'fineLeather', z1: '#231b28', z2: '#ff8ec2', z3: '#d9b56a' },
  { id: 'Garment_TiedCropTop', cat: 'tops', label: 'Keyhole Tank Top', finish: 'matteCotton', z1: '#f4f4f8', z2: '#ff8ab8', z3: '#9b87ff' },

  // Bottoms
  { id: 'Garment_PleatedMiniSkirt', cat: 'bottoms', label: 'Mini Skirt', finish: 'matteCotton', z1: '#282c3f', z2: '#d9cbed', z3: '#e7c677', sway: true },
  { id: 'Garment_BodyconMicroSkirt', cat: 'bottoms', label: 'Fitted Micro Skirt', finish: 'satinSilk', z1: '#2e1d2c', z2: '#ff87b9', z3: '#e7c677', sway: true },
  { id: 'Garment_HighCutDenimShorts', cat: 'bottoms', label: 'Denim Shorts', finish: 'matteCotton', z1: '#49668c', z2: '#d6a96b', z3: '#cfd6df' },
  { id: 'Garment_SecondSkinLeggings', cat: 'bottoms', label: 'Second-Skin Leggings', finish: 'glossyLatex', z1: '#18171f', z2: '#4e4860', z3: '#e7c677' },
  { id: 'Garment_CargoMiniSkirt', cat: 'bottoms', label: 'Tiered Mini Skirt', finish: 'fineLeather', z1: '#3d453b', z2: '#262b24', z3: '#e7c677', sway: true },

  // Full Dresses
  { id: 'Garment_SatinSlipDress', cat: 'dresses', label: 'Camisole Dress', finish: 'satinSilk', z1: '#e6b8c9', z2: '#ffffff', z3: '#e7c677', sway: true },
  { id: 'Garment_StraplessClubDress', cat: 'dresses', label: 'Cut-Out Club Dress', finish: 'glossyLatex', z1: '#261a30', z2: '#ff6ea8', z3: '#e7c677', sway: true },
  { id: 'Garment_SheerLaceGown', cat: 'dresses', label: 'Sheer Lace Gown', finish: 'laceCutout', z1: '#1c1824', z2: '#d89ec4', z3: '#e7c677', sway: true },
  { id: 'Garment_BacklessHalterDress', cat: 'dresses', label: 'Halter Dress', finish: 'satinSilk', z1: '#8c2240', z2: '#ff9ec4', z3: '#e7c677', sway: true },

  // Lingerie & Swimwear
  { id: 'Garment_LaceBraletteThongSet', cat: 'lingerie', label: 'Strappy Lace Thong', finish: 'laceCutout', z1: '#261b26', z2: '#ff8fbe', z3: '#e7c677' },
  { id: 'Garment_StrappyMicroBikini', cat: 'lingerie', label: 'Bikini Top', finish: 'satinSilk', z1: '#ff7aa8', z2: '#ffffff', z3: '#f2d282' },
  { id: 'Garment_SheerBabydoll', cat: 'lingerie', label: 'Sheer Babydoll', finish: 'sheerMesh', z1: '#f0cfe0', z2: '#ffffff', z3: '#e7c677', sway: true },
  { id: 'Garment_SatinLaceTeddy', cat: 'lingerie', label: 'Satin & Lace Teddy', finish: 'satinSilk', z1: '#7a2038', z2: '#1f161f', z3: '#e7c677' },
  { id: 'Garment_OpenFrontSilkRobe', cat: 'lingerie', label: 'Open-Front Silk Robe', finish: 'satinSilk', z1: '#2e1d36', z2: '#f0a6ca', z3: '#e7c677', layerOver: true, sway: true },
  { id: 'Garment_StringMonokini', cat: 'lingerie', label: 'String Monokini', finish: 'glossyLatex', z1: '#18181f', z2: '#ff8fbe', z3: '#e7c677' },

  // Legwear & Footwear
  { id: 'Garment_ThighHighStockings', cat: 'legwear', label: 'Thigh-High Stockings', finish: 'sheerMesh', z1: '#231f2a', z2: '#ff96c0', z3: '#e7c677', layerOver: true },
  { id: 'Garment_LaceFishnets', cat: 'legwear', label: 'Lace Fishnets', finish: 'laceCutout', z1: '#191720', z2: '#3f2c42', z3: '#e7c677', layerOver: true },
  { id: 'Garment_GarterBeltStockings', cat: 'legwear', label: 'Garter Belt & Stockings', finish: 'laceCutout', z1: '#211824', z2: '#e87ca8', z3: '#e7c677', layerOver: true },
  { id: 'Garment_PlatformStilettoHeels', cat: 'legwear', label: 'Platform Heels', finish: 'fineLeather', z1: '#18161d', z2: '#8e1b30', z3: '#e7c677', layerOver: true }
];

function classifyNativeVRMLayer(obj) {
  if (!obj) return null;
  const matNames = (Array.isArray(obj.material) ? obj.material : [obj.material])
    .map((m) => (m?.name || '').toLowerCase()).join(' ');
  const meshName = (obj.name || '').toLowerCase();
  if (/^(garment_|mesh_|hair_)/i.test(meshName)) return null;
  if (matNames) {
    if (/(hair|bang|ponytail|braid|twintail)/.test(matNames)) return 'Hair';
    if (/(dress|onepiece|gown)/.test(matNames)) return 'Dress';
    if (/(shoes|shoe|boot|heel|footwear)/.test(matNames)) return 'Shoes';
    if (/(bottoms|bottom|skirt|pant|short|jean|legging|sock)/.test(matNames)) return 'Bottom';
    if (/(tops|top|shirt|blouse|jacket|coat|sweater|bra|vest|cardigan)/.test(matNames)) return 'Top';
    if (/(accessory|ribbon|tie|belt|hat)/.test(matNames)) return 'Accessories';
    if (/(body_00_skin|face_00_skin|_skin|eye|lash|brow|mouth|teeth|tongue)/.test(matNames)) return null;
    if (/cloth/.test(matNames)) return 'Top';
  }
  return null;
}

export class WardrobeSystem {
  constructor(character) {
    this.character = character;
    this.materials = character.materials;
    this.gltfLoader = new GLTFLoader();
    this.externalOutfits = [];
    this.equippedIds = new Set();
    this.layerVisibility = { Top: true, Bottom: true, Dress: true, Shoes: true, Accessories: true, Hair: true };

    this.dye = {
      zone1: '#f5c7d9',
      zone2: '#ffffff',
      zone3: '#e7c677',
      finish: 'satinSilk',
      opacity: 1.0
    };

    // Per-garment uniforms for 3-zone RGB shader routing & vertex sway cloth physics
    this.zoneUniforms = {
      uZone1: { value: new THREE.Color(this.dye.zone1) },
      uZone2: { value: new THREE.Color(this.dye.zone2) },
      uZone3: { value: new THREE.Color(this.dye.zone3) }
    };
    this.clothSwayUniforms = {
      uClothSway: { value: new THREE.Vector3(0, 0, 0) },
      uClothTime: { value: 0 },
      uClothGain: { value: 0.72 }
    };

    this.character.onModelLoaded(() => this.onCharacterLoaded());
  }

  onCharacterLoaded() {
    this.equippedIds.clear();
    if (this.character.isModularRig) {
      // Preserve embedded MHCLO textures & add GPU vertex sway for skirts/dresses
      for (const [id, mesh] of this.character.garmentMeshes.entries()) {
        const def = GARMENT_CATALOG.find((g) => g.id === id);
        mesh.material = this._createGarmentMaterial(def?.finish || this.dye.finish, def, mesh);
        mesh.visible = false;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      }
      // Equip stylish starter outfit using only garments actually present in the GLB
      const starterIds = ['Garment_CroppedCamisole', 'Garment_PleatedMiniSkirt', 'Garment_PlatformStilettoHeels'];
      let equippedAny = false;
      for (const sid of starterIds) {
        if (this.character.garmentMeshes.has(sid)) {
          this.equipGarment(sid);
          equippedAny = true;
        }
      }
      if (!equippedAny && this.character.garmentMeshes.size > 0) {
        const firstId = this.character.garmentMeshes.keys().next().value;
        this.equipGarment(firstId);
      }
    } else {
      this.restoreAllLayers();
    }
  }

  _createGarmentMaterial(finishKey, def, mesh) {
    const f = FABRIC_FINISHES[finishKey] || FABRIC_FINISHES.satinSilk;
    const origMat = Array.isArray(mesh?.material) ? mesh.material[0] : mesh?.material;
    const origMap = origMat?.map || null;
    const hasVertexColor = Boolean(mesh?.geometry?.attributes?.color);
    const hasEmbeddedTex = Boolean(origMap);
    const texLib = this.materials?.textures || {};
    const z1 = new THREE.Color(def?.z1 || this.dye.zone1);
    const z2 = new THREE.Color(def?.z2 || this.dye.zone2);
    const z3 = new THREE.Color(def?.z3 || this.dye.zone3);

    // Measure local Y bounds for natural skirt/dress hem sway (waist locked, hem sways)
    let minY = 0, maxY = 1;
    const posAttr = mesh?.geometry?.attributes?.position;
    if (posAttr) {
      minY = Infinity; maxY = -Infinity;
      for (let i = 0; i < posAttr.count; i++) {
        const y = posAttr.getY(i);
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
      if (!isFinite(minY) || maxY <= minY) { minY = 0; maxY = 1; }
    }
    const isSwayGarment = Boolean(def?.sway || /(skirt|dress|gown|robe|babydoll)/i.test(def?.id || mesh?.name || ''));

    const useAlpha = hasEmbeddedTex && (Boolean(origMat?.transparent) || origMat?.alphaTest > 0 || f.alphaKey || /fishnet|stocking|lace/i.test(mesh?.name || ''));
    const mat = new THREE.MeshPhysicalMaterial({
      name: `Mat_${def?.id || 'Garment'}`,
      color: hasEmbeddedTex ? new THREE.Color(0xffffff) : z1.clone(),
      map: origMap,
      vertexColors: hasVertexColor,
      roughness: hasEmbeddedTex ? Math.max(0.58, f.roughness) : f.roughness,
      metalness: hasEmbeddedTex ? Math.min(0.04, f.metalness) : f.metalness,
      clearcoat: hasEmbeddedTex ? f.clearcoat * 0.12 : f.clearcoat,
      clearcoatRoughness: Math.max(0.28, f.roughness * 0.6),
      sheen: f.sheen * 0.35,
      sheenColor: z2,
      sheenRoughness: 0.62,
      normalMap: hasEmbeddedTex ? (origMat?.normalMap || null) : (f.normalKey ? (texLib[f.normalKey] || null) : null),
      normalScale: new THREE.Vector2(0.32, 0.32),
      alphaMap: (!hasEmbeddedTex && f.alphaKey) ? (texLib[f.alphaKey] || null) : null,
      alphaTest: useAlpha ? (origMat?.alphaTest > 0 ? origMat.alphaTest : 0.08) : (hasEmbeddedTex ? 0 : (f.alphaTest || 0)),
      transparent: useAlpha || (!hasEmbeddedTex && f.opacity < 0.99),
      opacity: hasEmbeddedTex ? Math.min(this.dye.opacity, useAlpha ? Math.max(0.78, f.opacity) : 1.0) : Math.min(this.dye.opacity, f.opacity),
      side: THREE.DoubleSide,
      depthWrite: !useAlpha || /fishnet|stocking/i.test(mesh?.name || '') ? true : f.opacity > 0.65
    });

    mat.userData.hasEmbeddedTex = hasEmbeddedTex;
    mat.userData.hasVertexColor = hasVertexColor;
    mat.userData.uDyeMix = { value: hasEmbeddedTex ? 0.0 : 1.0 };
    mat.userData.uZone1 = { value: z1 };
    mat.userData.uZone2 = { value: z2 };
    mat.userData.uZone3 = { value: z3 };
    mat.userData.uHemTopY = { value: maxY };
    mat.userData.uHemBotY = { value: minY };
    mat.userData.uSwayAmp = { value: isSwayGarment ? 0.018 : 0.0 };

    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uZone1 = mat.userData.uZone1;
      shader.uniforms.uZone2 = mat.userData.uZone2;
      shader.uniforms.uZone3 = mat.userData.uZone3;
      shader.uniforms.uDyeMix = mat.userData.uDyeMix;
      shader.uniforms.uClothSway = this.clothSwayUniforms.uClothSway;
      shader.uniforms.uClothTime = this.clothSwayUniforms.uClothTime;
      shader.uniforms.uClothGain = this.clothSwayUniforms.uClothGain;
      shader.uniforms.uHemTopY = mat.userData.uHemTopY;
      shader.uniforms.uHemBotY = mat.userData.uHemBotY;
      shader.uniforms.uSwayAmp = mat.userData.uSwayAmp;

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform vec3 uClothSway;
          uniform float uClothTime;
          uniform float uClothGain;
          uniform float uHemTopY;
          uniform float uHemBotY;
          uniform float uSwayAmp;`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          float hemSpan = max(0.08, uHemTopY - uHemBotY);
          float hemWeight = smoothstep(0.28, 1.0, clamp((uHemTopY - transformed.y) / hemSpan, 0.0, 1.0));
          float swayAmt = uSwayAmp * uClothGain * hemWeight;
          float ripple = sin(uClothTime * 3.1 + transformed.x * 10.0 + transformed.z * 8.0) * 0.25;
          transformed.x += (uClothSway.x * 12.0 + ripple) * swayAmt * 0.08;
          transformed.z += (uClothSway.z * 12.0 + cos(uClothTime * 2.4 + transformed.x * 9.0) * 0.20) * swayAmt * 0.08;`
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform vec3 uZone1;
          uniform vec3 uZone2;
          uniform vec3 uZone3;
          uniform float uDyeMix;`
        )
        .replace(
          '#include <color_fragment>',
          `#ifdef USE_COLOR
            vec3 zm = vColor.rgb;
            float ws = max(0.001, zm.r + zm.g + zm.b);
            diffuseColor.rgb *= (uZone1 * zm.r + uZone2 * zm.g + uZone3 * zm.b) / ws;
          #else
            float gLum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
            diffuseColor.rgb = mix(diffuseColor.rgb, uZone1 * (0.35 + gLum * 1.15), uDyeMix);
          #endif`
        );
    };
    mat.customProgramCacheKey = () => `asp-garment-sway-v2-${hasEmbeddedTex ? 'tex' : 'flat'}-${hasVertexColor ? 'vc' : 'novc'}`;
    return mat;
  }

  getAvailableCatalog() {
    if (!this.character.isModularRig) return [];
    return GARMENT_CATALOG.filter((g) => this.character.garmentMeshes.has(g.id));
  }

  getAvailableCategories() {
    const avail = this.getAvailableCatalog();
    return WARDROBE_CATEGORIES
      .map((cat) => {
        const items = avail.filter((g) => g.cat === cat.id);
        return { ...cat, count: items.length, label: `${cat.label} (${items.length})` };
      })
      .filter((c) => c.count > 0);
  }

  getCatalogByCategory(catId) {
    return GARMENT_CATALOG.filter((g) => g.cat === catId && this.character.garmentMeshes.has(g.id));
  }

  updateClothSway(vec, time, gain) {
    this.clothSwayUniforms.uClothSway.value.set(vec.x || 0, vec.y || 0, vec.z || 0);
    this.clothSwayUniforms.uClothTime.value = time;
    this.clothSwayUniforms.uClothGain.value = gain;
  }

  isGarmentEquipped(id) {
    return this.equippedIds.has(id);
  }

  toggleGarment(id) {
    if (this.equippedIds.has(id)) {
      this.unequipGarment(id);
      return false;
    }
    return this.equipGarment(id);
  }

  equipGarment(id) {
    const def = GARMENT_CATALOG.find((g) => g.id === id);
    if (!def) return false;
    const mesh = this.character.garmentMeshes.get(id);
    if (!mesh) return false;

    // Layering & conflict rules
    if (!def.layerOver) {
      if (def.cat === 'dresses') {
        for (const eid of [...this.equippedIds]) {
          const ed = GARMENT_CATALOG.find((x) => x.id === eid);
          if (ed && (ed.cat === 'tops' || ed.cat === 'bottoms' || ed.cat === 'dresses' || (ed.cat === 'lingerie' && !ed.layerOver))) {
            this.unequipGarment(eid);
          }
        }
      } else if (def.cat === 'tops') {
        for (const eid of [...this.equippedIds]) {
          const ed = GARMENT_CATALOG.find((x) => x.id === eid);
          if (ed && (ed.cat === 'dresses' || ed.cat === 'tops')) this.unequipGarment(eid);
        }
      } else if (def.cat === 'bottoms') {
        for (const eid of [...this.equippedIds]) {
          const ed = GARMENT_CATALOG.find((x) => x.id === eid);
          if (ed && (ed.cat === 'dresses' || ed.cat === 'bottoms')) this.unequipGarment(eid);
        }
      } else if (def.cat === 'lingerie') {
        for (const eid of [...this.equippedIds]) {
          const ed = GARMENT_CATALOG.find((x) => x.id === eid);
          if (ed && !ed.layerOver && ed.cat !== 'legwear') this.unequipGarment(eid);
        }
      }
    }

    mesh.visible = true;
    this.equippedIds.add(id);
    this.dye.zone1 = def.z1;
    this.dye.zone2 = def.z2;
    this.dye.zone3 = def.z3;
    this.dye.finish = def.finish;
    return true;
  }

  unequipGarment(id) {
    const mesh = this.character.garmentMeshes.get(id);
    if (mesh) mesh.visible = false;
    this.equippedIds.delete(id);
  }

  stripToBaseBody() {
    // Hide EVERY single Garment_* mesh immediately!
    for (const mesh of this.character.garmentMeshes.values()) {
      mesh.visible = false;
    }
    this.equippedIds.clear();
    // Also hide native VRM clothing layers if a VRM is loaded
    Object.keys(this.layerVisibility).forEach((k) => {
      if (k !== 'Hair') this.layerVisibility[k] = false;
    });
    this.applyLayerVisibility();
  }

  restoreAllLayers() {
    Object.keys(this.layerVisibility).forEach((k) => { this.layerVisibility[k] = true; });
    this.applyLayerVisibility();
  }

  getDetectedLayers() {
    const counts = { Top: 0, Bottom: 0, Dress: 0, Shoes: 0, Accessories: 0, Hair: 0 };
    if (!this.character.modelScene) return counts;
    this.character.modelScene.traverse((obj) => {
      if (!obj.isMesh) return;
      const layer = classifyNativeVRMLayer(obj);
      if (layer) counts[layer] += 1;
    });
    return counts;
  }

  toggleLayer(layerName) {
    this.layerVisibility[layerName] = !this.layerVisibility[layerName];
    this.applyLayerVisibility();
  }

  applyLayerVisibility() {
    if (!this.character.modelScene) return;
    this.character.modelScene.traverse((obj) => {
      if (!obj.isMesh) return;
      const layer = classifyNativeVRMLayer(obj);
      if (layer) obj.visible = Boolean(this.layerVisibility[layer]);
    });
  }

  updateDye(partial) {
    Object.assign(this.dye, partial);
    const tintChanged = partial.zone1 !== undefined;
    this.applyDye(tintChanged);
  }

  applyDye(tintChanged = false) {
    const f = FABRIC_FINISHES[this.dye.finish] || FABRIC_FINISHES.satinSilk;
    const effOpacity = Math.min(this.dye.opacity, f.opacity);
    const texLib = this.materials?.textures || {};
    const normalMap = f.normalKey ? (texLib[f.normalKey] || null) : null;
    const alphaMap = f.alphaKey ? (texLib[f.alphaKey] || null) : null;

    this.zoneUniforms.uZone1.value.set(this.dye.zone1);
    this.zoneUniforms.uZone2.value.set(this.dye.zone2);
    this.zoneUniforms.uZone3.value.set(this.dye.zone3);

    // Apply to all active modular Garment_* meshes
    for (const id of this.equippedIds) {
      const mesh = this.character.garmentMeshes.get(id);
      if (!mesh?.material) continue;
      const m = mesh.material;
      if (m.userData?.uZone1) m.userData.uZone1.value.set(this.dye.zone1);
      if (m.userData?.uZone2) m.userData.uZone2.value.set(this.dye.zone2);
      if (m.userData?.uZone3) m.userData.uZone3.value.set(this.dye.zone3);
      if (tintChanged && m.userData?.uDyeMix) m.userData.uDyeMix.value = 0.72;
      m.roughness = m.userData?.hasEmbeddedTex ? Math.max(0.24, f.roughness) : f.roughness;
      m.metalness = m.userData?.hasEmbeddedTex ? Math.min(0.12, f.metalness) : f.metalness;
      m.clearcoat = m.userData?.hasEmbeddedTex ? f.clearcoat * 0.55 : f.clearcoat;
      m.clearcoatRoughness = Math.max(0.08, f.roughness * 0.45);
      m.sheen = f.sheen * 0.7;
      m.sheenColor.set(this.dye.zone2);
      if (!m.userData?.hasEmbeddedTex) {
        m.normalMap = normalMap;
        m.alphaMap = alphaMap;
        m.alphaTest = f.alphaTest || 0;
      }
      m.opacity = effOpacity;
      m.transparent = effOpacity < 0.99 || Boolean(m.alphaMap) || Boolean(m.userData?.hasEmbeddedTex && /fishnet|stocking|lace/i.test(id));
      m.depthWrite = effOpacity > 0.65;
      m.side = THREE.DoubleSide;
      m.needsUpdate = true;
    }

    // Apply to any native VRM clothing layers or attached external GLB outfits
    const styleMesh = (obj, offset = 0) => {
      (Array.isArray(obj.material) ? obj.material : [obj.material]).forEach((m, i) => {
        if (!m || (!m.isMeshPhysicalMaterial && !m.isMeshStandardMaterial)) return;
        const zone = (i + offset) % 3;
        m.color.set(zone === 0 ? this.dye.zone1 : zone === 1 ? this.dye.zone2 : this.dye.zone3);
        m.roughness = f.roughness;
        m.metalness = f.metalness;
        m.normalMap = normalMap;
        m.alphaMap = alphaMap;
        m.alphaTest = f.alphaTest || 0;
        m.opacity = effOpacity;
        m.transparent = effOpacity < 0.99 || Boolean(alphaMap);
        m.needsUpdate = true;
      });
    };
    if (this.character.modelScene && !this.character.isModularRig) {
      let idx = 0;
      this.character.modelScene.traverse((obj) => {
        if (obj.isMesh) {
          const layer = classifyNativeVRMLayer(obj);
          if (layer && layer !== 'Hair') styleMesh(obj, idx++);
        }
      });
    }
    this.externalOutfits.forEach((o, i) => o.node.traverse((obj) => { if (obj.isMesh) styleMesh(obj, i); }));
  }

  async attachExternalGLB(file, targetBoneName = 'hips') {
    const url = URL.createObjectURL(file);
    try {
      const gltf = await this.gltfLoader.loadAsync(url);
      const group = gltf.scene;
      group.name = `ModularOutfit_${file.name}`;
      group.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      (this.character.getBone(targetBoneName) || this.character.root).add(group);
      this.externalOutfits.push({ name: file.name, node: group, bone: targetBoneName });
      this.applyDye();
      return file.name;
    } finally { URL.revokeObjectURL(url); }
  }
}