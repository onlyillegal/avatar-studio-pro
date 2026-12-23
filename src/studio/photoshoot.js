import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';

export class PhotoshootStudio {
  constructor(studioScene) {
    this.studioScene = studioScene;
    this.aspect = 'none';
    this.guideEl = document.getElementById('frame-guide');
    this.labelEl = document.getElementById('frame-guide-label');
  }

  setAspectGuide(aspect) {
    this.aspect = aspect;
    if (aspect === 'none') {
      this.guideEl.classList.add('hidden');
      return;
    }
    this.guideEl.dataset.aspect = aspect;
    this.labelEl.textContent =
      aspect === '9:16' ? '9:16 REELS' : aspect === '4:5' ? '4:5 PORTRAIT' : '1:1 SQUARE';
    this.guideEl.classList.remove('hidden');
  }

  setFocalLength(mm) {
    this.studioScene.setFocalLength(mm);
  }

  async importBackgroundImage(file) {
    const url = URL.createObjectURL(file);
    const img = new Image();
    await new Promise((res, rej) => {
      img.onload = res;
      img.onerror = rej;
      img.src = url;
    });
    this.studioScene.setCustomBackgroundImage(img);
    return url;
  }

  clearBackgroundImage() {
    this.studioScene.setCustomBackgroundImage(null);
  }

  async capture4KPNG() {
    const r = this.studioScene.renderer;
    const prevPR = r.getPixelRatio();
    const prevOffset = this.studioScene.drawerFraction;

    this.studioScene.setDrawerFraction(0);
    this.studioScene.currentDrawerFraction = 0;
    this.studioScene.applyViewOffset();

    r.setPixelRatio(3);
    r.render(this.studioScene.scene, this.studioScene.camera);
    const dataUrl = r.domElement.toDataURL('image/png');

    r.setPixelRatio(prevPR);
    this.studioScene.setDrawerFraction(prevOffset);
    this.studioScene.applyViewOffset();
    r.render(this.studioScene.scene, this.studioScene.camera);

    const fileName = `AvatarStudio_${Date.now()}.png`;
    if (Capacitor.isNativePlatform()) {
      const base64 = dataUrl.split(',')[1];
      await Filesystem.writeFile({
        path: fileName,
        data: base64,
        directory: Directory.Documents
      });
      return `Saved ${fileName} to Documents`;
    }

    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = fileName;
    a.click();
    return `Downloaded ${fileName}`;
  }
}