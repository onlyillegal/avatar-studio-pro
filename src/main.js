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
  FACE_SCULPT_DEFS,
  BODY_SCULPT_DEFS
} from './engine/character.js';
import {
  WardrobeSystem,
  FABRIC_FINISHES,
  WARDROBE_CATEGORIES
} from './engine/wardrobe.js';
import { PhysicsAnimEngine, POSES, ANIMATIONS } from './engine/physics-anim.js';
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

// Top floating controls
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
  showToast('Comparing default VRM base');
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
  try {
    showToast(await photoshoot.capture4KPNG());
  } catch (err) {
    showToast(err?.message || 'Capture failed');
  }
});

document.getElementById('btn-ref-collapse').addEventListener('click', () => {
  document.getElementById('ref-card').classList.toggle('collapsed');
});
document.getElementById('btn-ref-close').addEventListener('click', () => {
  document.getElementById('ref-card').classList.add('hidden');
});

async function loadCharacterAndSync(url, id, label) {
  showToast(`Loading ${label}…`);
  await character.loadVRMFromURL(url, id);
  wardrobe.onCharacterLoaded();
  physicsAnim.settlePhysics();
  // Wait 1 render frame so thumbnail captures actual character
  studioScene.render();
  character.captureThumbnail(studioScene.renderer, id);
  showToast(`Loaded ${label}`);
}

// Hidden file inputs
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
        try {
          await loadCharacterAndSync(url, res.first.name, res.first.name);
        } finally {
          URL.revokeObjectURL(url);
        }
      }
    } else {
      await character.importExternalPackFile(file);
      await character.loadVRMFromFile(file);
      wardrobe.onCharacterLoaded();
      physicsAnim.settlePhysics();
      studioScene.render();
      character.captureThumbnail(studioScene.renderer, file.name);
      showToast(`Loaded ${file.name}`);
    }
    renderTab('studio');
  } catch (err) {
    showToast(err?.message || 'Import failed');
  }
  e.target.value = '';
});

document.getElementById('input-glb-outfit').addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    showToast(`Attached ${await wardrobe.attachExternalGLB(file, 'hips')}`);
    renderTab('wardrobe');
  } catch {
    showToast('Could not attach GLB outfit');
  }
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
  } catch {
    showToast('Portrait analysis failed');
  }
  e.target.value = '';
});

document.getElementById('input-bg-image').addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    await photoshoot.importBackgroundImage(file);
    showToast('Custom backdrop applied');
  } catch {
    showToast('Backdrop import failed');
  }
  e.target.value = '';
});

document.getElementById('input-mocap-video').addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  showToast('Tracking video with Holistic AI…');
  try {
    const clip = await videoMocap.trackUploadedVideo(file, (i, total) => {
      if (i % 10 === 0 || i === total) showToast(`Tracking ${i}/${total} frames`);
    });
    showToast(`Tracked "${clip.name}" ready!`);
    renderTab('poses');
  } catch (err) {
    showToast(err?.message || 'Video tracking failed');
  }
  e.target.value = '';
});

// Helper builders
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

  document.querySelectorAll('.dock-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.tab === tab);
  });

  sheetContent.innerHTML = '';
  sheetHeaderActions.innerHTML = '';
  sheetSubtabs.innerHTML = '';
  sheetSubtabs.classList.add('hidden');

  if (tab === 'face') {
    sheetTitle.textContent = 'Face Sculpt & Expressions';
    studioScene.focusPreset('face');

    const reset = document.createElement('button');
    reset.type = 'button';
    reset.className = 'subtab-btn';
    reset.textContent = 'Reset';
    reset.addEventListener('click', () => {
      character.resetFace();
      renderTab('face');
    });
    sheetHeaderActions.appendChild(reset);

    addSectionLabel('Facial Landmark Sculpting (10)');
    FACE_SCULPT_DEFS.slice(0, 10).forEach((d) => {
      sheetContent.appendChild(
        createStepperRow({
          label: d.label,
          value: character.faceState[d.key] ?? d.default,
          defaultValue: d.default,
          min: d.min,
          max: d.max,
          step: d.step,
          onChange: (v) => character.setFaceControl(d.key, v)
        })
      );
    });

    addSectionLabel('VRM Expressions (6)');
    FACE_SCULPT_DEFS.slice(10).forEach((d) => {
      sheetContent.appendChild(
        createStepperRow({
          label: d.label,
          value: character.faceState[d.key] ?? d.default,
          defaultValue: d.default,
          min: d.min,
          max: d.max,
          step: d.step,
          format: pctFmt,
          onChange: (v) => character.setFaceControl(d.key, v)
        })
      );
    });
  } else if (tab === 'hair') {
    sheetTitle.textContent = 'Anisotropic Hair Studio';
    studioScene.focusPreset('face');

    addSectionLabel('Hair Root Swatches');
    sheetContent.appendChild(
      createSwatchRow('', HAIR_COLOR_SWATCHES, materials.state.hairRoot, (hex) => {
        materials.update({ hairRoot: hex });
        renderTab('hair');
      })
    );
    sheetContent.appendChild(
      createColorRow('Root Hair Color', materials.state.hairRoot, (hex) => {
        materials.update({ hairRoot: hex });
      })
    );

    addSectionLabel('Ombré Tip Swatches');
    sheetContent.appendChild(
      createSwatchRow('', HAIR_COLOR_SWATCHES, materials.state.hairOmbre, (hex) => {
        materials.update({ hairOmbre: hex });
        renderTab('hair');
      })
    );
    sheetContent.appendChild(
      createColorRow('Tip Ombré Color', materials.state.hairOmbre, (hex) => {
        materials.update({ hairOmbre: hex });
      })
    );

    addSectionLabel('Hair Shine & Bounce Physics');
    sheetContent.appendChild(
      createStepperRow({
        label: 'Anisotropic Gloss',
        value: materials.state.hairGloss,
        defaultValue: 0.55,
        format: pctFmt,
        onChange: (v) => materials.update({ hairGloss: v })
      })
    );
    sheetContent.appendChild(
      createStepperRow({
        label: 'Hair Bounce Physics',
        value: physicsAnim.hairBounce,
        defaultValue: 0.68,
        format: pctFmt,
        onChange: (v) => { physicsAnim.hairBounce = v; }
      })
    );
  } else if (tab === 'body') {
    sheetTitle.textContent = 'Body & Anatomical Sculpt';
    studioScene.resetCamera();

    const reset = document.createElement('button');
    reset.type = 'button';
    reset.className = 'subtab-btn';
    reset.textContent = 'Reset';
    reset.addEventListener('click', () => {
      character.resetBody();
      renderTab('body');
    });
    sheetHeaderActions.appendChild(reset);

    addSectionLabel('Vertex-Level Figure Sculpting');
    BODY_SCULPT_DEFS.forEach((d) => {
      sheetContent.appendChild(
        createStepperRow({
          label: d.label,
          value: character.bodyState[d.key] ?? d.default,
          defaultValue: d.default,
          min: d.min,
          max: d.max,
          step: d.step,
          onChange: (v) => character.setBodyControl(d.key, v)
        })
      );
    });

    addSectionLabel('Anatomical Detail (NSFW / Base Figure)');
    sheetContent.appendChild(
      createSegmented(
        [
          { label: 'Off', value: 'off' },
          { label: 'Natural', value: 'natural' },
          { label: 'Detailed', value: 'detailed' }
        ],
        character.bodyState.anatomicalMode || 'natural',
        (mode) => character.setAnatomicalMode(mode)
      )
    );
    sheetContent.appendChild(
      createStepperRow({
        label: 'Nipple / Relief Size',
        value: character.bodyState.nippleSize ?? 0.45,
        defaultValue: 0.45,
        format: pctFmt,
        onChange: (v) => {
          character.bodyState.nippleSize = v;
          character.applyAllVertexMorphs(true);
        }
      })
    );
    sheetContent.appendChild(
      createSwatchRow('Areola / Contour Tone', SHADING_TONE_SWATCHES, materials.state.areolaTone, (hex) => {
        materials.update({ areolaTone: hex });
      })
    );
    sheetContent.appendChild(
      createColorRow('Custom Areola Tone', materials.state.areolaTone, (hex) => {
        materials.update({ areolaTone: hex });
      })
    );
  } else if (tab === 'skin') {
    sheetTitle.textContent = '2K PBR Skin, Eyes & Makeup';
    studioScene.focusPreset('face');

    addSectionLabel('Skin Tone Swatches (14)');
    sheetContent.appendChild(
      createSwatchRow('', SKIN_TONE_SWATCHES, materials.state.skinTone, (hex) => {
        materials.update({ skinTone: hex, skinTintStrength: 0.62 });
        renderTab('skin');
      })
    );
    sheetContent.appendChild(
      createColorRow('Custom Skin Tone', materials.state.skinTone, (hex) => {
        materials.update({ skinTone: hex, skinTintStrength: 0.62 });
      })
    );
    sheetContent.appendChild(
      createStepperRow({
        label: 'Tone Blend Strength',
        value: materials.state.skinTintStrength,
        defaultValue: 0.55,
        format: pctFmt,
        onChange: (v) => materials.update({ skinTintStrength: v })
      })
    );
    sheetContent.appendChild(
      createStepperRow({
        label: 'Subsurface Glow (SSS)',
        value: materials.state.subsurfaceGlow,
        defaultValue: 0.52,
        format: pctFmt,
        onChange: (v) => materials.update({ subsurfaceGlow: v })
      })
    );
    sheetContent.appendChild(
      createStepperRow({
        label: 'Body Oil / Sweat Gloss',
        value: materials.state.skinDew,
        defaultValue: 0.24,
        format: pctFmt,
        onChange: (v) => materials.update({ skinDew: v })
      })
    );

    addSectionLabel('2K Makeup Overlays');
    sheetContent.appendChild(
      createStepperRow({
        label: 'Cheek Blush',
        value: materials.state.cheekBlush,
        defaultValue: 0.30,
        format: pctFmt,
        onChange: (v) => materials.update({ cheekBlush: v })
      })
    );
    sheetContent.appendChild(
      createStepperRow({
        label: 'Eyeshadow',
        value: materials.state.eyeshadow,
        defaultValue: 0.25,
        format: pctFmt,
        onChange: (v) => materials.update({ eyeshadow: v })
      })
    );
    sheetContent.appendChild(
      createStepperRow({
        label: 'Eyeliner & Lash',
        value: materials.state.eyeMakeup,
        defaultValue: 0.45,
        format: pctFmt,
        onChange: (v) => materials.update({ eyeMakeup: v, eyeliner: v })
      })
    );
    sheetContent.appendChild(
      createStepperRow({
        label: 'Lip Gloss',
        value: materials.state.lipGloss,
        defaultValue: 0.65,
        format: pctFmt,
        onChange: (v) => materials.update({ lipGloss: v })
      })
    );

    addSectionLabel('Photorealistic Eyes');
    sheetContent.appendChild(
      createSwatchRow('Iris Primary Color', IRIS_COLOR_SWATCHES, materials.state.irisTint, (hex) => {
        materials.update({ irisTint: hex });
      })
    );
    sheetContent.appendChild(
      createColorRow('Iris Primary Custom', materials.state.irisTint, (hex) => {
        materials.update({ irisTint: hex });
      })
    );
    sheetContent.appendChild(
      createColorRow('Iris Gradient Color', materials.state.irisGradient, (hex) => {
        materials.update({ irisGradient: hex });
      })
    );
    sheetContent.appendChild(
      createStepperRow({
        label: 'Pupil Size',
        value: materials.state.pupilSize,
        defaultValue: 0.50,
        format: pctFmt,
        onChange: (v) => materials.update({ pupilSize: v })
      })
    );
  } else if (tab === 'wardrobe') {
    sheetTitle.textContent = 'Closet, Fitted 3D & 3-Zone Dye';
    studioScene.resetCamera();

    const stripHeader = document.createElement('button');
    stripHeader.type = 'button';
    stripHeader.className = 'subtab-btn active';
    stripHeader.textContent = 'Strip All';
    stripHeader.addEventListener('click', () => {
      wardrobe.stripToBaseBody();
      showToast('Stripped to anatomical base body');
      renderTab('wardrobe');
    });
    sheetHeaderActions.appendChild(stripHeader);

    // Category subtabs for the 22 fitted 3D garments
    sheetSubtabs.classList.remove('hidden');
    WARDROBE_CATEGORIES.forEach((cat) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `subtab-btn ${activeClosetCat === cat.id ? 'active' : ''}`;
      btn.textContent = cat.label;
      btn.addEventListener('click', () => {
        activeClosetCat = cat.id;
        renderTab('wardrobe');
      });
      sheetSubtabs.appendChild(btn);
    });

    // Prominent one-tap Strip All button at top of Closet
    const stripHero = document.createElement('button');
    stripHero.type = 'button';
    stripHero.className = 'strip-hero-btn';
    stripHero.textContent = 'Strip All / Nude Base Body';
    stripHero.addEventListener('click', () => {
      wardrobe.stripToBaseBody();
      showToast('All outfits removed — base body visible');
      renderTab('wardrobe');
    });
    sheetContent.appendChild(stripHero);

    addSectionLabel('Fitted 3D Garments (Zero-Gap Morph Sync)');
    const gGrid = document.createElement('div');
    gGrid.className = 'chip-grid';
    wardrobe.getCatalogByCategory(activeClosetCat).forEach((item) => {
      const isOn = wardrobe.isGarmentEquipped(item.id);
      gGrid.appendChild(
        makeActionBtn(
          `${isOn ? '✓ ' : ''}${item.label}`,
          () => {
            const added = wardrobe.toggleGarment(item.id);
            showToast(added ? `Equipped ${item.label}` : `Removed ${item.label}`);
            renderTab('wardrobe');
          },
          isOn
        )
      );
    });
    sheetContent.appendChild(gGrid);

    addSectionLabel('Native VRM Outfit Layers');
    const layers = wardrobe.getDetectedLayers();
    const lGrid = document.createElement('div');
    lGrid.className = 'chip-grid cols-3';
    Object.keys(layers).forEach((n) => {
      lGrid.appendChild(
        makeActionBtn(
          `${n} (${layers[n]})`,
          () => {
            wardrobe.toggleLayer(n);
            renderTab('wardrobe');
          },
          wardrobe.layerVisibility[n]
        )
      );
    });
    sheetContent.appendChild(lGrid);

    const ioGrid = document.createElement('div');
    ioGrid.className = 'chip-grid';
    ioGrid.appendChild(
      makeActionBtn('Restore VRM Layers', () => {
        wardrobe.restoreAllLayers();
        renderTab('wardrobe');
      })
    );
    ioGrid.appendChild(
      makeActionBtn('Attach .GLB Outfit', () => {
        document.getElementById('input-glb-outfit').click();
      })
    );
    sheetContent.appendChild(ioGrid);

    addSectionLabel('3-Zone RGB Dyeing');
    sheetContent.appendChild(createColorRow('Zone 1 (Base Fabric)', wardrobe.dye.zone1, (hex) => wardrobe.updateDye({ zone1: hex })));
    sheetContent.appendChild(createColorRow('Zone 2 (Lace / Trim)', wardrobe.dye.zone2, (hex) => wardrobe.updateDye({ zone2: hex })));
    sheetContent.appendChild(createColorRow('Zone 3 (Hardware / Accent)', wardrobe.dye.zone3, (hex) => wardrobe.updateDye({ zone3: hex })));

    addSectionLabel('PBR Fabric Shader (1K Maps)');
    const fGrid = document.createElement('div');
    fGrid.className = 'chip-grid cols-3';
    Object.entries(FABRIC_FINISHES).forEach(([k, f]) => {
      fGrid.appendChild(
        makeActionBtn(f.label, () => {
          wardrobe.updateDye({ finish: k });
          renderTab('wardrobe');
        }, wardrobe.dye.finish === k)
      );
    });
    sheetContent.appendChild(fGrid);

    sheetContent.appendChild(
      createStepperRow({
        label: 'Sheer / Transparency',
        value: wardrobe.dye.opacity,
        defaultValue: 1.0,
        min: 0.0,
        max: 1.0,
        step: 0.05,
        format: pctFmt,
        onChange: (v) => wardrobe.updateDye({ opacity: v })
      })
    );
  } else if (tab === 'poses') {
    sheetTitle.textContent = 'Physics, Poses & Video Track';
    studioScene.resetCamera();

    const settleBtn = document.createElement('button');
    settleBtn.type = 'button';
    settleBtn.className = 'subtab-btn';
    settleBtn.textContent = 'Settle Physics';
    settleBtn.addEventListener('click', () => {
      physicsAnim.settlePhysics();
      showToast('Physics settled & reset');
    });
    sheetHeaderActions.appendChild(settleBtn);

    addSectionLabel('Live Physics Controls');
    sheetContent.appendChild(
      createStepperRow({
        label: 'Cloth & Hair Physics',
        value: physicsAnim.clothPhysics,
        defaultValue: 0.72,
        format: pctFmt,
        onChange: (v) => {
          physicsAnim.clothPhysics = v;
          physicsAnim.hairBounce = v;
        }
      })
    );
    sheetContent.appendChild(
      createStepperRow({
        label: 'Soft-Body Jiggle',
        value: physicsAnim.softBodyJiggle,
        defaultValue: 0.55,
        format: pctFmt,
        onChange: (v) => { physicsAnim.softBodyJiggle = v; }
      })
    );
    sheetContent.appendChild(
      createStepperRow({
        label: 'Wind Breeze',
        value: physicsAnim.windBreeze,
        defaultValue: 0.18,
        format: pctFmt,
        onChange: (v) => { physicsAnim.windBreeze = v; }
      })
    );

    addSectionLabel('Video-to-Avatar Holistic Tracking');
    const vGrid = document.createElement('div');
    vGrid.className = 'chip-grid';
    vGrid.appendChild(
      makeActionBtn('Track Video (.mp4/.mov)', () => {
        document.getElementById('input-mocap-video').click();
      })
    );
    vGrid.appendChild(
      makeActionBtn(
        videoMocap.isLiveTracking ? 'Stop Live Camera' : 'Live Camera Track',
        async () => {
          try {
            if (videoMocap.isLiveTracking) {
              videoMocap.stopLiveCamera();
              showToast('Stopped live tracking');
            } else {
              showToast('Starting offline camera tracking…');
              await videoMocap.startLiveCamera();
              showToast('Live camera tracking active!');
            }
            renderTab('poses');
          } catch (err) {
            showToast(err?.message || 'Camera unavailable');
          }
        },
        videoMocap.isLiveTracking
      )
    );
    vGrid.appendChild(
      makeActionBtn('Render 1080×1920 60fps MP4', async () => {
        showToast('Encoding 1080×1920 60fps MP4…');
        try {
          const msg = await videoMocap.renderSituationToMP4(physicsAnim.activeSituationClip, {
            fps: 60,
            onProgress: (i, t) => showToast(`Encoding ${i}/${t} frames…`)
          });
          showToast(msg);
        } catch (err) {
          showToast(err?.message || 'MP4 export failed');
        }
      })
    );
    vGrid.appendChild(
      makeActionBtn('Settle / Reset Physics', () => {
        physicsAnim.settlePhysics();
        showToast('Physics settled');
      })
    );
    sheetContent.appendChild(vGrid);

    addSectionLabel('Tracked Situation Clips');
    if (videoMocap.clips.length) {
      videoMocap.clips.forEach((clip) => {
        const row = document.createElement('div');
        const isCurrent = physicsAnim.activeSituationClip?.id === clip.id;
        row.className = `clip-row ${isCurrent ? 'active' : ''}`;
        const name = document.createElement('span');
        name.className = 'clip-name';
        name.textContent = `${clip.name} (${clip.duration.toFixed(1)}s)`;
        const playBtn = document.createElement('button');
        playBtn.type = 'button';
        playBtn.className = 'clip-mini-btn';
        playBtn.textContent = isCurrent && physicsAnim.isPlayingClip ? 'Pause' : 'Play';
        playBtn.addEventListener('click', () => {
          if (isCurrent) physicsAnim.toggleClipPlayback();
          else physicsAnim.playSituationClip(clip);
          renderTab('poses');
        });
        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'clip-mini-btn danger';
        delBtn.textContent = '×';
        delBtn.setAttribute('aria-label', `Delete ${clip.name}`);
        delBtn.addEventListener('click', () => {
          videoMocap.deleteClip(clip.id);
          renderTab('poses');
        });
        row.append(name, playBtn, delBtn);
        sheetContent.appendChild(row);
      });

      if (physicsAnim.activeSituationClip) {
        scrubStepperRef = createStepperRow({
          label: 'Timeline Scrub',
          value: physicsAnim.getSituationProgress(),
          defaultValue: 0,
          min: 0,
          max: 1,
          step: 0.02,
          format: pctFmt,
          onChange: (v) => {
            physicsAnim.pauseSituationClip();
            physicsAnim.seekSituationClip(v);
          }
        });
        sheetContent.appendChild(scrubStepperRef);
      }
    } else {
      const hint = document.createElement('div');
      hint.className = 'empty-hint';
      hint.textContent = 'Import an .mp4/.mov clip above to track poses, hands, and lip-sync offline.';
      sheetContent.appendChild(hint);
    }

    addSectionLabel('Motion Loops (6)');
    const aGrid = document.createElement('div');
    aGrid.className = 'chip-grid';
    ANIMATIONS.forEach((a) => {
      aGrid.appendChild(
        makeActionBtn(
          a.label,
          () => {
            physicsAnim.setAnimation(a.id);
            renderTab('poses');
          },
          !physicsAnim.activeSituationClip && physicsAnim.animId === a.id
        )
      );
    });
    sheetContent.appendChild(aGrid);

    addSectionLabel('Verified Poses (12)');
    const pGrid = document.createElement('div');
    pGrid.className = 'chip-grid';
    POSES.forEach((p) => {
      pGrid.appendChild(
        makeActionBtn(
          p.label,
          () => {
            physicsAnim.setPose(p.id);
            renderTab('poses');
          },
          !physicsAnim.activeSituationClip && physicsAnim.poseId === p.id
        )
      );
    });
    sheetContent.appendChild(pGrid);
  } else if (tab === 'studio') {
    sheetTitle.textContent = 'Characters, HDRI & Capture';

    addSectionLabel('Bundled High-Poly VRM Characters (5)');
    sheetContent.appendChild(
      createCharacterCardGrid(BUNDLED_CHARACTERS, character.activeModelId, character.thumbnails, async (ch) => {
        try {
          await loadCharacterAndSync(ch.path, ch.id, ch.label);
          renderTab('studio');
        } catch {
          showToast(`Could not load ${ch.id} — bundle models or import .VRM`);
        }
      })
    );

    sheetContent.appendChild(
      makeActionBtn('Import .VRM / .GLB / .ZIP Creator Pack', () => {
        document.getElementById('input-vrm').click();
      })
    );

    if (character.localPacks.length) {
      addSectionLabel('Saved Offline Packs (AvatarStudioPacks/)');
      const lpGrid = document.createElement('div');
      lpGrid.className = 'chip-grid';
      character.localPacks.forEach((pack) => {
        lpGrid.appendChild(
          makeActionBtn(
            pack.name,
            async () => {
              try {
                await character.loadLocalPack(pack);
                wardrobe.onCharacterLoaded();
                showToast(`Loaded ${pack.name}`);
                renderTab('studio');
              } catch {
                showToast(`Failed to load ${pack.name}`);
              }
            },
            character.activeModelId === pack.name
          )
        );
      });
      sheetContent.appendChild(lpGrid);
    }

    addSectionLabel('HDRI Studio Lighting');
    const mGrid = document.createElement('div');
    mGrid.className = 'chip-grid';
    Object.entries(LIGHTING_MOODS).forEach(([k, m]) => {
      mGrid.appendChild(
        makeActionBtn(
          m.label,
          () => {
            studioScene.applyLightingMood(k);
            renderTab('studio');
          },
          studioScene.currentMoodKey === k
        )
      );
    });
    sheetContent.appendChild(mGrid);

    addSectionLabel('Shadow Map Quality');
    sheetContent.appendChild(
      createSegmented(
        [
          { label: '2048px Balanced', value: 2048 },
          { label: '4096px Ultra', value: 4096 }
        ],
        studioScene.shadowResolution,
        (v) => studioScene.setShadowQuality(v)
      )
    );

    addSectionLabel('Aspect Ratio Guide');
    sheetContent.appendChild(
      createSegmented(
        [
          { label: 'Off', value: 'none' },
          { label: '9:16', value: '9:16' },
          { label: '4:5', value: '4:5' },
          { label: '1:1', value: '1:1' }
        ],
        photoshoot.aspect,
        (v) => photoshoot.setAspectGuide(v)
      )
    );

    addSectionLabel('Lens Focal Length');
    sheetContent.appendChild(
      createSegmented(
        [
          { label: '35mm', value: 35 },
          { label: '50mm', value: 50 },
          { label: '85mm', value: 85 }
        ],
        studioScene.focalLengthMm,
        (v) => photoshoot.setFocalLength(v)
      )
    );

    addSectionLabel('Portrait Fit, Backdrop & Capture');
    const actGrid = document.createElement('div');
    actGrid.className = 'chip-grid';
    actGrid.appendChild(makeActionBtn('Image-to-3D Fit', () => document.getElementById('input-ref-image').click()));
    actGrid.appendChild(makeActionBtn('Import Backdrop', () => document.getElementById('input-bg-image').click()));
    actGrid.appendChild(
      makeActionBtn('Clear Backdrop', () => {
        photoshoot.clearBackgroundImage();
        showToast('Restored HDRI backdrop');
      })
    );
    actGrid.appendChild(
      makeActionBtn('Capture 4K PNG', async () => {
        try {
          showToast(await photoshoot.capture4KPNG());
        } catch (err) {
          showToast(err?.message || 'Capture failed');
        }
      })
    );
    sheetContent.appendChild(actGrid);
  }
}

document.querySelectorAll('.dock-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    if (sheetEl.dataset.state === 'collapsed') {
      sheetEl.dataset.state = 'default';
      syncCameraOffset('default');
    }
    renderTab(btn.dataset.tab);
  });
});

// Boot first bundled character
(async () => {
  try {
    await loadCharacterAndSync(BUNDLED_CHARACTERS[0].path, BUNDLED_CHARACTERS[0].id, BUNDLED_CHARACTERS[0].label);
    if (activeTab === 'studio') renderTab('studio');
  } catch {
    showToast('Tap Studio to import a .VRM model');
  }
})();

renderTab('face');

let lastTime = performance.now();
function animate(now) {
  requestAnimationFrame(animate);
  const rawDelta = (now - lastTime) * 0.001;
  lastTime = now;
  const dt = Math.min(Math.max(rawDelta, 0.0001), 1 / 30);

  physicsAnim.update(dt);
  studioScene.update(dt);
  studioScene.render();

  if (scrubStepperRef && physicsAnim.activeSituationClip && physicsAnim.isPlayingClip) {
    scrubStepperRef.setValue(physicsAnim.getSituationProgress());
  }
}
requestAnimationFrame(animate);