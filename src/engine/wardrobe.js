import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export const FABRIC_FINISHES = {
  matteCotton: { label: 'Matte Cotton', roughness: 0.88, metalness: 0.0, clearcoat: 0.0, opacity: 1.0, sheen: 0.25, normalKey: 'fabricDenimNormal', alphaKey: null, alphaTest: 0 },
  satinSilk: { label: 'Satin Silk', roughness: 0.24, metalness: 0.14, clearcoat: 0.42, opacity: 1.0, sheen: 0.88, normalKey: 'fabricSatinNormal', alphaKey: null, alphaTest: 0 },
  glossyLatex: { label: 'Glossy Latex', roughness: 0.07, metalness: 0.15, clearcoat: 1.0, opacity: 1.0, sheen: 0.0, normalKey: null, alphaKey: null, alphaTest: 0 },
  sheerMesh: { label: 'Sheer Mesh', roughness: 0.56, metalness: 0.02, clearcoat: 0.12, opacity: 0.55, sheen: 0.35, normalKey: null, alphaKey: 'fabricMeshAlpha', alphaTest: 0.08 },
  laceCutout: { label: 'Lace Cutout', roughness: 0.72, metalness: 0.04, clearcoat: 0.05, opacity: 0.85, sheen: 0.42, normalKey: null, alphaKey: 'fabricLaceAlpha', alphaTest: 0.22 },
  fineLeather: { label: 'Fine Leather', roughness: 0.36, metalness: 0.18, clearcoat: 0.56, opacity: 1.0, sheen: 0.12, normalKey: 'fabricLeatherNormal', alphaKey: null, alphaTest: 0 }
};

export const WARDROBE_CATEGORIES = [
  { id: 'tops', label: 'Tops (5)' },
  { id: 'bottoms', label: 'Bottoms (4)' },
  { id: 'dresses', label: 'Dresses (3)' },
  { id: 'lingerie', label: 'Lingerie & Swim (6)' },
  { id: 'legwear', label: 'Legwear (4)' }
];

// 22 Skin-Extracted Fitted 3D Garments
export const GARMENT_CATALOG = [
  // Tops (5)
  { id: 'top_camisole', cat: 'tops', label: 'Cropped Camisole', defaultFinish: 'satinSilk', zone1: '#f5d2df', zone2: '#ffffff', zone3: '#e7c677', offset: 0.0046, spec: { yMin: 0.44, yMax: 0.86, xAbsMax: 0.19, trimTop: true } },
  { id: 'top_offshoulder', cat: 'tops', label: 'Off-Shoulder Knit Top', defaultFinish: 'matteCotton', zone1: '#d9d2e9', zone2: '#f4f0ff', zone3: '#c8a882', offset: 0.0052, spec: { yMin: 0.40, yMax: 0.84, xAbsMax: 0.28, trimTop: true } },
  { id: 'top_halter_bodysuit', cat: 'tops', label: 'Plunge Halter Bodysuit', defaultFinish: 'glossyLatex', zone1: '#1d1c24', zone2: '#e7c677', zone3: '#ff7fb0', offset: 0.0038, spec: { yMin: 0.02, yMax: 0.90, xAbsMax: 0.18, plunge: true, crotchNarrow: true } },
  { id: 'top_mesh_corset', cat: 'tops', label: 'Sheer Mesh Corset', defaultFinish: 'sheerMesh', zone1: '#231c28', zone2: '#ff8ec2', zone3: '#d9b56a', offset: 0.0044, spec: { yMin: 0.34, yMax: 0.72, xAbsMax: 0.18, laceHem: true } },
  { id: 'top_tied_tee', cat: 'tops', label: 'Tied Crop Tee', defaultFinish: 'matteCotton', zone1: '#f4f4f6', zone2: '#ff8ab8', zone3: '#9b87ff', offset: 0.0055, spec: { yMin: 0.46, yMax: 0.94, xAbsMax: 0.26 } },

  // Bottoms (4)
  { id: 'bot_pleated_mini', cat: 'bottoms', label: 'High-Waist Pleated Mini', defaultFinish: 'matteCotton', zone1: '#282c3f', zone2: '#d5c7e8', zone3: '#e7c677', offset: 0.0068, flare: 0.055, spec: { yMin: -0.34, yMax: 0.30, xAbsMax: 0.28 } },
  { id: 'bot_bodycon_micro', cat: 'bottoms', label: 'Bodycon Micro Skirt', defaultFinish: 'satinSilk', zone1: '#2b1b29', zone2: '#ff87b9', zone3: '#e7c677', offset: 0.0048, flare: 0.012, spec: { yMin: -0.26, yMax: 0.28, xAbsMax: 0.24 } },
  { id: 'bot_denim_shorts', cat: 'bottoms', label: 'High-Cut Denim Shorts', defaultFinish: 'matteCotton', zone1: '#49658a', zone2: '#d6a96b', zone3: '#c8cfd8', offset: 0.0046, spec: { yMin: -0.18, yMax: 0.26, xAbsMax: 0.24 } },
  { id: 'bot_leggings', cat: 'bottoms', label: 'Second-Skin Leggings', defaultFinish: 'glossyLatex', zone1: '#1a1921', zone2: '#4e4860', zone3: '#e7c677', offset: 0.0036, spec: { yMin: -0.88, yMax: 0.28, xAbsMax: 0.26 } },

  // Dresses (3)
  { id: 'drs_satin_slip', cat: 'dresses', label: 'Satin Slip Mini Dress', defaultFinish: 'satinSilk', zone1: '#e6b8c9', zone2: '#ffffff', zone3: '#e7c677', offset: 0.0056, flare: 0.025, spec: { yMin: -0.32, yMax: 0.80, xAbsMax: 0.22, trimTop: true } },
  { id: 'drs_strapless_club', cat: 'dresses', label: 'Strapless Club Dress', defaultFinish: 'glossyLatex', zone1: '#25192e', zone2: '#ff6ea8', zone3: '#e7c677', offset: 0.0050, flare: 0.016, spec: { yMin: -0.30, yMax: 0.72, xAbsMax: 0.21 } },
  { id: 'drs_lace_gown', cat: 'dresses', label: 'Sheer Lace Evening Gown', defaultFinish: 'laceCutout', zone1: '#1b1824', zone2: '#d89ec4', zone3: '#e7c677', offset: 0.0062, flare: 0.065, spec: { yMin: -0.78, yMax: 0.82, xAbsMax: 0.28 } },

  // Lingerie & Swimwear (6)
  { id: 'lin_lace_bralette', cat: 'lingerie', label: 'Floral Lace Bralette Set', defaultFinish: 'laceCutout', zone1: '#261b26', zone2: '#ff8fbe', zone3: '#e7c677', offset: 0.0033, spec: { bands: [{ yMin: 0.56, yMax: 0.76, xAbsMax: 0.16 }, { yMin: -0.04, yMax: 0.18, xAbsMax: 0.18 }] } },
  { id: 'lin_micro_bikini', cat: 'lingerie', label: 'Strappy Micro Bikini', defaultFinish: 'satinSilk', zone1: '#ff7aa8', zone2: '#ffffff', zone3: '#f2d282', offset: 0.0032, spec: { bands: [{ yMin: 0.58, yMax: 0.72, xAbsMax: 0.14 }, { yMin: -0.05, yMax: 0.12, xAbsMax: 0.16, crotchNarrow: true }] } },
  { id: 'lin_babydoll', cat: 'lingerie', label: 'Sheer Babydoll Negligee', defaultFinish: 'sheerMesh', zone1: '#f0cfe0', zone2: '#ffffff', zone3: '#e7c677', offset: 0.0052, flare: 0.055, spec: { yMin: 0.08, yMax: 0.78, xAbsMax: 0.22 } },
  { id: 'lin_satin_teddy', cat: 'lingerie', label: 'Satin & Lace Teddy', defaultFinish: 'satinSilk', zone1: '#7a2038', zone2: '#1f161f', zone3: '#e7c677', offset: 0.0035, spec: { yMin: -0.04, yMax: 0.76, xAbsMax: 0.18, plunge: true, crotchNarrow: true } },
  { id: 'lin_silk_robe', cat: 'lingerie', label: 'Open-Front Silk Robe', defaultFinish: 'satinSilk', zone1: '#2e1d36', zone2: '#f0a6ca', zone3: '#e7c677', offset: 0.0072, flare: 0.05, spec: { yMin: -0.36, yMax: 0.90, xAbsMax: 0.30, openFront: true } },
  { id: 'lin_monokini', cat: 'lingerie', label: 'String Monokini', defaultFinish: 'glossyLatex', zone1: '#18181f', zone2: '#ff8fbe', zone3: '#e7c677', offset: 0.0034, spec: { yMin: -0.04, yMax: 0.78, xAbsMax: 0.17, sideCutout: true, crotchNarrow: true } },

  // Stockings & Legwear (4)
  { id: 'leg_thigh_highs', cat: 'legwear', label: 'Sheer Thigh-High Stockings', defaultFinish: 'sheerMesh', zone1: '#231f2a', zone2: '#ff96c0', zone3: '#e7c677', offset: 0.0028, spec: { yMin: -0.92, yMax: -0.22, xAbsMax: 0.24 } },
  { id: 'leg_fishnets', cat: 'legwear', label: 'Lace-Top Fishnets', defaultFinish: 'laceCutout', zone1: '#191720', zone2: '#3f2c42', zone3: '#e7c677', offset: 0.0029, spec: { yMin: -0.92, yMax: -0.14, xAbsMax: 0.25 } },
  { id: 'leg_garter_set', cat: 'legwear', label: 'Garter Belt & Stockings', defaultFinish: 'laceCutout', zone1: '#211824', zone2: '#e87ca8', zone3: '#e7c677', offset: 0.0031, spec: { bands: [{ yMin: 0.10, yMax: 0.20, xAbsMax: 0.22 }, { yMin: -0.92, yMax: -0.24, xAbsMax: 0.24 }] } },
  { id: 'leg_latex_boots', cat: 'legwear', label: 'Over-Knee Latex Boots', defaultFinish: 'glossyLatex', zone1: '#17161c', zone2: '#332f3d', zone3: '#d8b467', offset: 0.0044, spec: { yMin: -1.04, yMax: -0.32, xAbsMax: 0.24 } }
];

function classifyNativeLayer(obj) {
  if (!obj) return null;
  const matNames = typeof obj === 'string'
    ? ''
    : (Array.isArray(obj.material) ? obj.material : [obj.material])
        .map((m) => (m?.name || '').toLowerCase())
        .join(' ');
  const meshName = (typeof obj === 'string' ? obj : (obj.name || '')).toLowerCase();

  // Check material names FIRST (VRoid names clothing primitives Bodybaked_4 with mat Tops_01_CLOTH!)
  if (matNames) {
    if (/(hair|bang|ponytail|braid|twintail|ahoge)/.test(matNames)) return 'Hair';
    if (/(dress|onepiece|gown|skirt_full)/.test(matNames)) return 'Dress';
    if (/(shoes|shoe|boot|heel|sandal|sneaker|footwear)/.test(matNames)) return 'Shoes';
    if (/(bottoms|bottom|skirt|pant|short|jean|trouser|legging|stocking|sock)/.test(matNames)) return 'Bottom';
    if (/(tops|top|shirt|blouse|jacket|coat|sweater|bra|vest|cardigan|wear)/.test(matNames)) return 'Top';
    if (/(accessory|ribbon|tie|belt|hat|glass|earring|necklace)/.test(matNames)) return 'Accessories';
    if (/(body_00_skin|face_00_skin|_skin|eyewhite|eyeiris|eyehighlight|eyeextra|eyeline|eyelash|brow|mouth|teeth|tongue)/.test(matNames)) return null;
    if (/cloth/.test(matNames)) return 'Top';
  }

  // Fallback to mesh name
  if (/(body|skin|face|head|eye|lash|brow|mouth|teeth|tongue)/.test(meshName)) return null;
  if (/(hair|bang|ponytail|braid|twintail|ahoge)/.test(meshName)) return 'Hair';
  if (/(dress|onepiece|gown|skirt_full)/.test(meshName)) return 'Dress';
  if (/(top|shirt|blouse|jacket|coat|sweater|bra|vest|torso|wear)/.test(meshName)) return 'Top';
  if (/(bottom|skirt|pant|short|jean|trouser|legging|stocking|sock)/.test(meshName)) return 'Bottom';
  if (/(shoe|boot|heel|sandal|sneaker|footwear)/.test(meshName)) return 'Shoes';
  return 'Accessories';
}

class SkinGarmentBuilder {
  constructor(character) {
    this.character = character;
  }

  _findSourceBodyEntries() {
    if (!this.character.morphEntries?.length) return [];
    const skinEntries = this.character.morphEntries.filter((e) => e.isBodySkin);
    if (skinEntries.length) return skinEntries;
    const bodyEntries = this.character.morphEntries.filter((e) => e.isBodyMesh);
    return bodyEntries;
  }

  _matchesSpec(x, yNorm, z, xAbs, spec) {
    const checkBand = (band) => {
      if (yNorm < band.yMin || yNorm > band.yMax) return false;
      if (xAbs > (band.xAbsMax ?? 0.30)) return false;
      if (band.crotchNarrow && yNorm < 0.06 && xAbs > 0.065) return false;
      return true;
    };

    if (spec.bands) return spec.bands.some(checkBand);
    if (!checkBand(spec)) return false;
    if (spec.openFront && z > 0.02 && xAbs < 0.055 && yNorm < 0.78) return false;
    if (spec.plunge && z > 0.02 && yNorm > 0.45 && yNorm < 0.76 && xAbs < 0.028 * ((yNorm - 0.42) / 0.34)) return false;
    if (spec.sideCutout && yNorm > 0.16 && yNorm < 0.50 && xAbs > 0.075 && Math.abs(z) < 0.08) return false;
    return true;
  }

  build(itemDef, material) {
    const entries = this._findSourceBodyEntries();
    if (!entries.length) return null;

    const primaryMesh = entries[0].mesh;
    const hipsY = entries[0].lHips?.y ?? 0.90;
    const neckY = this.character.landmarks?.neck?.y ?? (hipsY + 0.48);
    const torsoSpan = Math.max(0.28, neckY - hipsY);

    const posList = [];
    const normList = [];
    const uvList = [];
    const skinIdxList = [];
    const skinWtList = [];
    const newIndices = [];
    const srcRefs = []; // { mesh, si }
    let hasSkinAttr = false;
    let minY = Infinity, maxY = -Infinity;

    for (const entry of entries) {
      const srcMesh = entry.mesh;
      const srcGeo = srcMesh.geometry;
      const srcPos = srcGeo.attributes.position;
      if (!srcGeo.attributes.normal) srcGeo.computeVertexNormals();
      const srcNorm = srcGeo.attributes.normal;
      const srcUv = srcGeo.attributes.uv;
      const srcSkinIdx = srcGeo.attributes.skinIndex;
      const srcSkinWt = srcGeo.attributes.skinWeight;
      if (srcSkinIdx && srcSkinWt) hasSkinAttr = true;
      const index = srcGeo.index;
      const count = srcPos.count;

      const keep = new Uint8Array(count);
      for (let i = 0; i < count; i++) {
        const x = entry.basePositions[i * 3];
        const y = entry.basePositions[i * 3 + 1];
        const z = entry.basePositions[i * 3 + 2];
        const yNorm = (y - hipsY) / torsoSpan;
        if (this._matchesSpec(x, yNorm, z, Math.abs(x), itemDef.spec)) keep[i] = 1;
      }

      const triCount = index ? index.count / 3 : count / 3;
      const localMap = new Map();
      const addVert = (si) => {
        if (localMap.has(si)) return localMap.get(si);
        const outIdx = srcRefs.length;
        localMap.set(si, outIdx);
        srcRefs.push({ mesh: srcMesh, si });
        const vx = srcPos.getX(si), vy = srcPos.getY(si), vz = srcPos.getZ(si);
        if (vy < minY) minY = vy;
        if (vy > maxY) maxY = vy;
        posList.push(vx, vy, vz);
        normList.push(srcNorm.getX(si), srcNorm.getY(si), srcNorm.getZ(si));
        if (srcUv) uvList.push(srcUv.getX(si), srcUv.getY(si));
        else uvList.push(Math.atan2(vz, vx) / (Math.PI * 2) + 0.5, (vy - hipsY) / torsoSpan);
        if (srcSkinIdx && srcSkinWt) {
          skinIdxList.push(srcSkinIdx.getX(si), srcSkinIdx.getY(si), srcSkinIdx.getZ(si), srcSkinIdx.getW(si));
          skinWtList.push(srcSkinWt.getX(si), srcSkinWt.getY(si), srcSkinWt.getZ(si), srcSkinWt.getW(si));
        } else {
          skinIdxList.push(0, 0, 0, 0);
          skinWtList.push(1, 0, 0, 0);
        }
        return outIdx;
      };

      for (let t = 0; t < triCount; t++) {
        const a = index ? index.getX(t * 3) : t * 3;
        const b = index ? index.getX(t * 3 + 1) : t * 3 + 1;
        const c = index ? index.getX(t * 3 + 2) : t * 3 + 2;
        if ((keep[a] + keep[b] + keep[c]) >= 2) {
          newIndices.push(addVert(a), addVert(b), addVert(c));
        }
      }
    }

    const nv = srcRefs.length;
    if (nv < 12) return null;

    const spanY = Math.max(0.05, maxY - minY);
    const positions = new Float32Array(nv * 3);
    const normals = new Float32Array(normList);
    const uvs = new Float32Array(uvList);
    const colors = new Float32Array(nv * 3);
    const zoneMask = new Float32Array(nv);
    const outOff = itemDef.offset || 0.0045;
    const flare = itemDef.flare || 0;

    for (let i = 0; i < nv; i++) {
      const vx = posList[i * 3], vy = posList[i * 3 + 1], vz = posList[i * 3 + 2];
      const nx = normals[i * 3], ny = normals[i * 3 + 1], nz = normals[i * 3 + 2];
      const yRel = (vy - minY) / spanY;
      const fl = flare > 0 ? (1 - yRel) * (1 - yRel) * flare : 0;
      const rLen = Math.hypot(vx, vz) || 1;
      positions[i * 3] = vx + nx * outOff + (vx / rLen) * fl;
      positions[i * 3 + 1] = vy + ny * outOff;
      positions[i * 3 + 2] = vz + nz * outOff + (vz / rLen) * fl;

      if (yRel < 0.08 || yRel > 0.90) zoneMask[i] = 1;
      else if (Math.abs(yRel - 0.85) < 0.035 && Math.abs(vx) < 0.06) zoneMask[i] = 2;
      else zoneMask[i] = 0;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    if (hasSkinAttr) {
      geo.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(skinIdxList), 4));
      geo.setAttribute('skinWeight', new THREE.BufferAttribute(new Float32Array(skinWtList), 4));
    }
    geo.setIndex(newIndices);
    geo.computeVertexNormals();

    let mesh;
    if (primaryMesh.isSkinnedMesh && primaryMesh.skeleton && hasSkinAttr) {
      mesh = new THREE.SkinnedMesh(geo, material);
      mesh.bind(primaryMesh.skeleton, primaryMesh.bindMatrix.clone());
    } else {
      mesh = new THREE.Mesh(geo, material);
    }
    mesh.name = `FittedGarment_${itemDef.id}`;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;

    return {
      id: itemDef.id,
      def: itemDef,
      mesh,
      srcMesh: primaryMesh,
      srcRefs,
      zoneMask,
      minY,
      spanY
    };
  }
}

export class WardrobeSystem {
  constructor(character) {
    this.character = character;
    this.materials = character.materials;
    this.gltfLoader = new GLTFLoader();
    this.builder = new SkinGarmentBuilder(character);

    this.externalOutfits = [];
    this.equippedGarments = new Map();
    this.layerVisibility = { Top: true, Bottom: true, Dress: true, Shoes: true, Accessories: true, Hair: true };
    this.dye = {
      zone1: '#e6b8c9',
      zone2: '#ffffff',
      zone3: '#e7c677',
      finish: 'satinSilk',
      opacity: 1.0
    };

    this.character.registerMorphListener((_, recomputeNormals) => {
      this._syncEquippedGarments(recomputeNormals);
    });
  }

  getCatalogByCategory(catId) {
    return GARMENT_CATALOG.filter((g) => g.cat === catId);
  }

  isGarmentEquipped(id) {
    return this.equippedGarments.has(id);
  }

  getEquippedIds() {
    return [...this.equippedGarments.keys()];
  }

  _buildFabricMaterial(finishKey, opacityOverride = null) {
    const f = FABRIC_FINISHES[finishKey] || FABRIC_FINISHES.satinSilk;
    const effOpacity = Math.min(opacityOverride ?? this.dye.opacity, f.opacity);
    const texLib = this.materials?.textures || {};
    const normalMap = f.normalKey ? (texLib[f.normalKey] || null) : null;
    const alphaMap = f.alphaKey ? (texLib[f.alphaKey] || null) : null;

    return new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: f.roughness,
      metalness: f.metalness,
      clearcoat: f.clearcoat,
      clearcoatRoughness: Math.max(0.06, f.roughness * 0.45),
      sheen: f.sheen,
      sheenColor: new THREE.Color(this.dye.zone2),
      sheenRoughness: 0.45,
      normalMap,
      normalScale: new THREE.Vector2(0.45, 0.45),
      alphaMap,
      alphaTest: f.alphaTest || 0,
      transparent: effOpacity < 0.99 || Boolean(alphaMap),
      opacity: effOpacity,
      side: THREE.DoubleSide,
      depthWrite: effOpacity > 0.65
    });
  }

  _applyZoneColors(record) {
    const c1 = new THREE.Color(this.dye.zone1);
    const c2 = new THREE.Color(this.dye.zone2);
    const c3 = new THREE.Color(this.dye.zone3);
    const colAttr = record.mesh.geometry.attributes.color;
    const arr = colAttr.array;
    const zm = record.zoneMask;
    for (let i = 0; i < zm.length; i++) {
      const z = zm[i];
      const c = z === 1 ? c2 : z === 2 ? c3 : c1;
      arr[i * 3] = c.r;
      arr[i * 3 + 1] = c.g;
      arr[i * 3 + 2] = c.b;
    }
    colAttr.needsUpdate = true;
  }

  toggleGarment(id) {
    if (this.equippedGarments.has(id)) {
      this.unequipGarment(id);
      return false;
    }
    return this.equipGarment(id);
  }

  equipGarment(id) {
    if (!this.character.vrm) return false;
    const def = GARMENT_CATALOG.find((g) => g.id === id);
    if (!def) return false;

    if (def.cat === 'dresses') {
      this.layerVisibility.Top = false;
      this.layerVisibility.Bottom = false;
      this.layerVisibility.Dress = false;
    } else if (def.cat === 'tops' || def.cat === 'lingerie') {
      this.layerVisibility.Top = false;
      this.layerVisibility.Dress = false;
      if (def.cat === 'lingerie') this.layerVisibility.Bottom = false;
    } else if (def.cat === 'bottoms') {
      this.layerVisibility.Bottom = false;
      this.layerVisibility.Dress = false;
    }
    this.applyLayerVisibility();

    if (this.equippedGarments.has(id)) this.unequipGarment(id);

    this.dye.zone1 = def.zone1;
    this.dye.zone2 = def.zone2;
    this.dye.zone3 = def.zone3;
    this.dye.finish = def.defaultFinish;

    const mat = this._buildFabricMaterial(this.dye.finish);
    const built = this.builder.build(def, mat);
    if (!built) return false;

    this._applyZoneColors(built);
    const parent = built.srcMesh.parent || this.character.vrm.scene;
    parent.add(built.mesh);
    this.equippedGarments.set(id, built);
    return true;
  }

  unequipGarment(id) {
    const rec = this.equippedGarments.get(id);
    if (!rec) return;
    rec.mesh.parent?.remove(rec.mesh);
    rec.mesh.geometry.dispose();
    rec.mesh.material.dispose();
    this.equippedGarments.delete(id);
  }

  clearEquippedGarments() {
    for (const id of [...this.equippedGarments.keys()]) this.unequipGarment(id);
  }

  _syncEquippedGarments(recomputeNormals = true) {
    if (!this.equippedGarments.size) return;
    for (const rec of this.equippedGarments.values()) {
      const dstPos = rec.mesh.geometry.attributes.position;
      const dArr = dstPos.array;
      const refs = rec.srcRefs;
      const off = rec.def.offset || 0.0045;
      const flare = rec.def.flare || 0;

      for (let i = 0; i < refs.length; i++) {
        const { mesh, si } = refs[i];
        const srcPos = mesh.geometry.attributes.position;
        const srcNorm = mesh.geometry.attributes.normal;
        const vx = srcPos.getX(si), vy = srcPos.getY(si), vz = srcPos.getZ(si);
        const nx = srcNorm.getX(si), ny = srcNorm.getY(si), nz = srcNorm.getZ(si);
        const yRel = THREE.MathUtils.clamp((vy - rec.minY) / rec.spanY, 0, 1);
        const fl = flare > 0 ? (1 - yRel) * (1 - yRel) * flare : 0;
        const rLen = Math.hypot(vx, vz) || 1;
        dArr[i * 3] = vx + nx * off + (vx / rLen) * fl;
        dArr[i * 3 + 1] = vy + ny * off;
        dArr[i * 3 + 2] = vz + nz * off + (vz / rLen) * fl;
      }
      dstPos.needsUpdate = true;
      if (recomputeNormals) rec.mesh.geometry.computeVertexNormals();
    }
  }

  onCharacterLoaded() {
    this.clearEquippedGarments();
    this.restoreAllLayers();
  }

  getDetectedLayers() {
    const counts = { Top: 0, Bottom: 0, Dress: 0, Shoes: 0, Accessories: 0, Hair: 0 };
    if (!this.character.vrm) return counts;
    this.character.vrm.scene.traverse((obj) => {
      if (!obj.isMesh || obj.name.startsWith('FittedGarment_')) return;
      const layer = classifyNativeLayer(obj);
      if (layer) counts[layer] += 1;
    });
    return counts;
  }

  toggleLayer(layerName) {
    this.layerVisibility[layerName] = !this.layerVisibility[layerName];
    this.applyLayerVisibility();
  }

  stripToBaseBody() {
    Object.keys(this.layerVisibility).forEach((k) => {
      if (k !== 'Hair') this.layerVisibility[k] = false;
    });
    this.clearEquippedGarments();
    this.applyLayerVisibility();
  }

  restoreAllLayers() {
    Object.keys(this.layerVisibility).forEach((k) => {
      this.layerVisibility[k] = true;
    });
    this.applyLayerVisibility();
  }

  applyLayerVisibility() {
    if (!this.character.vrm) return;
    this.character.vrm.scene.traverse((obj) => {
      if (!obj.isMesh || obj.name.startsWith('FittedGarment_')) return;
      const layer = classifyNativeLayer(obj);
      if (layer) obj.visible = Boolean(this.layerVisibility[layer]);
    });
  }

  async attachExternalGLB(file, targetBoneName = 'hips') {
    const url = URL.createObjectURL(file);
    try {
      const gltf = await this.gltfLoader.loadAsync(url);
      const meshGroup = gltf.scene;
      meshGroup.name = `ModularOutfit_${file.name}`;
      meshGroup.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = true;
          o.receiveShadow = true;
        }
      });
      (this.character.getBone(targetBoneName) || this.character.root).add(meshGroup);
      this.externalOutfits.push({ name: file.name, node: meshGroup, bone: targetBoneName });
      this.applyDye();
      return file.name;
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  removeAllExternalOutfits() {
    for (const o of this.externalOutfits) o.node.parent?.remove(o.node);
    this.externalOutfits.length = 0;
  }

  updateDye(partial) {
    Object.assign(this.dye, partial);
    this.applyDye();
  }

  applyDye() {
    const f = FABRIC_FINISHES[this.dye.finish] || FABRIC_FINISHES.satinSilk;
    const effOpacity = Math.min(this.dye.opacity, f.opacity);
    const texLib = this.materials?.textures || {};
    const normalMap = f.normalKey ? (texLib[f.normalKey] || null) : null;
    const alphaMap = f.alphaKey ? (texLib[f.alphaKey] || null) : null;

    // 1. Update all equipped skin-extracted 3D garments
    for (const rec of this.equippedGarments.values()) {
      this._applyZoneColors(rec);
      const m = rec.mesh.material;
      m.roughness = f.roughness;
      m.metalness = f.metalness;
      m.clearcoat = f.clearcoat;
      m.clearcoatRoughness = Math.max(0.06, f.roughness * 0.45);
      m.sheen = f.sheen;
      m.sheenColor.set(this.dye.zone2);
      m.normalMap = normalMap;
      m.alphaMap = alphaMap;
      m.alphaTest = f.alphaTest || 0;
      m.opacity = effOpacity;
      m.transparent = effOpacity < 0.99 || Boolean(alphaMap);
      m.depthWrite = effOpacity > 0.65;
      m.needsUpdate = true;
    }

    // 2. Style native VRM garment layers & external GLB outfits
    const styleMesh = (obj, offset = 0) => {
      (Array.isArray(obj.material) ? obj.material : [obj.material]).forEach((m, i) => {
        if (!m || (!m.isMeshPhysicalMaterial && !m.isMeshStandardMaterial)) return;
        const zone = (i + offset) % 3;
        m.color.set(zone === 0 ? this.dye.zone1 : zone === 1 ? this.dye.zone2 : this.dye.zone3);
        m.roughness = f.roughness;
        m.metalness = f.metalness;
        if ('clearcoat' in m) {
          m.clearcoat = f.clearcoat;
          m.clearcoatRoughness = Math.max(0.06, f.roughness * 0.45);
        }
        if ('sheen' in m) m.sheen = f.sheen;
        m.normalMap = normalMap;
        m.alphaMap = alphaMap;
        m.alphaTest = f.alphaTest || 0;
        m.opacity = effOpacity;
        m.transparent = effOpacity < 0.99 || Boolean(alphaMap);
        m.needsUpdate = true;
      });
    };

    if (this.character.vrm) {
      let idx = 0;
      this.character.vrm.scene.traverse((obj) => {
        if (obj.isMesh && !obj.name.startsWith('FittedGarment_')) {
          const layer = classifyNativeLayer(obj);
          if (layer && layer !== 'Hair') styleMesh(obj, idx++);
        }
      });
    }
    this.externalOutfits.forEach((o, i) => {
      o.node.traverse((obj) => { if (obj.isMesh) styleMesh(obj, i); });
    });
  }
}