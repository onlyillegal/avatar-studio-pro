import { StudioScene, LIGHTING_MOODS } from './engine/scene.js';
import { MaterialLibrary } from './engine/materials.js';
import { CharacterRig, FACE_MORPH_DEFS, BODY_MORPH_DEFS, HAIR_STYLES } from './engine/character.js';
import { WardrobeSystem, WARDROBE_CATALOG, FABRIC_FINISHES } from './engine/wardrobe.js';
import { PhysicsAnimEngine, POSES, ANIMATIONS } from './engine/physics-anim.js';
import { createStepperRow, createColorRow, createSegmented, createSheetDragger } from './ui/controls.js';
import { ImageTo3DStudio } from './studio/image-to-3d.js';
import { PhotoshootStudio } from './studio/photoshoot.js';
import { MotionCaptureStudio } from './studio/mocap.js';

const canvas = document.getElementById('studio-canvas');
const studioScene = new StudioScene(canvas);
const materials = new MaterialLibrary();
const character = new CharacterRig(materials);
studioScene.scene.add(character.root);

const wardrobe = new WardrobeSystem(character);
const physicsAnim = new PhysicsAnimEngine(character);
const imageTo3D = new ImageTo3DStudio(character, materials);
const photoshoot = new PhotoshootStudio(studioScene);
const mocap = new MotionCaptureStudio(studioScene, character);

const sheetEl = document.getElementById('editor-sheet');
const sheetHandle = document.getElementById('sheet-handle');
const sheetTitle = document.getElementById('sheet-title');
const sheetHeaderActions = document.getElementById('sheet-header-actions');
const sheetSubtabs = document.getElementById('sheet-subtabs');
const sheetContent = document.getElementById('sheet-content');
const toastEl = document.getElementById('toast');

let wardrobeCategory = 'Tops';
let toastTimer = null;

function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.add('hidden'), 2400);
}

function syncCameraOffset(state) {
  const frac = state === 'expanded' ? 0.65 : state === 'collapsed' ? 0.08 : 0.38;
  studioScene.setDrawerFraction(frac);
}
createSheetDragger(sheetEl, sheetHandle, syncCameraOffset);
syncCameraOffset('default');

document.getElementById('btn-hide-ui').addEventListener('click', () => {
  document.body.classList.add('ui-hidden');
  document.getElementById('btn-show-ui').classList.remove('hidden');
  studioScene.setDrawerFraction(0);
});
document.getElementById('btn-show-ui').addEventListener('click', () => {
  document.body.classList.remove('ui-hidden');
  document.getElementById('btn-show-ui').classList.add('hidden');
  syncCameraOffset(sheetEl.dataset.state || 'default');
});

let compareSnapshot = null;
const compareBtn = document.getElementById('btn-compare');
compareBtn.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  compareSnapshot = character.getMorphSnapshot();
  character.resetAllMorphs();
  showToast('Comparing default base');
});
const endCompare = () => {
  if (!compareSnapshot) return;
  character.restoreMorphSnapshot(compareSnapshot);
  compareSnapshot = null;
};
compareBtn.addEventListener('pointerup', endCompare);
compareBtn.addEventListener('pointerleave', endCompare);
compareBtn.addEventListener('pointercancel', endCompare);

document.getElementById('btn-quick-capture').addEventListener('click', async () => {
  try { showToast(await photoshoot.capture4KPNG()); } catch { showToast('Capture failed'); }
});
document.getElementById('btn-ref-collapse').addEventListener('click', () => document.getElementById('ref-card').classList.toggle('collapsed'));
document.getElementById('btn-ref-close').addEventListener('click', () => document.getElementById('ref-card').classList.add('hidden'));

document.getElementById('input-vrm').addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try { const info = await character.loadCustomModelFromFile(file); showToast(`Loaded ${info.type}: ${info.name}`); }
  catch { showToast('Could not parse VRM/GLB file'); }
  e.target.value = '';
});

document.getElementById('input-ref-image').addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  showToast('Analyzing portrait…');
  try {
    const res = await imageTo3D.importPortrait(file);
    document.getElementById('ref-card-img').src = res.imgUrl;
    const sw = document.getElementById('ref-card-swatches');
    sw.innerHTML = '';
    Object.values(res.swatches).forEach((hex) => {
      const dot = document.createElement('span');
      dot.className = 'ref-swatch'; dot.style.background = hex; sw.appendChild(dot);
    });
    document.getElementById('ref-card').classList.remove('hidden', 'collapsed');
    showToast(res.fittedLandmarks ? 'Face morphs & colors fitted!' : 'Colors sampled to avatar');
    renderTab('face');
  } catch { showToast('Image import failed'); }
  e.target.value = '';
});

document.getElementById('input-bg-image').addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try { await photoshoot.importBackgroundImage(file); showToast('Background photo applied'); }
  catch { showToast('Background import failed'); }
  e.target.value = '';
});

document.getElementById('input-mocap-video').addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  showToast('Stage 1: Tracking motion…');
  try {
    const count = await mocap.trackVideoFile(file, (i, total) => {
      if (i % 15 === 0 || i === total) showToast(`Tracking ${i}/${total} frames`);
    });
    showToast(`Tracked ${count} keyframes. Ready for MP4!`);
  } catch { showToast('Tracking error — check network/model'); }
  e.target.value = '';
});

function addSectionLabel(text) {
  const el = document.createElement('div');
  el.className = 'section-label'; el.textContent = text;
  sheetContent.appendChild(el);
}

function renderTab(tab) {
  document.querySelectorAll('.dock-btn').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
  sheetContent.innerHTML = ''; sheetHeaderActions.innerHTML = ''; sheetSubtabs.innerHTML = ''; sheetSubtabs.classList.add('hidden');

  if (tab === 'face') {
    sheetTitle.textContent = 'Face Sculpt (16)';
    studioScene.focusPreset('face');
    const resetBtn = document.createElement('button');
    resetBtn.type = 'button'; resetBtn.className = 'subtab-btn'; resetBtn.textContent = 'Reset';
    resetBtn.addEventListener('click', () => { FACE_MORPH_DEFS.forEach((d) => character.setFaceMorph(d.key, d.default)); renderTab('face'); });
    sheetHeaderActions.appendChild(resetBtn);
    FACE_MORPH_DEFS.forEach((def) => sheetContent.appendChild(createStepperRow({ label: def.label, value: character.faceMorphs[def.key], defaultValue: def.default, onChange: (v) => character.setFaceMorph(def.key, v) })));
  } else if (tab === 'hair') {
    sheetTitle.textContent = 'Hair Studio';
    studioScene.focusPreset('face');
    addSectionLabel('Hair Style');
    const grid = document.createElement('div'); grid.className = 'chip-grid';
    HAIR_STYLES.forEach((s) => {
      const btn = document.createElement('button'); btn.type = 'button';
      btn.className = `action-chip ${character.hairStyle === s.id ? 'active' : ''}`; btn.textContent = s.label;
      btn.addEventListener('click', () => { character.setHairStyle(s.id); renderTab('hair'); });
      grid.appendChild(btn);
    });
    sheetContent.appendChild(grid);
    addSectionLabel('Anisotropic Dye & Ombré');
    sheetContent.appendChild(createColorRow('Primary Color', materials.skinState.hairPrimary, (hex) => materials.updateSkin({ hairPrimary: hex })));
    sheetContent.appendChild(createColorRow('Tip Ombré Gradient', materials.skinState.hairOmbre, (hex) => materials.updateSkin({ hairOmbre: hex })));
  } else if (tab === 'body') {
    sheetTitle.textContent = 'Body & Anatomy Sculpt';
    studioScene.resetCamera();
    BODY_MORPH_DEFS.forEach((def) => sheetContent.appendChild(createStepperRow({ label: def.label, value: character.bodyMorphs[def.key], defaultValue: def.default, onChange: (v) => character.setBodyMorph(def.key, v) })));
    addSectionLabel('Anatomical Surface Detail');
    sheetContent.appendChild(createSegmented([{ label: 'Off', value: 'off' }, { label: 'Natural', value: 'natural' }, { label: 'Detailed', value: 'detailed' }], character.anatomicalDetail, (val) => character.setAnatomicalDetail(val)));
  } else if (tab === 'skin') {
    sheetTitle.textContent = 'Skin, Eyes & Makeup';
    studioScene.focusPreset('face');
    sheetContent.appendChild(createColorRow('Skin Tone', materials.skinState.tone, (hex) => materials.updateSkin({ tone: hex })));
    sheetContent.appendChild(createColorRow('Iris Color', materials.skinState.irisColor, (hex) => materials.updateSkin({ irisColor: hex })));
    sheetContent.appendChild(createStepperRow({ label: 'Subsurface Glow', value: materials.skinState.subsurfaceGlow, defaultValue: 0.48, onChange: (v) => materials.updateSkin({ subsurfaceGlow: v }) }));
    sheetContent.appendChild(createStepperRow({ label: 'Skin Oil / Gloss', value: materials.skinState.oilGloss, defaultValue: 0.28, onChange: (v) => materials.updateSkin({ oilGloss: v }) }));
    sheetContent.appendChild(createStepperRow({ label: 'Cheek Blush', value: materials.skinState.cheekBlush, defaultValue: 0.35, onChange: (v) => materials.updateSkin({ cheekBlush: v }) }));
    sheetContent.appendChild(createStepperRow({ label: 'Lip Gloss', value: materials.skinState.lipGloss, defaultValue: 0.65, onChange: (v) => materials.updateSkin({ lipGloss: v }) }));
    sheetContent.appendChild(createStepperRow({ label: 'Eyeliner / Lash', value: materials.skinState.eyeliner, defaultValue: 0.55, onChange: (v) => materials.updateSkin({ eyeliner: v }) }));
  } else if (tab === 'wardrobe') {
    sheetTitle.textContent = 'Closet & 3-Zone Dye';
    studioScene.resetCamera();
    const stripBtn = document.createElement('button'); stripBtn.type = 'button'; stripBtn.className = 'subtab-btn'; stripBtn.textContent = 'Base Only';
    stripBtn.addEventListener('click', () => { wardrobe.stripAll(); renderTab('wardrobe'); });
    sheetHeaderActions.appendChild(stripBtn);
    sheetSubtabs.classList.remove('hidden');
    ['Tops', 'Bottoms', 'Dresses', 'Swimwear', 'Footwear', 'Accessories'].forEach((cat) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = `subtab-btn ${wardrobeCategory === cat ? 'active' : ''}`; b.textContent = cat;
      b.addEventListener('click', () => { wardrobeCategory = cat; renderTab('wardrobe'); });
      sheetSubtabs.appendChild(b);
    });
    const grid = document.createElement('div'); grid.className = 'chip-grid';
    WARDROBE_CATALOG.filter((i) => i.category === wardrobeCategory).forEach((item) => {
      const btn = document.createElement('button'); btn.type = 'button';
      btn.className = `action-chip ${wardrobe.equipped.has(item.id) ? 'active' : ''}`; btn.textContent = item.label;
      btn.addEventListener('click', () => { wardrobe.toggleItem(item.id); renderTab('wardrobe'); });
      grid.appendChild(btn);
    });
    sheetContent.appendChild(grid);
    const activeStyle = wardrobe.styles[wardrobe.activeItemId];
    if (activeStyle) {
      const activeMeta = WARDROBE_CATALOG.find((x) => x.id === wardrobe.activeItemId);
      addSectionLabel(`3-Zone Dye: ${activeMeta?.label || ''}`);
      sheetContent.appendChild(createColorRow('Zone 1 (Base Fabric)', activeStyle.zone1, (hex) => wardrobe.updateActiveStyle({ zone1: hex })));
      sheetContent.appendChild(createColorRow('Zone 2 (Lace / Trim)', activeStyle.zone2, (hex) => wardrobe.updateActiveStyle({ zone2: hex })));
      sheetContent.appendChild(createColorRow('Zone 3 (Hardware / Accent)', activeStyle.zone3, (hex) => wardrobe.updateActiveStyle({ zone3: hex })));
      addSectionLabel('PBR Fabric Finish');
      const fGrid = document.createElement('div'); fGrid.className = 'chip-grid cols-3';
      Object.entries(FABRIC_FINISHES).forEach(([k, f]) => {
        const btn = document.createElement('button'); btn.type = 'button';
        btn.className = `action-chip ${activeStyle.finish === k ? 'active' : ''}`; btn.textContent = f.label;
        btn.addEventListener('click', () => { wardrobe.updateActiveStyle({ finish: k }); renderTab('wardrobe'); });
        fGrid.appendChild(btn);
      });
      sheetContent.appendChild(fGrid);
      sheetContent.appendChild(createStepperRow({ label: 'Opacity / Sheer', value: activeStyle.opacity, defaultValue: 1.0, min: 0.2, max: 1.0, onChange: (v) => wardrobe.updateActiveStyle({ opacity: v }) }));
    }
  } else if (tab === 'poses') {
    sheetTitle.textContent = 'Poses, Motion & Physics';
    studioScene.resetCamera();
    sheetContent.appendChild(createStepperRow({ label: 'Jiggle & Cloth Physics', value: physicsAnim.physicsIntensity, defaultValue: 0.65, onChange: (v) => physicsAnim.setPhysicsIntensity(v) }));
    addSectionLabel('Looping Animations');
    const aGrid = document.createElement('div'); aGrid.className = 'chip-grid';
    ANIMATIONS.forEach((a) => {
      const btn = document.createElement('button'); btn.type = 'button';
      btn.className = `action-chip ${physicsAnim.animId === a.id ? 'active' : ''}`; btn.textContent = a.label;
      btn.addEventListener('click', () => { physicsAnim.setAnimation(a.id); renderTab('poses'); });
      aGrid.appendChild(btn);
    });
    sheetContent.appendChild(aGrid);
    addSectionLabel('Natural Contrapposto Poses (12)');
    const pGrid = document.createElement('div'); pGrid.className = 'chip-grid';
    POSES.forEach((p) => {
      const btn = document.createElement('button'); btn.type = 'button';
      btn.className = `action-chip ${physicsAnim.poseId === p.id ? 'active' : ''}`; btn.textContent = p.label;
      btn.addEventListener('click', () => { physicsAnim.setPose(p.id); renderTab('poses'); });
      pGrid.appendChild(btn);
    });
    sheetContent.appendChild(pGrid);
  } else if (tab === 'studio') {
    sheetTitle.textContent = 'Studio, AI & Capture';
    addSectionLabel('Lighting Moods');
    const mGrid = document.createElement('div'); mGrid.className = 'chip-grid';
    Object.entries(LIGHTING_MOODS).forEach(([key, mood]) => {
      const btn = document.createElement('button'); btn.type = 'button';
      btn.className = `action-chip ${studioScene.currentMoodKey === key ? 'active' : ''}`; btn.textContent = mood.label;
      btn.addEventListener('click', () => { studioScene.applyLightingMood(key); renderTab('studio'); });
      mGrid.appendChild(btn);
    });
    sheetContent.appendChild(mGrid);
    addSectionLabel('Shadow Map Quality');
    sheetContent.appendChild(createSegmented([{ label: '2048px Balanced', value: 2048 }, { label: '4096px Ultra', value: 4096 }], studioScene.shadowResolution, (v) => studioScene.setShadowQuality(v)));
    addSectionLabel('Framing Guide');
    sheetContent.appendChild(createSegmented([{ label: 'Off', value: 'none' }, { label: '9:16', value: '9:16' }, { label: '4:5', value: '4:5' }, { label: '1:1', value: '1:1' }], photoshoot.aspect, (v) => photoshoot.setAspectGuide(v)));
    addSectionLabel('Lens Focal Length');
    sheetContent.appendChild(createSegmented([{ label: '35mm', value: 35 }, { label: '50mm', value: 50 }, { label: '85mm', value: 85 }], studioScene.focalLengthMm, (v) => photoshoot.setFocalLength(v)));
    addSectionLabel('Imports & Motion Capture');
    const actGrid = document.createElement('div'); actGrid.className = 'chip-grid';
    const makeBtn = (label, onClick) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'action-chip'; b.textContent = label; b.addEventListener('click', onClick); return b; };
    actGrid.appendChild(makeBtn('Import .VRM / .GLB', () => document.getElementById('input-vrm').click()));
    actGrid.appendChild(makeBtn('Use Default Base', () => { character.useDefaultCharacter(); showToast('Restored default rig'); }));
    actGrid.appendChild(makeBtn('Image-to-3D Fit', () => document.getElementById('input-ref-image').click()));
    actGrid.appendChild(makeBtn('Import Backdrop', () => document.getElementById('input-bg-image').click()));
    actGrid.appendChild(makeBtn('Clear Backdrop', () => { photoshoot.clearBackgroundImage(); showToast('Restored studio gradient'); }));
    actGrid.appendChild(makeBtn('Capture 4K PNG', async () => showToast(await photoshoot.capture4KPNG())));
    actGrid.appendChild(makeBtn('Mocap Track Video', () => document.getElementById('input-mocap-video').click()));
    actGrid.appendChild(makeBtn('Export 1080×1920 MP4', async () => {
      showToast('Stage 2: Rendering MP4…');
      try { await mocap.renderOfflineMP4({ fps: 30, durationSec: 4 }); showToast('MP4 exported!'); }
      catch (err) { showToast(err.message || 'MP4 export failed'); }
    }));
    sheetContent.appendChild(actGrid);
  }
}

document.querySelectorAll('.dock-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    if (sheetEl.dataset.state === 'collapsed') { sheetEl.dataset.state = 'default'; syncCameraOffset('default'); }
    renderTab(btn.dataset.tab);
  });
});

renderTab('face');
let lastTime = performance.now();
function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - lastTime) * 0.001);
  lastTime = now;
  physicsAnim.update(dt);
  if (character.customVRM) character.customVRM.update(dt);
  studioScene.update(dt);
  studioScene.render();
}
requestAnimationFrame(animate);