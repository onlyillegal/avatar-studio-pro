import { StudioScene, LIGHTING_MOODS } from './engine/scene.js';
import { MaterialLibrary } from './engine/materials.js';
import { CharacterRig, BUNDLED_CHARACTERS, FACE_SCULPT_DEFS, BODY_SCULPT_DEFS } from './engine/character.js';
import { WardrobeSystem, FABRIC_FINISHES } from './engine/wardrobe.js';
import { PhysicsAnimEngine, POSES, ANIMATIONS } from './engine/physics-anim.js';
import { createStepperRow, createColorRow, createSegmented, createSheetDragger } from './ui/controls.js';
import { ImageTo3DStudio } from './studio/image-to-3d.js';
import { PhotoshootStudio } from './studio/photoshoot.js';
import { VideoMocapStudio } from './studio/video-mocap.js';

const canvas = document.getElementById('studio-canvas');
const studioScene = new StudioScene(canvas);
const materials = new MaterialLibrary();
const character = new CharacterRig(materials);
studioScene.scene.add(character.root);

const wardrobe = new WardrobeSystem(character);
const physicsAnim = new PhysicsAnimEngine(character, studioScene);
const imageTo3D = new ImageTo3DStudio(character, materials);
const photoshoot = new PhotoshootStudio(studioScene);
const videoMocap = new VideoMocapStudio(studioScene, character, physicsAnim);

const sheetEl = document.getElementById('editor-sheet');
const sheetHandle = document.getElementById('sheet-handle');
const sheetTitle = document.getElementById('sheet-title');
const sheetHeaderActions = document.getElementById('sheet-header-actions');
const sheetSubtabs = document.getElementById('sheet-subtabs');
const sheetContent = document.getElementById('sheet-content');
const toastEl = document.getElementById('toast');

let toastTimer = null;
function showToast(msg) {
  toastEl.textContent = msg; toastEl.classList.remove('hidden');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => toastEl.classList.add('hidden'), 2800);
}

function syncCameraOffset(state) {
  studioScene.setDrawerFraction(state === 'expanded' ? 0.65 : state === 'collapsed' ? 0.08 : 0.38);
}
createSheetDragger(sheetEl, sheetHandle, syncCameraOffset);
syncCameraOffset('default');

document.getElementById('btn-hide-ui').addEventListener('click', () => {
  document.body.classList.add('ui-hidden'); document.getElementById('btn-show-ui').classList.remove('hidden'); studioScene.setDrawerFraction(0);
});
document.getElementById('btn-show-ui').addEventListener('click', () => {
  document.body.classList.remove('ui-hidden'); document.getElementById('btn-show-ui').classList.add('hidden'); syncCameraOffset(sheetEl.dataset.state || 'default');
});

let compareSnap = null;
const compareBtn = document.getElementById('btn-compare');
compareBtn.addEventListener('pointerdown', (e) => {
  e.preventDefault(); compareSnap = character.getSnapshot(); character.resetFace(); character.resetBody(); showToast('Comparing default VRM base');
});
const endCompare = () => { if (!compareSnap) return; character.restoreSnapshot(compareSnap); compareSnap = null; };
compareBtn.addEventListener('pointerup', endCompare); compareBtn.addEventListener('pointerleave', endCompare); compareBtn.addEventListener('pointercancel', endCompare);

document.getElementById('btn-quick-capture').addEventListener('click', async () => {
  try { showToast(await photoshoot.capture4KPNG()); } catch { showToast('Capture failed'); }
});
document.getElementById('btn-ref-collapse').addEventListener('click', () => document.getElementById('ref-card').classList.toggle('collapsed'));
document.getElementById('btn-ref-close').addEventListener('click', () => document.getElementById('ref-card').classList.add('hidden'));

document.getElementById('input-vrm').addEventListener('change', async (e) => {
  const file = e.target.files?.[0]; if (!file) return;
  showToast(`Importing ${file.name}…`);
  try {
    if (file.name.toLowerCase().endsWith('.zip')) {
      const res = await character.importExternalPackFile(file);
      showToast(`Extracted ${res.count} asset(s) to AvatarStudioPacks/`);
      if (res.first && /\.vrm$/i.test(res.first.name)) {
        const url = URL.createObjectURL(res.first.blob); await character.loadVRMFromURL(url, res.first.name); URL.revokeObjectURL(url);
      }
    } else {
      await character.importExternalPackFile(file); await character.loadVRMFromFile(file); showToast(`Loaded ${file.name}`);
    }
    renderTab('studio');
  } catch (err) { showToast(err.message || 'Import failed'); }
  e.target.value = '';
});

document.getElementById('input-glb-outfit').addEventListener('change', async (e) => {
  const file = e.target.files?.[0]; if (!file) return;
  try { showToast(`Attached ${await wardrobe.attachExternalGLB(file, 'hips')}`); renderTab('closet'); }
  catch { showToast('Could not attach GLB outfit'); }
  e.target.value = '';
});

document.getElementById('input-ref-image').addEventListener('change', async (e) => {
  const file = e.target.files?.[0]; if (!file) return;
  showToast('Analyzing portrait offline…');
  try {
    const res = await imageTo3D.importPortrait(file);
    document.getElementById('ref-card-img').src = res.imgUrl;
    const sw = document.getElementById('ref-card-swatches'); sw.innerHTML = '';
    Object.values(res.swatches).forEach((hex) => { const dot = document.createElement('span'); dot.className = 'ref-swatch'; dot.style.background = hex; sw.appendChild(dot); });
    document.getElementById('ref-card').classList.remove('hidden', 'collapsed');
    showToast(res.fitted ? 'Face proportions & colors fitted!' : 'Colors applied');
  } catch { showToast('Portrait analysis failed'); }
  e.target.value = '';
});

document.getElementById('input-bg-image').addEventListener('change', async (e) => {
  const file = e.target.files?.[0]; if (!file) return;
  try { await photoshoot.importBackgroundImage(file); showToast('Custom backdrop applied'); }
  catch { showToast('Backdrop import failed'); }
  e.target.value = '';
});

document.getElementById('input-mocap-video').addEventListener('change', async (e) => {
  const file = e.target.files?.[0]; if (!file) return;
  showToast('Tracking video with Holistic AI…');
  try {
    const clip = await videoMocap.trackUploadedVideo(file, (i, total) => { if (i % 10 === 0 || i === total) showToast(`Tracking ${i}/${total} frames`); });
    showToast(`Situation "${clip.name}" ready!`); renderTab('poses');
  } catch (err) { showToast(err.message || 'Video tracking failed'); }
  e.target.value = '';
});

function addSectionLabel(text) { const el = document.createElement('div'); el.className = 'section-label'; el.textContent = text; sheetContent.appendChild(el); }
function makeActionBtn(label, onClick, active = false) {
  const btn = document.createElement('button'); btn.type = 'button'; btn.className = `action-chip ${active ? 'active' : ''}`; btn.textContent = label;
  btn.addEventListener('click', onClick); return btn;
}

function renderTab(tab) {
  document.querySelectorAll('.dock-btn').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
  sheetContent.innerHTML = ''; sheetHeaderActions.innerHTML = ''; sheetSubtabs.innerHTML = ''; sheetSubtabs.classList.add('hidden');

  if (tab === 'face') {
    sheetTitle.textContent = 'Face Sculpt & Expressions'; studioScene.focusPreset('face');
    const reset = document.createElement('button'); reset.type = 'button'; reset.className = 'subtab-btn'; reset.textContent = 'Reset';
    reset.addEventListener('click', () => { character.resetFace(); renderTab('face'); }); sheetHeaderActions.appendChild(reset);
    FACE_SCULPT_DEFS.forEach((d) => sheetContent.appendChild(createStepperRow({ label: d.label, value: character.faceState[d.key], defaultValue: d.default, onChange: (v) => character.setFaceControl(d.key, v) })));
  } else if (tab === 'hair') {
    sheetTitle.textContent = 'Anisotropic Hair Studio'; studioScene.focusPreset('face');
    addSectionLabel('Color & Ombré Gradient');
    sheetContent.appendChild(createColorRow('Root Hair Color', materials.state.hairRoot, (hex) => materials.update({ hairRoot: hex })));
    sheetContent.appendChild(createColorRow('Tip Ombré Color', materials.state.hairOmbre, (hex) => materials.update({ hairOmbre: hex })));
    addSectionLabel('Hair Bounce Physics');
    sheetContent.appendChild(createStepperRow({ label: 'Hair Bounce', value: physicsAnim.hairBounce, defaultValue: 0.68, onChange: (v) => { physicsAnim.hairBounce = v; } }));
  } else if (tab === 'body') {
    sheetTitle.textContent = 'Body & Realistic Anatomy'; studioScene.resetCamera();
    BODY_SCULPT_DEFS.forEach((d) => sheetContent.appendChild(createStepperRow({ label: d.label, value: character.bodyState[d.key], defaultValue: d.default, onChange: (v) => character.setBodyControl(d.key, v) })));
  } else if (tab === 'skin') {
    sheetTitle.textContent = 'SSS Skin, Eyes & Makeup'; studioScene.focusPreset('face');
    sheetContent.appendChild(createColorRow('Skin Tone Tint', materials.state.skinTone, (hex) => materials.update({ skinTone: hex })));
    sheetContent.appendChild(createColorRow('Iris Tint', materials.state.irisTint, (hex) => materials.update({ irisTint: hex })));
    sheetContent.appendChild(createStepperRow({ label: 'Subsurface Glow', value: materials.state.subsurfaceGlow, defaultValue: 0.52, onChange: (v) => materials.update({ subsurfaceGlow: v }) }));
    sheetContent.appendChild(createStepperRow({ label: 'Skin Dew / Oil Gloss', value: materials.state.skinDew, defaultValue: 0.24, onChange: (v) => materials.update({ skinDew: v }) }));
    sheetContent.appendChild(createStepperRow({ label: 'Cheek Blush', value: materials.state.cheekBlush, defaultValue: 0.30, onChange: (v) => materials.update({ cheekBlush: v }) }));
    sheetContent.appendChild(createStepperRow({ label: 'Lip Gloss', value: materials.state.lipGloss, defaultValue: 0.65, onChange: (v) => materials.update({ lipGloss: v }) }));
    sheetContent.appendChild(createStepperRow({ label: 'Eye Makeup / Lash', value: materials.state.eyeMakeup, defaultValue: 0.45, onChange: (v) => materials.update({ eyeMakeup: v }) }));
  } else if (tab === 'closet') {
    sheetTitle.textContent = 'Closet, Layers & 3-Zone Dye'; studioScene.resetCamera();
    const strip = document.createElement('button'); strip.type = 'button'; strip.className = 'subtab-btn'; strip.textContent = 'Base Body';
    strip.addEventListener('click', () => { wardrobe.stripToBaseBody(); renderTab('closet'); }); sheetHeaderActions.appendChild(strip);
    addSectionLabel('VRM Outfit Layers');
    const layers = wardrobe.getDetectedLayers(); const lGrid = document.createElement('div'); lGrid.className = 'chip-grid cols-3';
    Object.keys(layers).forEach((n) => lGrid.appendChild(makeActionBtn(`${n} (${layers[n]})`, () => { wardrobe.toggleLayer(n); renderTab('closet'); }, wardrobe.layerVisibility[n])));
    sheetContent.appendChild(lGrid);
    const ioGrid = document.createElement('div'); ioGrid.className = 'chip-grid';
    ioGrid.appendChild(makeActionBtn('Restore All Layers', () => { wardrobe.restoreAllLayers(); renderTab('closet'); }));
    ioGrid.appendChild(makeActionBtn('Attach .GLB Outfit', () => document.getElementById('input-glb-outfit').click()));
    sheetContent.appendChild(ioGrid);
    addSectionLabel('3-Zone Dyeing');
    sheetContent.appendChild(createColorRow('Zone 1 (Primary Fabric)', wardrobe.dye.zone1, (hex) => wardrobe.updateDye({ zone1: hex })));
    sheetContent.appendChild(createColorRow('Zone 2 (Lace / Trim)', wardrobe.dye.zone2, (hex) => wardrobe.updateDye({ zone2: hex })));
    sheetContent.appendChild(createColorRow('Zone 3 (Hardware / Accent)', wardrobe.dye.zone3, (hex) => wardrobe.updateDye({ zone3: hex })));
    addSectionLabel('PBR Fabric Shader');
    const fGrid = document.createElement('div'); fGrid.className = 'chip-grid cols-3';
    Object.entries(FABRIC_FINISHES).forEach(([k, f]) => fGrid.appendChild(makeActionBtn(f.label, () => { wardrobe.updateDye({ finish: k }); renderTab('closet'); }, wardrobe.dye.finish === k)));
    sheetContent.appendChild(fGrid);
    sheetContent.appendChild(createStepperRow({ label: 'Sheer / Opacity', value: wardrobe.dye.opacity, defaultValue: 1.0, min: 0.2, max: 1.0, onChange: (v) => wardrobe.updateDye({ opacity: v }) }));
  } else if (tab === 'poses') {
    sheetTitle.textContent = 'Physics, Poses & Video Track'; studioScene.resetCamera();
    addSectionLabel('Live Physics Sliders');
    sheetContent.appendChild(createStepperRow({ label: 'Cloth Physics', value: physicsAnim.clothPhysics, defaultValue: 0.72, onChange: (v) => { physicsAnim.clothPhysics = v; } }));
    sheetContent.appendChild(createStepperRow({ label: 'Hair Bounce', value: physicsAnim.hairBounce, defaultValue: 0.68, onChange: (v) => { physicsAnim.hairBounce = v; } }));
    sheetContent.appendChild(createStepperRow({ label: 'Soft-Body Jiggle', value: physicsAnim.softBodyJiggle, defaultValue: 0.55, onChange: (v) => { physicsAnim.softBodyJiggle = v; } }));
    sheetContent.appendChild(createStepperRow({ label: 'Studio Wind Breeze', value: physicsAnim.windBreeze, defaultValue: 0.18, onChange: (v) => { physicsAnim.windBreeze = v; } }));
    addSectionLabel('Video-to-Avatar Holistic Tracking');
    const vGrid = document.createElement('div'); vGrid.className = 'chip-grid';
    vGrid.appendChild(makeActionBtn('Track Video (.mp4/.mov)', () => document.getElementById('input-mocap-video').click()));
    vGrid.appendChild(makeActionBtn('Render 1080×1920 MP4', async () => { showToast('Stage 2: Encoding MP4…'); try { showToast(await videoMocap.renderSituationToMP4(null, { fps: 30 })); } catch (err) { showToast(err.message || 'MP4 export failed'); } }));
    sheetContent.appendChild(vGrid);
    if (videoMocap.clips.length) {
      addSectionLabel('Tracked Situation Clips');
      const cGrid = document.createElement('div'); cGrid.className = 'chip-grid';
      videoMocap.clips.forEach((clip) => cGrid.appendChild(makeActionBtn(clip.name, () => { physicsAnim.playSituationClip(clip); renderTab('poses'); }, physicsAnim.activeSituationClip?.id === clip.id)));
      sheetContent.appendChild(cGrid);
    }
    addSectionLabel('Looping Animations');
    const aGrid = document.createElement('div'); aGrid.className = 'chip-grid';
    ANIMATIONS.forEach((a) => aGrid.appendChild(makeActionBtn(a.label, () => { physicsAnim.setAnimation(a.id); renderTab('poses'); }, !physicsAnim.activeSituationClip && physicsAnim.animId === a.id)));
    sheetContent.appendChild(aGrid);
    addSectionLabel('Contrapposto Poses (12)');
    const pGrid = document.createElement('div'); pGrid.className = 'chip-grid';
    POSES.forEach((p) => pGrid.appendChild(makeActionBtn(p.label, () => { physicsAnim.setPose(p.id); renderTab('poses'); }, !physicsAnim.activeSituationClip && physicsAnim.poseId === p.id)));
    sheetContent.appendChild(pGrid);
  } else if (tab === 'studio') {
    sheetTitle.textContent = 'Characters, HDRI & Capture';
    addSectionLabel('Bundled High-Poly VRM Characters');
    const chGrid = document.createElement('div'); chGrid.className = 'chip-grid';
    BUNDLED_CHARACTERS.forEach((ch) => chGrid.appendChild(makeActionBtn(ch.label, async () => {
      showToast(`Loading ${ch.label}…`);
      try { await character.loadVRMFromURL(ch.path, ch.id); showToast(`Loaded ${ch.label}`); renderTab('studio'); }
      catch { showToast(`Could not load ${ch.id}`); }
    }, character.activeModelId === ch.id)));
    chGrid.appendChild(makeActionBtn('Import .VRM / .ZIP Pack', () => document.getElementById('input-vrm').click()));
    sheetContent.appendChild(chGrid);
    addSectionLabel('HDRI Studio Lighting');
    const mGrid = document.createElement('div'); mGrid.className = 'chip-grid';
    Object.entries(LIGHTING_MOODS).forEach(([k, m]) => mGrid.appendChild(makeActionBtn(m.label, () => { studioScene.applyLightingMood(k); renderTab('studio'); }, studioScene.currentMoodKey === k)));
    sheetContent.appendChild(mGrid);
    addSectionLabel('Shadow Map Quality');
    sheetContent.appendChild(createSegmented([{ label: '2048px Balanced', value: 2048 }, { label: '4096px Ultra', value: 4096 }], studioScene.shadowResolution, (v) => studioScene.setShadowQuality(v)));
    addSectionLabel('Framing Guide');
    sheetContent.appendChild(createSegmented([{ label: 'Off', value: 'none' }, { label: '9:16', value: '9:16' }, { label: '4:5', value: '4:5' }, { label: '1:1', value: '1:1' }], photoshoot.aspect, (v) => photoshoot.setAspectGuide(v)));
    addSectionLabel('Lens Focal Length');
    sheetContent.appendChild(createSegmented([{ label: '35mm', value: 35 }, { label: '50mm', value: 50 }, { label: '85mm', value: 85 }], studioScene.focalLengthMm, (v) => photoshoot.setFocalLength(v)));
    addSectionLabel('Portrait Fit & Backdrop');
    const actGrid = document.createElement('div'); actGrid.className = 'chip-grid';
    actGrid.appendChild(makeActionBtn('Image-to-3D Fit', () => document.getElementById('input-ref-image').click()));
    actGrid.appendChild(makeActionBtn('Import Backdrop', () => document.getElementById('input-bg-image').click()));
    actGrid.appendChild(makeActionBtn('Clear Backdrop', () => { photoshoot.clearBackgroundImage(); showToast('Restored HDRI backdrop'); }));
    actGrid.appendChild(makeActionBtn('Capture 4K PNG', async () => showToast(await photoshoot.capture4KPNG())));
    sheetContent.appendChild(actGrid);
  }
}

document.querySelectorAll('.dock-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    if (sheetEl.dataset.state === 'collapsed') { sheetEl.dataset.state = 'default'; syncCameraOffset('default'); }
    renderTab(btn.dataset.tab);
  });
});

(async () => {
  showToast('Loading AvatarSample_A.vrm…');
  try { await character.loadVRMFromURL(BUNDLED_CHARACTERS[0].path, BUNDLED_CHARACTERS[0].id); showToast('Avatar Studio Pro ready!'); }
  catch { showToast('Tap Studio to import a .VRM model'); }
})();

renderTab('face');
let lastTime = performance.now();
function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - lastTime) * 0.001); lastTime = now;
  physicsAnim.update(dt); studioScene.update(dt); studioScene.render();
}
requestAnimationFrame(animate);