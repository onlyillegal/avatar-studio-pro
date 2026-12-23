import { FilesetResolver, HolisticLandmarker } from '@mediapipe/tasks-vision';
import { Muxer, ArrayBufferTarget } from 'mp4-muxer';
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';

class LowPassFilter {
  constructor(alpha = 0.45) { this.alpha = alpha; this.y = null; }
  filter(val, alpha = this.alpha) {
    if (this.y === null) { this.y = val; return val; }
    this.y = alpha * val + (1 - alpha) * this.y;
    return this.y;
  }
}

function clamp(v, min = -1.6, max = 1.6) { return Math.max(min, Math.min(max, v)); }
function angleBetween(a, b) { return (!a || !b) ? 0 : Math.atan2(b.y - a.y, b.x - a.x); }
function fingerCurl(hand, mcpIdx, tipIdx) {
  if (!hand || !hand[mcpIdx] || !hand[tipIdx] || !hand[0]) return 0;
  const distTip = Math.hypot(hand[tipIdx].x - hand[0].x, hand[tipIdx].y - hand[0].y);
  const distMcp = Math.hypot(hand[mcpIdx].x - hand[0].x, hand[mcpIdx].y - hand[0].y);
  return clamp((1.95 - (distTip / Math.max(0.02, distMcp))) * 1.15, 0, 1.35);
}

export class VideoMocapStudio {
  constructor(studioScene, character, physicsAnim) {
    this.studioScene = studioScene;
    this.character = character;
    this.physicsAnim = physicsAnim;
    this.holistic = null;
    this.clips = [];
    this.filters = new Map();
  }

  smooth(key, val, alpha = 0.38) {
    if (!this.filters.has(key)) this.filters.set(key, new LowPassFilter(alpha));
    return this.filters.get(key).filter(val, alpha);
  }

  async initHolistic() {
    if (this.holistic) return this.holistic;
    const vision = await FilesetResolver.forVisionTasks('./mediapipe/wasm');
    this.holistic = await HolisticLandmarker.createFromOptions(vision, {
      baseOptions: { modelAssetPath: './mediapipe/holistic_landmarker.task' },
      runningMode: 'VIDEO',
      outputFaceBlendshapes: true,
      outputPoseWorldLandmarks: true
    });
    return this.holistic;
  }

  disposeHolistic() {
    if (this.holistic) { this.holistic.close(); this.holistic = null; }
    this.filters.clear();
  }

  extractFrameFromResult(res) {
    const bones = {}, expressions = {};
    const pose = res.poseWorldLandmarks?.[0] || res.poseLandmarks?.[0];
    if (pose && pose.length >= 29) {
      const [ls, rs, lh, rh] = [pose[11], pose[12], pose[23], pose[24]];
      const [le, re, lw, rw] = [pose[13], pose[14], pose[15], pose[16]];
      const [lk, rk, la, ra, nose] = [pose[25], pose[26], pose[27], pose[28], pose[0]];
      const hipSlope = this.smooth('hipZ', clamp(angleBetween(lh, rh) * -0.5, -0.35, 0.35));
      const shSlope = this.smooth('shZ', clamp(angleBetween(ls, rs) * -0.6, -0.4, 0.4));
      bones.hips = [0, 0, hipSlope];
      bones.spine = [0, 0, shSlope - hipSlope * 0.5];
      if (nose && ls && rs) {
        bones.head = [
          this.smooth('headX', clamp((nose.y - ((ls.y + rs.y) * 0.5 - 0.18)) * 2.2, -0.55, 0.55)),
          this.smooth('headY', clamp((nose.x - (ls.x + rs.x) * 0.5) * 3.4, -0.85, 0.85)),
          0
        ];
      }
      bones.leftUpperArm = [0, 0, this.smooth('lArmZ', clamp(angleBetween(ls, le) - Math.PI * 0.5))];
      bones.rightUpperArm = [0, 0, this.smooth('rArmZ', clamp(angleBetween(rs, re) + Math.PI * 0.5))];
      bones.leftLowerArm = [0, this.smooth('lLowY', clamp((le.y - lw.y) * 1.4, -1.5, 1.5)), 0];
      bones.rightLowerArm = [0, this.smooth('rLowY', clamp((rw.y - re.y) * 1.4, -1.5, 1.5)), 0];
      bones.leftUpperLeg = [this.smooth('lLegX', clamp((lk.z - lh.z) * 2.2, -1.2, 1.2)), 0, 0];
      bones.rightUpperLeg = [this.smooth('rLegX', clamp((rk.z - rh.z) * 2.2, -1.2, 1.2)), 0, 0];
      bones.leftLowerLeg = [this.smooth('lKneeX', clamp((la.z - lk.z) * 2.0, 0, 1.6)), 0, 0];
      bones.rightLowerLeg = [this.smooth('rKneeX', clamp((ra.z - rk.z) * 2.0, 0, 1.6)), 0, 0];
    }

    const lHand = res.leftHandLandmarks?.[0];
    if (lHand) {
      bones.leftIndexProximal = [0, 0, -this.smooth('lIdx', fingerCurl(lHand, 5, 8))];
      bones.leftMiddleProximal = [0, 0, -this.smooth('lMid', fingerCurl(lHand, 9, 12))];
      bones.leftRingProximal = [0, 0, -this.smooth('lRng', fingerCurl(lHand, 13, 16))];
      bones.leftLittleProximal = [0, 0, -this.smooth('lLit', fingerCurl(lHand, 17, 20))];
    }
    const rHand = res.rightHandLandmarks?.[0];
    if (rHand) {
      bones.rightIndexProximal = [0, 0, this.smooth('rIdx', fingerCurl(rHand, 5, 8))];
      bones.rightMiddleProximal = [0, 0, this.smooth('rMid', fingerCurl(rHand, 9, 12))];
      bones.rightRingProximal = [0, 0, this.smooth('rRng', fingerCurl(rHand, 13, 16))];
      bones.rightLittleProximal = [0, 0, this.smooth('rLit', fingerCurl(rHand, 17, 20))];
    }

    const cats = res.faceBlendshapes?.[0]?.categories || [];
    if (cats.length) {
      const s = (n) => cats.find((c) => c.categoryName === n)?.score || 0;
      expressions.blinkLeft = this.smooth('bL', s('eyeBlinkLeft'), 0.65);
      expressions.blinkRight = this.smooth('bR', s('eyeBlinkRight'), 0.65);
      expressions.aa = this.smooth('aa', s('jawOpen'), 0.65);
      expressions.ih = this.smooth('ih', (s('mouthSmileLeft') + s('mouthSmileRight')) * 0.5, 0.55);
      expressions.ou = this.smooth('ou', s('mouthPucker'), 0.55);
      expressions.ee = this.smooth('ee', s('mouthStretchLeft'), 0.55);
      expressions.oh = this.smooth('oh', s('mouthFunnel'), 0.55);
      expressions.happy = this.smooth('happy', (s('mouthSmileLeft') + s('mouthSmileRight')) * 0.55, 0.45);
      expressions.surprised = this.smooth('surp', s('browInnerUp'), 0.5);
      expressions.angry = this.smooth('angry', (s('browDownLeft') + s('browDownRight')) * 0.5, 0.5);
    }
    return { bones, expressions };
  }

  async trackUploadedVideo(file, onProgress) {
    await this.initHolistic();
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.src = url; video.muted = true; video.playsInline = true;
    await new Promise((res) => { video.onloadedmetadata = res; });

    const fps = 30, duration = Math.min(video.duration || 4, 15);
    const totalFrames = Math.max(1, Math.floor(duration * fps));
    const frames = [];
    for (let i = 0; i < totalFrames; i++) {
      const t = i / fps;
      video.currentTime = t;
      await new Promise((res) => { video.onseeked = res; });
      frames.push(this.extractFrameFromResult(this.holistic.detectForVideo(video, Math.round(t * 1000))));
      if (onProgress) onProgress(i + 1, totalFrames);
    }
    URL.revokeObjectURL(url);
    this.disposeHolistic();

    const clip = { id: `clip_${Date.now()}`, name: file.name.replace(/\.[^.]+$/, ''), fps, duration, frames };
    this.clips.push(clip);
    this.physicsAnim.playSituationClip(clip);
    return clip;
  }

  async renderSituationToMP4(clip, { fps = 30, onProgress } = {}) {
    if (typeof VideoEncoder === 'undefined') throw new Error('WebCodecs VideoEncoder unavailable.');
    const targetClip = clip || this.clips[this.clips.length - 1];
    const width = 1080, height = 1920, dt = 1 / fps;
    const totalFrames = targetClip ? targetClip.frames.length : Math.round(fps * 4);
    const offscreen = document.createElement('canvas'); offscreen.width = width; offscreen.height = height;
    const octx = offscreen.getContext('2d');
    const target = new ArrayBufferTarget();
    const muxer = new Muxer({ target, video: { codec: 'avc', width, height }, fastStart: 'in-memory' });
    const encoder = new VideoEncoder({ output: (c, m) => muxer.addVideoChunk(c, m), error: (e) => { throw e; } });
    encoder.configure({ codec: 'avc1.4d002a', width, height, bitrate: 8_000_000, framerate: fps });

    const prevDrawer = this.studioScene.drawerFraction;
    this.studioScene.setDrawerFraction(0); this.studioScene.currentDrawerFraction = 0; this.studioScene.applyViewOffset();
    for (let i = 0; i < totalFrames; i++) {
      if (targetClip) this.physicsAnim.applyMocapFrame(targetClip.frames[i], dt);
      this.physicsAnim.update(dt); this.studioScene.render();
      octx.drawImage(this.studioScene.canvas, 0, 0, width, height);
      const frame = new VideoFrame(offscreen, { timestamp: Math.round((i * 1_000_000) / fps) });
      encoder.encode(frame, { keyFrame: i % fps === 0 }); frame.close();
      if (onProgress) onProgress(i + 1, totalFrames);
    }
    await encoder.flush(); muxer.finalize();
    this.studioScene.setDrawerFraction(prevDrawer); this.studioScene.applyViewOffset();

    const fileName = `AvatarStudio_${Date.now()}.mp4`;
    const blob = new Blob([target.buffer], { type: 'video/mp4' });
    if (Capacitor.isNativePlatform()) {
      const base64 = await this.character.blobToBase64(blob);
      await Filesystem.writeFile({ path: fileName, data: base64, directory: Directory.Documents });
      return `Saved ${fileName} to Documents`;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = fileName; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    return `Downloaded ${fileName}`;
  }
}