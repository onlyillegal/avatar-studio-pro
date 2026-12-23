import { FilesetResolver, FaceLandmarker } from '@mediapipe/tasks-vision';

function rgbToHex(r, g, b) {
  const to = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${to(r)}${to(g)}${to(b)}`;
}

function sampleAverageColor(ctx, x, y, radius = 10) {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  const sx = Math.max(0, Math.floor(x - radius));
  const sy = Math.max(0, Math.floor(y - radius));
  const sw = Math.min(w - sx, radius * 2);
  const sh = Math.min(h - sy, radius * 2);
  if (sw <= 0 || sh <= 0) return '#d8b4a0';
  const data = ctx.getImageData(sx, sy, sw, sh).data;
  let r = 0, g = 0, b = 0, n = 0;
  for (let i = 0; i < data.length; i += 4) {
    r += data[i];
    g += data[i + 1];
    b += data[i + 2];
    n++;
  }
  return n ? rgbToHex(r / n, g / n, b / n) : '#d8b4a0';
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
      const vision = await FilesetResolver.forVisionTasks(
        'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm'
      );
      this.landmarker = await FaceLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath:
            'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task'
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
    img.crossOrigin = 'anonymous';
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = reject;
      img.src = imgUrl;
    });

    const canvas = document.createElement('canvas');
    const maxDim = 512;
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
    canvas.width = Math.max(64, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(64, Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    const hairColor = sampleAverageColor(ctx, canvas.width * 0.5, canvas.height * 0.16, 16);
    const skinColor = sampleAverageColor(ctx, canvas.width * 0.42, canvas.height * 0.48, 12);
    const irisColor = sampleAverageColor(ctx, canvas.width * 0.38, canvas.height * 0.38, 6);
    const outfitColor = sampleAverageColor(ctx, canvas.width * 0.5, canvas.height * 0.86, 18);

    let fittedLandmarks = false;
    const landmarker = await this.ensureLandmarker();
    if (landmarker) {
      let result = landmarker.detect(canvas);
      if (!result?.faceLandmarks?.length) {
        const crop = document.createElement('canvas');
        crop.width = Math.round(canvas.width * 0.72);
        crop.height = Math.round(canvas.height * 0.72);
        const cctx = crop.getContext('2d');
        cctx.drawImage(
          canvas,
          canvas.width * 0.14,
          canvas.height * 0.04,
          crop.width,
          crop.height,
          0,
          0,
          crop.width,
          crop.height
        );
        result = landmarker.detect(crop);
      }

      if (result?.faceLandmarks?.length) {
        const lm = result.faceLandmarks[0];
        const dist = (a, b) => Math.hypot(lm[a].x - lm[b].x, lm[a].y - lm[b].y);
        const faceW = Math.max(0.05, dist(234, 454));
        const eyeW = (dist(33, 133) + dist(362, 263)) * 0.5;
        const mouthW = dist(61, 291);
        const jawW = dist(172, 397);

        this.character.setFaceMorph('eyeSize', Math.min(0.95, Math.max(0.25, (eyeW / faceW) * 2.4)));
        this.character.setFaceMorph('jawlineTaper', Math.min(0.95, Math.max(0.15, 1.15 - jawW / faceW)));
        this.character.setFaceMorph('lipFullness', Math.min(0.9, Math.max(0.3, (mouthW / faceW) * 1.4)));
        this.character.setFaceMorph('faceWidth', Math.min(0.85, Math.max(0.25, faceW * 1.1)));
        fittedLandmarks = true;
      }
    }

    this.materials.updateSkin({
      tone: skinColor,
      irisColor,
      hairPrimary: hairColor
    });

    return {
      imgUrl,
      fittedLandmarks,
      swatches: { skinColor, irisColor, hairColor, outfitColor }
    };
  }
}