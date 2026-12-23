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
      try {
        this.landmarker = await FaceLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: './mediapipe/face_landmarker.task',
            delegate: 'GPU'
          },
          runningMode: 'IMAGE',
          numFaces: 1
        });
      } catch {
        this.landmarker = await FaceLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: './mediapipe/face_landmarker.task',
            delegate: 'CPU'
          },
          runningMode: 'IMAGE',
          numFaces: 1
        });
      }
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

    let hairColor = sampleAverageColor(ctx, canvas.width * 0.5, canvas.height * 0.16, 16);
    let skinColor = sampleAverageColor(ctx, canvas.width * 0.42, canvas.height * 0.48, 12);
    let irisColor = sampleAverageColor(ctx, canvas.width * 0.38, canvas.height * 0.38, 6);

    let fitted = false;
    const landmarker = await this.ensureLandmarker();
    if (landmarker) {
      const res = landmarker.detect(canvas);
      const lm = res?.faceLandmarks?.[0];
      if (lm && lm.length >= 468) {
        const dist = (a, b) => Math.hypot(lm[a].x - lm[b].x, lm[a].y - lm[b].y);
        const faceW = Math.max(0.05, dist(234, 454));
        const faceH = Math.max(0.05, dist(10, 152));
        const eyeW = (dist(33, 133) + dist(362, 263)) * 0.5;
        const jawW = dist(172, 397);
        const lipH = dist(13, 14) + dist(0, 17);
        const noseW = dist(49, 279);
        const browRaise = ((lm[159].y - lm[105].y) + (lm[386].y - lm[334].y)) * 0.5;

        // Sample accurate colors directly from detected landmarks
        skinColor = sampleAverageColor(ctx, lm[50].x * canvas.width, lm[50].y * canvas.height, 8);
        irisColor = sampleAverageColor(ctx, lm[468] ? lm[468].x * canvas.width : lm[159].x * canvas.width, lm[468] ? lm[468].y * canvas.height : lm[159].y * canvas.height, 4);
        hairColor = sampleAverageColor(ctx, lm[10].x * canvas.width, Math.max(8, (lm[10].y - faceH * 0.18) * canvas.height), 12);

        // Fit vertex-level face sculpt proportions
        const widthRatio = faceW / faceH;
        this.character.setFaceControl('faceWidth', Math.max(0.84, Math.min(1.16, 0.72 + widthRatio * 0.36)));
        this.character.setFaceControl('eyeSize', Math.max(0.7, Math.min(1.35, 0.65 + (eyeW / faceW) * 2.1)));
        this.character.setFaceControl('jawTaper', Math.max(0.7, Math.min(1.3, 0.55 + (jawW / faceW) * 0.65)));
        this.character.setFaceControl('lipFullness', Math.max(0.7, Math.min(1.45, 0.75 + (lipH / faceH) * 4.5)));
        this.character.setFaceControl('noseTip', Math.max(-0.6, Math.min(0.6, (noseW / faceW - 0.24) * 3.0)));
        this.character.setFaceControl('browArch', Math.max(-0.6, Math.min(0.8, (browRaise / faceH - 0.08) * 10)));
        fitted = true;
      }
    }

    this.materials.update({
      skinTone: skinColor,
      skinTintStrength: 0.62,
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
