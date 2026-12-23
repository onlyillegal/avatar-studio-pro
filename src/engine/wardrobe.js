import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export const FABRIC_FINISHES = {
  matteCotton: { label: 'Matte Cotton', roughness: 0.88, metalness: 0.0, clearcoat: 0.0, opacity: 1.0, sheen: 0.25 },
  satinSilk: { label: 'Satin Silk', roughness: 0.28, metalness: 0.14, clearcoat: 0.35, opacity: 1.0, sheen: 0.85 },
  glossyLatex: { label: 'Glossy Latex', roughness: 0.08, metalness: 0.12, clearcoat: 1.0, opacity: 1.0, sheen: 0.0 },
  sheerMesh: { label: 'Sheer Mesh', roughness: 0.56, metalness: 0.02, clearcoat: 0.1, opacity: 0.45, sheen: 0.3 },
  laceCutout: { label: 'Lace Cutout', roughness: 0.72, metalness: 0.05, clearcoat: 0.05, opacity: 0.72, sheen: 0.4 },
  fineLeather: { label: 'Fine Leather', roughness: 0.36, metalness: 0.18, clearcoat: 0.52, opacity: 1.0, sheen: 0.12 }
};

function classifyMeshLayer(name) {
  const s = (name || '').toLowerCase();
  if (/(body|skin|face|head|eye|lash|brow|mouth|teeth|tongue|hair)/.test(s)) return null;
  if (/(dress|onepiece|gown|skirt_full)/.test(s)) return 'Dress';
  if (/(top|shirt|blouse|jacket|coat|sweater|bra|vest|torso)/.test(s)) return 'Top';
  if (/(bottom|skirt|pant|short|jean|trouser|legging|stocking|sock)/.test(s)) return 'Bottom';
  if (/(shoe|boot|heel|sandal|sneaker|footwear)/.test(s)) return 'Shoes';
  return 'Accessories';
}

export class WardrobeSystem {
  constructor(character) {
    this.character = character;
    this.gltfLoader = new GLTFLoader();
    this.externalOutfits = [];
    this.layerVisibility = { Top: true, Bottom: true, Dress: true, Shoes: true, Accessories: true };
    this.dye = { zone1: '#ffffff', zone2: '#ff9ec4', zone3: '#e7c677', finish: 'satinSilk', opacity: 1.0 };
  }

  getDetectedLayers() {
    const counts = { Top: 0, Bottom: 0, Dress: 0, Shoes: 0, Accessories: 0 };
    if (!this.character.vrm) return counts;
    this.character.vrm.scene.traverse((obj) => {
      if (!obj.isMesh) return;
      const layer = classifyMeshLayer(obj.name);
      if (layer) counts[layer] += 1;
    });
    return counts;
  }

  toggleLayer(layerName) { this.layerVisibility[layerName] = !this.layerVisibility[layerName]; this.applyLayerVisibility(); }
  stripToBaseBody() { Object.keys(this.layerVisibility).forEach((k) => { this.layerVisibility[k] = false; }); this.applyLayerVisibility(); }
  restoreAllLayers() { Object.keys(this.layerVisibility).forEach((k) => { this.layerVisibility[k] = true; }); this.applyLayerVisibility(); }

  applyLayerVisibility() {
    if (!this.character.vrm) return;
    this.character.vrm.scene.traverse((obj) => {
      if (!obj.isMesh) return;
      const layer = classifyMeshLayer(obj.name);
      if (layer) obj.visible = Boolean(this.layerVisibility[layer]);
    });
  }

  async attachExternalGLB(file, targetBoneName = 'hips') {
    const url = URL.createObjectURL(file);
    try {
      const gltf = await this.gltfLoader.loadAsync(url);
      const meshGroup = gltf.scene;
      meshGroup.name = `ModularOutfit_${file.name}`;
      meshGroup.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      (this.character.getBone(targetBoneName) || this.character.root).add(meshGroup);
      this.externalOutfits.push({ name: file.name, node: meshGroup, bone: targetBoneName });
      this.applyDye();
      return file.name;
    } finally { URL.revokeObjectURL(url); }
  }

  removeAllExternalOutfits() {
    for (const o of this.externalOutfits) o.node.parent?.remove(o.node);
    this.externalOutfits.length = 0;
  }

  updateDye(partial) { Object.assign(this.dye, partial); this.applyDye(); }

  applyDye() {
    const f = FABRIC_FINISHES[this.dye.finish] || FABRIC_FINISHES.satinSilk;
    const effOpacity = Math.min(this.dye.opacity, f.opacity);
    const styleMesh = (obj, offset = 0) => {
      (Array.isArray(obj.material) ? obj.material : [obj.material]).forEach((m, i) => {
        if (!m || (!m.isMeshPhysicalMaterial && !m.isMeshStandardMaterial)) return;
        const zone = (i + offset) % 3;
        m.color.set(zone === 0 ? this.dye.zone1 : zone === 1 ? this.dye.zone2 : this.dye.zone3);
        m.roughness = f.roughness; m.metalness = f.metalness;
        if ('clearcoat' in m) { m.clearcoat = f.clearcoat; m.clearcoatRoughness = Math.max(0.06, f.roughness * 0.45); }
        if ('sheen' in m) m.sheen = f.sheen;
        m.opacity = effOpacity; m.transparent = effOpacity < 0.99; m.needsUpdate = true;
      });
    };
    if (this.character.vrm) {
      let idx = 0;
      this.character.vrm.scene.traverse((obj) => { if (obj.isMesh && classifyMeshLayer(obj.name)) styleMesh(obj, idx++); });
    }
    this.externalOutfits.forEach((o, i) => o.node.traverse((obj) => { if (obj.isMesh) styleMesh(obj, i); }));
  }
}