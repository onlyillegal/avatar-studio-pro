import { StudioScene, LIGHTING_MOODS } from './engine/scene.js';
import {
  MaterialLibrary,
  SKIN_TONE_SWATCHES,
  HAIR_COLOR_SWATCHES,
  IRIS_COLOR_SWATCHES,
  SHADING_TONE_SWATCHES
} from './engine/materials.js';
import {
  CharacterRig,
  BUNDLED_CHARACTERS,
  HAIR_STYLES,
  FACE_SCULPT_DEFS,
  EXPRESSION_DEFS,
  BODY_SCULPT_DEFS
} from './engine/character.js';
import {
  WardrobeSystem,
  FABRIC_FINISHES,
  WARDROBE_CATEGORIES
} from './engine/wardrobe.js';
import { PhysicsAnimEngine, POSES, ANIMATIONS, CUSTOM_POSE_BONES } from './engine/physics-anim.js';
import {
  createStepperRow,
  createColorRow,
  createSwatchRow,
  createCharacterCardGrid,
  createSegmented,
  createSheetDragger
} from './ui/controls.js';
import { ImageTo3DStudio } from './studio/image-to-3d.js';
import { PhotoshootStudio } from './studio/photoshoot.js';
import { VideoMocapStudio } from './studio/video-mocap.js';

const canvas = document.getElementById('studio-canvas');
const studioScene = new StudioScene(canvas);
const materials = new MaterialLibrary();
const character = new CharacterRig(materials);
studioScene.scene.add(character.root);

const wardrobe = new WardrobeSystem(character);
const physicsAnim = new PhysicsAnimEngine(character, studioScene, wardrobe);
physicsAnim.setWardrobe(wardrobe);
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

let activeTab = 'face';
let activeClosetCat = 'tops';
let scrubStepperRef = null;
let toastTimer = null;

function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.add('hidden'), 2800);
}

function syncCameraOffset(state) {
  studioScene.setDrawerFraction(state === 'expanded' ? 0.65 : state === 'collapsed' ? 0.08 : 0.38);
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

let compareSnap = null;
const compareBtn = document.getElementById('btn-compare');
compareBtn.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  compareSnap = character.getSnapshot();
  character.resetFace();
  character.resetBody();
  showToast('Comparing neutral base rig');
});
const endCompare = () => {
  if (!compareSnap) return;
  character.restoreSnapshot(compareSnap);
  compareSnap = null;
  renderTab(activeTab);
};
compareBtn.addEventListener('pointerup', endCompare);
compareBtn.addEventListener('pointerleave', endCompare);
compareBtn.addEventListener('pointercancel', endCompare);

document.getElementById('btn-quick-capture').addEventListener('click', async () => {
  try { showToast(await photoshoot.capture4KPNG()); } catch (err) { showToast(err?.message || 'Capture failed'); }
});
document.getElementById('btn-ref-collapse').addEventListener('click', () => document.getElementById('ref-card').classList.toggle('collapsed'));
document.getElementById('btn-ref-close').addEventListener('click', () => document.getElementById('ref-card').classList.add('hidden'));

async function loadCharacterAndSync(url, id, label) {
  showToast(`Loading ${label}…`);
  await character.loadCharacterFromURL(url, id);
  physicsAnim.settlePhysics();
  studioScene.render();
  character.captureThumbnail(studioScene.renderer, id);
  showToast(`Loaded ${label}`);
}

document.getElementById('input-vrm').addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  showToast(`Importing ${file.name}…`);
  try {
    if (file.name.toLowerCase().endsWith('.zip')) {
      const res = await character.importExternalPackFile(file);
      showToast(`Extracted ${res.count} asset(s) to AvatarStudioPacks/`);
      if (res.first && /\.(vrm|glb)$/i.test(res.first.name)) {
        const url = URL.createObjectURL(res.first.blob);
        try { await loadCharacterAndSync(url, res.first.name, res.first.name); } finally { URL.revokeObjectURL(url); }
      }
    } else {
      await character.importExternalPackFile(file);
      await character.loadVRMFromFile(file);
      physicsAnim.settlePhysics();
      studioScene.render();
      character.captureThumbnail(studioScene.renderer, file.name);
      showToast(`Loaded ${file.name}`);
    }
    renderTab('studio');
  } catch (err) { showToast(err?.message || 'Import failed'); }
  e.target.value = '';
});

document.getElementById('input-glb-outfit').addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try { showToast(`Attached ${await wardrobe.attachExternalGLB(file, 'hips')}`); renderTab('wardrobe'); }
  catch { showToast('Could not attach GLB outfit'); }
  e.target.value = '';
});

document.getElementById('input-ref-image').addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  showToast('Analyzing portrait offline…');
  try {
    const res = await imageTo3D.importPortrait(file);
    document.getElementById('ref-card-img').src = res.imgUrl;
    const sw = document.getElementById('ref-card-swatches');
    sw.innerHTML = '';
    Object.values(res.swatches).forEach((hex) => {
      const dot = document.createElement('span');
      dot.className = 'ref-swatch';
      dot.style.background = hex;
      sw.appendChild(dot);
    });
    document.getElementById('ref-card').classList.remove('hidden', 'collapsed');
    showToast(res.fitted ? 'Face proportions & colors fitted!' : 'Colors applied from portrait');
  } catch { showToast('Portrait analysis failed'); }
  e.target.value = '';
});

document.getElementById('input-bg-image').addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try { await photoshoot.importBackgroundImage(file); showToast('Custom backdrop applied'); }
  catch { showToast('Backdrop import failed'); }
  e.target.value = '';
});

document.getElementById('input-mocap-video').addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  showToast('Tracking 543 Holistic landmarks…');
  try {
    const clip = await videoMocap.trackUploadedVideo(file, (i, total) => {
      if (i % 10 === 0 || i === total) showToast(`Tracking ${i}/${total} frames`);
    });
    showToast(`Tracked "${clip.name}" ready!`);
    renderTab('poses');
  } catch (err) { showToast(err?.message || 'Video tracking failed'); }
  e.target.value = '';
});

function addSectionLabel(text) {
  const el = document.createElement('div');
  el.className = 'section-label';
  el.textContent = text;
  sheetContent.appendChild(el);
}

function makeActionBtn(label, onClick, active = false) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = `action-chip ${active ? 'active' : ''}`;
  btn.textContent = label;
  btn.addEventListener('click', onClick);
  return btn;
}

const pctFmt = (v) => `${Math.round(v * 100)}%`;

function renderTab(rawTab) {
  const tab = rawTab === 'closet' ? 'wardrobe' : rawTab;
  activeTab = tab;
  scrubStepperRef = null;

  document.querySelectorAll('.dock-btn').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
  sheetContent.innerHTML = '';
  sheetHeaderActions.innerHTML = '';
  sheetSubtabs.innerHTML = '';
  sheetSubtabs.classList.add('hidden');

  if (tab === 'face') {
    sheetTitle.textContent = 'Face Sculpt & Expressions (29)';
    studioScene.focusPreset('face');

    const reset = document.createElement('button');
    reset.type = 'button';
    reset.className = 'subtab-btn';
    reset.textContent = 'Reset';
    reset.addEventListener('click', () => { character.resetFace(); renderTab('face'); });
    sheetHeaderActions.appendChild(reset);

    addSectionLabel('Face Sculpt Morphs (18)');
    FACE_SCULPT_DEFS.forEach((d) => {
      sheetContent.appendChild(createStepperRow({
        label: d.label,
        value: character.faceState[d.key] ?? d.default,
        defaultValue: d.default,
        min: d.min, max: d.max, step: d.step,
        onChange: (v) => character.setFaceControl(d.key, v)
      }));
    });

    addSectionLabel('Expressions & Lip-Sync (11)');
    EXPRESSION_DEFS.forEach((d) => {
      sheetContent.appendChild(createStepperRow({
        label: d.label,
        value: character.faceState[d.key] ?? d.default,
        defaultValue: d.default,
        min: d.min, max: d.max, step: d.step,
        format: pctFmt,
        onChange: (v) => character.setFaceControl(d.key, v)
      }));
    });
  } else if (tab === 'hair') {
    sheetTitle.textContent = 'Modular Hair Studio (6 Styles)';
    studioScene.focusPreset('face');

    if (character.isModularRig) {
      addSectionLabel('Modular Hairstyles (6)');
      const hGrid = document.createElement('div');
      hGrid.className = 'chip-grid';
      HAIR_STYLES.forEach((h) => {
        hGrid.appendChild(makeActionBtn(h.label, () => {
          character.setHairStyle(h.id);
          renderTab('hair');
        }, character.activeHairId === h.id));
      });
      sheetContent.appendChild(hGrid);
    }

    addSectionLabel('Hair Root Swatches');
    sheetContent.appendChild(createSwatchRow('', HAIR_COLOR_SWATCHES, materials.state.hairRoot, (hex) => {
      materials.update({ hairRoot: hex }); renderTab('hair');
    }));
    sheetContent.appendChild(createColorRow('Root Hair Color', materials.state.hairRoot, (hex) => materials.update({ hairRoot: hex })));

    addSectionLabel('Ombré Tip Swatches');
    sheetContent.appendChild(createSwatchRow('', HAIR_COLOR_SWATCHES, materials.state.hairOmbre, (hex) => {
      materials.update({ hairOmbre: hex }); renderTab('hair');
    }));
    sheetContent.appendChild(createColorRow('Tip Ombré Color', materials.state.hairOmbre, (hex) => materials.update({ hairOmbre: hex })));

    addSectionLabel('Shine & Bounce Physics');
    sheetContent.appendChild(createStepperRow({
      label: 'Anisotropic Gloss', value: materials.state.hairGloss, defaultValue: 0.60, format: pctFmt,
      onChange: (v) => materials.update({ hairGloss: v })
    }));
    sheetContent.appendChild(createStepperRow({
      label: 'Hair Bounce Physics', value: physicsAnim.hairBounce, defaultValue: 0.68, format: pctFmt,
      onChange: (v) => { physicsAnim.hairBounce = v; }
    }));
  } else if (tab === 'body') {
    sheetTitle.textContent = 'Body & Anatomy Morphs (18)';
    studioScene.resetCamera();

    const reset = document.createElement('button');
    reset.type = 'button';
    reset.className = 'subtab-btn';
    reset.textContent = 'Reset';
    reset.addEventListener('click', () => { character.resetBody(); renderTab('body'); });
    sheetHeaderActions.appendChild(reset);

    addSectionLabel('Anatomy & NSFW Detail Mode');
    sheetContent.appendChild(createSegmented(
      [
        { label: 'Off', value: 'off' },
        { label: 'Natural', value: 'natural' },
        { label: 'Detailed', value: 'detailed' }
      ],
      character.bodyState.anatomicalMode || 'natural',
      (mode) => { character.setAnatomyMode(mode); renderTab('body'); }
    ));

    sheetContent.appendChild(createStepperRow({
      label: 'Areola Size', value: character.bodyState.areolaSize ?? 0.5, defaultValue: 0.5, format: pctFmt,
      onChange: (v) => { character.bodyState.areolaSize = v; materials.update({ areolaSize: v }); }
    }));
    sheetContent.appendChild(createSwatchRow('Areola Shade', SHADING_TONE_SWATCHES, materials.state.areolaColor, (hex) => {
      materials.update({ areolaColor: hex });
    }));
    sheetContent.appendChild(createColorRow('Custom Areola Shade', materials.state.areolaColor, (hex) => {
      materials.update({ areolaColor: hex });
    }));

    addSectionLabel('GPU Body & Anatomy Morphs (18)');
    BODY_SCULPT_DEFS.forEach((d) => {
      sheetContent.appendChild(createStepperRow({
        label: d.label,
        value: character.bodyState[d.key] ?? d.default,
        defaultValue: d.default,
        min: d.min, max: d.max, step: d.step,
        onChange: (v) => character.setBodyControl(d.key, v)
      }));
    });
  } else if (tab === 'skin') {
    sheetTitle.textContent = 'PBR Skin, Style & Eyes';
    studioScene.focusPreset('face');

    addSectionLabel('Rendering Style Blend');
    sheetContent.appendChild(createStepperRow({
      label: 'Realistic ↔ Anime Hybrid',
      value: materials.state.styleBlend ?? 0.0,
      defaultValue: 0.0,
      min: 0.0, max: 1.0, step: 0.05,
      format: (v) => (v <= 0.02 ? 'Realistic' : v >= 0.98 ? 'Anime' : `${Math.round(v * 100)}% Hybrid`),
      onChange: (v) => materials.update({ styleBlend: v })
    }));

    addSectionLabel('Skin Tone Swatches (16)');
    sheetContent.appendChild(createSwatchRow('', SKIN_TONE_SWATCHES, materials.state.skinTone, (hex) => {
      materials.update({ skinTone: hex, skinTintStrength: 0.78 });
      renderTab('skin');
    }));
    sheetContent.appendChild(createColorRow('Custom Skin Tone', materials.state.skinTone, (hex) => {
      materials.update({ skinTone: hex, skinTintStrength: 0.78 });
    }));
    sheetContent.appendChild(createStepperRow({
      label: 'Tone Blend Strength', value: materials.state.skinTintStrength, defaultValue: 0.45, format: pctFmt,
      onChange: (v) => materials.update({ skinTintStrength: v })
    }));
    sheetContent.appendChild(createStepperRow({
      label: 'Subsurface Glow (SSS)', value: materials.state.subsurfaceGlow, defaultValue: 0.38, format: pctFmt,
      onChange: (v) => materials.update({ subsurfaceGlow: v })
    }));
    sheetContent.appendChild(createStepperRow({
      label: 'Body Oil / Sweat Gloss', value: materials.state.skinDew, defaultValue: 0.25, format: pctFmt,
      onChange: (v) => materials.update({ skinDew: v })
    }));

    if (!character.isModularRig) {
      addSectionLabel('2K Makeup Overlays (VRM)');
      sheetContent.appendChild(createStepperRow({ label: 'Cheek Blush', value: materials.state.cheekBlush, defaultValue: 0.30, format: pctFmt, onChange: (v) => materials.update({ cheekBlush: v }) }));
      sheetContent.appendChild(createStepperRow({ label: 'Eyeshadow', value: materials.state.eyeshadow, defaultValue: 0.28, format: pctFmt, onChange: (v) => materials.update({ eyeshadow: v }) }));
      sheetContent.appendChild(createStepperRow({ label: 'Eyeliner & Lash', value: materials.state.eyeMakeup, defaultValue: 0.50, format: pctFmt, onChange: (v) => materials.update({ eyeMakeup: v, eyeliner: v }) }));
      sheetContent.appendChild(createStepperRow({ label: 'Lip Gloss', value: materials.state.lipGloss, defaultValue: 0.65, format: pctFmt, onChange: (v) => materials.update({ lipGloss: v }) }));
    }

    addSectionLabel('Eyes & Iris');
    sheetContent.appendChild(createSwatchRow('Iris Primary Color', IRIS_COLOR_SWATCHES, materials.state.irisTint, (hex) => materials.update({ irisTint: hex })));
    sheetContent.appendChild(createColorRow('Iris Primary Custom', materials.state.irisTint, (hex) => materials.update({ irisTint: hex })));
    sheetContent.appendChild(createColorRow('Iris Gradient Color', materials.state.irisGradient, (hex) => materials.update({ irisGradient: hex })));
    sheetContent.appendChild(createStepperRow({ label: 'Limbal Ring Intensity', value: materials.state.limbalRing, defaultValue: 0.65, format: pctFmt, onChange: (v) => materials.update({ limbalRing: v }) }));
    sheetContent.appendChild(createStepperRow({ label: 'Pupil Size', value: materials.state.pupilSize, defaultValue: 0.50, format: pctFmt, onChange: (v) => { materials.update({ pupilSize: v }); character.setFaceControl('pupilSize', v); } }));
  } else if (tab === 'wardrobe') {
    const availCats = character.isModularRig ? wardrobe.getAvailableCategories() : WARDROBE_CATEGORIES;
    const totalLoaded = character.isModularRig ? wardrobe.getAvailableCatalog().length : 0;
    if (character.isModularRig && availCats.length && !availCats.some((c) => c.id === activeClosetCat)) {
      activeClosetCat = availCats[0].id;
    }
    sheetTitle.textContent = character.isModularRig
      ? `Fitted Closet (${totalLoaded}) & Dye`
      : 'Native VRM Closet & Dye';
    studioScene.resetCamera();

    const stripHeader = document.createElement('button');
    stripHeader.type = 'button';
    stripHeader.className = 'subtab-btn active';
    stripHeader.textContent = 'Strip All';
    stripHeader.addEventListener('click', () => { wardrobe.stripToBaseBody(); showToast('Stripped to Nude Base Body'); renderTab('wardrobe'); });
    sheetHeaderActions.appendChild(stripHeader);

    if (availCats.length) {
      sheetSubtabs.classList.remove('hidden');
      availCats.forEach((cat) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `subtab-btn ${activeClosetCat === cat.id ? 'active' : ''}`;
        btn.textContent = cat.label;
        btn.addEventListener('click', () => { activeClosetCat = cat.id; renderTab('wardrobe'); });
        sheetSubtabs.appendChild(btn);
      });
    }

    const stripHero = document.createElement('button');
    stripHero.type = 'button';
    stripHero.className = 'strip-hero-btn';
    stripHero.textContent = 'Strip All / Nude Base Body';
    stripHero.addEventListener('click', () => { wardrobe.stripToBaseBody(); showToast('All garments hidden'); renderTab('wardrobe'); });
    sheetContent.appendChild(stripHero);

    if (character.isModularRig) {
      const items = wardrobe.getCatalogByCategory(activeClosetCat);
      addSectionLabel(items.length ? 'CC0 Fitted Garments (Morph-Synced)' : 'No Garments Loaded');
      if (items.length) {
        const gGrid = document.createElement('div');
        gGrid.className = 'chip-grid';
        items.forEach((item) => {
          const isOn = wardrobe.isGarmentEquipped(item.id);
          gGrid.appendChild(makeActionBtn(`${isOn ? '✓ ' : ''}${item.label}`, () => {
            const added = wardrobe.toggleGarment(item.id);
            showToast(added ? `Equipped ${item.label}` : `Removed ${item.label}`);
            renderTab('wardrobe');
          }, isOn));
        });
        sheetContent.appendChild(gGrid);
      } else {
        const empty = document.createElement('div');
        empty.className = 'empty-hint';
        empty.textContent = 'No fitted Garment_* meshes found in this model.';
        sheetContent.appendChild(empty);
      }
    } else {
      addSectionLabel('Native VRM Outfit Layers');
      const layers = wardrobe.getDetectedLayers();
      const lGrid = document.createElement('div');
      lGrid.className = 'chip-grid cols-3';
      Object.keys(layers).forEach((n) => {
        lGrid.appendChild(makeActionBtn(`${n} (${layers[n]})`, () => { wardrobe.toggleLayer(n); renderTab('wardrobe'); }, wardrobe.layerVisibility[n]));
      });
      sheetContent.appendChild(lGrid);
    }

    const ioGrid = document.createElement('div');
    ioGrid.className = 'chip-grid';
    ioGrid.appendChild(makeActionBtn('Restore Layers', () => { wardrobe.restoreAllLayers(); renderTab('wardrobe'); }));
    ioGrid.appendChild(makeActionBtn('Attach .GLB Outfit', () => document.getElementById('input-glb-outfit').click()));
    sheetContent.appendChild(ioGrid);

    addSectionLabel('3-Zone RGB Dyeing');
    sheetContent.appendChild(createColorRow('Zone 1 (Base Fabric)', wardrobe.dye.zone1, (hex) => wardrobe.updateDye({ zone1: hex })));
    sheetContent.appendChild(createColorRow('Zone 2 (Lace / Trim)', wardrobe.dye.zone2, (hex) => wardrobe.updateDye({ zone2: hex })));
    sheetContent.appendChild(createColorRow('Zone 3 (Hardware / Accent)', wardrobe.dye.zone3, (hex) => wardrobe.updateDye({ zone3: hex })));

    addSectionLabel('PBR Fabric Shader (1K Maps)');
    const fGrid = document.createElement('div');
    fGrid.className = 'chip-grid cols-3';
    Object.entries(FABRIC_FINISHES).forEach(([k, f]) => {
      fGrid.appendChild(makeActionBtn(f.label, () => { wardrobe.updateDye({ finish: k }); renderTab('wardrobe'); }, wardrobe.dye.finish === k));
    });
    sheetContent.appendChild(fGrid);

    sheetContent.appendChild(createStepperRow({
      label: 'Sheer / Transparency', value: wardrobe.dye.opacity, defaultValue: 1.0, min: 0.0, max: 1.0, step: 0.05, format: pctFmt,
      onChange: (v) => wardrobe.updateDye({ opacity: v })
    }));
  } else if (tab === 'poses') {
    sheetTitle.textContent = 'Physics, Poses & Custom Editor';
    studioScene.resetCamera();

    const settleBtn = document.createElement('button');
    settleBtn.type = 'button';
    settleBtn.className = 'subtab-btn';
    settleBtn.textContent = 'Settle Physics';
    settleBtn.addEventListener('click', () => { physicsAnim.settlePhysics(); showToast('Physics settled'); });
    sheetHeaderActions.appendChild(settleBtn);

    addSectionLabel('Pose Mode');
    sheetContent.appendChild(createSegmented(
      [
        { label: 'Presets & Loops', value: false },
        { label: 'Custom Pose', value: true }
      ],
      Boolean(physicsAnim.customPoseMode),
      (isCustom) => { physicsAnim.setCustomPoseMode(isCustom); renderTab('poses'); }
    ));

    if (physicsAnim.customPoseMode) {
      addSectionLabel('Interactive Custom Pose Editor');
      const sel = document.createElement('select');
      sel.className = 'pose-select';
      CUSTOM_POSE_BONES.forEach((b) => {
        const opt = document.createElement('option');
        opt.value = b.key;
        opt.textContent = b.label;
        if (b.key === physicsAnim.selectedCustomBone) opt.selected = true;
        sel.appendChild(opt);
      });
      sel.addEventListener('change', () => {
        physicsAnim.selectedCustomBone = sel.value;
        renderTab('poses');
      });
      sheetContent.appendChild(sel);

      const boneKey = physicsAnim.selectedCustomBone;
      const angles = physicsAnim.getCustomBoneAngles(boneKey);
      const degFmt = (v) => `${Math.round(v)}°`;
      sheetContent.appendChild(createStepperRow({
        label: 'X (Pitch)', value: angles[0], defaultValue: 0, min: -135, max: 135, step: 5, format: degFmt,
        onChange: (v) => physicsAnim.setCustomBoneAngle(boneKey, 0, v)
      }));
      sheetContent.appendChild(createStepperRow({
        label: 'Y (Yaw)', value: angles[1], defaultValue: 0, min: -135, max: 135, step: 5, format: degFmt,
        onChange: (v) => physicsAnim.setCustomBoneAngle(boneKey, 1, v)
      }));
      sheetContent.appendChild(createStepperRow({
        label: 'Z (Roll)', value: angles[2], defaultValue: 0, min: -135, max: 135, step: 5, format: degFmt,
        onChange: (v) => physicsAnim.setCustomBoneAngle(boneKey, 2, v)
      }));

      const cpGrid = document.createElement('div');
      cpGrid.className = 'chip-grid';
      cpGrid.appendChild(makeActionBtn('Reset Bone', () => { physicsAnim.resetCustomBone(boneKey); showToast(`Reset ${boneKey}`); renderTab('poses'); }));
      cpGrid.appendChild(makeActionBtn('Reset All', () => { physicsAnim.resetAllCustomBones(); showToast('All bones reset to rest pose'); renderTab('poses'); }));
      cpGrid.appendChild(makeActionBtn('Save Custom Pose', () => {
        showToast(physicsAnim.saveCustomPose() ? 'Saved custom pose!' : 'Could not save pose');
      }));
      cpGrid.appendChild(makeActionBtn('Load Custom Pose', () => {
        if (physicsAnim.loadCustomPose()) { showToast('Loaded custom pose'); renderTab('poses'); }
        else showToast('No saved custom pose yet');
      }));
      sheetContent.appendChild(cpGrid);
    }

    addSectionLabel('Spring-Morph & Sway Physics');
    sheetContent.appendChild(createStepperRow({ label: 'Cloth & Hair Physics', value: physicsAnim.clothPhysics, defaultValue: 0.72, format: pctFmt, onChange: (v) => { physicsAnim.clothPhysics = v; physicsAnim.hairBounce = v; } }));
    sheetContent.appendChild(createStepperRow({ label: 'Soft-Body Jiggle', value: physicsAnim.softBodyJiggle, defaultValue: 0.55, format: pctFmt, onChange: (v) => { physicsAnim.softBodyJiggle = v; } }));
    sheetContent.appendChild(createStepperRow({ label: 'Wind Breeze', value: physicsAnim.windBreeze, defaultValue: 0.18, format: pctFmt, onChange: (v) => { physicsAnim.windBreeze = v; } }));

    addSectionLabel('Video-to-Avatar Holistic Tracking (543 pts)');
    const vGrid = document.createElement('div');
    vGrid.className = 'chip-grid';
    vGrid.appendChild(makeActionBtn('Track Video (.mp4/.mov)', () => document.getElementById('input-mocap-video').click()));
    vGrid.appendChild(makeActionBtn(videoMocap.isLiveTracking ? 'Stop Live Camera' : 'Live Camera Track', async () => {
      try {
        if (videoMocap.isLiveTracking) { videoMocap.stopLiveCamera(); showToast('Stopped live tracking'); }
        else { showToast('Starting offline camera…'); await videoMocap.startLiveCamera(); showToast('Live camera tracking active!'); }
        renderTab('poses');
      } catch (err) { showToast(err?.message || 'Camera unavailable'); }
    }, videoMocap.isLiveTracking));
    vGrid.appendChild(makeActionBtn('Render 1080×1920 60fps MP4', async () => {
      showToast('Encoding 1080×1920 60fps MP4…');
      try { showToast(await videoMocap.renderSituationToMP4(physicsAnim.activeSituationClip, { fps: 60, onProgress: (i, t) => showToast(`Encoding ${i}/${t}…`) })); }
      catch (err) { showToast(err?.message || 'MP4 export failed'); }
    }));
    vGrid.appendChild(makeActionBtn('Settle / Reset Physics', () => { physicsAnim.settlePhysics(); showToast('Physics settled'); }));
    sheetContent.appendChild(vGrid);

    if (videoMocap.clips.length) {
      addSectionLabel('Tracked Situation Clips');
      videoMocap.clips.forEach((clip) => {
        const row = document.createElement('div');
        const isCurrent = physicsAnim.activeSituationClip?.id === clip.id;
        row.className = `clip-row ${isCurrent ? 'active' : ''}`;
        const name = document.createElement('span'); name.className = 'clip-name'; name.textContent = `${clip.name} (${clip.duration.toFixed(1)}s)`;
        const playBtn = document.createElement('button'); playBtn.type = 'button'; playBtn.className = 'clip-mini-btn'; playBtn.textContent = isCurrent && physicsAnim.isPlayingClip ? 'Pause' : 'Play';
        playBtn.addEventListener('click', () => { if (isCurrent) physicsAnim.toggleClipPlayback(); else physicsAnim.playSituationClip(clip); renderTab('poses'); });
        const delBtn = document.createElement('button'); delBtn.type = 'button'; delBtn.className = 'clip-mini-btn danger'; delBtn.textContent = '×';
        delBtn.addEventListener('click', () => { videoMocap.deleteClip(clip.id); renderTab('poses'); });
        row.append(name, playBtn, delBtn); sheetContent.appendChild(row);
      });
      if (physicsAnim.activeSituationClip) {
        scrubStepperRef = createStepperRow({
          label: 'Timeline Scrub', value: physicsAnim.getSituationProgress(), defaultValue: 0, min: 0, max: 1, step: 0.02, format: pctFmt,
          onChange: (v) => { physicsAnim.pauseSituationClip(); physicsAnim.seekSituationClip(v); }
        });
        sheetContent.appendChild(scrubStepperRef);
      }
    }

    if (!physicsAnim.customPoseMode) {
      addSectionLabel('Motion Loops (6)');
      const aGrid = document.createElement('div'); aGrid.className = 'chip-grid';
      ANIMATIONS.forEach((a) => aGrid.appendChild(makeActionBtn(a.label, () => { physicsAnim.setAnimation(a.id); renderTab('poses'); }, !physicsAnim.activeSituationClip && physicsAnim.animId === a.id)));
      sheetContent.appendChild(aGrid);

      addSectionLabel('Natural Poses (12)');
      const pGrid = document.createElement('div'); pGrid.className = 'chip-grid';
      POSES.forEach((p) => pGrid.appendChild(makeActionBtn(p.label, () => { physicsAnim.setPose(p.id); renderTab('poses'); }, !physicsAnim.activeSituationClip && physicsAnim.poseId === p.id)));
      sheetContent.appendChild(pGrid);
    }
  } else if (tab === 'studio') {
    sheetTitle.textContent = 'Characters, HDRI & Capture';

    addSectionLabel('Characters (Modular GLB + VRMs)');
    sheetContent.appendChild(createCharacterCardGrid(BUNDLED_CHARACTERS, character.activeModelId, character.thumbnails, async (ch) => {
      try { await loadCharacterAndSync(ch.path, ch.id, ch.label); renderTab('studio'); }
      catch { showToast(`Could not load ${ch.id}`); }
    }));
    sheetContent.appendChild(makeActionBtn('Import .VRM / .GLB / .ZIP Creator Pack', () => document.getElementById('input-vrm').click()));

    addSectionLabel('HDRI Studio Lighting');
    const mGrid = document.createElement('div'); mGrid.className = 'chip-grid';
    Object.entries(LIGHTING_MOODS).forEach(([k, m]) => mGrid.appendChild(makeActionBtn(m.label, () => { studioScene.applyLightingMood(k); renderTab('studio'); }, studioScene.currentMoodKey === k)));
    sheetContent.appendChild(mGrid);

    addSectionLabel('Shadow Map Quality');
    sheetContent.appendChild(createSegmented([{ label: '2048px Balanced', value: 2048 }, { label: '4096px Ultra', value: 4096 }], studioScene.shadowResolution, (v) => studioScene.setShadowQuality(v)));

    addSectionLabel('Aspect Ratio Guide');
    sheetContent.appendChild(createSegmented([{ label: 'Off', value: 'none' }, { label: '9:16', value: '9:16' }, { label: '4:5', value: '4:5' }, { label: '1:1', value: '1:1' }], photoshoot.aspect, (v) => photoshoot.setAspectGuide(v)));

    addSectionLabel('Lens Focal Length');
    sheetContent.appendChild(createSegmented([{ label: '35mm', value: 35 }, { label: '50mm', value: 50 }, { label: '85mm', value: 85 }], studioScene.focalLengthMm, (v) => photoshoot.setFocalLength(v)));

    addSectionLabel('Portrait Fit, Backdrop & Capture');
    const actGrid = document.createElement('div'); actGrid.className = 'chip-grid';
    actGrid.appendChild(makeActionBtn('Image-to-3D Fit', () => document.getElementById('input-ref-image').click()));
    actGrid.appendChild(makeActionBtn('Import Backdrop', () => document.getElementById('input-bg-image').click()));
    actGrid.appendChild(makeActionBtn('Clear Backdrop', () => { photoshoot.clearBackgroundImage(); showToast('Restored HDRI backdrop'); }));
    actGrid.appendChild(makeActionBtn('Capture 4K PNG', async () => { try { showToast(await photoshoot.capture4KPNG()); } catch (err) { showToast(err?.message || 'Capture failed'); } }));
    sheetContent.appendChild(actGrid);
  }
}

document.querySelectorAll('.dock-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    if (sheetEl.dataset.state === 'collapsed') { sheetEl.dataset.state = 'default'; syncCameraOffset('default'); }
    renderTab(btn.dataset.tab);
  });
});

// Expose read-only diagnostics handle for automated verification
window.__ASP__ = {
  studioScene,
  materials,
  character,
  wardrobe,
  physicsAnim,
  renderTab,
  isReady: () => Boolean(character.primaryBodyMesh && character.primaryHeadMesh && materials.loadedFlags.has('skinPoresNormal') && materials.loadedFlags.has('skinRoughness'))
};

// Boot default modular GLB character
(async () => {
  try {
    await loadCharacterAndSync(BUNDLED_CHARACTERS[0].path, BUNDLED_CHARACTERS[0].id, BUNDLED_CHARACTERS[0].label);
  } catch (err) {
    console.error('Failed to load studio_base_character.glb:', err);
    showToast('Tap Studio to import a character');
  }
})();

renderTab('face');

let lastTime = performance.now();
function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(Math.max((now - lastTime) * 0.001, 0.0001), 1 / 30);
  lastTime = now;
  physicsAnim.update(dt);
  studioScene.update(dt);
  studioScene.render();
  if (scrubStepperRef && physicsAnim.activeSituationClip && physicsAnim.isPlayingClip) {
    scrubStepperRef.setValue(physicsAnim.getSituationProgress());
  }
}
requestAnimationFrame(animate);