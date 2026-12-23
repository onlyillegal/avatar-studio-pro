import * as THREE from 'three';

export const FABRIC_FINISHES = {
  matteCotton: { label: 'Matte Cotton', roughness: 0.88, metalness: 0.0, clearcoat: 0.0, opacity: 1.0, sheen: 0.25 },
  satinSilk: { label: 'Satin Silk', roughness: 0.28, metalness: 0.14, clearcoat: 0.35, opacity: 1.0, sheen: 0.85 },
  glossyLatex: { label: 'Glossy Latex', roughness: 0.08, metalness: 0.12, clearcoat: 1.0, opacity: 1.0, sheen: 0.0 },
  sheerMesh: { label: 'Sheer Mesh', roughness: 0.56, metalness: 0.02, clearcoat: 0.1, opacity: 0.45, sheen: 0.3 },
  laceCutout: { label: 'Lace Cutout', roughness: 0.72, metalness: 0.05, clearcoat: 0.05, opacity: 0.72, sheen: 0.4 },
  fineLeather: { label: 'Fine Leather', roughness: 0.36, metalness: 0.18, clearcoat: 0.52, opacity: 1.0, sheen: 0.12 }
};

export const WARDROBE_CATALOG = [
  { id: 'silk_camisole', category: 'Tops', label: 'Silk Camisole', slot: 'top', zone1: '#f4c7d8', zone2: '#ffffff', zone3: '#e7c677' },
  { id: 'cropped_corset', category: 'Tops', label: 'Cropped Corset', slot: 'top', zone1: '#23202d', zone2: '#ff8fb8', zone3: '#d8b46a' },
  { id: 'off_shoulder_knit', category: 'Tops', label: 'Off-Shoulder Knit', slot: 'top', zone1: '#d9d0f2', zone2: '#f4f0ff', zone3: '#b9a8e8' },
  { id: 'velvet_bolero', category: 'Tops', label: 'Velvet Bolero', slot: 'top', zone1: '#5a1e35', zone2: '#ff9ec4', zone3: '#f0cf7d' },
  { id: 'pleated_mini', category: 'Bottoms', label: 'Pleated Mini', slot: 'bottom', zone1: '#2c3245', zone2: '#d5daf0', zone3: '#d8b46a' },
  { id: 'high_waist_shorts', category: 'Bottoms', label: 'High-Waist Shorts', slot: 'bottom', zone1: '#31384f', zone2: '#89a1d6', zone3: '#f0cf7d' },
  { id: 'silk_midi_skirt', category: 'Bottoms', label: 'Silk Midi Skirt', slot: 'bottom', zone1: '#c8a8e9', zone2: '#f6edff', zone3: '#ffd79a' },
  { id: 'latex_pencil', category: 'Bottoms', label: 'Latex Pencil', slot: 'bottom', zone1: '#17171f', zone2: '#ff4fa3', zone3: '#d0d5e0' },
  { id: 'gala_slip_dress', category: 'Dresses', label: 'Gala Slip Dress', slot: 'dress', zone1: '#c94c7a', zone2: '#ffd4e4', zone3: '#f2cf7e' },
  { id: 'starlight_gown', category: 'Dresses', label: 'Starlight Gown', slot: 'dress', zone1: '#2c2559', zone2: '#b6a8ff', zone3: '#ffd87a' },
  { id: 'couture_cheongsam', category: 'Dresses', label: 'Modern Cheongsam', slot: 'dress', zone1: '#8e1c34', zone2: '#f5d27a', zone3: '#ff9ec0' },
  { id: 'aurora_wrap_dress', category: 'Dresses', label: 'Aurora Wrap Dress', slot: 'dress', zone1: '#3b8c9e', zone2: '#a8f0ff', zone3: '#f5e1a4' },
  { id: 'lace_bralette_set', category: 'Swimwear', label: 'Resort Two-Piece', slot: 'swim', zone1: '#ff8fb8', zone2: '#fff2f7', zone3: '#f2cf7e' },
  { id: 'monokini_wrap', category: 'Swimwear', label: 'Couture Monokini', slot: 'swim', zone1: '#1f232e', zone2: '#ff98c3', zone3: '#f0cf7d' },
  { id: 'satin_lounge_set', category: 'Swimwear', label: 'Satin Lounge Set', slot: 'swim', zone1: '#e6d5f7', zone2: '#ffffff', zone3: '#e7c677' },
  { id: 'halter_beachwear', category: 'Swimwear', label: 'Halter Beachwear', slot: 'swim', zone1: '#4cb5b0', zone2: '#d9fffa', zone3: '#ffd996' },
  { id: 'sheer_thigh_highs', category: 'Footwear', label: 'Sheer Thigh-Highs', slot: 'legwear', zone1: '#1b1a22', zone2: '#ff8eb8', zone3: '#e5c170' },
  { id: 'pearl_heels', category: 'Footwear', label: 'Pearl Stilettos', slot: 'shoes', zone1: '#f5edf2', zone2: '#ffffff', zone3: '#f0cf7d' },
  { id: 'platform_boots', category: 'Footwear', label: 'Platform Boots', slot: 'shoes', zone1: '#1a1b24', zone2: '#8a8fb5', zone3: '#d5dae8' },
  { id: 'choker_ribbon', category: 'Accessories', label: 'Velvet Choker', slot: 'accessory', zone1: '#1d1724', zone2: '#ff7fb0', zone3: '#f4d37d' },
  { id: 'halo_earrings', category: 'Accessories', label: 'Pearl Drop Earrings', slot: 'accessory', zone1: '#ffffff', zone2: '#ffe5f0', zone3: '#f0cf7d' },
  { id: 'glam_tiara', category: 'Accessories', label: 'Crystal Crown', slot: 'accessory', zone1: '#dce9ff', zone2: '#ff9fd0', zone3: '#ffe08a' }
];

function createGarmentMat(hex, finishKey, opacity = 1.0) {
  const f = FABRIC_FINISHES[finishKey] || FABRIC_FINISHES.satinSilk;
  const effOpacity = Math.min(opacity, f.opacity);
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(hex),
    roughness: f.roughness,
    metalness: f.metalness,
    clearcoat: f.clearcoat,
    clearcoatRoughness: Math.max(0.06, f.roughness * 0.5),
    sheen: f.sheen,
    sheenColor: new THREE.Color('#ffffff'),
    transparent: effOpacity < 0.99,
    opacity: effOpacity,
    side: THREE.DoubleSide
  });
}

export class WardrobeSystem {
  constructor(character) {
    this.character = character;
    this.equipped = new Set(['silk_camisole', 'pleated_mini', 'pearl_heels', 'choker_ribbon']);
    this.activeItemId = 'silk_camisole';
    this.styles = {};

    for (const item of WARDROBE_CATALOG) {
      this.styles[item.id] = {
        zone1: item.zone1,
        zone2: item.zone2,
        zone3: item.zone3,
        finish: item.slot === 'legwear' ? 'sheerMesh' : 'satinSilk',
        opacity: item.slot === 'legwear' ? 0.55 : 1.0
      };
    }

    this.meshes = new Map();
    this.buildGarmentMeshes();
    this.syncVisibilityAndMaterials();
  }

  buildGarmentMeshes() {
    const torsoParent = this.character.bones.hips;
    const headParent = this.character.bones.head;
    const leftLeg = this.character.bones.leftHip;
    const rightLeg = this.character.bones.rightHip;
    const leftKnee = this.character.bones.leftKnee;
    const rightKnee = this.character.bones.rightKnee;

    for (const item of WARDROBE_CATALOG) {
      const g = new THREE.Group();
      g.name = `Garment_${item.id}`;
      const st = this.styles[item.id];
      const m1 = createGarmentMat(st.zone1, st.finish, st.opacity);
      const m2 = createGarmentMat(st.zone2, 'laceCutout', Math.min(1, st.opacity));
      const m3 = createGarmentMat(st.zone3, 'fineLeather', 1.0);
      g.userData.mats = { zone1: m1, zone2: m2, zone3: m3 };

      if (item.slot === 'top' || item.slot === 'swim') {
        const bodyWrap = new THREE.Mesh(new THREE.CylinderGeometry(0.146, 0.124, 0.28, 36, 1, true), m1);
        bodyWrap.position.set(0, 0.31, 0.014);
        bodyWrap.scale.set(1.06, 1, 0.88);
        bodyWrap.castShadow = true;
        g.add(bodyWrap);

        const trim = new THREE.Mesh(new THREE.TorusGeometry(0.126, 0.008, 10, 36), m2);
        trim.rotation.x = Math.PI / 2;
        trim.position.set(0, 0.175, 0.006);
        g.add(trim);

        const clasp = new THREE.Mesh(new THREE.SphereGeometry(0.014, 16, 12), m3);
        clasp.position.set(0, 0.35, 0.132);
        g.add(clasp);

        torsoParent.add(g);
      } else if (item.slot === 'bottom') {
        const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.132, item.id === 'silk_midi_skirt' ? 0.235 : 0.205, item.id === 'silk_midi_skirt' ? 0.54 : 0.28, 40, 1, true), m1);
        skirt.position.set(0, item.id === 'silk_midi_skirt' ? -0.18 : -0.05, 0);
        skirt.scale.set(1.06, 1, 0.9);
        skirt.castShadow = true;
        g.add(skirt);

        const belt = new THREE.Mesh(new THREE.TorusGeometry(0.132, 0.012, 10, 40), m2);
        belt.rotation.x = Math.PI / 2;
        belt.position.set(0, 0.085, 0);
        g.add(belt);

        const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.024, 0.012), m3);
        buckle.position.set(0, 0.085, 0.124);
        g.add(buckle);

        torsoParent.add(g);
      } else if (item.slot === 'dress') {
        const bodice = new THREE.Mesh(new THREE.CylinderGeometry(0.148, 0.122, 0.29, 38, 1, true), m1);
        bodice.position.set(0, 0.30, 0.014);
        bodice.scale.set(1.06, 1, 0.88);
        bodice.castShadow = true;
        g.add(bodice);

        const gownLen = item.id === 'starlight_gown' ? 0.96 : 0.58;
        const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.126, item.id === 'starlight_gown' ? 0.36 : 0.24, gownLen, 42, 1, true), m1);
        skirt.position.set(0, 0.16 - gownLen / 2, 0);
        skirt.scale.set(1.05, 1, 0.92);
        skirt.castShadow = true;
        g.add(skirt);

        const waistLace = new THREE.Mesh(new THREE.TorusGeometry(0.126, 0.011, 10, 40), m2);
        waistLace.rotation.x = Math.PI / 2;
        waistLace.position.set(0, 0.16, 0.004);
        g.add(waistLace);

        const brooch = new THREE.Mesh(new THREE.OctahedronGeometry(0.018), m3);
        brooch.position.set(0, 0.16, 0.122);
        g.add(brooch);

        torsoParent.add(g);
      } else if (item.slot === 'legwear') {
        [leftLeg, rightLeg].forEach((leg) => {
          const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.055, 0.38, 28, 1, true), m1);
          sock.position.set(0, -0.22, 0);
          leg.add(sock);
          const garter = new THREE.Mesh(new THREE.TorusGeometry(0.074, 0.006, 10, 28), m2);
          garter.rotation.x = Math.PI / 2;
          garter.position.set(0, -0.04, 0);
          leg.add(garter);
          if (!g.userData.extraRefs) g.userData.extraRefs = [];
          g.userData.extraRefs.push(sock, garter);
        });
      } else if (item.slot === 'shoes') {
        [leftKnee, rightKnee].forEach((knee) => {
          const h = item.id === 'platform_boots' ? 0.22 : 0.06;
          const shoe = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.048, h, 24), m1);
          shoe.position.set(0, -0.45 + h * 0.35, 0.02);
          shoe.castShadow = true;
          knee.add(shoe);

          const strap = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.006, 8, 24), m3);
          strap.rotation.x = Math.PI / 2;
          strap.position.set(0, -0.42, 0.01);
          knee.add(strap);

          if (!g.userData.extraRefs) g.userData.extraRefs = [];
          g.userData.extraRefs.push(shoe, strap);
        });
      } else if (item.slot === 'accessory') {
        if (item.id === 'choker_ribbon') {
          const choker = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.008, 10, 32), m1);
          choker.rotation.x = Math.PI / 2;
          choker.position.set(0, -0.01, 0);
          g.add(choker);
          const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.012), m3);
          gem.position.set(0, -0.01, 0.062);
          g.add(gem);
          headParent.add(g);
        } else if (item.id === 'halo_earrings') {
          [-1, 1].forEach((side) => {
            const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.014, 0.003, 8, 20), m3);
            hoop.position.set(side * 0.118, 0.085, 0.002);
            const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.008, 14, 12), m1);
            pearl.position.set(side * 0.118, 0.064, 0.002);
            g.add(hoop, pearl);
          });
          headParent.add(g);
        } else {
          const tiara = new THREE.Mesh(new THREE.TorusGeometry(0.116, 0.006, 10, 36, Math.PI), m3);
          tiara.rotation.x = Math.PI * 0.42;
          tiara.position.set(0, 0.215, 0.012);
          g.add(tiara);
          const jewel = new THREE.Mesh(new THREE.OctahedronGeometry(0.016), m1);
          jewel.position.set(0, 0.245, 0.112);
          g.add(jewel);
          headParent.add(g);
        }
      }

      this.meshes.set(item.id, g);
    }
  }

  toggleItem(itemId) {
    const meta = WARDROBE_CATALOG.find((x) => x.id === itemId);
    if (!meta) return;

    if (this.equipped.has(itemId)) {
      this.equipped.delete(itemId);
    } else {
      if (meta.slot === 'dress') {
        for (const other of WARDROBE_CATALOG) {
          if (['top', 'bottom', 'dress', 'swim'].includes(other.slot)) this.equipped.delete(other.id);
        }
      } else if (['top', 'bottom', 'swim'].includes(meta.slot)) {
        for (const other of WARDROBE_CATALOG) {
          if (other.slot === 'dress' || other.slot === meta.slot) this.equipped.delete(other.id);
        }
      } else if (meta.slot === 'shoes') {
        for (const other of WARDROBE_CATALOG) {
          if (other.slot === 'shoes') this.equipped.delete(other.id);
        }
      }
      this.equipped.add(itemId);
      this.activeItemId = itemId;
    }
    this.syncVisibilityAndMaterials();
  }

  stripAll() {
    this.equipped.clear();
    this.syncVisibilityAndMaterials();
  }

  updateActiveStyle(partial) {
    if (!this.activeItemId || !this.styles[this.activeItemId]) return;
    Object.assign(this.styles[this.activeItemId], partial);
    this.syncVisibilityAndMaterials();
  }

  syncVisibilityAndMaterials() {
    for (const item of WARDROBE_CATALOG) {
      const g = this.meshes.get(item.id);
      if (!g) continue;
      const visible = this.equipped.has(item.id);
      g.visible = visible;
      if (g.userData.extraRefs) {
        g.userData.extraRefs.forEach((m) => { m.visible = visible; });
      }

      const st = this.styles[item.id];
      const f = FABRIC_FINISHES[st.finish] || FABRIC_FINISHES.satinSilk;
      const mats = g.userData.mats;
      if (mats) {
        const op = Math.min(st.opacity, f.opacity);
        mats.zone1.color.set(st.zone1);
        mats.zone1.roughness = f.roughness;
        mats.zone1.metalness = f.metalness;
        mats.zone1.clearcoat = f.clearcoat;
        mats.zone1.sheen = f.sheen;
        mats.zone1.opacity = op;
        mats.zone1.transparent = op < 0.99;

        mats.zone2.color.set(st.zone2);
        mats.zone3.color.set(st.zone3);
      }
    }
  }
}