import { FilesetResolver, FaceLandmarker } from '@mediapipe/tasks-vision';

function rgbToHex(r, g, b) {
  const to = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${to(r)}${to(g)}${to(b)}`;
}

function sampleAverageColor(ctx, x, y, radius = 12) {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  const sx = Math.max(0, Math.floor(x - radius));
  const sy = Math.max(0, Math.floor(y - radius));
  const sw = Math.min(w - sx, radius * 2);
  const sh = Math.min(h - sy, radius * 2);
  if (sw <= 0 || sh <= 0) return '#e5c6b3';
  const data = ctx.getImageData(sx, sy, sw, sh).data;
  let r = 0, g = 0, b = 0, n = 0;
  for (let i = 0; i < data.length; i += 4) {
    r += data[i]; g += data[i + 1]; b += data[i + 2]; n++;
  }
  return n ? rgbToHex(r / n, g / n, b / n) : '#e5c6b3';
}

export class ImageTo3DStudio {
  constructor(character, materials) {
    this.character = character;
    this.materials = materials;
    this.landmarker = null;
  }

  async ensureLandmarker() {
    if (this.landmarker) return this.landmarker;
    try {
      const vision = await FilesetResolver.forVisionTasks('./mediapipe/wasm');
      this.landmarker = await FaceLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: './mediapipe/face_landmarker.task'
        },
        runningMode: 'IMAGE',
        numFaces: 1
      });
    } catch {
      this.landmarker = null;
    }
    return this.landmarker;
  }

  async importPortrait(file) {
    const imgUrl = URL.createObjectURL(file);
    const img = new Image();
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = reject;
      img.src = imgUrl;
    });

    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 512 / Math.max(img.naturalWidth, img.naturalHeight));
    canvas.width = Math.max(64, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(64, Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    const hairColor = sampleAverageColor(ctx, canvas.width * 0.5, canvas.height * 0.16, 16);
    const skinColor = sampleAverageColor(ctx, canvas.width * 0.42, canvas.height * 0.48, 12);
    const irisColor = sampleAverageColor(ctx, canvas.width * 0.38, canvas.height * 0.38, 6);

    let fitted = false;
    const landmarker = await this.ensureLandmarker();
    if (landmarker) {
      const res = landmarker.detect(canvas);
      const lm = res?.faceLandmarks?.[0];
      if (lm) {
        const dist = (a, b) => Math.hypot(lm[a].x - lm[b].x, lm[a].y - lm[b].y);
        const faceW = Math.max(0.05, dist(234, 454));
        const eyeW = (dist(33, 133) + dist(362, 263)) * 0.5;
        this.character.setFaceControl('headScale', Math.min(0.8, Math.max(0.25, faceW * 1.1)));
        this.character.setFaceControl('happy', Math.min(0.8, Math.max(0.0, (eyeW / faceW) * 1.2)));
        fitted = true;
      }
    }

    this.materials.update({
      skinTone: skinColor,
      irisTint: irisColor,
      hairRoot: hairColor
    });

    return {
      imgUrl,
      fitted,
      swatches: { skinColor, irisColor, hairColor }
    };
  }
}
